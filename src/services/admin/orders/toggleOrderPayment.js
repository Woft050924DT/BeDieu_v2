import { Order } from '../../../models/Order.js'
import { AppError } from '../../../utils/appError.js'
import { assertObjectId } from '../../../utils/dbHelper.js'

export async function toggleOrderPayment(id, paymentStatus, actorLabel = 'Admin') {
  assertObjectId(id, 'Mã định danh đơn hàng không hợp lệ')
  const order = await Order.findById(id)
  if (!order) throw new AppError(404, 'Không tìm thấy đơn hàng')
  if (order.status === 'cancelled') {
    throw new AppError(400, 'Không thể xác nhận thanh toán cho đơn hàng đã hủy')
  }

  order.paymentStatus = paymentStatus || (order.paymentStatus === 'paid' ? 'unpaid' : 'paid')
  const note =
    order.paymentStatus === 'paid'
      ? 'Xác nhận đã thanh toán'
      : 'Chuyển trạng thái thanh toán về Chưa thu'

  order.statusHistory.push({
    status: order.status,
    note,
    changedBy: actorLabel,
    changedAt: new Date(),
  })

  await order.save()
  return {
    order,
    message:
      order.paymentStatus === 'paid'
        ? `Đã xác nhận thanh toán cho đơn #${order.code}`
        : `Đã chuyển đơn #${order.code} về Chưa thu`,
  }
}
