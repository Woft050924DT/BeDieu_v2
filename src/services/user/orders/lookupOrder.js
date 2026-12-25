import { Order } from '../../../models/Order.js'
import { AppError } from '../../../utils/appError.js'
import { normalizePhone } from '../../../utils/zod.js'
import { toPublicOrder } from './orderPublicHelper.js'

export async function lookupOrder({ code, phone }) {
  const cleanCode = String(code || '').trim().replace(/^#/, '').toUpperCase()
  const cleanPhone = normalizePhone(phone)

  if (!cleanCode || !cleanPhone) {
    throw new AppError(400, 'Vui lòng nhập đầy đủ mã đơn hàng và số điện thoại')
  }

  const order = await Order.findOne({ code: cleanCode, phone: cleanPhone }).lean()
  if (!order) {
    throw new AppError(404, 'Không tìm thấy đơn hàng khớp với mã đơn và số điện thoại này')
  }

  return toPublicOrder(order)
}