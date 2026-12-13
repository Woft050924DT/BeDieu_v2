import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { login, logout, refresh, register } from '../controllers/auth.js'

const router = Router()

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau.' },
})

router.post('/login', loginLimiter, login)
router.post('/register', register)
router.post('/refresh', refresh)
router.post('/logout', logout)

export default router
