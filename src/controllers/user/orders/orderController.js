import { z } from 'zod'
import { PAYMENT_METHODS } from '../../../constants/order.js'
import * as userOrderService from '../../../services/user/orders/index.js'
import { AppError } from '../../../utils/appError.js'
import { sendSuccess } from '../../../utils/formatter.js'
import { nonNegativeInt, optionalText, orderItems, requiredText, vnPhone } from '../../../utils/zod.js'

const IDEMPOTENCY_KEY_REGEX = /^[a-zA-Z0-9_-]{16,128}$/

// Không nhận shippingFee, paymentStatus hay status từ phía khách hàng
const publicOrderSchema = z.object({
  customerName: requiredText(120),
  phone: vnPhone(),
  address: requiredText(300),
  note: optionalText(500),
  paymentMethod: z.enum(PAYMENT_METHODS).default('cod'),
  expectedSubtotal: nonNegativeInt().optional(),
  items: orderItems(),
})

function parseIdempotencyKey(req) {
  const raw = req.get('idempotency-key')
  if (!raw) return undefined
  const key = raw.trim()
  if (!IDEMPOTENCY_KEY_REGEX.test(key)) {
    throw new AppError(400, 'Khóa chống trùng lặp đơn hàng không hợp lệ')
  }
  return key
}

export async function createPublicOrder(req, res) {
  const payload = publicOrderSchema.parse(req.body)
  const idempotencyKey = parseIdempotencyKey(req)
  const { order, replayed } = await userOrderService.createPublicOrder(
    payload,
    req.user?.id || null,
    idempotencyKey,
  )
  return sendSuccess(res, {
    status: replayed ? 200 : 201,
    message: `Đặt hàng thành công! Mã đơn của bạn là #${order.code}`,
    data: order,
  })
}

export async function lookupOrder(req, res) {
  const order = await userOrderService.lookupOrder(req.query)
  return sendSuccess(res, { data: order })
}

export async function listMyOrders(req, res) {
  const items = await userOrderService.listMyOrders(req.user.id)
  return sendSuccess(res, { data: items, total: items.length })
}
