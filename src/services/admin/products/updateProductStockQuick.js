import { Product } from '../../../models/Product.js'
import { AppError } from '../../../utils/appError.js'
import { assertObjectId } from '../../../utils/dbHelper.js'

export async function updateProductStockQuick(id, payload) {
  assertObjectId(id, 'Mã định danh sản phẩm không hợp lệ')
  const target = await Product.findById(id)
  if (!target) throw new AppError(404, 'Không tìm thấy sản phẩm')

  if (target.variants.length > 0) {
    if (!payload.variants?.length) {
      throw new AppError(400, 'Vui lòng gửi danh sách tồn kho theo từng phân loại')
    }
    const existingIds = new Set(target.variants.map((v) => String(v._id)))
    for (const item of payload.variants) {
      if (!existingIds.has(item.id)) {
        throw new AppError(400, 'Danh sách phân loại có mã định danh không khớp với sản phẩm')
      }
    }
    const stockById = new Map(payload.variants.map((v) => [v.id, v.stock]))
    for (const variant of target.variants) {
      const key = String(variant._id)
      if (stockById.has(key)) variant.stock = stockById.get(key)
    }
  } else {
    if (typeof payload.stock !== 'number') {
      throw new AppError(400, 'Vui lòng nhập số tồn kho hợp lệ')
    }
    target.stock = payload.stock
  }

  await target.save()
  return target
}
