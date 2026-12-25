import { Router } from 'express'
import {
  getPublicProductDetail,
  listPublicProducts,
  quotePublicProducts,
} from '../../controllers/user/products/productController.js'
import { quoteLimiter } from '../../middleware/rateLimit.js'

const router = Router()

router.get('/', listPublicProducts)
router.post('/quote', quoteLimiter, quotePublicProducts)
router.get('/:slug', getPublicProductDetail)

export default router
