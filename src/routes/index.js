import { Router } from 'express'
import adminCategoryRoutes from './adminCategoryRoutes.js'
import adminProductRoutes from './adminProductRoutes.js'
import authRoutes from './authRoutes.js'

const router = Router()

router.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'BeDieu đang hoạt động' })
})

router.use('/auth', authRoutes)
router.use('/admin/categories', adminCategoryRoutes)
router.use('/admin/products', adminProductRoutes)

export default router
