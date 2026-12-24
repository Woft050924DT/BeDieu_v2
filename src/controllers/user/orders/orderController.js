import { z } from 'zod'
import { PAYMENT_METHODS } from '../../../constants/order.js'
import * as userOrderService from '../../../services/user/orders/index.js'
import { sendSuccess } from '../../../utils/formatter.js'
import { optionalText, requiredText, vnPhone } from '../../../utils/zod.js'

// Không nhận shippingFee, paymentStatus hay status từ phía khách hàng
const publicOrderSchema = z.object({
  customerName: requiredText(120),
  phone: vnPhone(),
  address: requiredText(300),
  note: optionalText(500),
  paymentMethod: z.enum(PAYMENT_METHODS).default('cod'),
  items: z
    .array(
      z.object({
        productId: requiredText(64),
        variantId: z.string().trim().nullable().optional(),
        quantity: z.number().int().min(1).max(100),
      }),
    )
    .min(1)
    .max(50),
})
export async function createPublicOrder(req, res) {
  const payload = publicOrderSchema.parse(req.body)
  const created = await userOrderService.createPublicOrder(payload, req.user?.id || null)
  return sendSuccess(res, {
    status: 201,
    message: `Đặt hàng thành công! Mã đơn của bạn là #${created.code}`,
    data: created,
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
