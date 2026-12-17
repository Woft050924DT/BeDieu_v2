import mongoose from 'mongoose'
import { Category } from '../../../models/Category.js'
import { Product } from '../../../models/Product.js'
import { AppError } from '../../../utils/appError.js'
import {
  assertObjectId,
  ensureUniqueField,
  escapeRegex,
  getDescendantIds,
  isValidObjectId,
} from '../../../utils/dbHelper.js'
import { buildPaginationMeta, parsePagination } from '../../../utils/pagination.js'
import { slugify } from '../../../utils/slug.js'

const LOW_STOCK_THRESHOLD = 5

function assertProductRules(payload) {
  if (payload.status === 'active' && payload.images.length === 0) {
    throw new AppError(400, 'Sản phẩm đang bán phải có ít nhất 1 hình ảnh')
  }
  if (payload.hasVariants) {
    if (payload.variants.length === 0) {
      throw new AppError(400, 'Vui lòng thêm ít nhất 1 phân loại hoặc tắt chế độ phân loại')
    }
    const seen = new Set()
    for (const v of payload.variants) {
      const key = v.name.toLowerCase()
      if (seen.has(key)) throw new AppError(400, `Phân loại "${v.name}" bị trùng tên`)
      seen.add(key)
    }
  }
}

async function assertCategoryExists(categoryId) {
  if (!isValidObjectId(categoryId) || !(await Category.exists({ _id: categoryId }))) {
    throw new AppError(400, 'Vui lòng chọn danh mục hợp lệ')
  }
}

function buildProductFields(payload) {
  const images = payload.images.map((img) => ({ src: img.src, alt: img.alt || payload.name }))
  const variants = payload.hasVariants
    ? payload.variants.map((v) => ({
        ...(v.id && isValidObjectId(v.id) ? { _id: v.id } : {}),
        name: v.name,
        imageIndex: v.imageIndex < images.length ? v.imageIndex : 0,
        price: v.price,
        stock: v.stock,
      }))
    : []

  return {
    name: payload.name,
    categoryId: payload.categoryId,
    price: payload.hasVariants ? 0 : payload.price,
    stock: payload.hasVariants ? 0 : payload.stock,
    variants,
    images,
    badge: payload.badge,
    status: payload.status,
    description: payload.description,
    material: payload.material,
    origin: payload.origin || 'Điếu Cày Trung Vân',
  }
}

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
  const items = await Product.find(filter)
    .sort({ updatedAt: -1 })
    .skip(skip)
    .limit(pagination.limit)
    .lean()

  return { items, pagination }
}

export async function getProductDetail(id) {
  assertObjectId(id, 'Mã định danh sản phẩm không hợp lệ')
  const product = await Product.findById(id).lean()
  if (!product) throw new AppError(404, 'Không tìm thấy sản phẩm')
  return product
}

export async function createProduct(payload) {
  await assertCategoryExists(payload.categoryId)
  assertProductRules(payload)

  return Product.create({
    ...buildProductFields(payload),
    slug: await ensureUniqueField(Product, 'slug', slugify(payload.name) || 'san-pham'),
  })
}

export async function updateProduct(id, payload) {
  assertObjectId(id, 'Mã định danh sản phẩm không hợp lệ')
  const target = await Product.findById(id)
  if (!target) throw new AppError(404, 'Không tìm thấy sản phẩm')

  await assertCategoryExists(payload.categoryId)
  assertProductRules(payload)

  Object.assign(target, buildProductFields(payload))
  target.slug = await ensureUniqueField(Product, 'slug', slugify(payload.name) || 'san-pham', id)
  await target.save()
  return target
}

export async function updateProductStockQuick(id, payload) {
  assertObjectId(id, 'Mã định danh sản phẩm không hợp lệ')
  const target = await Product.findById(id)
  if (!target) throw new AppError(404, 'Không tìm thấy sản phẩm')

  if (target.variants.length > 0) {
    if (!payload.variants?.length) {
      throw new AppError(400, 'Vui lòng gửi danh sách tồn kho theo từng phân loại')
    }
    const stockById = new Map(payload.variants.map((v) => [v.id, v.stock]))
    for (const variant of target.variants) {
      const key = String(variant._id)
      if (stockById.has(key)) variant.stock = stockById.get(key)
    }
  } else {
    if (typeof payload.stock !== 'number') {
      throw new AppError(400, 'Vui lòng nhập số tồn kho hợp lệ')
    }
    target.stock = payload.stock
  }

  await target.save()
  return target
}

export async function toggleProductStatus(id, status) {
  assertObjectId(id, 'Mã định danh sản phẩm không hợp lệ')
  const target = await Product.findById(id)
  if (!target) throw new AppError(404, 'Không tìm thấy sản phẩm')

  const nextStatus = status || (target.status === 'active' ? 'hidden' : 'active')
  if (nextStatus === 'active' && target.images.length === 0) {
    throw new AppError(400, 'Không thể chuyển sang Đang bán vì sản phẩm chưa có hình ảnh')
  }

  target.status = nextStatus
  await target.save()
  return target
}

export async function deleteProduct(id) {
  assertObjectId(id, 'Mã định danh sản phẩm không hợp lệ')
  const target = await Product.findById(id)
  if (!target) throw new AppError(404, 'Không tìm thấy sản phẩm')

  if (target.hasOrders) {
    throw new AppError(
      409,
      `Không thể xóa "${target.name}" vì đã phát sinh đơn hàng. Vui lòng chuyển sang trạng thái Ẩn để giữ lịch sử đơn.`,
    )
  }

  await target.deleteOne()
  return target
}
