import mongoose from 'mongoose'
import { Promotion } from '../../../models/Promotion.js'
import { escapeRegex } from '../../../utils/dbHelper.js'
import { buildPaginationMeta, parsePagination } from '../../../utils/pagination.js'
import { loadPromotionStatsMap, withPromotionStats } from '../../../utils/promotionHelper.js'

export async function listPromotions(query = {}) {
  const { search = '', status = 'all', type = 'all' } = query
  const { page, limit } = parsePagination(query, { defaultLimit: 10, maxLimit: 100 })
  const now = new Date()

  const filter = {}
  const keyword = String(search).trim()
  if (keyword) {
    filter.name = mongoose.trusted({ $regex: escapeRegex(keyword), $options: 'i' })
  }
  if (type === 'percent' || type === 'fixed') {
    filter.type = type
  }

  if (status === 'disabled') {
    filter.isActive = false
  } else if (status === 'active') {
    filter.isActive = true
    filter.startAt = mongoose.trusted({ $lte: now })
    filter.endAt = mongoose.trusted({ $gt: now })
  } else if (status === 'upcoming') {
    filter.isActive = true
    filter.startAt = mongoose.trusted({ $gt: now })
  } else if (status === 'ended') {
    filter.isActive = true
    filter.endAt = mongoose.trusted({ $lte: now })
  }

  const total = await Promotion.countDocuments(filter)
  const pagination = buildPaginationMeta({ total, page, limit })
  const skip = (pagination.page - 1) * pagination.limit

  const rawItems = await Promotion.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(pagination.limit)
    .lean()

  const statsMap = await loadPromotionStatsMap(rawItems.map((p) => p._id))
  const items = rawItems.map((promo) => withPromotionStats(promo, statsMap))

  return { items, pagination }
}
