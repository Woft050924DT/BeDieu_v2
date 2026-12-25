import { DEFAULT_SHIPPING_FEE, FREE_SHIPPING_THRESHOLD } from '../../../constants/order.js'
import { loadActiveCategoryIdSet, prepareOrderEntries } from '../../admin/orders/orderHelper.js'

export async function quotePublicProducts(rawItems) {
  const activeCategoryIds = await loadActiveCategoryIdSet()
  const entries = await prepareOrderEntries(rawItems, null, {
    requireActiveCategory: true,
    activeCategoryIds,
  })

  const items = entries.map((e) => ({
    productId: e.snapshot.productId,
    variantId: e.snapshot.variantId,
    originalPrice: e.snapshot.originalPrice,
    price: e.snapshot.price,
    quantity: e.snapshot.quantity,
    stock: e.stock,
    promotionId: e.snapshot.promotionId,
    promotionName: e.snapshot.promotionName,
  }))

  const originalSubtotal = items.reduce((sum, it) => sum + it.originalPrice * it.quantity, 0)
  const payableSubtotal = items.reduce((sum, it) => sum + it.price * it.quantity, 0)
  const discountTotal = originalSubtotal - payableSubtotal
  const shippingFee = payableSubtotal >= FREE_SHIPPING_THRESHOLD ? 0 : DEFAULT_SHIPPING_FEE

  return {
    items,
    subtotal: originalSubtotal,
    payableSubtotal,
    discountTotal,
    shippingFee,
    total: payableSubtotal + shippingFee,
  }
}
