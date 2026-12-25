import mongoose from 'mongoose'
import { Category } from '../../../models/Category.js'
import { AppError } from '../../../utils/appError.js'
import { assertObjectId, ensureUniqueField, getDescendantIds } from '../../../utils/dbHelper.js'
import { generateCategoryCode, slugify } from '../../../utils/slug.js'

export async function updateCategory(id, payload) {
  assertObjectId(id, 'Mã định danh danh mục không hợp lệ')

  const target = await Category.findById(id)
  if (!target) throw new AppError(404, 'Không tìm thấy danh mục')

  const parentId = payload.parentId || null
  if (parentId) {
    assertObjectId(parentId, 'Danh mục cha không hợp lệ')
    if (parentId === id) {
      throw new AppError(400, 'Không thể chọn chính danh mục này làm danh mục cha')
    }
    const allCategories = await Category.find().select('_id parentId').lean()
    if (getDescendantIds(allCategories, id).has(parentId)) {
      throw new AppError(400, 'Không thể chọn danh mục con làm danh mục cha (tránh vòng lặp)')
    }
    if (!allCategories.some((c) => String(c._id) === parentId)) {
      throw new AppError(404, 'Danh mục cha không tồn tại')
    }
  }

  const siblings = await Category.find({ parentId, _id: mongoose.trusted({ $ne: id }) }).select('name').lean()
  if (siblings.some((c) => c.name.toLowerCase() === payload.name.toLowerCase())) {
    throw new AppError(409, 'Tên danh mục đã tồn tại trong cùng cấp danh mục cha')
  }

  const baseCode = payload.code.toUpperCase() || target.code || generateCategoryCode(payload.name)
  target.name = payload.name
  target.note = payload.note
  target.parentId = parentId
  target.isActive = payload.isActive
  target.slug = await ensureUniqueField(Category, 'slug', slugify(payload.name) || 'danh-muc', id)
  target.code = await ensureUniqueField(Category, 'code', baseCode, id, 60)
  await target.save()

  return target
}
