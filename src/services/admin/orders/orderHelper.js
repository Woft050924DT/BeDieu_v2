import { randomInt } from 'node:crypto'
import mongoose from 'mongoose'
import { Order } from '../../../models/Order.js'
import { Product } from '../../../models/Product.js'
import { AppError } from '../../../utils/appError.js'
import { isValidObjectId } from '../../../utils/dbHelper.js'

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

// Gộp các dòng trùng cùng (productId, variantId) để không trừ/cộng sai khi khách gửi lặp dòng
export function mergeOrderItems(rawItems) {
  const merged = new Map()
  for (const item of rawItems) {
    const key = `${item.productId}:${item.variantId || ''}`
    const existing = merged.get(key)
    if (existing) {
      existing.quantity += item.quantity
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

export async function prepareOrderEntries(rawItems, session) {
  const mergedItems = mergeOrderItems(rawItems)
  const entries = []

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

    if (product.variants.length > 0) {
      const variant = rawItem.variantId ? product.variants.id(rawItem.variantId) : null
      if (!variant) {
        throw new AppError(400, `Vui lòng chọn phân loại hợp lệ cho "${product.name}"`)
      }
      entries.push({
        productId: product._id,
        variantId: variant._id,
        snapshot: {
          productId: product._id,
          productName: product.name,
          variantId: variant._id,
          variantName: variant.name,
          image: product.images[variant.imageIndex]?.src || product.images[0]?.src || '',
          price: variant.price,
          quantity: rawItem.quantity,
        },
      })
    } else {
      entries.push({
        productId: product._id,
        variantId: null,
        snapshot: {
          productId: product._id,
          productName: product.name,
          variantId: null,
          variantName: '',
          image: product.images[0]?.src || '',
          price: product.price,
          quantity: rawItem.quantity,
        },
      })
    }
  }

  return entries
}

// Trừ tồn kho nguyên tử kèm điều kiện stock >= quantity (chống race condition bán quá tồn kho)
export async function reserveStock({ productId, variantId, snapshot }, session) {
  const { quantity, productName, variantName } = snapshot
  const filter = variantId
    ? {
        _id: productId,
        variants: mongoose.trusted({ $elemMatch: { _id: variantId, stock: { $gte: quantity } } }),
      }
    : {
        _id: productId,
        stock: mongoose.trusted({ $gte: quantity }),
      }

  const stockPath = variantId ? 'variants.$.stock' : 'stock'
  const result = await Product.updateOne(
    filter,
    { $inc: { [stockPath]: -quantity }, $set: { hasOrders: true } },
    { session },
  )

  if (!result.modifiedCount) {
    const label = variantName ? `${productName} (${variantName})` : productName
    throw new AppError(409, `"${label}" không còn đủ hàng trong kho`)
  }
}

// Hoàn tồn kho nguyên tử bằng $inc; trả về danh sách các dòng không hoàn được nếu SP/phân loại đã bị xóa
export async function restoreOrderStock(order, session) {
  const missingItems = []

  for (const item of order.items) {
    const filter = item.variantId
      ? { _id: item.productId, 'variants._id': item.variantId }
      : { _id: item.productId }

    const stockPath = item.variantId ? 'variants.$.stock' : 'stock'
    const result = await Product.updateOne(
      filter,
      { $inc: { [stockPath]: item.quantity } },
      { session },
    )

    if (!result.modifiedCount) {
      const label = item.variantName ? `${item.productName} (${item.variantName})` : item.productName
      missingItems.push(label)
    }
  }

  return { missingItems }
}
