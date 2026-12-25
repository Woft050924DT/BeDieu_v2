import { Router } from 'express'
import {
  confirmOrderReturnStock,
  createOrder,
  getOrderDetail,
  getOrdersRevenue,
  getOrdersSummary,
  listOrders,
  toggleOrderPayment,
  updateOrderStatus,
} from '../../controllers/admin/orders/orderController.js'
import { requireAuth, requireStaffOrAdmin } from '../../middleware/auth.js'

const router = Router()
router.use(requireAuth, requireStaffOrAdmin)

router.get('/', listOrders)
router.get('/summary', getOrdersSummary)
router.get('/revenue', getOrdersRevenue)
router.get('/:id', getOrderDetail)
router.post('/', createOrder)
router.patch('/:id/status', updateOrderStatus)
router.patch('/:id/payment', toggleOrderPayment)
router.patch('/:id/restore-stock', confirmOrderReturnStock)

export default router
