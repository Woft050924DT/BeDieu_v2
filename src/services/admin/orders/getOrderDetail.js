import { Order } from '../../../models/Order.js'
import { AppError } from '../../../utils/appError.js'
import { assertObjectId } from '../../../utils/dbHelper.js'

export async function getOrderDetail(id) {
  assertObjectId(id, 'Mã định danh đơn hàng không hợp lệ')
  const order = await Order.findById(id).lean()
  if (!order) throw new AppError(404, 'Không tìm thấy đơn hàng')
  return order
}
