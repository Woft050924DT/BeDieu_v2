import { Router } from 'express'
import {
  getPublicProductDetail,
  listPublicProducts,
  quotePublicProducts,
} from '../../controllers/user/products/productController.js'

const router = Router()

router.get('/', listPublicProducts)
router.post('/quote', quotePublicProducts)
router.get('/:slug', getPublicProductDetail)

export default router
