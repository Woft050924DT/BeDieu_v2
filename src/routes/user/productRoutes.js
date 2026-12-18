import { Router } from 'express'
import {
  getPublicProductDetail,
  listPublicProducts,
} from '../../controllers/user/products/productController.js'

const router = Router()
router.get('/', listPublicProducts)
router.get('/:slug', getPublicProductDetail)

export default router
