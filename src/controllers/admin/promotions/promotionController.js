import { z } from 'zod'
import { PROMOTION_TYPES } from '../../../constants/promotion.js'
import * as promotionService from '../../../services/admin/promotions/index.js'
import { sendSuccess } from '../../../utils/formatter.js'
import { flag, optionalText, requiredText } from '../../../utils/zod.js'

const MAX_PROMOTION_PRODUCTS = 200

const promotionSchema = z.object({
  name: requiredText(120),
  description: optionalText(500),
  type: z.enum(PROMOTION_TYPES),
  value: z.number().int().min(1),
  startAt: requiredText(64),
  endAt: requiredText(64),
  isActive: flag(true),
  productIds: z.array(requiredText(64)).min(1).max(MAX_PROMOTION_PRODUCTS),
})

const previewSchema = z.object({
  type: z.enum(PROMOTION_TYPES),
  value: z.number().int().min(1),
  productIds: z.array(requiredText(64)).max(MAX_PROMOTION_PRODUCTS).default([]),
})

export async function listPromotions(req, res) {
  const { items, pagination } = await promotionService.listPromotions(req.query)
  return sendSuccess(res, { data: items, total: pagination.total, pagination })
}

export async function getPromotionDetail(req, res) {
  const data = await promotionService.getPromotionDetail(req.params.id)
  return sendSuccess(res, { data })
}

export async function createPromotion(req, res) {
  const payload = promotionSchema.parse(req.body)
  const created = await promotionService.createPromotion(payload)
  return sendSuccess(res, {
    status: 201,
    message: `Đã tạo chương trình "${created.name}"`,
    data: created,
  })
}

export async function updatePromotion(req, res) {
  const payload = promotionSchema.parse(req.body)
  const updated = await promotionService.updatePromotion(req.params.id, payload)
  return sendSuccess(res, {
    message: `Đã cập nhật chương trình "${updated.name}"`,
    data: updated,
  })
}

export async function togglePromotion(req, res) {
  const { data, message } = await promotionService.togglePromotion(req.params.id)
  return sendSuccess(res, { message, data })
}

export async function deletePromotion(req, res) {
  const deleted = await promotionService.deletePromotion(req.params.id)
  return sendSuccess(res, { message: `Đã xóa chương trình "${deleted.name}"` })
}

export async function previewPromotion(req, res) {
  const payload = previewSchema.parse(req.body)
  const data = await promotionService.previewPromotion(payload)
  return sendSuccess(res, { data })
}
