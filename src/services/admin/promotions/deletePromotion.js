import { Order } from '../../../models/Order.js'
import { Promotion } from '../../../models/Promotion.js'
import { AppError } from '../../../utils/appError.js'
import { assertObjectId } from '../../../utils/dbHelper.js'

export async function deletePromotion(id) {
  assertObjectId(id, 'Mã định danh chương trình không hợp lệ')
  const target = await Promotion.findById(id)
  if (!target) throw new AppError(404, 'Không tìm thấy chương trình giảm giá')

  const usedInOrders = await Order.exists({ 'items.promotionId': target._id })
  if (usedInOrders) {
    throw new AppError(
      400,
      `Không thể xóa "${target.name}" vì đã phát sinh đơn hàng. Vui lòng tắt chương trình thay vì xóa.`,
    )
  }

  await target.deleteOne()
  return target
}
