import { Router } from 'express'
import {
  createPublicOrder,
  listMyOrders,
  lookupOrder,
} from '../../controllers/user/orders/orderController.js'
import { optionalAuth, requireAuth } from '../../middleware/auth.js'
import {
  createOrderLimiter,
  orderLookupLimiter,
} from '../../middleware/rateLimit.js'

const router = Router()

router.post('/', createOrderLimiter, optionalAuth, createPublicOrder)
router.get('/lookup', orderLookupLimiter, lookupOrder)
router.get('/my', requireAuth, listMyOrders)

export default router
