import mongoose from 'mongoose'
import { Category } from '../../../models/Category.js'
import { Product } from '../../../models/Product.js'
import { AppError } from '../../../utils/appError.js'
import { isValidObjectId } from '../../../utils/dbHelper.js'
import { decorateProductsWithPromotions } from '../../../utils/promotionHelper.js'
import { filterActiveCategories } from '../categories/index.js'

export async function getPublicProductBySlug(slugOrId) {
  const key = String(slugOrId || '').trim()
  const query = isValidObjectId(key)
    ? { _id: key, status: 'active' }
    : { slug: key.toLowerCase(), status: 'active' }

  const product = await Product.findOne(query)
    .select('-hasOrders -avgCost -variants.avgCost')
    .lean()
  if (!product) throw new AppError(404, 'Không tìm thấy sản phẩm')

  const allCategories = await Category.find().select('_id parentId isActive').lean()
  const activeCatIds = new Set(filterActiveCategories(allCategories).map((c) => String(c._id)))
  if (!activeCatIds.has(String(product.categoryId))) {
    throw new AppError(404, 'Sản phẩm hiện không khả dụng')
  }

  const related = await Product.find({
    categoryId: product.categoryId,
    status: 'active',
    _id: mongoose.trusted({ $ne: product._id }),
  })
    .select('-hasOrders -avgCost -variants.avgCost')
    .sort({ updatedAt: -1 })
    .limit(4)
    .lean()

  const [decoratedProduct, ...decoratedRelated] = await decorateProductsWithPromotions([
    product,
    ...related,
  ])

  return { product: decoratedProduct, related: decoratedRelated }
}
