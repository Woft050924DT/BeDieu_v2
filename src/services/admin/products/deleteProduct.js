import mongoose from 'mongoose'
import { Product } from '../../../models/Product.js'
import { Promotion } from '../../../models/Promotion.js'
import { AppError } from '../../../utils/appError.js'
import { assertObjectId } from '../../../utils/dbHelper.js'

export async function deleteProduct(id) {
  assertObjectId(id, 'Mã định danh sản phẩm không hợp lệ')

  let deletedProduct
  await mongoose.connection.transaction(async (session) => {
    const target = await Product.findById(id).session(session)
    if (!target) throw new AppError(404, 'Không tìm thấy sản phẩm')

    if (target.hasOrders) {
      throw new AppError(
        409,
        `Không thể xóa "${target.name}" vì đã phát sinh đơn hàng. Vui lòng chuyển sang trạng thái Ẩn để giữ lịch sử đơn.`,
      )
    }

    const activePromo = await Promotion.findOne({
      isActive: true,
      endAt: mongoose.trusted({ $gt: new Date() }),
      productIds: target._id,
    })
      .select('name')
      .session(session)
      .lean()

    if (activePromo) {
      throw new AppError(
        409,
        `Không thể xóa "${target.name}" vì đang nằm trong chương trình giảm giá "${activePromo.name}". Hãy gỡ khỏi chương trình trước.`,
      )
    }

    // Dọn tham chiếu khỏi các chương trình đã tắt hoặc đã kết thúc để tránh ID mồ côi
    await Promotion.updateMany(
      { productIds: target._id },
      { $pull: { productIds: target._id } },
      { session },
    )

    await target.deleteOne({ session })
    deletedProduct = target
  })

  return deletedProduct
}
