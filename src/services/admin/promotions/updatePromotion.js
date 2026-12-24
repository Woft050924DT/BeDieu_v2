import { Promotion } from '../../../models/Promotion.js'
import { AppError } from '../../../utils/appError.js'
import { assertObjectId } from '../../../utils/dbHelper.js'
import {
  loadPromotionStatsMap,
  validatePromotionRules,
  withPromotionStats,
} from '../../../utils/promotionHelper.js'

export async function updatePromotion(id, payload) {
  assertObjectId(id, 'Mã định danh chương trình không hợp lệ')
  const target = await Promotion.findById(id)
  if (!target) throw new AppError(404, 'Không tìm thấy chương trình giảm giá')

  const { startAt, endAt, productIds } = await validatePromotionRules(payload, {
    excludeId: target._id,
  })

  Object.assign(target, {
    name: payload.name,
    description: payload.description,
    type: payload.type,
    value: payload.value,
    startAt,
    endAt,
    isActive: payload.isActive,
    productIds,
  })
  await target.save()

  const statsMap = await loadPromotionStatsMap([target._id])
  return withPromotionStats(target.toObject(), statsMap)
}
