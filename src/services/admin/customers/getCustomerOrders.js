import { Order } from '../../../models/Order.js'

export async function getCustomerOrders(phone) {
  const cleanPhone = String(phone || '').trim()
  return Order.find({ phone: cleanPhone }).sort({ createdAt: -1 }).lean()
}
