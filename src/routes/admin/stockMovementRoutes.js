import { Router } from 'express'
import { listStockMovements } from '../../controllers/admin/stockMovements/stockMovementController.js'
import { requireAdmin, requireAuth } from '../../middleware/auth.js'

const router = Router()
router.use(requireAuth, requireAdmin)

router.get('/', listStockMovements)

export default router
