import { Order } from '../../../models/Order.js'
import { stripOrderCostFields } from '../../../utils/costHelper.js'

export async function getOrdersSummary({ includeCost = false } = {}) {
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
        paidProductRevenue: {
          $sum: {
            $cond: [
              { $eq: ['$paymentStatus', 'paid'] },
              {
                $subtract: [{ $ifNull: ['$subtotal', 0] }, { $ifNull: ['$discountTotal', 0] }],
              },
              0,
            ],
          },
        },
        paidCostTotal: {
          $sum: {
            $cond: [{ $eq: ['$paymentStatus', 'paid'] }, { $ifNull: ['$costTotal', 0] }, 0],
          },
        },
        paidGrossProfit: {
          $sum: {
            $cond: [{ $eq: ['$paymentStatus', 'paid'] }, { $ifNull: ['$grossProfit', 0] }, 0],
          },
        },
        paidMissingCostCount: {
          $sum: {
            $cond: [
              {
                $and: [{ $eq: ['$paymentStatus', 'paid'] }, { $eq: ['$hasMissingCost', true] }],
              },
              1,
              0,
            ],
          },
        },
        discountTotal: {
          $sum: { $ifNull: ['$discountTotal', 0] },
        },
      },
    },
  ])

  const byStatus = new Map(stats.map((s) => [s._id, s]))
  const completed = byStatus.get('completed')
  const totalDiscount = stats
    .filter((s) => s._id !== 'cancelled')
    .reduce((sum, s) => sum + (s.discountTotal || 0), 0)

  const rawRecent = await Order.find().sort({ createdAt: -1 }).limit(5).lean()
  const recentOrders = includeCost ? rawRecent : rawRecent.map(stripOrderCostFields)

  const base = {
    completedRevenue: completed?.paidRevenue || 0,
    totalDiscount,
    pendingCount: byStatus.get('pending')?.count || 0,
    confirmedCount: byStatus.get('confirmed')?.count || 0,
    shippingCount: byStatus.get('shipping')?.count || 0,
    completedCount: completed?.count || 0,
    cancelledCount: byStatus.get('cancelled')?.count || 0,
    recentOrders,
  }

  if (!includeCost) return base

  const completedProductRevenue = completed?.paidProductRevenue || 0
  const completedCostTotal = completed?.paidCostTotal || 0
  const completedGrossProfit = completed?.paidGrossProfit || 0
  const grossMarginPercent =
    completedProductRevenue > 0
      ? Number(((completedGrossProfit / completedProductRevenue) * 100).toFixed(1))
      : 0

  return {
    ...base,
    completedProductRevenue,
    completedCostTotal,
    completedGrossProfit,
    grossMarginPercent,
    completedMissingCostCount: completed?.paidMissingCostCount || 0,
  }
}
