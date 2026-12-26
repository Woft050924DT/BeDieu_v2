import { stripOrderCostFields } from '../../../utils/costHelper.js'

// Loại bỏ các trường nội bộ & giá vốn trước khi trả đơn hàng cho khách hàng công khai
export function toPublicOrder(order) {
  if (!order) return order
  const obj = stripOrderCostFields(order)
  delete obj.idempotencyKey
  delete obj.payloadHash
  delete obj.stockRestored
  delete obj.userId
  return obj
}
