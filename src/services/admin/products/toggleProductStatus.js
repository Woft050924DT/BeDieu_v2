import { Product } from '../../../models/Product.js'
import { AppError } from '../../../utils/appError.js'
import { assertObjectId } from '../../../utils/dbHelper.js'

export async function toggleProductStatus(id, status) {
  assertObjectId(id, 'Mã định danh sản phẩm không hợp lệ')
  const target = await Product.findById(id)
  if (!target) throw new AppError(404, 'Không tìm thấy sản phẩm')

  const nextStatus = status || (target.status === 'active' ? 'hidden' : 'active')
  if (nextStatus === 'active' && target.images.length === 0) {
    throw new AppError(400, 'Không thể chuyển sang Đang bán vì sản phẩm chưa có hình ảnh')
  }

  target.status = nextStatus
  await target.save()
  return target
}
