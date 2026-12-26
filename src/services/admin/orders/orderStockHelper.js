import mongoose from 'mongoose'
import { Product } from '../../../models/Product.js'
import { StockMovement } from '../../../models/StockMovement.js'
import { AppError } from '../../../utils/appError.js'

// Trừ tồn kho nguyên tử + ghi sổ kho (StockMovement) trong cùng transaction
export async function reserveStock(
  { productId, variantId, snapshot },
  session,
  { orderId = null, orderCode = '', actorName = 'Khách hàng' } = {},
) {
  const { quantity, productName, variantName, unitCost = 0 } = snapshot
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
  const updated = await Product.findOneAndUpdate(
    filter,
    { $inc: { [stockPath]: -quantity }, $set: { hasOrders: true } },
    { session, returnDocument: 'after' },
  )

  if (!updated) {
    const label = variantName ? `${productName} (${variantName})` : productName
    throw new AppError(409, `"${label}" không còn đủ hàng trong kho`)
  }

  const afterStock = variantId
    ? Number(updated.variants.id(variantId)?.stock ?? 0)
    : Number(updated.stock ?? 0)

  await StockMovement.create(
    [
      {
        productId,
        productName,
        variantId: variantId || null,
        variantName: variantName || '',
        type: 'sale',
        delta: -quantity,
        beforeStock: afterStock + quantity,
        afterStock,
        unitCost,
        refType: 'order',
        refId: orderId,
        refCode: orderCode,
        reason: orderCode ? `Xuất bán đơn hàng #${orderCode}` : 'Xuất bán đơn hàng',
        actorName,
      },
    ],
    { session },
  )
}

// Hoàn tồn kho nguyên tử + ghi sổ kho trong cùng transaction
export async function restoreOrderStock(
  order,
  session,
  { type = 'order_cancel_return', reason = '', actorName = 'Admin' } = {},
) {
  const missingItems = []

  for (const item of order.items) {
    const filter = item.variantId
      ? { _id: item.productId, 'variants._id': item.variantId }
      : { _id: item.productId }

    const stockPath = item.variantId ? 'variants.$.stock' : 'stock'
    const updated = await Product.findOneAndUpdate(
      filter,
      { $inc: { [stockPath]: item.quantity } },
      { session, returnDocument: 'after' },
    )

    if (!updated) {
      const label = item.variantName ? `${item.productName} (${item.variantName})` : item.productName
      missingItems.push(label)
      continue
    }

    const afterStock = item.variantId
      ? Number(updated.variants.id(item.variantId)?.stock ?? 0)
      : Number(updated.stock ?? 0)

    await StockMovement.create(
      [
        {
          productId: item.productId,
          productName: item.productName,
          variantId: item.variantId || null,
          variantName: item.variantName || '',
          type,
          delta: item.quantity,
          beforeStock: Math.max(0, afterStock - item.quantity),
          afterStock,
          unitCost: Number(item.unitCost) || 0,
          refType: 'order',
          refId: order._id,
          refCode: order.code,
          reason:
            reason ||
            (type === 'order_return_stock'
              ? `Nhận hàng hoàn đơn #${order.code}`
              : `Hoàn kho hủy đơn #${order.code}`),
          actorName,
        },
      ],
      { session },
    )
  }

  return { missingItems }
}
