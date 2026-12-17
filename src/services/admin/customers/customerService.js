import { Order } from '../../../models/Order.js'
import { escapeRegex } from '../../../utils/dbHelper.js'
import { buildPaginationMeta, parsePagination } from '../../../utils/pagination.js'

export async function listCustomers(query = {}) {
  const { search = '', sortBy = 'lastOrderAt' } = query
  const { page, limit } = parsePagination(query, { defaultLimit: 10, maxLimit: 100 })
  const keyword = String(search).trim()

  const pipeline = [
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: '$phone',
        phone: { $first: '$phone' },
        customerName: { $first: '$customerName' },
        address: { $first: '$address' },
        totalOrders: { $sum: 1 },
        completedOrders: {
          $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
        },
        cancelledOrders: {
          $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] },
        },
        totalSpent: {
          $sum: { $cond: [{ $eq: ['$status', 'completed'] }, '$total', 0] },
        },
        lastOrderAt: { $first: '$createdAt' },
      },
    },
  ]

  if (keyword) {
    const rx = { $regex: escapeRegex(keyword), $options: 'i' }
    pipeline.push({
      $match: {
        $or: [{ customerName: rx }, { phone: rx }, { address: rx }],
      },
    })
  }

  const sortStage =
    sortBy === 'totalSpent'
      ? { totalSpent: -1, lastOrderAt: -1 }
      : sortBy === 'totalOrders'
        ? { totalOrders: -1, lastOrderAt: -1 }
        : { lastOrderAt: -1 }

  pipeline.push({ $sort: sortStage })

  const allCustomers = await Order.aggregate(pipeline)
  const pagination = buildPaginationMeta({ total: allCustomers.length, page, limit })
  const start = (pagination.page - 1) * pagination.limit
  const items = allCustomers.slice(start, start + pagination.limit)

  return { items, pagination }
}

export async function getCustomerOrders(phone) {
  const cleanPhone = String(phone || '').trim()
  return Order.find({ phone: cleanPhone }).sort({ createdAt: -1 }).lean()
}
