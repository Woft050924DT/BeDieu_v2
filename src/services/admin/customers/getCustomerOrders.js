import { Order } from '../../../models/Order.js'
import { normalizePhone } from '../../../utils/zod.js'

export async function getCustomerOrders(phone, limit = 100) {
  const cleanPhone = normalizePhone(phone)
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 100))
  return Order.find({ phone: cleanPhone }).sort({ createdAt: -1 }).limit(safeLimit).lean()
}
