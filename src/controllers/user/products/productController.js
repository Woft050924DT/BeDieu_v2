import * as productService from '../../../services/user/products/index.js'
import { sendSuccess } from '../../../utils/formatter.js'

export async function listPublicProducts(req, res) {
  const { items, pagination } = await productService.listPublicProducts(req.query)
  return sendSuccess(res, { data: items, total: pagination.total, pagination })
}

export async function getPublicProductDetail(req, res) {
  const data = await productService.getPublicProductBySlug(req.params.slug)
  return sendSuccess(res, { data })
}
