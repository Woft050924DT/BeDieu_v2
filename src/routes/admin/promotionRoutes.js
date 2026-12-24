import { Router } from 'express'
import {
  createPromotion,
  deletePromotion,
  getPromotionDetail,
  listPromotions,
  previewPromotion,
  togglePromotion,
  updatePromotion,
} from '../../controllers/admin/promotions/promotionController.js'
import { requireAdmin, requireAuth } from '../../middleware/auth.js'

const router = Router()

router.use(requireAuth, requireAdmin)

router.get('/', listPromotions)
router.post('/preview', previewPromotion)
router.get('/:id', getPromotionDetail)
router.post('/', createPromotion)
router.put('/:id', updatePromotion)
router.patch('/:id/toggle', togglePromotion)
router.delete('/:id', deletePromotion)

export default router
