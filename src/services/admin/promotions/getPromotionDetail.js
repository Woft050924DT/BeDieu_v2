import { Promotion } from '../../../models/Promotion.js'
import { AppError } from '../../../utils/appError.js'
import { assertObjectId } from '../../../utils/dbHelper.js'
import { loadPromotionStatsMap, withPromotionStats } from '../../../utils/promotionHelper.js'

export async function getPromotionDetail(id) {
  assertObjectId(id, 'Mã định danh chương trình không hợp lệ')
  const promo = await Promotion.findById(id).lean()
  if (!promo) throw new AppError(404, 'Không tìm thấy chương trình giảm giá')

  const statsMap = await loadPromotionStatsMap([promo._id])
  return withPromotionStats(promo, statsMap)
}
