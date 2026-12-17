import { Router } from 'express'
import adminRoutes from './admin/index.js'
import authRoutes from './authRoutes.js'

const router = Router()

router.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'BeDieu đang hoạt động' })
})

router.use('/auth', authRoutes)
router.use('/admin', adminRoutes)

export default router
