import { Router } from 'express'
import { getCustomerOrders, listCustomers } from '../../controllers/admin/customers/customerController.js'
import { requireAuth, requireStaffOrAdmin } from '../../middleware/auth.js'

const router = Router()
router.use(requireAuth, requireStaffOrAdmin)

router.get('/', listCustomers)
router.get('/:phone/orders', getCustomerOrders)

export default router
