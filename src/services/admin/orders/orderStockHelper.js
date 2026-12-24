import mongoose from 'mongoose'
import { Product } from '../../../models/Product.js'
import { AppError } from '../../../utils/appError.js'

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
