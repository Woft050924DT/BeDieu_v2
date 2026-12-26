import { z } from 'zod'
import {
  MAX_BATCH_ITEM_QUANTITY,
  MAX_BATCH_ITEMS,
  PRODUCER_TYPES,
} from '../../../constants/inventory.js'
import * as productionService from '../../../services/admin/production/index.js'
import { sendSuccess } from '../../../utils/formatter.js'
import { nonNegativeInt, optionalText, requiredText } from '../../../utils/zod.js'

const batchItemSchema = z.object({
  productId: requiredText(64),
  variantId: z.string().trim().nullable().optional(),
  quantity: z.number().int().min(1).max(MAX_BATCH_ITEM_QUANTITY),
  materialCost: nonNegativeInt(0),
  laborCost: nonNegativeInt(0),
  otherCost: nonNegativeInt(0),
})

const createBatchSchema = z.object({
  producedAt: z.string().trim().optional(),
  producerType: z.enum(PRODUCER_TYPES).default('in_house'),
  producerName: optionalText(120),
  note: optionalText(500),
  items: z.array(batchItemSchema).min(1).max(MAX_BATCH_ITEMS),
})

const cancelBatchSchema = z.object({
  reason: requiredText(500),
})

export async function listProductionBatches(req, res) {
  const { items, pagination } = await productionService.listProductionBatches(req.query)
  return sendSuccess(res, { data: items, total: pagination.total, pagination })
}

export async function getProductionBatchDetail(req, res) {
  const batch = await productionService.getProductionBatchDetail(req.params.id)
  return sendSuccess(res, { data: batch })
}

export async function createProductionBatch(req, res) {
  const payload = createBatchSchema.parse(req.body)
  const actor = req.user?.name || 'Admin'
  const created = await productionService.createProductionBatch(payload, actor)
  return sendSuccess(res, {
    status: 201,
    message: `Đã nhập kho lô sản xuất ${created.code} (${created.totalQuantity} sản phẩm)`,
    data: created,
  })
}

export async function cancelProductionBatch(req, res) {
  const { reason } = cancelBatchSchema.parse(req.body)
  const actor = req.user?.name || 'Admin'
  const updated = await productionService.cancelProductionBatch(req.params.id, reason, actor)
  return sendSuccess(res, {
    message: `Đã hủy lô sản xuất ${updated.code} và trừ lại tồn kho`,
    data: updated,
  })
}
