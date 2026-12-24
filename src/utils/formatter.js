import { formatDateTime } from './date.js'

const HIDDEN_FIELDS = new Set(['__v', 'passwordHash', 'tokenHash'])
const ISO_DATE_FIELDS = new Set(['startAt', 'endAt'])

export function serialize(value, fieldKey = '') {
  if (value == null) return value
  if (value._bsontype === 'ObjectId') return String(value)
  if (value instanceof Date) {
    return ISO_DATE_FIELDS.has(fieldKey) ? value.toISOString() : formatDateTime(value)
  }
  if (Array.isArray(value)) return value.map((item) => serialize(item))
  if (typeof value !== 'object') return value

  const obj = typeof value.toObject === 'function' ? value.toObject() : value
  return Object.fromEntries(
    Object.entries(obj)
      .filter(([key]) => !HIDDEN_FIELDS.has(key))
      .map(([key, val]) => [key === '_id' ? 'id' : key, serialize(val, key)]),
  )
}

export function sendSuccess(res, { data, message, total, pagination, status = 200 }) {
  const body = {}
  if (message) body.message = message
  if (data !== undefined) body.data = serialize(data)
  if (typeof total === 'number') body.total = total
  if (pagination) body.pagination = pagination
  return res.status(status).json(body)
}
