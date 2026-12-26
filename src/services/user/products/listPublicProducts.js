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
  let allowedCategoryIds = [...activeCatIds]

  if (keyword) {
    filter.name = mongoose.trusted({ $regex: escapeRegex(keyword), $options: 'i' })
  }

  if (catId) {
    if (!isValidObjectId(catId) || !activeCatIds.has(catId)) {
      return { items: [], pagination: buildPaginationMeta({ total: 0, page, limit }) }
    }
    allowedCategoryIds = [catId, ...getDescendantIds(activeCats, catId)].filter((id) =>
      activeCatIds.has(id),
    )
  }

  filter.categoryId = mongoose.trusted({ $in: allowedCategoryIds })

  const total = await Product.countDocuments(filter)
  const pagination = buildPaginationMeta({ total, page, limit })
  const skip = (pagination.page - 1) * pagination.limit

  let rawItems
  if (sort === 'price_asc' || sort === 'price_desc') {
    const matchStage = {
      status: 'active',
      categoryId: { $in: allowedCategoryIds.map((id) => new mongoose.Types.ObjectId(id)) },
    }
    if (keyword) {
      matchStage.name = { $regex: escapeRegex(keyword), $options: 'i' }
    }

    // Tính giá dương thấp nhất từ variants hoặc price (hỗ trợ cả bản ghi cũ chưa có minPrice), đẩy SP Liên hệ (0đ) xuống cuối
    rawItems = await Product.aggregate([
      { $match: matchStage },
      {
        $addFields: {
          effectivePrice: {
            $cond: [
              { $gt: [{ $size: { $ifNull: ['$variants', []] } }, 0] },
              {
                $ifNull: [
                  {
                    $min: {
                      $filter: {
                        input: '$variants.price',
                        as: 'vp',
                        cond: { $gt: ['$$vp', 0] },
                      },
                    },
                  },
                  0,
                ],
              },
              { $ifNull: ['$price', 0] },
            ],
          },
        },
      },
      {
        $addFields: {
          isContactPrice: { $cond: [{ $lte: ['$effectivePrice', 0] }, 1, 0] },
        },
      },
      {
        $sort: {
          isContactPrice: 1,
          effectivePrice: sort === 'price_asc' ? 1 : -1,
          updatedAt: -1,
        },
      },
      { $skip: skip },
      { $limit: pagination.limit },
      {
        $project: {
          hasOrders: 0,
          avgCost: 0,
          'variants.avgCost': 0,
          effectivePrice: 0,
          isContactPrice: 0,
        },
      },
    ])
  } else {
    rawItems = await Product.find(filter)
      .select('-hasOrders -avgCost -variants.avgCost')
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(pagination.limit)
      .lean()
  }

  const items = await decorateProductsWithPromotions(rawItems)
  return { items, pagination }
}
