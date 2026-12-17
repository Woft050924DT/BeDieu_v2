import { z } from 'zod'
import * as categoryService from '../../../services/admin/categories/categoryService.js'
import { sendSuccess } from '../../../utils/formatter.js'
import { flag, nullableId, optionalText, requiredText } from '../../../utils/zod.js'

const categorySchema = z.object({
  name: requiredText(120),
  code: optionalText(60),
  note: optionalText(500),
  parentId: nullableId(),
  isActive: flag(true),
})

const toggleStatusSchema = z.object({
  isActive: z.boolean().optional(),
})

export async function listCategories(req, res) {
  const { items, pagination } = await categoryService.listCategories(req.query)
  return sendSuccess(res, {
    data: items,
    total: pagination ? pagination.total : items.length,
    pagination,
  })
}

export async function createCategory(req, res) {
  const payload = categorySchema.parse(req.body)
  const created = await categoryService.createCategory(payload)
  return sendSuccess(res, {
    status: 201,
    message: `Đã thêm danh mục "${created.name}"`,
    data: created,
  })
}

export async function updateCategory(req, res) {
  const payload = categorySchema.parse(req.body)
  const updated = await categoryService.updateCategory(req.params.id, payload)
  return sendSuccess(res, {
    message: `Đã cập nhật danh mục "${updated.name}"`,
    data: updated,
  })
}

export async function toggleCategoryStatus(req, res) {
  const { isActive } = toggleStatusSchema.parse(req.body || {})
  const updated = await categoryService.toggleCategoryStatus(req.params.id, isActive)
  return sendSuccess(res, {
    message: updated.isActive
      ? `Đã hiển thị danh mục "${updated.name}"`
      : `Đã ẩn danh mục "${updated.name}"`,
    data: updated,
  })
}

export async function deleteCategory(req, res) {
  const deleted = await categoryService.deleteCategory(req.params.id)
  return sendSuccess(res, { message: `Đã xóa danh mục "${deleted.name}"` })
}
