import mongoose from 'mongoose'
import { Product } from '../../../models/Product.js'
import { isValidObjectId } from '../../../utils/dbHelper.js'
import { calcSalePrice } from '../../../utils/promotionHelper.js'

export async function previewPromotion({ type, value, productIds }) {
  const validIds = [...new Set(productIds.map(String).filter(isValidObjectId))]
  if (!validIds.length) return []

  const products = await Product.find({ _id: mongoose.trusted({ $in: validIds }) })
    .select('_id name price variants')
    .lean()

  return products.map((product) => {
    if (product.variants?.length) {
      return {
        productId: product._id,
        name: product.name,
        variants: product.variants.map((v) => ({
          variantId: v._id,
          name: v.name,
          originalPrice: v.price,
          salePrice: calcSalePrice(v.price, { type, value }),
        })),
      }
    }
    return {
      productId: product._id,
      name: product.name,
      originalPrice: product.price,
      salePrice: calcSalePrice(product.price, { type, value }),
    }
  })
}
