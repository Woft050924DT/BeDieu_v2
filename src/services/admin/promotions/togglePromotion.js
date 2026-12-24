import { Promotion } from '../../../models/Promotion.js'
import { AppError } from '../../../utils/appError.js'
import { assertObjectId } from '../../../utils/dbHelper.js'
import {
  getPromotionStatus,
  loadPromotionStatsMap,
  validatePromotionRules,
  withPromotionStats,
} from '../../../utils/promotionHelper.js'

export async function togglePromotion(id) {
  assertObjectId(id, 'Mã định danh chương trình không hợp lệ')
  const target = await Promotion.findById(id)
  if (!target) throw new AppError(404, 'Không tìm thấy chương trình giảm giá')

  if (getPromotionStatus(target) === 'ended') {
    throw new AppError(400, 'Chương trình đã kết thúc, không thể bật hoặc tắt')
  }

  const nextActive = !target.isActive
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
      { excludeId: target._id },
    )
  }

  target.isActive = nextActive
  await target.save()

  const statsMap = await loadPromotionStatsMap([target._id])
  const data = withPromotionStats(target.toObject(), statsMap)
  const message = nextActive
    ? `Đã bật chương trình "${target.name}"`
    : `Đã tắt chương trình "${target.name}"`

  return { data, message }
}
