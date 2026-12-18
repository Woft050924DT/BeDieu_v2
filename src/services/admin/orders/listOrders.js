import mongoose from 'mongoose'
import { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES } from '../../../constants/order.js'
import { Order } from '../../../models/Order.js'
import { escapeRegex } from '../../../utils/dbHelper.js'
import { buildPaginationMeta, parsePagination } from '../../../utils/pagination.js'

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
