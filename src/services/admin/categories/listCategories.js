import { Category } from '../../../models/Category.js'
import { Product } from '../../../models/Product.js'
import { getDescendantIds } from '../../../utils/dbHelper.js'
import { buildPaginationMeta, parsePagination } from '../../../utils/pagination.js'

export async function listCategories(query = {}) {
  const { search = '', status = 'all' } = query
  const keyword = String(search).trim().toLowerCase()
  const isFiltered = Boolean(keyword) || status === 'active' || status === 'hidden'
  const shouldPaginate = query.page !== undefined || query.limit !== undefined

  const allCategories = await Category.find().sort({ sortOrder: 1, createdAt: 1 }).lean()
  const productCounts = await Product.aggregate([{ $group: { _id: '$categoryId', count: { $sum: 1 } } }])

  const directCountMap = new Map(productCounts.map((item) => [String(item._id), item.count]))
  const byId = new Map(allCategories.map((cat) => [String(cat._id), cat]))

  function isEffectivelyActive(cat) {
    let curr = cat
    const visited = new Set()
    while (curr) {
      if (!curr.isActive) return false
      const id = String(curr._id)
      if (visited.has(id)) break
      visited.add(id)
      curr = curr.parentId ? byId.get(String(curr.parentId)) : null
    }
    return true
  }

  let items = allCategories.map((cat) => {
    const id = String(cat._id)
    const descendants = getDescendantIds(allCategories, id)
    const directProductCount = directCountMap.get(id) || 0
    let totalProductCount = directProductCount
    for (const childId of descendants) {
      totalProductCount += directCountMap.get(childId) || 0
    }
    return {
      ...cat,
      directProductCount,
      totalProductCount,
      effectivelyActive: isEffectivelyActive(cat),
    }
  })

  if (keyword) {
    items = items.filter(
      (cat) => cat.name.toLowerCase().includes(keyword) || cat.code.toLowerCase().includes(keyword),
    )
  }
  if (status === 'active') items = items.filter((cat) => cat.effectivelyActive)
  if (status === 'hidden') items = items.filter((cat) => !cat.effectivelyActive)

  if (!shouldPaginate) {
    return { items, pagination: null }
  }

  const { page, limit } = parsePagination(query, { defaultLimit: 10, maxLimit: 100 })

  if (isFiltered) {
    const pagination = buildPaginationMeta({ total: items.length, page, limit })
    const start = (pagination.page - 1) * pagination.limit
    return { items: items.slice(start, start + pagination.limit), pagination }
  }

  const roots = items.filter((cat) => !cat.parentId)
  const pagination = buildPaginationMeta({ total: roots.length, page, limit })
  const start = (pagination.page - 1) * pagination.limit
  const selectedRoots = roots.slice(start, start + pagination.limit)

  const includedIds = new Set()
  for (const root of selectedRoots) {
    const rootId = String(root._id)
    includedIds.add(rootId)
    for (const descId of getDescendantIds(allCategories, rootId)) {
      includedIds.add(descId)
    }
  }

  return {
    items: items.filter((cat) => includedIds.has(String(cat._id))),
    pagination,
  }
}
