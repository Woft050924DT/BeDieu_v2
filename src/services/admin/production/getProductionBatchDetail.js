import { ProductionBatch } from '../../../models/ProductionBatch.js'
import { AppError } from '../../../utils/appError.js'
import { assertObjectId } from '../../../utils/dbHelper.js'

export async function getProductionBatchDetail(id) {
  assertObjectId(id, 'Mã định danh lô sản xuất không hợp lệ')
  const batch = await ProductionBatch.findById(id).lean()
  if (!batch) throw new AppError(404, 'Không tìm thấy lô sản xuất')
  return batch
}
