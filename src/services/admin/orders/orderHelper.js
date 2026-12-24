import { randomInt } from 'node:crypto'
import { MAX_ORDER_ITEM_QUANTITY } from '../../../constants/order.js'
import { Category } from '../../../models/Category.js'
import { Order } from '../../../models/Order.js'
import { Product } from '../../../models/Product.js'
import { AppError } from '../../../utils/appError.js'
import { filterActiveCategories } from '../../../utils/categoryTree.js'
import { isValidObjectId } from '../../../utils/dbHelper.js'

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

// Gộp các dòng trùng cùng (productId, variantId) và chặn vượt trần số lượng sau khi gộp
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
  return [...merged.values()]
}

function buildOrderEntry(product, variant, quantity) {
  const price = variant ? variant.price : product.price
  if (!price || price <= 0) {
    const label = variant ? `"${product.name}" (${variant.name})` : `"${product.name}"`
    throw new AppError(400, `Sản phẩm ${label} có giá Liên hệ, không thể đặt mua trực tiếp`)
  }

  return {
    productId: product._id,
    variantId: variant ? variant._id : null,
    snapshot: {
      productId: product._id,
      productName: product.name,
      variantId: variant ? variant._id : null,
      variantName: variant ? variant.name : '',
      image: variant
        ? product.images[variant.imageIndex]?.src || product.images[0]?.src || ''
        : product.images[0]?.src || '',
      price,
      quantity,
    },
  }
}

export async function prepareOrderEntries(
  rawItems,
  session,
  { requireActiveCategory = true } = {},
) {
  const mergedItems = mergeOrderItems(rawItems)
  const entries = []

  let activeCategoryIds = null
  if (requireActiveCategory) {
    const catQuery = Category.find().select('_id parentId isActive').lean()
    if (session) catQuery.session(session)
    const allCategories = await catQuery
    activeCategoryIds = new Set(filterActiveCategories(allCategories).map((c) => String(c._id)))
  }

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
    if (activeCategoryIds && !activeCategoryIds.has(String(product.categoryId))) {
      throw new AppError(
        400,
        `Sản phẩm "${product.name}" thuộc danh mục đang tạm ẩn, không thể đặt hàng`,
      )
    }

    if (product.variants.length > 0) {
      const variant = rawItem.variantId ? product.variants.id(rawItem.variantId) : null
      if (!variant) {
        throw new AppError(400, `Vui lòng chọn phân loại hợp lệ cho "${product.name}"`)
      }
      entries.push(buildOrderEntry(product, variant, rawItem.quantity))
    } else {
      entries.push(buildOrderEntry(product, null, rawItem.quantity))
    }
  }

  return entries
}
