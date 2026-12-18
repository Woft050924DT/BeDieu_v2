import { Router } from 'express'
import { listPublicCategories } from '../../controllers/user/categories/categoryController.js'

const router = Router()
router.get('/', listPublicCategories)

export default router
