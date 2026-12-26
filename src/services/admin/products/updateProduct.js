import { Product } from '../../../models/Product.js'
import { AppError } from '../../../utils/appError.js'
import { assertObjectId, ensureUniqueField } from '../../../utils/dbHelper.js'
import { assertProductCompatibleWithActivePromotions } from '../../../utils/promotionHelper.js'
import { slugify } from '../../../utils/slug.js'
import { assertCategoryExists, assertProductRules, buildProductFields } from './productHelper.js'

export async function updateProduct(id, payload) {
  assertObjectId(id, 'Mã định danh sản phẩm không hợp lệ')
  const target = await Product.findById(id)
  if (!target) throw new AppError(404, 'Không tìm thấy sản phẩm')

  await assertCategoryExists(payload.categoryId)
  assertProductRules(payload)

  const nextFields = buildProductFields(payload)
  await assertProductCompatibleWithActivePromotions(id, nextFields)

  // Bảo toàn giá vốn bình quân (avgCost) của các phân loại cũ khi sửa thông tin sản phẩm
  if (nextFields.variants.length > 0 && target.variants.length > 0) {
    const prevAvgCostById = new Map(
      target.variants.map((v) => [String(v._id), Math.max(0, Number(v.avgCost) || 0)]),
    )
    nextFields.variants = nextFields.variants.map((v) => ({
      ...v,
      avgCost: v._id ? prevAvgCostById.get(String(v._id)) || 0 : 0,
    }))
  }

  Object.assign(target, nextFields)
  target.slug = await ensureUniqueField(Product, 'slug', slugify(payload.name) || 'san-pham', id)
  await target.save()
  return target
}
