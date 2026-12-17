export function parsePagination(query = {}, { defaultLimit = 10, maxLimit = 100 } = {}) {
  const rawPage = Number.parseInt(query.page, 10)
  const rawLimit = Number.parseInt(query.limit, 10)

  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1
  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(rawLimit, maxLimit)
      : defaultLimit

  return {
    page,
    limit,
    skip: (page - 1) * limit,
  }
}

export function buildPaginationMeta({ total, page, limit }) {
  const safeTotal = Math.max(0, Number(total) || 0)
  const totalPages = Math.max(1, Math.ceil(safeTotal / limit))
  const currentPage = Math.min(page, totalPages)

  return {
    page: currentPage,
    limit,
    total: safeTotal,
    totalPages,
    hasPrev: currentPage > 1,
    hasNext: currentPage < totalPages,
  }
}
