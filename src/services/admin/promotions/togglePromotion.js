import mongoose from 'mongoose'
import { Promotion } from '../../../models/Promotion.js'
import { AppError } from '../../../utils/appError.js'
import { assertObjectId } from '../../../utils/dbHelper.js'
import {
  loadPromotionStatsMap,
  validatePromotionRules,
  withPromotionStats,
} from '../../../utils/promotionHelper.js'

export async function togglePromotion(id) {
  assertObjectId(id, 'Mã định danh chương trình không hợp lệ')

  let savedObj
  let nextActive = false

  await mongoose.connection.transaction(async (session) => {
    const target = await Promotion.findById(id).session(session)
    if (!target) throw new AppError(404, 'Không tìm thấy chương trình giảm giá')

    // Kiểm tra trực tiếp thời hạn kết thúc để chặn bật lại cả chương trình đã tắt nhưng quá hạn
    if (new Date(target.endAt) <= new Date()) {
      throw new AppError(400, 'Chương trình đã kết thúc, không thể bật hoặc tắt')
    }

    nextActive = !target.isActive
    if (nextActive) {
      await validatePromotionRules(
        {
          type: target.type,
          value: target.value,
          startAt: target.startAt,
          endAt: target.endAt,
          isActive: true,
          productIds: target.productIds,
        },
        { excludeId: target._id, requireFutureEnd: true, session },
      )
    }

    target.isActive = nextActive
    await target.save({ session })
    savedObj = target.toObject()
  })

  const statsMap = await loadPromotionStatsMap([savedObj._id])
  const data = withPromotionStats(savedObj, statsMap)
  const message = nextActive
    ? `Đã bật chương trình "${savedObj.name}"`
    : `Đã tắt chương trình "${savedObj.name}"`

  return { data, message }
}
