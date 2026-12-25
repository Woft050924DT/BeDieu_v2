import { Order } from '../../../models/Order.js'
import { escapeRegex } from '../../../utils/dbHelper.js'
import { buildPaginationMeta, parsePagination } from '../../../utils/pagination.js'

export async function listCustomers(query = {}) {
  const { search = '', sortBy = 'lastOrderAt' } = query
  const { page, limit } = parsePagination(query, { defaultLimit: 10, maxLimit: 100 })
  const keyword = String(search).trim()

  const basePipeline = [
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
        // Đồng bộ công thức với Dashboard: chỉ tính đơn hoàn thành đã thanh toán
        totalSpent: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ['$status', 'completed'] }, { $eq: ['$paymentStatus', 'paid'] }] },
              '$total',
              0,
            ],
          },
        },
        lastOrderAt: { $first: '$createdAt' },
      },
    },
  ]

  if (keyword) {
    const rx = { $regex: escapeRegex(keyword), $options: 'i' }
    basePipeline.push({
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

  const countRows = await Order.aggregate([...basePipeline, { $count: 'total' }])
  const total = countRows[0]?.total || 0
  const pagination = buildPaginationMeta({ total, page, limit })
  const skip = (pagination.page - 1) * pagination.limit

  const items =
    total > 0
      ? await Order.aggregate([
          ...basePipeline,
          { $sort: sortStage },
          { $skip: skip },
          { $limit: pagination.limit },
        ])
      : []

  return { items, pagination }
}
