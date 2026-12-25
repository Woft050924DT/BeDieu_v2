// Loại bỏ các trường nội bộ trước khi trả đơn hàng cho khách hàng công khai
export function toPublicOrder(order) {
  if (!order) return order
  const obj = typeof order.toObject === 'function' ? order.toObject() : { ...order }
  delete obj.idempotencyKey
  delete obj.payloadHash
  delete obj.stockRestored
  delete obj.userId
  return obj
}
