import { z } from 'zod'
import { PAYMENT_METHODS, PAYMENT_STATUSES } from '../../../constants/order.js'
import * as orderService from '../../../services/admin/orders/index.js'
import { stripOrderCostFields } from '../../../utils/costHelper.js'
import { sendSuccess } from '../../../utils/formatter.js'
import { nonNegativeInt, optionalText, orderItems, requiredText, vnPhone } from '../../../utils/zod.js'

const createOrderSchema = z.object({
  customerName: requiredText(120),
  phone: vnPhone(),
  address: requiredText(300),
  note: optionalText(500),
  paymentMethod: z.enum(PAYMENT_METHODS).default('cod'),
  paymentStatus: z.enum(PAYMENT_STATUSES).default('unpaid'),
  shippingFee: nonNegativeInt().optional(),
  items: orderItems(),
})

const updateStatusSchema = z.object({
  status: z.enum(['confirmed', 'shipping', 'completed', 'cancelled']),
  note: optionalText(500),
})

const togglePaymentSchema = z.object({
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
})

const formatOrderForRole = (order, isAdmin) => (isAdmin ? order : stripOrderCostFields(order))

export async function listOrders(req, res) {
  const isAdmin = req.user?.role === 'admin'
  const { items, pagination } = await orderService.listOrders(req.query)
  const safeItems = isAdmin ? items : items.map(stripOrderCostFields)
  return sendSuccess(res, { data: safeItems, total: pagination.total, pagination })
}

export async function getOrdersSummary(req, res) {
  const isAdmin = req.user?.role === 'admin'
  const summary = await orderService.getOrdersSummary({ includeCost: isAdmin })
  return sendSuccess(res, { data: summary })
}

export async function getOrdersRevenue(req, res) {
  const isAdmin = req.user?.role === 'admin'
  const revenue = await orderService.getOrdersRevenue(req.query.range, { includeCost: isAdmin })
  return sendSuccess(res, { data: revenue })
}

export async function getOrderDetail(req, res) {
  const isAdmin = req.user?.role === 'admin'
  const order = await orderService.getOrderDetail(req.params.id)
  return sendSuccess(res, { data: formatOrderForRole(order, isAdmin) })
}

export async function createOrder(req, res) {
  const isAdmin = req.user?.role === 'admin'
  const payload = createOrderSchema.parse(req.body)
  const actor = req.user?.role === 'staff' ? 'Nhân viên' : 'Admin'
  const created = await orderService.createOrder(payload, actor)
  return sendSuccess(res, {
    status: 201,
    message: `Đã tạo đơn hàng #${created.code}`,
    data: formatOrderForRole(created, isAdmin),
  })
}

export async function updateOrderStatus(req, res) {
  const isAdmin = req.user?.role === 'admin'
  const payload = updateStatusSchema.parse(req.body)
  const actor = req.user?.role === 'staff' ? 'Nhân viên' : 'Admin'
  const { order, message } = await orderService.updateOrderStatus(req.params.id, payload, actor)
  return sendSuccess(res, { message, data: formatOrderForRole(order, isAdmin) })
}

export async function toggleOrderPayment(req, res) {
  const isAdmin = req.user?.role === 'admin'
  const { paymentStatus } = togglePaymentSchema.parse(req.body || {})
  const actor = req.user?.role === 'staff' ? 'Nhân viên' : 'Admin'
  const { order, message } = await orderService.toggleOrderPayment(
    req.params.id,
    paymentStatus,
    actor,
  )
  return sendSuccess(res, { message, data: formatOrderForRole(order, isAdmin) })
}

export async function confirmOrderReturnStock(req, res) {
  const isAdmin = req.user?.role === 'admin'
  const actor = req.user?.role === 'staff' ? 'Nhân viên' : 'Admin'
  const { order, message } = await orderService.confirmOrderReturnStock(req.params.id, actor)
  return sendSuccess(res, { message, data: formatOrderForRole(order, isAdmin) })
}
