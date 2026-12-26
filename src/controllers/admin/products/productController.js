import { z } from 'zod'
import * as productService from '../../../services/admin/products/index.js'
import { sendSuccess } from '../../../utils/formatter.js'
import { flag, nonNegativeInt, optionalText, requiredText } from '../../../utils/zod.js'

const MAX_PRODUCT_IMAGES = 5

const variantSchema = z.object({
  id: z.string().optional(),
  name: requiredText(100),
  imageIndex: nonNegativeInt(0),
  price: nonNegativeInt(),
  stock: nonNegativeInt(),
})

const SAFE_IMAGE_SRC_REGEX = /^(\/|https?:\/\/|data:image\/(jpeg|jpg|png|webp);base64,)/i

const imageSchema = z.object({
  src: z
    .string()
    .trim()
    .min(1)
    .refine((val) => SAFE_IMAGE_SRC_REGEX.test(val), {
      message: 'Định dạng đường dẫn hình ảnh không hợp lệ',
    }),
  alt: optionalText(200),
})

const productSchema = z.object({
  name: requiredText(200),
  categoryId: requiredText(64),
  hasVariants: flag(false),
  price: nonNegativeInt(0),
  stock: nonNegativeInt(0),
  variants: z.array(variantSchema).default([]),
  images: z.array(imageSchema).max(MAX_PRODUCT_IMAGES).default([]),
  badge: optionalText(30),
  status: z.enum(['active', 'hidden']).default('active'),
  description: optionalText(5000),
  material: optionalText(120),
  origin: optionalText(120, 'Điếu Cày Trung Vân'),
})

const quickStockSchema = z.object({
  stock: nonNegativeInt().optional(),
  avgCost: nonNegativeInt().optional(),
  reason: optionalText(500),
  variants: z
    .array(
      z.object({
        id: requiredText(64),
        stock: nonNegativeInt(),
        avgCost: nonNegativeInt().optional(),
      }),
    )
    .optional(),
})

const toggleStatusSchema = z.object({
  status: z.enum(['active', 'hidden']).optional(),
})

export async function listProducts(req, res) {
  const { items, pagination } = await productService.listProducts(req.query)
  return sendSuccess(res, { data: items, total: pagination.total, pagination })
}

export async function getProductDetail(req, res) {
  const product = await productService.getProductDetail(req.params.id)
  return sendSuccess(res, { data: product })
}

export async function createProduct(req, res) {
  const payload = productSchema.parse(req.body)
  const actor = req.user?.name || 'Admin'
  const created = await productService.createProduct(payload, actor)
  return sendSuccess(res, {
    status: 201,
    message: `Đã thêm sản phẩm "${created.name}"`,
    data: created,
  })
}

export async function updateProduct(req, res) {
  const payload = productSchema.parse(req.body)
  const updated = await productService.updateProduct(req.params.id, payload)
  return sendSuccess(res, {
    message: `Đã cập nhật sản phẩm "${updated.name}"`,
    data: updated,
  })
}

export async function updateProductStockQuick(req, res) {
  const payload = quickStockSchema.parse(req.body)
  const actor = req.user?.name || 'Admin'
  const { product: updated, changedCount } = await productService.updateProductStockQuick(
    req.params.id,
    payload,
    actor,
  )
  return sendSuccess(res, {
    message:
      changedCount > 0
        ? `Đã điều chỉnh kiểm kê tồn kho cho "${updated.name}"`
        : `Đã cập nhật thông tin kho cho "${updated.name}"`,
    data: updated,
  })
}

export async function toggleProductStatus(req, res) {
  const { status } = toggleStatusSchema.parse(req.body || {})
  const updated = await productService.toggleProductStatus(req.params.id, status)
  return sendSuccess(res, {
    message:
      updated.status === 'active'
        ? `Đã bật bán "${updated.name}"`
        : `Đã ẩn sản phẩm "${updated.name}" khỏi trang bán hàng`,
    data: updated,
  })
}

export async function deleteProduct(req, res) {
  const deleted = await productService.deleteProduct(req.params.id)
  return sendSuccess(res, { message: `Đã xóa sản phẩm "${deleted.name}"` })
}
