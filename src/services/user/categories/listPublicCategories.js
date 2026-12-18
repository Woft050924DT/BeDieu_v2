import { Category } from '../../../models/Category.js'
import { filterActiveCategories } from './filterActiveCategories.js'

export async function listPublicCategories() {
  const allCategories = await Category.find().sort({ sortOrder: 1, createdAt: 1 }).lean()
  return filterActiveCategories(allCategories)
}
