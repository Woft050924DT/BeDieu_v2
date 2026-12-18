import * as categoryService from '../../../services/user/categories/index.js'
import { sendSuccess } from '../../../utils/formatter.js'

export async function listPublicCategories(req, res) {
  const items = await categoryService.listPublicCategories()
  return sendSuccess(res, { data: items, total: items.length })
}
