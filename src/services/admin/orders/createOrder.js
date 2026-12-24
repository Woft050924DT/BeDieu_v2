import mongoose from 'mongoose'
import { DEFAULT_SHIPPING_FEE, FREE_SHIPPING_THRESHOLD } from '../../../constants/order.js'
import { Order } from '../../../models/Order.js'
import {
  buildItemSummary,
  generateOrderCode,
  prepareOrderEntries,
} from './orderHelper.js'
import { reserveStock } from './orderStockHelper.js'

export async function createOrder(payload, actorLabel = 'Admin') {
  let createdOrder

  await mongoose.connection.transaction(async (session) => {
    const entries = await prepareOrderEntries(payload.items, session, {
      requireActiveCategory: false,
    })
    for (const entry of entries) {
      await reserveStock(entry, session)
    }

    const snapshots = entries.map((e) => e.snapshot)
    const originalSubtotal = snapshots.reduce((sum, it) => sum + it.originalPrice * it.quantity, 0)
    const payableSubtotal = snapshots.reduce((sum, it) => sum + it.price * it.quantity, 0)
    const discountTotal = originalSubtotal - payableSubtotal
    const shippingFee =
      payload.shippingFee ??
      (payableSubtotal >= FREE_SHIPPING_THRESHOLD ? 0 : DEFAULT_SHIPPING_FEE)
    const total = payableSubtotal + shippingFee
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
          subtotal: originalSubtotal,
          discountTotal,
          shippingFee,
          total,
          paymentMethod: payload.paymentMethod,
          paymentStatus: payload.paymentStatus || 'unpaid',
          status: 'pending',
          statusHistory: [
            {
              status: 'pending',
              note: 'Tạo đơn hàng mới',
              changedBy: actorLabel,
              changedAt: new Date(),
            },
          ],
        },
      ],
      { session },
    )
    createdOrder = created
  })

  return createdOrder
}
