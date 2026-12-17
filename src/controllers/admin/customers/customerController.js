import * as customerService from '../../../services/admin/customers/customerService.js'
import { sendSuccess } from '../../../utils/formatter.js'

export async function listCustomers(req, res) {
  const { items, pagination } = await customerService.listCustomers(req.query)
  return sendSuccess(res, { data: items, total: pagination.total, pagination })
}

export async function getCustomerOrders(req, res) {
  const items = await customerService.getCustomerOrders(req.params.phone)
  return sendSuccess(res, { data: items, total: items.length })
}
