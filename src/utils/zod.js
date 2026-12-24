import { z } from 'zod'
import { MAX_ORDER_ITEM_QUANTITY, MAX_ORDER_ITEMS } from '../constants/order.js'

const text = (max) => z.string().trim().max(max)
const VN_PHONE_REGEX = /^0[35789]\d{8}$/

export function normalizePhone(raw) {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[\s.-]+/g, '')
  if (cleaned.startsWith('+84')) return `0${cleaned.slice(3)}`
  if (cleaned.startsWith('84') && cleaned.length === 11) {
    return `0${cleaned.slice(2)}`
  }
  return cleaned
}

export const vnPhone = () =>
  z
    .string()
    .transform((val) => normalizePhone(val))
    .refine((val) => VN_PHONE_REGEX.test(val), {
      message: 'Số điện thoại không hợp lệ (gồm 10 chữ số, bắt đầu bằng 03, 05, 07, 08 hoặc 09)',
    })

export const requiredText = (max) => text(max).min(1)
export const optionalText = (max, defaultValue = '') => text(max).default(defaultValue)
export const nullableId = () => z.string().trim().nullable().default(null)
export const flag = (value) => z.boolean().default(value)
export const nonNegativeInt = (defaultValue) =>
  defaultValue === undefined
    ? z.number().int().min(0)
    : z.number().int().min(0).default(defaultValue)

export const orderItems = () =>
  z
    .array(
      z.object({
        productId: requiredText(64),
        variantId: z.string().trim().nullable().optional(),
        quantity: z.number().int().min(1).max(MAX_ORDER_ITEM_QUANTITY),
      }),
    )
    .min(1)
    .max(MAX_ORDER_ITEMS)
