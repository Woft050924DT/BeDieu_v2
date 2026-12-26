import mongoose from 'mongoose'
import { NEXT_STATUS_MAP, ORDER_STATUS_LABELS } from '../../../constants/order.js'
import { Order } from '../../../models/Order.js'
import { AppError } from '../../../utils/appError.js'
import { assertObjectId } from '../../../utils/dbHelper.js'
import { restoreOrderStock } from './orderStockHelper.js'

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

      if (wasShipping) {
        order.stockRestored = false
        historyNote = `${reason} (chờ nhận hàng hoàn để cộng kho)`
        message = `Đã hủy đơn #${order.code}. Vui lòng xác nhận hoàn kho khi hàng trả về.`
      } else if (!order.stockRestored) {
        const { missingItems } = await restoreOrderStock(order, session, {
          type: 'order_cancel_return',
          reason,
          actorName: actorLabel,
        })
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

    if (
      nextStatus === 'completed' &&
      order.paymentMethod === 'bank' &&
      order.paymentStatus !== 'paid'
    ) {
      throw new AppError(
        400,
        'Đơn chuyển khoản chưa được xác nhận thanh toán. Vui lòng xác nhận thanh toán trước khi hoàn thành đơn.',
      )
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
