import mongoose from 'mongoose'
import { AppError } from './appError.js'

export function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id)
}

export function assertObjectId(id, message = 'Mã định danh không hợp lệ') {
  if (!isValidObjectId(id)) throw new AppError(400, message)
}

export function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export async function ensureUniqueField(
  Model,
  field,
  baseValue,
  excludeId = null,
  maxLength = null,
) {
  const trimToLimit = (value, suffix = '') => {
    if (!maxLength) return `${value}${suffix}`
    const maxBase = Math.max(1, maxLength - suffix.length)
    return `${value.slice(0, maxBase).replace(/-+$/g, '')}${suffix}`
  }

  let candidate = trimToLimit(baseValue)
  let counter = 2
  const excludeFilter = excludeId ? { _id: mongoose.trusted({ $ne: excludeId }) } : {}

  while (await Model.exists({ [field]: candidate, ...excludeFilter })) {
    candidate = trimToLimit(baseValue, `-${counter}`)
    counter += 1
  }
  return candidate
}

export function getDescendantIds(categories, rootId) {
  const result = new Set()
  const stack = [String(rootId)]

  while (stack.length) {
    const current = stack.pop()
    for (const cat of categories) {
      if (cat.parentId && String(cat.parentId) === current && !result.has(String(cat._id))) {
        result.add(String(cat._id))
        stack.push(String(cat._id))
      }
    }
  }
  return result
}
