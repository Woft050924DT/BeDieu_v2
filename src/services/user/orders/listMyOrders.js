import { Order } from '../../../models/Order.js'
import { toPublicOrder } from './orderPublicHelper.js'

export async function listMyOrders(userId, limit = 50) {
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50))
  const orders = await Order.find({ userId }).sort({ createdAt: -1 }).limit(safeLimit).lean()
  return orders.map(toPublicOrder)
}
