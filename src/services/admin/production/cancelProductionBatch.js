import mongoose from 'mongoose'
import { Product } from '../../../models/Product.js'
import { ProductionBatch } from '../../../models/ProductionBatch.js'
import { StockMovement } from '../../../models/StockMovement.js'
import { AppError } from '../../../utils/appError.js'
import { computeReversedAverageCost } from '../../../utils/costHelper.js'
import { assertObjectId } from '../../../utils/dbHelper.js'

export async function cancelProductionBatch(id, reason, actorLabel = 'Admin') {
  assertObjectId(id, 'Mã định danh lô sản xuất không hợp lệ')
  const cleanReason = String(reason || '').trim()
  if (!cleanReason) {
    throw new AppError(400, 'Vui lòng nhập lý do hủy lô sản xuất')
  }

  let updatedBatch

  await mongoose.connection.transaction(async (session) => {
    const batch = await ProductionBatch.findById(id).session(session)
    if (!batch) throw new AppError(404, 'Không tìm thấy lô sản xuất')
    if (batch.status === 'cancelled') {
      throw new AppError(409, 'Lô sản xuất này đã được hủy trước đó')
    }

    const movements = []
    const sortedItems = [...batch.items].sort((a, b) =>
      `${a.productId}:${a.variantId || ''}`.localeCompare(`${b.productId}:${b.variantId || ''}`),
    )

    for (const item of sortedItems) {
      const product = await Product.findById(item.productId).session(session)
      if (!product) {
        throw new AppError(
          409,
          `Không thể hủy lô vì sản phẩm "${item.productName}" không còn tồn tại trong hệ thống`,
        )
      }

      const variant = item.variantId ? product.variants.id(item.variantId) : null
      if (item.variantId && !variant) {
        throw new AppError(
          409,
          `Không thể hủy lô vì phân loại "${item.variantName}" của "${item.productName}" không còn tồn tại`,
        )
      }

      const currentStock = variant
        ? Math.max(0, Number(variant.stock) || 0)
        : Math.max(0, Number(product.stock) || 0)
      const currentAvgCost = variant
        ? Math.max(0, Number(variant.avgCost) || 0)
        : Math.max(0, Number(product.avgCost) || 0)

      if (currentStock < item.quantity) {
        const label = item.variantName
          ? `${item.productName} (${item.variantName})`
          : item.productName
        throw new AppError(
          409,
          `Không thể hủy lô vì "${label}" hiện chỉ còn ${currentStock} chiếc (nhỏ hơn ${item.quantity} chiếc của lô). Vui lòng dùng chức năng Điều chỉnh kiểm kê.`,
        )
      }

      const nextStock = currentStock - item.quantity
      const nextAvgCost = computeReversedAverageCost({
        currentStock,
        currentAvgCost,
        removedQty: item.quantity,
        removedUnitCost: item.unitCost,
        prevStock: item.prevStock,
        prevAvgCost: item.prevAvgCost,
      })

      if (variant) {
        variant.stock = nextStock
        variant.avgCost = nextAvgCost
      } else {
        product.stock = nextStock
        product.avgCost = nextAvgCost
      }
      await product.save({ session })

      movements.push({
        productId: product._id,
        productName: item.productName,
        variantId: item.variantId || null,
        variantName: item.variantName || '',
        type: 'production_cancel',
        delta: -item.quantity,
        beforeStock: currentStock,
        afterStock: nextStock,
        unitCost: item.unitCost,
        refType: 'production',
        refId: batch._id,
        refCode: batch.code,
        reason: cleanReason,
        actorName: actorLabel,
      })
    }

    batch.status = 'cancelled'
    batch.cancelReason = cleanReason
    batch.cancelledBy = actorLabel
    batch.cancelledAt = new Date()
    await batch.save({ session })

    await StockMovement.create(movements, { session })
    updatedBatch = batch
  })

  return updatedBatch
}
