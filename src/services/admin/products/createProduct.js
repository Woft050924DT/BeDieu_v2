import { Product } from '../../../models/Product.js'
import { ensureUniqueField } from '../../../utils/dbHelper.js'
import { slugify } from '../../../utils/slug.js'
import { assertCategoryExists, assertProductRules, buildProductFields } from './productHelper.js'

export async function createProduct(payload) {
  await assertCategoryExists(payload.categoryId)
  assertProductRules(payload)

  return Product.create({
    ...buildProductFields(payload),
    slug: await ensureUniqueField(Product, 'slug', slugify(payload.name) || 'san-pham'),
  })
}
