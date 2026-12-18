import { Product } from '../../../models/Product.js'
import { AppError } from '../../../utils/appError.js'
import { assertObjectId } from '../../../utils/dbHelper.js'

export async function getProductDetail(id) {
  assertObjectId(id, 'Mã định danh sản phẩm không hợp lệ')
  const product = await Product.findById(id).lean()
  if (!product) throw new AppError(404, 'Không tìm thấy sản phẩm')
  return product
}
