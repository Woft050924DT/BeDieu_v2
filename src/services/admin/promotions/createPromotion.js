import { Promotion } from '../../../models/Promotion.js'
import { validatePromotionRules } from '../../../utils/promotionHelper.js'

export async function createPromotion(payload) {
  const { startAt, endAt, productIds } = await validatePromotionRules(payload, {
    requireFutureEnd: true,
  })
  const created = await Promotion.create({
    name: payload.name,
    description: payload.description,
    type: payload.type,
    value: payload.value,
    startAt,
    endAt,
    isActive: payload.isActive,
    productIds,
  })
  return {
    ...created.toObject(),
    stats: { orderCount: 0, soldQuantity: 0, discountTotal: 0, revenueTotal: 0 },
  }
}
