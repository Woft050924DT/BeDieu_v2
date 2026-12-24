import { Order } from '../../../models/Order.js'

export async function getOrdersSummary() {
  const stats = await Order.aggregate([
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
        paidRevenue: {
          $sum: {
            $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$total', 0],
          },
        },
        discountTotal: {
          $sum: { $ifNull: ['$discountTotal', 0] },
        },
      },
    },
  ])

  const byStatus = new Map(stats.map((s) => [s._id, s]))
  const totalDiscount = stats
    .filter((s) => s._id !== 'cancelled')
    .reduce((sum, s) => sum + (s.discountTotal || 0), 0)

  const recentOrders = await Order.find().sort({ createdAt: -1 }).limit(5).lean()

  return {
    completedRevenue: byStatus.get('completed')?.paidRevenue || 0,
    totalDiscount,
    pendingCount: byStatus.get('pending')?.count || 0,
    confirmedCount: byStatus.get('confirmed')?.count || 0,
    shippingCount: byStatus.get('shipping')?.count || 0,
    completedCount: byStatus.get('completed')?.count || 0,
    cancelledCount: byStatus.get('cancelled')?.count || 0,
    recentOrders,
  }
}
