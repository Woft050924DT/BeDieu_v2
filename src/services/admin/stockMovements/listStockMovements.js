import mongoose from 'mongoose'
import { STOCK_MOVEMENT_TYPES } from '../../../constants/inventory.js'
import { StockMovement } from '../../../models/StockMovement.js'
import { assertObjectId, escapeRegex, isValidObjectId } from '../../../utils/dbHelper.js'
import { buildPaginationMeta, parsePagination } from '../../../utils/pagination.js'

export async function listStockMovements(query = {}) {
  const { productId = '', type = 'all', search = '', from = '', to = '' } = query
  const { page, limit } = parsePagination(query, { defaultLimit: 15, maxLimit: 100 })

  const filter = {}
  if (productId) {
    if (!isValidObjectId(productId)) {
      return { items: [], pagination: buildPaginationMeta({ total: 0, page, limit }) }
    }
    filter.productId = productId
  }
  if (STOCK_MOVEMENT_TYPES.includes(type)) filter.type = type

  const keyword = String(search).trim()
  if (keyword) {
    const rx = mongoose.trusted({ $regex: escapeRegex(keyword), $options: 'i' })
    filter.$or = [{ productName: rx }, { variantName: rx }, { refCode: rx }, { reason: rx }]
  }

  if (from || to) {
    const dateRange = {}
    if (from && !Number.isNaN(new Date(from).getTime())) dateRange.$gte = new Date(from)
    if (to && !Number.isNaN(new Date(to).getTime())) dateRange.$lte = new Date(to)
    if (Object.keys(dateRange).length > 0) filter.createdAt = mongoose.trusted(dateRange)
  }

  const total = await StockMovement.countDocuments(filter)
  const pagination = buildPaginationMeta({ total, page, limit })
  const skip = (pagination.page - 1) * pagination.limit

  const items = await StockMovement.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(pagination.limit)
    .lean()

  return { items, pagination }
}

export async function listProductStockHistory(productId, query = {}) {
  assertObjectId(productId, 'Mã định danh sản phẩm không hợp lệ')
  return listStockMovements({ ...query, productId })
}
