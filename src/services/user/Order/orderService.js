import mongoose from 'mongoose'
import { DEFAULT_SHIPPING_FEE, FREE_SHIPPING_THRESHOLD } from '../../../constants/order.js'
import { Order } from '../../../models/Order.js'
import { AppError } from '../../../utils/appError.js'
import {
  buildItemSummary,
  generateOrderCode,
  prepareOrderEntries,
  reserveStock,
} from '../../admin/orders/orderHelper.js'

export async function createPublicOrder(payload, userId = null) {
  let createdOrder

  await mongoose.connection.transaction(async (session) => {
    const entries = await prepareOrderEntries(payload.items, session)
    for (const entry of entries) {
      await reserveStock(entry, session)
    }

    const snapshots = entries.map((e) => e.snapshot)
    const subtotal = snapshots.reduce((sum, it) => sum + it.price * it.quantity, 0)
    const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : DEFAULT_SHIPPING_FEE
    const total = subtotal + shippingFee
    const code = await generateOrderCode(session)

    const [created] = await Order.create(
      [
        {
          code,
          userId: userId || null    ,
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
          paymentStatus: 'unpaid',
          status: 'pending',
          statusHistory: [
            { status: 'pending', note: 'Khách đặt đơn hàng mới', changedBy: 'Khách hàng', changedAt: new Date() },
          ],
        },
      ],
      { session },
    )
    createdOrder = created
  })

  return createdOrder
}

export async function lookupOrder({ code, phone }) {
  const cleanCode = String(code || '').trim().replace(/^#/, '').toUpperCase()
  const cleanPhone = String(phone || '').trim()

  if (!cleanCode || !cleanPhone) {
    throw new AppError(400, 'Vui lòng nhập đầy đủ mã đơn hàng và số điện thoại')
  }

  const order = await Order.findOne({ code: cleanCode, phone: cleanPhone }).lean()
  if (!order) {
    throw new AppError(404, 'Không tìm thấy đơn hàng khớp với mã đơn và số điện thoại này')
  }

  return order
}

export async function listMyOrders(userId) {
  return Order.find({ userId }).sort({ createdAt: -1 }).lean()
}