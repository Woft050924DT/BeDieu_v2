import { Category } from '../../../models/Category.js'
import { AppError } from '../../../utils/appError.js'
import { isValidObjectId } from '../../../utils/dbHelper.js'

export const LOW_STOCK_THRESHOLD = 5

export function assertProductRules(payload) {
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

export async function assertCategoryExists(categoryId) {
  if (!isValidObjectId(categoryId) || !(await Category.exists({ _id: categoryId }))) {
    throw new AppError(400, 'Vui lòng chọn danh mục hợp lệ')
  }
}

export function computeProductMinPrice({ price = 0, variants = [] } = {}) {
  if (variants.length > 0) {
    const positivePrices = variants.map((v) => Math.max(0, Number(v.price) || 0)).filter((p) => p > 0)
    return positivePrices.length ? Math.min(...positivePrices) : 0
  }
  return Math.max(0, Number(price) || 0)
}

export function buildProductFields(payload) {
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

  const price = payload.hasVariants ? 0 : payload.price

  return {
    name: payload.name,
    categoryId: payload.categoryId,
    price,
    minPrice: computeProductMinPrice({ price, variants }),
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
