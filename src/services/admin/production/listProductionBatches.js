import mongoose from 'mongoose'
import { PRODUCER_TYPES, PRODUCTION_BATCH_STATUSES } from '../../../constants/inventory.js'
import { ProductionBatch } from '../../../models/ProductionBatch.js'
import { escapeRegex } from '../../../utils/dbHelper.js'
import { buildPaginationMeta, parsePagination } from '../../../utils/pagination.js'

export async function listProductionBatches(query = {}) {
  const { search = '', status = 'all', producerType = 'all', from = '', to = '' } = query
  const { page, limit } = parsePagination(query, { defaultLimit: 10, maxLimit: 100 })

  const filter = {}
  const keyword = String(search).trim()

  if (keyword) {
    const rx = mongoose.trusted({ $regex: escapeRegex(keyword), $options: 'i' })
    filter.$or = [{ code: rx }, { producerName: rx }, { note: rx }, { 'items.productName': rx }]
  }
  if (PRODUCTION_BATCH_STATUSES.includes(status)) filter.status = status
  if (PRODUCER_TYPES.includes(producerType)) filter.producerType = producerType

  if (from || to) {
    const dateRange = {}
    if (from && !Number.isNaN(new Date(from).getTime())) dateRange.$gte = new Date(from)
    if (to && !Number.isNaN(new Date(to).getTime())) dateRange.$lte = new Date(to)
    if (Object.keys(dateRange).length > 0) filter.producedAt = mongoose.trusted(dateRange)
  }

  const total = await ProductionBatch.countDocuments(filter)
  const pagination = buildPaginationMeta({ total, page, limit })
  const skip = (pagination.page - 1) * pagination.limit

  const items = await ProductionBatch.find(filter)
    .sort({ producedAt: -1, createdAt: -1 })
    .skip(skip)
    .limit(pagination.limit)
    .lean()

  return { items, pagination }
}
