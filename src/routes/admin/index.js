import { Router } from 'express'
import categoryRoutes from './categoryRoutes.js'
import customerRoutes from './customerRoutes.js'
import orderRoutes from './orderRoutes.js'
import productRoutes from './productRoutes.js'
import promotionRoutes from './promotionRoutes.js'

const router = Router()

router.use('/categories', categoryRoutes)
router.use('/products', productRoutes)
router.use('/promotions', promotionRoutes)
router.use('/orders', orderRoutes)
router.use('/customers', customerRoutes)

export default router
