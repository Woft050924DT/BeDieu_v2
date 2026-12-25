import mongoose from 'mongoose'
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

  let savedObj
  await mongoose.connection.transaction(async (session) => {
    const target = await Promotion.findById(id).session(session)
    if (!target) throw new AppError(404, 'Không tìm thấy chương trình giảm giá')

    const { startAt, endAt, productIds } = await validatePromotionRules(payload, {
      excludeId: target._id,
      session,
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
    await target.save({ session })
    savedObj = target.toObject()
  })

  const statsMap = await loadPromotionStatsMap([savedObj._id])
  return withPromotionStats(savedObj, statsMap)
}
