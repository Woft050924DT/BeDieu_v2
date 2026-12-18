import { Router } from 'express'
import {
  createPublicOrder,
  listMyOrders,
  lookupOrder,
} from '../../controllers/user/orders/orderController.js'
import { optionalAuth, requireAuth } from '../../middleware/auth.js'

const router = Router()

router.post('/', optionalAuth, createPublicOrder)
router.get('/lookup', lookupOrder)
router.get('/my', requireAuth, listMyOrders)

export default router
