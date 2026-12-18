import { Product } from '../../../models/Product.js'
import { AppError } from '../../../utils/appError.js'
import { assertObjectId, ensureUniqueField } from '../../../utils/dbHelper.js'
import { slugify } from '../../../utils/slug.js'
import { assertCategoryExists, assertProductRules, buildProductFields } from './productHelper.js'

export async function updateProduct(id, payload) {
  assertObjectId(id, 'Mã định danh sản phẩm không hợp lệ')
  const target = await Product.findById(id)
  if (!target) throw new AppError(404, 'Không tìm thấy sản phẩm')

  await assertCategoryExists(payload.categoryId)
  assertProductRules(payload)

  Object.assign(target, buildProductFields(payload))
  target.slug = await ensureUniqueField(Product, 'slug', slugify(payload.name) || 'san-pham', id)
  await target.save()
  return target
}
