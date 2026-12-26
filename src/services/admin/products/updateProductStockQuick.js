import mongoose from 'mongoose'
import { Product } from '../../../models/Product.js'
import { StockMovement } from '../../../models/StockMovement.js'
import { AppError } from '../../../utils/appError.js'
import { assertObjectId } from '../../../utils/dbHelper.js'

export async function updateProductStockQuick(id, payload, actorLabel = 'Admin') {
  assertObjectId(id, 'Mã định danh sản phẩm không hợp lệ')
  const reason = String(payload.reason || '').trim()

  let updatedProduct
  let changedCount = 0

  await mongoose.connection.transaction(async (session) => {
    const target = await Product.findById(id).session(session)
    if (!target) throw new AppError(404, 'Không tìm thấy sản phẩm')

    const movements = []

    if (target.variants.length > 0) {
      if (!payload.variants?.length) {
        throw new AppError(400, 'Vui lòng gửi danh sách tồn kho theo từng phân loại')
      }
      const existingIds = new Set(target.variants.map((v) => String(v._id)))
      for (const item of payload.variants) {
        if (!existingIds.has(item.id)) {
          throw new AppError(400, 'Danh sách phân loại có mã định danh không khớp với sản phẩm')
        }
      }
      const byId = new Map(payload.variants.map((v) => [v.id, v]))
      for (const variant of target.variants) {
        const incoming = byId.get(String(variant._id))
        if (!incoming) continue

        const beforeStock = Math.max(0, Number(variant.stock) || 0)
        const afterStock = incoming.stock
        const delta = afterStock - beforeStock

        if (typeof incoming.avgCost === 'number') {
          variant.avgCost = incoming.avgCost
        }

        if (delta !== 0) {
          if (!reason) {
            throw new AppError(400, 'Vui lòng nhập lý do điều chỉnh kiểm kê tồn kho')
          }
          variant.stock = afterStock
          changedCount += 1
          movements.push({
            productId: target._id,
            productName: target.name,
            variantId: variant._id,
            variantName: variant.name,
            type: 'audit_adjust',
            delta,
            beforeStock,
            afterStock,
            unitCost: Math.max(0, Number(variant.avgCost) || 0),
            refType: 'manual',
            refId: target._id,
            refCode: '',
            reason,
            actorName: actorLabel,
          })
        }
      }
    } else {
      if (typeof payload.stock !== 'number') {
        throw new AppError(400, 'Vui lòng nhập số tồn kho hợp lệ')
      }
      const beforeStock = Math.max(0, Number(target.stock) || 0)
      const afterStock = payload.stock
      const delta = afterStock - beforeStock

      if (typeof payload.avgCost === 'number') {
        target.avgCost = payload.avgCost
      }

      if (delta !== 0) {
        if (!reason) {
          throw new AppError(400, 'Vui lòng nhập lý do điều chỉnh kiểm kê tồn kho')
        }
        target.stock = afterStock
        changedCount += 1
        movements.push({
          productId: target._id,
          productName: target.name,
          variantId: null,
          variantName: '',
          type: 'audit_adjust',
          delta,
          beforeStock,
          afterStock,
          unitCost: Math.max(0, Number(target.avgCost) || 0),
          refType: 'manual',
          refId: target._id,
          refCode: '',
          reason,
          actorName: actorLabel,
        })
      }
    }

    await target.save({ session })
    if (movements.length > 0) {
      await StockMovement.create(movements, { session })
    }
    updatedProduct = target
  })

  return { product: updatedProduct, changedCount }
}
