import { Router } from 'express'
import {
  createCategory,
  deleteCategory,
  listCategories,
  toggleCategoryStatus,
  updateCategory,
} from '../../controllers/admin/categories/categoryController.js'
import { requireAdmin, requireAuth } from '../../middleware/auth.js'

const router = Router()
router.use(requireAuth, requireAdmin)

router.get('/', listCategories)
router.post('/', createCategory)
router.put('/:id', updateCategory)
router.patch('/:id/status', toggleCategoryStatus)
router.delete('/:id', deleteCategory)

export default router
