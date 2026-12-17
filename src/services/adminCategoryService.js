import { Category } from '../models/Category.js'
import { Product } from '../models/Product.js'
import { AppError } from '../utils/appError.js'
import { ensureUniqueField, getDescendantIds, isValidObjectId } from '../utils/dbHelper.js'
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js'
import { generateCategoryCode, slugify } from '../utils/slug.js'

function assertObjectId(id, message = 'Mã định danh danh mục không hợp lệ') {
  if (!isValidObjectId(id)) throw new AppError(400, message)
}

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

  // Khi đang lọc thì phân trang theo danh sách kết quả; khi không lọc thì phân trang theo nhánh gốc để không cắt đứt cha-con
  if (isFiltered) {
    const pagination = buildPaginationMeta({ total: items.length, page, limit })
    const start = (pagination.page - 1) * pagination.limit
    return {
      items: items.slice(start, start + pagination.limit),
      pagination,
    }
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

export async function createCategory(payload) {
  const parentId = payload.parentId || null

  if (parentId) {
    assertObjectId(parentId, 'Danh mục cha không hợp lệ')
    if (!(await Category.exists({ _id: parentId }))) {
      throw new AppError(404, 'Danh mục cha không tồn tại')
    }
  }

  const siblings = await Category.find({ parentId }).select('name').lean()
  if (siblings.some((c) => c.name.toLowerCase() === payload.name.toLowerCase())) {
    throw new AppError(409, 'Tên danh mục đã tồn tại trong cùng cấp danh mục cha')
  }

  const baseCode = payload.code.toUpperCase() || generateCategoryCode(payload.name)
  const slug = await ensureUniqueField(Category, 'slug', slugify(payload.name) || 'danh-muc')
  const code = await ensureUniqueField(Category, 'code', baseCode)

  return Category.create({
    name: payload.name,
    code,
    slug,
    note: payload.note,
    parentId,
    sortOrder: siblings.length,
    isActive: payload.isActive,
  })
}

export async function updateCategory(id, payload) {
  assertObjectId(id)

  const target = await Category.findById(id)
  if (!target) throw new AppError(404, 'Không tìm thấy danh mục')

  const parentId = payload.parentId || null
  if (parentId) {
    assertObjectId(parentId, 'Danh mục cha không hợp lệ')
    if (parentId === id) {
      throw new AppError(400, 'Không thể chọn chính danh mục này làm danh mục cha')
    }
    const allCategories = await Category.find().select('_id parentId').lean()
    if (getDescendantIds(allCategories, id).has(parentId)) {
      throw new AppError(400, 'Không thể chọn danh mục con làm danh mục cha (tránh vòng lặp)')
    }
    if (!allCategories.some((c) => String(c._id) === parentId)) {
      throw new AppError(404, 'Danh mục cha không tồn tại')
    }
  }

  const siblings = await Category.find({ parentId, _id: { $ne: id } }).select('name').lean()
  if (siblings.some((c) => c.name.toLowerCase() === payload.name.toLowerCase())) {
    throw new AppError(409, 'Tên danh mục đã tồn tại trong cùng cấp danh mục cha')
  }

  const baseCode = payload.code.toUpperCase() || target.code || generateCategoryCode(payload.name)
  target.name = payload.name
  target.note = payload.note
  target.parentId = parentId
  target.isActive = payload.isActive
  target.slug = await ensureUniqueField(Category, 'slug', slugify(payload.name) || 'danh-muc', id)
  target.code = await ensureUniqueField(Category, 'code', baseCode, id)
  await target.save()

  return target
}

export async function toggleCategoryStatus(id, isActive) {
  assertObjectId(id)

  const target = await Category.findById(id)
  if (!target) throw new AppError(404, 'Không tìm thấy danh mục')

  target.isActive = typeof isActive === 'boolean' ? isActive : !target.isActive
  await target.save()
  return target
}

export async function deleteCategory(id) {
  assertObjectId(id)

  const target = await Category.findById(id)
  if (!target) throw new AppError(404, 'Không tìm thấy danh mục')

  const childCount = await Category.countDocuments({ parentId: id })
  if (childCount > 0) {
    throw new AppError(
      409,
      `Không thể xóa "${target.name}" vì đang có ${childCount} danh mục con. Hãy chuyển/xóa danh mục con trước hoặc chọn Ẩn.`,
    )
  }

  const productCount = await Product.countDocuments({ categoryId: id })
  if (productCount > 0) {
    throw new AppError(
      409,
      `Không thể xóa "${target.name}" vì đang có ${productCount} sản phẩm. Hãy chuyển sản phẩm sang danh mục khác trước hoặc chọn Ẩn.`,
    )
  }

  await target.deleteOne()
  return target
}
