import { Product } from '../../../models/Product.js'
import { AppError } from '../../../utils/appError.js'
import { assertObjectId } from '../../../utils/dbHelper.js'

export async function deleteProduct(id) {
  assertObjectId(id, 'Mã định danh sản phẩm không hợp lệ')
  const target = await Product.findById(id)
  if (!target) throw new AppError(404, 'Không tìm thấy sản phẩm')

  if (target.hasOrders) {
    throw new AppError(
      409,
      `Không thể xóa "${target.name}" vì đã phát sinh đơn hàng. Vui lòng chuyển sang trạng thái Ẩn để giữ lịch sử đơn.`,
    )
  }

  await target.deleteOne()
  return target
}
