import * as stockMovementService from '../../../services/admin/stockMovements/index.js'
import { sendSuccess } from '../../../utils/formatter.js'

export async function listStockMovements(req, res) {
  const { items, pagination } = await stockMovementService.listStockMovements(req.query)
  return sendSuccess(res, { data: items, total: pagination.total, pagination })
}

export async function listProductStockHistory(req, res) {
  const { items, pagination } = await stockMovementService.listProductStockHistory(
    req.params.id,
    req.query,
  )
  return sendSuccess(res, { data: items, total: pagination.total, pagination })
}
