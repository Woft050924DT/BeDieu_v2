import mongoose from 'mongoose'
import { Order } from '../../../models/Order.js'
import { AppError } from '../../../utils/appError.js'
import { assertObjectId } from '../../../utils/dbHelper.js'
import { restoreOrderStock } from './orderStockHelper.js'

export async function confirmOrderReturnStock(id, actorLabel = 'Admin') {
  assertObjectId(id, 'Mã định danh đơn hàng không hợp lệ')

  let resultOrder
  let message = ''

  await mongoose.connection.transaction(async (session) => {
    const order = await Order.findById(id).session(session)
    if (!order) throw new AppError(404, 'Không tìm thấy đơn hàng')
    if (order.status !== 'cancelled') {
      throw new AppError(400, 'Chỉ có thể xác nhận hoàn kho cho đơn hàng đã hủy')
    }
    if (order.stockRestored) {
      throw new AppError(409, 'Đơn hàng này đã được hoàn tồn kho trước đó')
    }

    const { missingItems } = await restoreOrderStock(order, session, {
      type: 'order_return_stock',
      reason: 'Xác nhận nhận hàng hoàn về kho',
      actorName: actorLabel,
    })
    order.stockRestored = true
    const historyNote =
      missingItems.length > 0
        ? `Đã nhận hàng hoàn và cộng kho (không tìm thấy: ${missingItems.join(', ')})`
        : 'Đã nhận hàng hoàn và cộng lại tồn kho'

    order.statusHistory.push({
      status: 'cancelled',
      note: historyNote,
      changedBy: actorLabel,
      changedAt: new Date(),
    })

    await order.save({ session })
    resultOrder = order
    message =
      missingItems.length > 0
        ? `Đã cộng kho cho đơn #${order.code} (${missingItems.length} dòng không tìm thấy sản phẩm/phân loại)`
        : `Đã xác nhận nhận hàng hoàn và cộng kho cho đơn #${order.code}`
  })

  return { order: resultOrder, message }
}
