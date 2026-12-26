import mongoose from 'mongoose'
import { DEFAULT_SHIPPING_FEE, FREE_SHIPPING_THRESHOLD } from '../../../constants/order.js'
import { Order } from '../../../models/Order.js'
import { AppError } from '../../../utils/appError.js'
import { computeOrderCostAndProfit } from '../../../utils/costHelper.js'
import { sha256 } from '../../../utils/token.js'
import {
  buildItemSummary,
  generateOrderCode,
  loadActiveCategoryIdSet,
  mergeOrderItems,
  prepareOrderEntries,
} from '../../admin/orders/orderHelper.js'
import { reserveStock } from '../../admin/orders/orderStockHelper.js'
import { toPublicOrder } from './orderPublicHelper.js'

function buildOrderPayloadHash(payload) {
  const merged = mergeOrderItems(payload.items)
  return sha256(
    JSON.stringify({
      phone: payload.phone,
      address: payload.address,
      paymentMethod: payload.paymentMethod,
      items: merged,
    }),
  )
}

function assertMatchingReplay(existingOrder, payload, payloadHash) {
  const mismatched = existingOrder.payloadHash
    ? existingOrder.payloadHash !== payloadHash
    : existingOrder.phone !== payload.phone

  if (mismatched) {
    throw new AppError(409, 'Khóa chống trùng lặp đã được sử dụng cho đơn hàng khác')
  }
  return toPublicOrder(existingOrder)
}

export async function createPublicOrder(payload, userId = null, idempotencyKey = undefined) {
  const payloadHash = idempotencyKey ? buildOrderPayloadHash(payload) : undefined

  if (idempotencyKey) {
    const existing = await Order.findOne({ idempotencyKey }).lean()
    if (existing) {
      return { order: assertMatchingReplay(existing, payload, payloadHash), replayed: true }
    }
  }

  const activeCategoryIds = await loadActiveCategoryIdSet()
  let createdOrder

  try {
    await mongoose.connection.transaction(async (session) => {
      const entries = await prepareOrderEntries(payload.items, session, {
        requireActiveCategory: true,
        activeCategoryIds,
      })

      const snapshots = entries.map((e) => e.snapshot)
      const originalSubtotal = snapshots.reduce((sum, it) => sum + it.originalPrice * it.quantity, 0)
      const payableSubtotal = snapshots.reduce((sum, it) => sum + it.price * it.quantity, 0)
      const discountTotal = originalSubtotal - payableSubtotal

      // Nếu giá vừa thay đổi do chương trình khuyến mãi bắt đầu/kết thúc, báo 409 trước khi trừ kho
      if (payload.expectedSubtotal !== undefined && payload.expectedSubtotal !== payableSubtotal) {
        throw new AppError(
          409,
          'Giá sản phẩm vừa thay đổi do chương trình giảm giá. Vui lòng kiểm tra lại giỏ hàng.',
          'PRICE_CHANGED',
        )
      }

      const orderId = new mongoose.Types.ObjectId()
      const code = await generateOrderCode(session)

      for (const entry of entries) {
        await reserveStock(entry, session, { orderId, orderCode: code, actorName: 'Khách hàng' })
      }

      const { costTotal, grossProfit, hasMissingCost } = computeOrderCostAndProfit(
        snapshots,
        payableSubtotal,
      )

      // Phí ship và trạng thái thanh toán luôn do BE tự quyết định, không tin dữ liệu từ client
      const shippingFee = payableSubtotal >= FREE_SHIPPING_THRESHOLD ? 0 : DEFAULT_SHIPPING_FEE
      const total = payableSubtotal + shippingFee

      const [created] = await Order.create(
        [
          {
            _id: orderId,
            code,
            userId: userId || null,
            ...(idempotencyKey ? { idempotencyKey, payloadHash } : {}),
            customerName: payload.customerName,
            phone: payload.phone,
            address: payload.address,
            note: payload.note,
            items: snapshots,
            itemSummary: buildItemSummary(snapshots),
            subtotal: originalSubtotal,
            discountTotal,
            shippingFee,
            total,
            costTotal,
            grossProfit,
            hasMissingCost,
            paymentMethod: payload.paymentMethod,
            paymentStatus: 'unpaid',
            status: 'pending',
            statusHistory: [
              {
                status: 'pending',
                note: 'Khách đặt đơn hàng mới',
                changedBy: 'Khách hàng',
                changedAt: new Date(),
              },
            ],
          },
        ],
        { session },
      )
      createdOrder = created
    })
  } catch (error) {
    if (idempotencyKey && error?.code === 11000 && error?.keyPattern?.idempotencyKey) {
      const existing = await Order.findOne({ idempotencyKey }).lean()
      if (existing) {
        return { order: assertMatchingReplay(existing, payload, payloadHash), replayed: true }
      }
    }
    throw error
  }

  return { order: toPublicOrder(createdOrder), replayed: false }
}
