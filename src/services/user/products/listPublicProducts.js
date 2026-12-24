import mongoose from 'mongoose'
import { Category } from '../../../models/Category.js'
import { Product } from '../../../models/Product.js'
import { escapeRegex, getDescendantIds, isValidObjectId } from '../../../utils/dbHelper.js'
import { buildPaginationMeta, parsePagination } from '../../../utils/pagination.js'
import { decorateProductsWithPromotions } from '../../../utils/promotionHelper.js'
import { filterActiveCategories } from '../categories/index.js'

export async function listPublicProducts(query = {}) {
  const { search = '', categoryId = '', sort = 'newest' } = query
  const { page, limit } = parsePagination(query, { defaultLimit: 12, maxLimit: 48 })

  const allCategories = await Category.find().select('_id parentId isActive').lean()
  const activeCats = filterActiveCategories(allCategories)
  const activeCatIds = new Set(activeCats.map((c) => String(c._id)))

  const filter = { status: 'active' }
  const keyword = String(search).trim()
  const catId = String(categoryId).trim()

  if (keyword) {
    filter.name = mongoose.trusted({ $regex: escapeRegex(keyword), $options: 'i' })
  }

  if (catId) {
    if (!isValidObjectId(catId) || !activeCatIds.has(catId)) {
      return { items: [], pagination: buildPaginationMeta({ total: 0, page, limit }) }
    }
    const allowed = [catId, ...getDescendantIds(activeCats, catId)].filter((id) => activeCatIds.has(id))
    filter.categoryId = mongoose.trusted({ $in: allowed })
  } else {
    filter.categoryId = mongoose.trusted({ $in: [...activeCatIds] })
  }

  const sortStage =
    sort === 'price_asc'
      ? { price: 1, updatedAt: -1 }
      : sort === 'price_desc'
        ? { price: -1, updatedAt: -1 }
        : { updatedAt: -1 }

  const total = await Product.countDocuments(filter)
  const pagination = buildPaginationMeta({ total, page, limit })
  const skip = (pagination.page - 1) * pagination.limit

  const rawItems = await Product.find(filter)
    .select('-hasOrders')
    .sort(sortStage)
    .skip(skip)
    .limit(pagination.limit)
    .lean()

  const items = await decorateProductsWithPromotions(rawItems)
  return { items, pagination }
}
