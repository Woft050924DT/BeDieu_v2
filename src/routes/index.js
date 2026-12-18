import { Router } from 'express'
import adminRoutes from './admin/index.js'
import authRoutes from './authRoutes.js'
import userRoutes from './user/index.js'

const router = Router()

router.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'BeDieu đang hoạt động' })
})

router.use('/auth', authRoutes)
router.use('/admin', adminRoutes)
router.use('/', userRoutes)

export default router
