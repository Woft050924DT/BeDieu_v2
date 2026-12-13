import { Router } from 'express'
import authRoutes from './authRoutes.js'

const router = Router()

router.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'BeDieu đang hoạt động' })
})

router.use('/auth', authRoutes)

export default router
