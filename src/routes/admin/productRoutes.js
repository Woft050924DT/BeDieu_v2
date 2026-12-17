import { Router } from 'express'
import {
  createProduct,
  deleteProduct,
  getProductDetail,
  listProducts,
  toggleProductStatus,
  updateProduct,
  updateProductStockQuick,
} from '../../controllers/admin/products/productController.js'
import { requireAdmin, requireAuth } from '../../middleware/auth.js'

const router = Router()
router.use(requireAuth, requireAdmin)

router.get('/', listProducts)
router.get('/:id', getProductDetail)
router.post('/', createProduct)
router.put('/:id', updateProduct)
router.patch('/:id/stock', updateProductStockQuick)
router.patch('/:id/status', toggleProductStatus)
router.delete('/:id', deleteProduct)

export default router
