import mongoose from 'mongoose'
import { Category } from '../../../models/Category.js'
import { Product } from '../../../models/Product.js'
import { escapeRegex, getDescendantIds, isValidObjectId } from '../../../utils/dbHelper.js'
import { buildPaginationMeta, parsePagination } from '../../../utils/pagination.js'
import { decorateProductsWithPromotions } from '../../../utils/promotionHelper.js'
import { LOW_STOCK_THRESHOLD } from './productHelper.js'

export async function listProducts(query = {}) {
  const { search = '', categoryId = '', status = 'all', stock = 'all' } = query
  const { page, limit } = parsePagination(query, { defaultLimit: 10, maxLimit: 100 })

  const filter = {}
  const keyword = String(search).trim()
  const catId = String(categoryId).trim()

  if (keyword) {
    filter.name = mongoose.trusted({ $regex: escapeRegex(keyword), $options: 'i' })
  }
  if (status === 'active' || status === 'hidden') {
    filter.status = status
  }
  if (stock === 'low') {
    filter.$or = mongoose.trusted([
      { 'variants.0': { $exists: true }, 'variants.stock': { $lte: LOW_STOCK_THRESHOLD } },
      { 'variants.0': { $exists: false }, stock: { $lte: LOW_STOCK_THRESHOLD } },
    ])
  } else if (stock === 'out') {
    filter.$or = mongoose.trusted([
      { 'variants.0': { $exists: true }, 'variants.stock': 0 },
      { 'variants.0': { $exists: false }, stock: 0 },
    ])
  }

  if (catId) {
    if (!isValidObjectId(catId)) {
      return { items: [], pagination: buildPaginationMeta({ total: 0, page, limit }) }
    }
    const allCats = await Category.find().select('_id parentId').lean()
    const allowedIds = new Set([catId, ...getDescendantIds(allCats, catId)])
    filter.categoryId = mongoose.trusted({ $in: [...allowedIds] })
  }

  const total = await Product.countDocuments(filter)
  const pagination = buildPaginationMeta({ total, page, limit })
  const skip = (pagination.page - 1) * pagination.limit
  const rawItems = await Product.find(filter)
    .sort({ updatedAt: -1 })
    .skip(skip)
    .limit(pagination.limit)
    .lean()

  const items = await decorateProductsWithPromotions(rawItems)
  return { items, pagination }
}
