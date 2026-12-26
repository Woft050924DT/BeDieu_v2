import { Router } from 'express'
import {
  cancelProductionBatch,
  createProductionBatch,
  getProductionBatchDetail,
  listProductionBatches,
} from '../../controllers/admin/production/productionController.js'
import { requireAdmin, requireAuth } from '../../middleware/auth.js'

const router = Router()
router.use(requireAuth, requireAdmin)

router.get('/', listProductionBatches)
router.get('/:id', getProductionBatchDetail)
router.post('/', createProductionBatch)
router.patch('/:id/cancel', cancelProductionBatch)

export default router
