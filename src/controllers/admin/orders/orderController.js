import { z } from 'zod'
import { PAYMENT_METHODS, PAYMENT_STATUSES } from '../../../constants/order.js'
import * as orderService from '../../../services/admin/orders/index.js'
import { sendSuccess } from '../../../utils/formatter.js'
import { nonNegativeInt, optionalText, requiredText, vnPhone } from '../../../utils/zod.js'

const createOrderSchema = z.object({
  customerName: requiredText(120),
  phone: vnPhone(),
  address: requiredText(300),
  note: optionalText(500),
  paymentMethod: z.enum(PAYMENT_METHODS).default('cod'),
  paymentStatus: z.enum(PAYMENT_STATUSES).default('unpaid'),
  shippingFee: nonNegativeInt().optional(),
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

const updateStatusSchema = z.object({
  status: z.enum(['confirmed', 'shipping', 'completed', 'cancelled']),
  note: optionalText(500),
})

const togglePaymentSchema = z.object({
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
})

export async function listOrders(req, res) {
  const { items, pagination } = await orderService.listOrders(req.query)
  return sendSuccess(res, { data: items, total: pagination.total, pagination })
}

export async function getOrdersSummary(req, res) {
  const summary = await orderService.getOrdersSummary()
  return sendSuccess(res, { data: summary })
}

export async function getOrderDetail(req, res) {
  const order = await orderService.getOrderDetail(req.params.id)
  return sendSuccess(res, { data: order })
}

export async function createOrder(req, res) {
  const payload = createOrderSchema.parse(req.body)
  const actor = req.user?.role === 'staff' ? 'Nhân viên' : 'Admin'
  const created = await orderService.createOrder(payload, actor)
  return sendSuccess(res, {
    status: 201,
    message: `Đã tạo đơn hàng #${created.code}`,
    data: created,
  })
}

export async function updateOrderStatus(req, res) {
  const payload = updateStatusSchema.parse(req.body)
  const actor = req.user?.role === 'staff' ? 'Nhân viên' : 'Admin'
  const { order, message } = await orderService.updateOrderStatus(req.params.id, payload, actor)
  return sendSuccess(res, { message, data: order })
}

export async function toggleOrderPayment(req, res) {
  const { paymentStatus } = togglePaymentSchema.parse(req.body || {})
  const actor = req.user?.role === 'staff' ? 'Nhân viên' : 'Admin'
  const { order, message } = await orderService.toggleOrderPayment(req.params.id, paymentStatus, actor)
  return sendSuccess(res, { message, data: order })
}

export async function confirmOrderReturnStock(req, res) {
  const actor = req.user?.role === 'staff' ? 'Nhân viên' : 'Admin'
  const { order, message } = await orderService.confirmOrderReturnStock(req.params.id, actor)
  return sendSuccess(res, { message, data: order })
}
