import { z } from 'zod'

const text = (max) => z.string().trim().max(max)

export const requiredText = (max) => text(max).min(1)
export const optionalText = (max, defaultValue = '') => text(max).default(defaultValue)
export const nullableId = () => z.string().trim().nullable().default(null)
export const flag = (value) => z.boolean().default(value)
export const nonNegativeInt = (defaultValue) =>
  defaultValue === undefined ? z.number().int().min(0) : z.number().int().min(0).default(defaultValue)