import mongoose from 'mongoose'
import { Product } from '../../../models/Product.js'
import { StockMovement } from '../../../models/StockMovement.js'
import { ensureUniqueField } from '../../../utils/dbHelper.js'
import { slugify } from '../../../utils/slug.js'
import { assertCategoryExists, assertProductRules, buildProductFields } from './productHelper.js'

export async function createProduct(payload, actorLabel = 'Admin') {
  await assertCategoryExists(payload.categoryId)
  assertProductRules(payload)

  const fields = buildProductFields(payload)
  const slug = await ensureUniqueField(Product, 'slug', slugify(payload.name) || 'san-pham')
  let createdProduct

  await mongoose.connection.transaction(async (session) => {
    const [created] = await Product.create([{ ...fields, slug }], { session })

    const movements = []
    if (created.variants.length > 0) {
      for (const variant of created.variants) {
        if (variant.stock > 0) {
          movements.push({
            productId: created._id,
            productName: created.name,
            variantId: variant._id,
            variantName: variant.name,
            type: 'initial_stock',
            delta: variant.stock,
            beforeStock: 0,
            afterStock: variant.stock,
            unitCost: Math.max(0, Number(variant.avgCost) || 0),
            refType: 'manual',
            refId: created._id,
            refCode: '',
            reason: 'Tồn kho khởi tạo khi tạo sản phẩm',
            actorName: actorLabel,
          })
        }
      }
    } else if (created.stock > 0) {
      movements.push({
        productId: created._id,
        productName: created.name,
        variantId: null,
        variantName: '',
        type: 'initial_stock',
        delta: created.stock,
        beforeStock: 0,
        afterStock: created.stock,
        unitCost: Math.max(0, Number(created.avgCost) || 0),
        refType: 'manual',
        refId: created._id,
        refCode: '',
        reason: 'Tồn kho khởi tạo khi tạo sản phẩm',
        actorName: actorLabel,
      })
    }

    if (movements.length > 0) {
      await StockMovement.create(movements, { session })
    }
    createdProduct = created
  })

  return createdProduct
}
