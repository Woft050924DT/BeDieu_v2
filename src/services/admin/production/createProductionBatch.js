import mongoose from 'mongoose'
import { DEFAULT_PRODUCER_NAME } from '../../../constants/inventory.js'
import { Product } from '../../../models/Product.js'
import { ProductionBatch } from '../../../models/ProductionBatch.js'
import { StockMovement } from '../../../models/StockMovement.js'
import { AppError } from '../../../utils/appError.js'
import { computeLineCost, computeWeightedAverageCost } from '../../../utils/costHelper.js'
import { isValidObjectId } from '../../../utils/dbHelper.js'

const VN_OFFSET_MS = 7 * 60 * 60 * 1000

function getVnDateStamp(date = new Date()) {
  const shifted = new Date(date.getTime() + VN_OFFSET_MS)
  const yy = String(shifted.getUTCFullYear()).slice(-2)
  const mm = String(shifted.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(shifted.getUTCDate()).padStart(2, '0')
  return `${yy}${mm}${dd}`
}

function assertNotFutureDate(date) {
  const shiftedNow = new Date(Date.now() + VN_OFFSET_MS)
  const endOfTodayVnUtc = new Date(
    Date.UTC(shiftedNow.getUTCFullYear(), shiftedNow.getUTCMonth(), shiftedNow.getUTCDate() + 1) -
      VN_OFFSET_MS,
  )
  if (date.getTime() >= endOfTodayVnUtc.getTime()) {
    throw new AppError(400, 'Ngày hoàn thành không được lớn hơn ngày hôm nay')
  }
}

async function generateBatchCode(producedAt, session) {
  const prefix = `LSX-${getVnDateStamp(producedAt)}-`
  const latest = await ProductionBatch.findOne({
    code: mongoose.trusted({ $regex: `^${prefix}` }),
  })
    .sort({ code: -1 })
    .select('code')
    .session(session)
    .lean()

  const lastSeq = latest ? Number(latest.code.slice(prefix.length)) || 0 : 0
  return `${prefix}${String(lastSeq + 1).padStart(2, '0')}`
}

export async function createProductionBatch(payload, actorLabel = 'Admin') {
  const producedAt = payload.producedAt ? new Date(payload.producedAt) : new Date()
  if (Number.isNaN(producedAt.getTime())) {
    throw new AppError(400, 'Ngày hoàn thành không hợp lệ')
  }
  assertNotFutureDate(producedAt)

  const producerType = payload.producerType || 'in_house'
  const producerName =
    String(payload.producerName || '').trim() ||
    (producerType === 'in_house' ? DEFAULT_PRODUCER_NAME : '')

  if (producerType === 'outsourced' && !producerName) {
    throw new AppError(400, 'Vui lòng nhập tên thợ hoặc xưởng gia công')
  }

  // Chặn chọn trùng cùng (productId, variantId) trong 1 lô và sắp xếp cố định để tránh WriteConflict chéo
  const seenKeys = new Set()
  for (const item of payload.items) {
    if (!isValidObjectId(item.productId)) {
      throw new AppError(400, 'Mã sản phẩm trong lô không hợp lệ')
    }
    if (item.variantId && !isValidObjectId(item.variantId)) {
      throw new AppError(400, 'Mã phân loại sản phẩm không hợp lệ')
    }
    const key = `${item.productId}:${item.variantId || ''}`
    if (seenKeys.has(key)) {
      throw new AppError(400, 'Không thể chọn trùng cùng một sản phẩm/phân loại trong cùng 1 lô')
    }
    seenKeys.add(key)
  }

  const sortedItems = [...payload.items].sort((a, b) =>
    `${a.productId}:${a.variantId || ''}`.localeCompare(`${b.productId}:${b.variantId || ''}`),
  )

  let createdBatch

  await mongoose.connection.transaction(async (session) => {
    const batchId = new mongoose.Types.ObjectId()
    const code = await generateBatchCode(producedAt, session)
    const batchItems = []
    const movements = []

    for (const rawItem of sortedItems) {
      const product = await Product.findById(rawItem.productId).session(session)
      if (!product) {
        throw new AppError(404, 'Một sản phẩm trong lô không còn tồn tại')
      }

      const costInfo = computeLineCost(rawItem)
      let variant = null

      if (product.variants.length > 0) {
        variant = rawItem.variantId ? product.variants.id(rawItem.variantId) : null
        if (!variant) {
          throw new AppError(400, `Vui lòng chọn phân loại hợp lệ cho "${product.name}"`)
        }
      } else if (rawItem.variantId) {
        throw new AppError(400, `Sản phẩm "${product.name}" không có phân loại`)
      }

      const prevStock = variant
        ? Math.max(0, Number(variant.stock) || 0)
        : Math.max(0, Number(product.stock) || 0)
      const prevAvgCost = variant
        ? Math.max(0, Number(variant.avgCost) || 0)
        : Math.max(0, Number(product.avgCost) || 0)
      const nextStock = prevStock + rawItem.quantity
      const nextAvgCost = computeWeightedAverageCost({
        oldStock: prevStock,
        oldAvgCost: prevAvgCost,
        addedQty: rawItem.quantity,
        addedUnitCost: costInfo.unitCost,
      })

      if (variant) {
        variant.stock = nextStock
        variant.avgCost = nextAvgCost
      } else {
        product.stock = nextStock
        product.avgCost = nextAvgCost
      }
      await product.save({ session })

      const image = variant
        ? product.images[variant.imageIndex]?.src || product.images[0]?.src || ''
        : product.images[0]?.src || ''

      batchItems.push({
        productId: product._id,
        productName: product.name,
        variantId: variant ? variant._id : null,
        variantName: variant ? variant.name : '',
        image,
        quantity: rawItem.quantity,
        ...costInfo,
        prevStock,
        prevAvgCost,
      })

      movements.push({
        productId: product._id,
        productName: product.name,
        variantId: variant ? variant._id : null,
        variantName: variant ? variant.name : '',
        type: 'production',
        delta: rawItem.quantity,
        beforeStock: prevStock,
        afterStock: nextStock,
        unitCost: costInfo.unitCost,
        refType: 'production',
        refId: batchId,
        refCode: code,
        reason: payload.note || `Nhập lô sản xuất ${code} (${producerName})`,
        actorName: actorLabel,
      })
    }

    const totalQuantity = batchItems.reduce((sum, it) => sum + it.quantity, 0)
    const totalMaterialCost = batchItems.reduce((sum, it) => sum + it.materialCost, 0)
    const totalLaborCost = batchItems.reduce((sum, it) => sum + it.laborCost, 0)
    const totalOtherCost = batchItems.reduce((sum, it) => sum + it.otherCost, 0)
    const totalCost = batchItems.reduce((sum, it) => sum + it.lineTotalCost, 0)

    const [batch] = await ProductionBatch.create(
      [
        {
          _id: batchId,
          code,
          producedAt,
          producerType,
          producerName,
          note: payload.note || '',
          items: batchItems,
          totalQuantity,
          totalMaterialCost,
          totalLaborCost,
          totalOtherCost,
          totalCost,
          status: 'completed',
          createdBy: actorLabel,
        },
      ],
      { session },
    )

    await StockMovement.create(movements, { session })
    createdBatch = batch
  })

  return createdBatch
}
