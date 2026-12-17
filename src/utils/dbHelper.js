import mongoose from 'mongoose'

export function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id)
}

export async function ensureUniqueField(Model, field, baseValue, excludeId = null) {
  let candidate = baseValue
  let counter = 2
  const excludeFilter = excludeId ? { _id: { $ne: excludeId } } : {}

  while (await Model.exists({ [field]: candidate, ...excludeFilter })) {
    candidate = `${baseValue}-${counter}`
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
