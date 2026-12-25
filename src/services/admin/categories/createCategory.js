import { Category } from '../../../models/Category.js'
import { AppError } from '../../../utils/appError.js'
import { assertObjectId, ensureUniqueField } from '../../../utils/dbHelper.js'
import { generateCategoryCode, slugify } from '../../../utils/slug.js'

export async function createCategory(payload) {
  const parentId = payload.parentId || null

  if (parentId) {
    assertObjectId(parentId, 'Danh mục cha không hợp lệ')
    if (!(await Category.exists({ _id: parentId }))) {
      throw new AppError(404, 'Danh mục cha không tồn tại')
    }
  }

  const siblings = await Category.find({ parentId }).select('name').lean()
  if (siblings.some((c) => c.name.toLowerCase() === payload.name.toLowerCase())) {
    throw new AppError(409, 'Tên danh mục đã tồn tại trong cùng cấp danh mục cha')
  }

  const baseCode = payload.code.toUpperCase() || generateCategoryCode(payload.name)
  const slug = await ensureUniqueField(Category, 'slug', slugify(payload.name) || 'danh-muc')
  const code = await ensureUniqueField(Category, 'code', baseCode, null, 60)

  return Category.create({
    name: payload.name,
    code,
    slug,
    note: payload.note,
    parentId,
    sortOrder: siblings.length,
    isActive: payload.isActive,
  })
}
