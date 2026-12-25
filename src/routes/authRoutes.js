import { Router } from 'express'
import { login, logout, refresh, register } from '../controllers/auth.js'
import { loginLimiter, refreshLimiter, registerLimiter } from '../middleware/rateLimit.js'

const router = Router()

router.post('/login', loginLimiter, login)
router.post('/register', registerLimiter, register)
router.post('/refresh', refreshLimiter, refresh)
router.post('/logout', logout)

export default router
