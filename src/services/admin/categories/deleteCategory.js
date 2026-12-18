import { Category } from '../../../models/Category.js'
import { Product } from '../../../models/Product.js'
import { AppError } from '../../../utils/appError.js'
import { assertObjectId } from '../../../utils/dbHelper.js'

export async function deleteCategory(id) {
  assertObjectId(id, 'Mã định danh danh mục không hợp lệ')

  const target = await Category.findById(id)
  if (!target) throw new AppError(404, 'Không tìm thấy danh mục')

  const childCount = await Category.countDocuments({ parentId: id })
  if (childCount > 0) {
    throw new AppError(
      409,
      `Không thể xóa "${target.name}" vì đang có ${childCount} danh mục con. Hãy chuyển/xóa danh mục con trước hoặc chọn Ẩn.`,
    )
  }

  const productCount = await Product.countDocuments({ categoryId: id })
  if (productCount > 0) {
    throw new AppError(
      409,
      `Không thể xóa "${target.name}" vì đang có ${productCount} sản phẩm. Hãy chuyển sản phẩm sang danh mục khác trước hoặc chọn Ẩn.`,
    )
  }

  await target.deleteOne()
  return target
}
