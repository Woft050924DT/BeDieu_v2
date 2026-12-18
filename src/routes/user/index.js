import { Router } from 'express'
import categoryRoutes from './categoryRoutes.js'
import orderRoutes from './orderRoutes.js'
import productRoutes from './productRoutes.js'

const router = Router()

router.use('/categories', categoryRoutes)
router.use('/products', productRoutes)
router.use('/orders', orderRoutes)

export default router
