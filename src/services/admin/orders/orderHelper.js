import { randomInt } from 'node:crypto'
import { MAX_ORDER_ITEM_QUANTITY } from '../../../constants/order.js'
import { Category } from '../../../models/Category.js'
import { Order } from '../../../models/Order.js'
import { Product } from '../../../models/Product.js'
import { AppError } from '../../../utils/appError.js'
import { filterActiveCategories } from '../../../utils/categoryTree.js'
import { isValidObjectId } from '../../../utils/dbHelper.js'
import {
  calcSalePrice,
  findActivePromotionMapForProducts,
} from '../../../utils/promotionHelper.js'

export { reserveStock, restoreOrderStock } from './orderStockHelper.js'

export function buildItemSummary(items) {
  return items
    .map((it) => `${it.productName}${it.variantName ? ` (${it.variantName})` : ''} × ${it.quantity}`)
    .join(', ')
}

export async function generateOrderCode(session) {
  for (let i = 0; i < 20; i += 1) {
    const code = `TV${randomInt(100000, 1000000)}`
    const query = Order.exists({ code })
    if (session) query.session(session)
    if (!(await query)) return code
  }
  throw new AppError(500, 'Không thể tạo mã đơn hàng duy nhất, vui lòng thử lại')
}

// Gộp các dòng trùng cùng (productId, variantId), chặn vượt trần và sắp xếp cố định để tránh WriteConflict chéo
export function mergeOrderItems(rawItems) {
  const merged = new Map()
  for (const item of rawItems) {
    const key = `${item.productId}:${item.variantId || ''}`
    const existing = merged.get(key)
    const nextQty = (existing?.quantity || 0) + item.quantity
    if (nextQty > MAX_ORDER_ITEM_QUANTITY) {
      throw new AppError(
        400,
        `Mỗi sản phẩm trong đơn chỉ được đặt tối đa ${MAX_ORDER_ITEM_QUANTITY} chiếc`,
      )
    }
    if (existing) {
      existing.quantity = nextQty
    } else {
      merged.set(key, {
        productId: item.productId,
        variantId: item.variantId || null,
        quantity: item.quantity,
      })
    }
  }
  return [...merged.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, value]) => value)
}

export async function loadActiveCategoryIdSet() {
  const allCategories = await Category.find().select('_id parentId isActive').lean()
  return new Set(filterActiveCategories(allCategories).map((c) => String(c._id)))
}

function buildOrderEntry(product, variant, quantity, promo) {
  const originalPrice = variant ? variant.price : product.price
  if (!originalPrice || originalPrice <= 0) {
    const label = variant ? `"${product.name}" (${variant.name})` : `"${product.name}"`
    throw new AppError(400, `Sản phẩm ${label} có giá Liên hệ, không thể đặt mua trực tiếp`)
  }

  const salePrice = promo ? calcSalePrice(originalPrice, promo) : originalPrice
  const hasDiscount = Boolean(promo) && salePrice > 0 && salePrice < originalPrice

  return {
    productId: product._id,
    variantId: variant ? variant._id : null,
    stock: variant ? Math.max(0, Number(variant.stock) || 0) : Math.max(0, Number(product.stock) || 0),
    snapshot: {
      productId: product._id,
      productName: product.name,
      variantId: variant ? variant._id : null,
      variantName: variant ? variant.name : '',
      image: variant
        ? product.images[variant.imageIndex]?.src || product.images[0]?.src || ''
        : product.images[0]?.src || '',
      originalPrice,
      price: hasDiscount ? salePrice : originalPrice,
      unitCost: variant
        ? Math.max(0, Number(variant.avgCost) || 0)
        : Math.max(0, Number(product.avgCost) || 0),
      quantity,
      promotionId: hasDiscount ? promo._id : null,
      promotionName: hasDiscount ? promo.name : '',
    },
  }
}

export async function prepareOrderEntries(
  rawItems,
  session,
  { requireActiveCategory = true, activeCategoryIds = null } = {},
) {
  const mergedItems = mergeOrderItems(rawItems)
  const entries = []

  const allowedCategoryIds = requireActiveCategory
    ? activeCategoryIds || (await loadActiveCategoryIdSet())
    : null

  const promoMap = await findActivePromotionMapForProducts(
    mergedItems.map((it) => it.productId),
    { session },
  )

  for (const rawItem of mergedItems) {
    if (!isValidObjectId(rawItem.productId)) {
      throw new AppError(400, 'Mã sản phẩm trong đơn không hợp lệ')
    }

    const query = Product.findById(rawItem.productId)
    if (session) query.session(session)
    const product = await query

    if (!product) {
      throw new AppError(404, 'Một sản phẩm trong đơn không còn tồn tại')
    }
    if (product.status !== 'active') {
      throw new AppError(400, `Sản phẩm "${product.name}" hiện đang tạm ẩn, không thể đặt hàng`)
    }
    if (allowedCategoryIds && !allowedCategoryIds.has(String(product.categoryId))) {
      throw new AppError(
        400,
        `Sản phẩm "${product.name}" thuộc danh mục đang tạm ẩn, không thể đặt hàng`,
      )
    }

    const promo = promoMap.get(String(product._id)) || null
    if (product.variants.length > 0) {
      const variant = rawItem.variantId ? product.variants.id(rawItem.variantId) : null
      if (!variant) {
        throw new AppError(400, `Vui lòng chọn phân loại hợp lệ cho "${product.name}"`)
      }
      entries.push(buildOrderEntry(product, variant, rawItem.quantity, promo))
    } else {
      if (rawItem.variantId) {
        throw new AppError(
          400,
          `Sản phẩm "${product.name}" không có phân loại, vui lòng cập nhật lại giỏ hàng`,
        )
      }
      entries.push(buildOrderEntry(product, null, rawItem.quantity, promo))
    }
  }

  return entries
}
