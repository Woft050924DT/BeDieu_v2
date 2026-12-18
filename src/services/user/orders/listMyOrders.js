import { Order } from '../../../models/Order.js'

export async function listMyOrders(userId) {
  return Order.find({ userId }).sort({ createdAt: -1 }).lean()
}
