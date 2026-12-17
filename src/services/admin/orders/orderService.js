import mongoose from 'mongoose'
import {
  DEFAULT_SHIPPING_FEE,
  FREE_SHIPPING_THRESHOLD,
  NEXT_STATUS_MAP,
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
} from '../../../constants/order.js'
import { Order } from '../../../models/Order.js'
import { AppError } from '../../../utils/appError.js'
import { assertObjectId, escapeRegex } from '../../../utils/dbHelper.js'
import { buildPaginationMeta, parsePagination } from '../../../utils/pagination.js'
import {
  buildItemSummary,
  generateOrderCode,
  prepareOrderEntries,
  reserveStock,
  restoreOrderStock,
} from './orderHelper.js'

export async function listOrders(query = {}) {
  const { search = '', code = '', status = 'all', paymentMethod = 'all', paymentStatus = 'all' } = query
  const { page, limit } = parsePagination(query, { defaultLimit: 10, maxLimit: 100 })

  const filter = {}
  const keyword = String(search).trim()
  const codeFilter = String(code).trim()

  if (codeFilter) filter.code = mongoose.trusted({ $regex: escapeRegex(codeFilter), $options: 'i' })
  if (keyword) {
    const rx = mongoose.trusted({ $regex: escapeRegex(keyword), $options: 'i' })
    filter.$or = mongoose.trusted([{ code: rx }, { customerName: rx }, { phone: rx }])
  }
  if (ORDER_STATUSES.includes(status)) filter.status = status
  if (PAYMENT_METHODS.includes(paymentMethod)) filter.paymentMethod = paymentMethod
  if (PAYMENT_STATUSES.includes(paymentStatus)) filter.paymentStatus = paymentStatus

  const total = await Order.countDocuments(filter)
  const pagination = buildPaginationMeta({ total, page, limit })
  const skip = (pagination.page - 1) * pagination.limit

  const items = await Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(pagination.limit).lean()
  return { items, pagination }
}

export async function getOrdersSummary() {
  const stats = await Order.aggregate([
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
        paidRevenue: {
          $sum: {
            $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$total', 0],
          },
        },
      },
    },
  ])

  const byStatus = new Map(stats.map((s) => [s._id, s]))
  const recentOrders = await Order.find().sort({ createdAt: -1 }).limit(5).lean()

  return {
    // Doanh thu thực nhận chỉ tính các đơn đã hoàn thành VÀ đã thanh toán
    completedRevenue: byStatus.get('completed')?.paidRevenue || 0,
    pendingCount: byStatus.get('pending')?.count || 0,
    confirmedCount: byStatus.get('confirmed')?.count || 0,
    shippingCount: byStatus.get('shipping')?.count || 0,
    completedCount: byStatus.get('completed')?.count || 0,
    cancelledCount: byStatus.get('cancelled')?.count || 0,
    recentOrders,
  }
}

export async function getOrderDetail(id) {
  assertObjectId(id, 'Mã định danh đơn hàng không hợp lệ')
  const order = await Order.findById(id).lean()
  if (!order) throw new AppError(404, 'Không tìm thấy đơn hàng')
  return order
}

export async function createOrder(payload, actorLabel = 'Admin') {
  let createdOrder

  await mongoose.connection.transaction(async (session) => {
    const entries = await prepareOrderEntries(payload.items, session)
    for (const entry of entries) {
      await reserveStock(entry, session)
    }

    const snapshots = entries.map((e) => e.snapshot)
    const subtotal = snapshots.reduce((sum, it) => sum + it.price * it.quantity, 0)
    const shippingFee = payload.shippingFee ?? (subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : DEFAULT_SHIPPING_FEE)
    const total = subtotal + shippingFee
    const code = await generateOrderCode(session)

    const [created] = await Order.create(
      [
        {
          code,
          customerName: payload.customerName,
          phone: payload.phone,
          address: payload.address,
          note: payload.note,
          items: snapshots,
          itemSummary: buildItemSummary(snapshots),
          subtotal,
          shippingFee,
          total,
          paymentMethod: payload.paymentMethod,
          paymentStatus: payload.paymentStatus || 'unpaid',
          status: 'pending',
          statusHistory: [
            { status: 'pending', note: 'Tạo đơn hàng mới', changedBy: actorLabel, changedAt: new Date() },
          ],
        },
      ],
      { session },
    )
    createdOrder = created
  })

  return createdOrder
}

export async function updateOrderStatus(id, { status: nextStatus, note = '' }, actorLabel = 'Admin') {
  assertObjectId(id, 'Mã định danh đơn hàng không hợp lệ')

  let resultOrder
  let message = ''

  await mongoose.connection.transaction(async (session) => {
    const order = await Order.findById(id).session(session)
    if (!order) throw new AppError(404, 'Không tìm thấy đơn hàng')

    if (order.status === 'completed' || order.status === 'cancelled') {
      throw new AppError(400, 'Đơn hàng đã kết thúc, không thể thay đổi trạng thái')
    }

    if (nextStatus === 'cancelled') {
      const reason = String(note || '').trim()
      if (!reason) throw new AppError(400, 'Vui lòng nhập lý do hủy đơn hàng')

      const wasShipping = order.status === 'shipping'
      let historyNote = reason

      // Đơn đang giao chưa về kho thì chưa cộng tồn kho ngay; chỉ tự hoàn kho nếu hủy ở pending / confirmed
      if (wasShipping) {
        order.stockRestored = false
        historyNote = `${reason} (chờ nhận hàng hoàn để cộng kho)`
        message = `Đã hủy đơn #${order.code}. Vui lòng xác nhận hoàn kho khi hàng trả về.`
      } else if (!order.stockRestored) {
        const { missingItems } = await restoreOrderStock(order, session)
        order.stockRestored = true
        if (missingItems.length > 0) {
          historyNote = `${reason} (đã hoàn kho; không tìm thấy: ${missingItems.join(', ')})`
          message = `Đã hủy đơn #${order.code} (lưu ý: ${missingItems.length} dòng không thể hoàn kho do sản phẩm/phân loại đã bị xóa)`
        } else {
          historyNote = `${reason} (đã hoàn tồn kho)`
          message = `Đã hủy đơn #${order.code} và tự động hoàn tồn kho`
        }
      }

      order.status = 'cancelled'
      order.cancelReason = reason
      order.statusHistory.push({
        status: 'cancelled',
        note: historyNote,
        changedBy: actorLabel,
        changedAt: new Date(),
      })
      await order.save({ session })
      resultOrder = order
      return
    }

    if (nextStatus !== NEXT_STATUS_MAP[order.status]) {
      throw new AppError(400, 'Bước chuyển trạng thái đơn hàng không hợp lệ')
    }

    order.status = nextStatus
    if (nextStatus === 'completed' && order.paymentMethod === 'cod' && order.paymentStatus === 'unpaid') {
      order.paymentStatus = 'paid'
    }
    order.statusHistory.push({
      status: nextStatus,
      note: String(note || '').trim() || ORDER_STATUS_LABELS[nextStatus],
      changedBy: actorLabel,
      changedAt: new Date(),
    })

    await order.save({ session })
    resultOrder = order
    message = `Đã chuyển đơn #${order.code} sang "${ORDER_STATUS_LABELS[nextStatus]}"`
  })

  return { order: resultOrder, message }
}

// Dùng cho đơn bị hủy khi đang giao (shipping) sau khi hàng thực sự hoàn về kho
export async function confirmOrderReturnStock(id, actorLabel = 'Admin') {
  assertObjectId(id, 'Mã định danh đơn hàng không hợp lệ')

  let resultOrder
  let message = ''

  await mongoose.connection.transaction(async (session) => {
    const order = await Order.findById(id).session(session)
    if (!order) throw new AppError(404, 'Không tìm thấy đơn hàng')
    if (order.status !== 'cancelled') {
      throw new AppError(400, 'Chỉ có thể xác nhận hoàn kho cho đơn hàng đã hủy')
    }
    if (order.stockRestored) {
      throw new AppError(409, 'Đơn hàng này đã được hoàn tồn kho trước đó')
    }

    const { missingItems } = await restoreOrderStock(order, session)
    order.stockRestored = true
    const historyNote =
      missingItems.length > 0
        ? `Đã nhận hàng hoàn và cộng kho (không tìm thấy: ${missingItems.join(', ')})`
        : 'Đã nhận hàng hoàn và cộng lại tồn kho'

    order.statusHistory.push({
      status: 'cancelled',
      note: historyNote,
      changedBy: actorLabel,
      changedAt: new Date(),
    })

    await order.save({ session })
    resultOrder = order
    message =
      missingItems.length > 0
        ? `Đã cộng kho cho đơn #${order.code} (${missingItems.length} dòng không tìm thấy sản phẩm/phân loại)`
        : `Đã xác nhận nhận hàng hoàn và cộng kho cho đơn #${order.code}`
  })

  return { order: resultOrder, message }
}

export async function toggleOrderPayment(id, paymentStatus, actorLabel = 'Admin') {
  assertObjectId(id, 'Mã định danh đơn hàng không hợp lệ')
  const order = await Order.findById(id)
  if (!order) throw new AppError(404, 'Không tìm thấy đơn hàng')
  if (order.status === 'cancelled') {
    throw new AppError(400, 'Không thể xác nhận thanh toán cho đơn hàng đã hủy')
  }

  order.paymentStatus = paymentStatus || (order.paymentStatus === 'paid' ? 'unpaid' : 'paid')
  const note =
    order.paymentStatus === 'paid'
      ? 'Xác nhận đã thanh toán'
      : 'Chuyển trạng thái thanh toán về Chưa thu'

  order.statusHistory.push({
    status: order.status,
    note,
    changedBy: actorLabel,
    changedAt: new Date(),
  })

  await order.save()
  return {
    order,
    message:
      order.paymentStatus === 'paid'
        ? `Đã xác nhận thanh toán cho đơn #${order.code}`
        : `Đã chuyển đơn #${order.code} về Chưa thu`,
  }
}
