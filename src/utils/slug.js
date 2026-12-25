export function slugify(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function generateCategoryCode(name, maxLength = 52) {
  const slug = slugify(name)
  if (!slug) return 'DM'
  const bodyMax = Math.max(1, maxLength - 3)
  const trimmed = slug.slice(0, bodyMax).replace(/-+$/g, '')
  return trimmed ? `DM-${trimmed.toUpperCase()}` : 'DM'
}
