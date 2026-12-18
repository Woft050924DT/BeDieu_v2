import { Category } from '../../../models/Category.js'
import { AppError } from '../../../utils/appError.js'
import { assertObjectId } from '../../../utils/dbHelper.js'

export async function toggleCategoryStatus(id, isActive) {
  assertObjectId(id, 'Mã định danh danh mục không hợp lệ')

  const target = await Category.findById(id)
  if (!target) throw new AppError(404, 'Không tìm thấy danh mục')

  target.isActive = typeof isActive === 'boolean' ? isActive : !target.isActive
  await target.save()
  return target
}
