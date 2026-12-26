import { Order } from '../../../models/Order.js'

const VN_OFFSET_MS = 7 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

function getVnDateParts(date = new Date()) {
  const shifted = new Date(date.getTime() + VN_OFFSET_MS)
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
  }
}

function startOfVnDayUtc(year, month, day) {
  return new Date(Date.UTC(year, month, day) - VN_OFFSET_MS)
}

function pad2(n) {
  return String(n).padStart(2, '0')
}

function formatGrowthText(currentTotal, previousTotal, comparisonLabel) {
  if (previousTotal <= 0) {
    if (currentTotal <= 0) return `Chưa có doanh thu ${comparisonLabel}`
    return `Mới phát sinh doanh thu (${comparisonLabel})`
  }
  const pct = ((currentTotal - previousTotal) / previousTotal) * 100
  const sign = pct >= 0 ? '+' : ''
  return `${sign}${pct.toFixed(1).replace('.', ',')}% ${comparisonLabel}`
}

async function aggregatePaidCompleted(fromDate, toDate) {
  return Order.aggregate([
    {
      $match: {
        status: 'completed',
        paymentStatus: 'paid',
        createdAt: { $gte: fromDate, $lt: toDate },
      },
    },
    {
      $project: {
        total: 1,
        grossProfit: 1,
        createdAt: 1,
      },
    },
  ])
}

export async function getOrdersRevenue(range = '7d', { includeCost = false } = {}) {
  const safeRange = ['7d', '30d', '12m'].includes(range) ? range : '7d'
  const { year, month, day } = getVnDateParts(new Date())
  const endExclusive = startOfVnDayUtc(year, month, day + 1)

  let buckets = []
  let currentStart
  let prevStart
  let comparisonLabel

  if (safeRange === '7d') {
    currentStart = new Date(endExclusive.getTime() - 7 * DAY_MS)
    prevStart = new Date(currentStart.getTime() - 7 * DAY_MS)
    comparisonLabel = 'so với 7 ngày trước'
    for (let i = 0; i < 7; i += 1) {
      const bStart = new Date(currentStart.getTime() + i * DAY_MS)
      const bEnd = new Date(bStart.getTime() + DAY_MS)
      const parts = getVnDateParts(bStart)
      buckets.push({
        label: `${pad2(parts.day)}/${pad2(parts.month + 1)}`,
        startMs: bStart.getTime(),
        endMs: bEnd.getTime(),
        revenue: 0,
        profit: 0,
        orders: 0,
      })
    }
  } else if (safeRange === '30d') {
    currentStart = new Date(endExclusive.getTime() - 28 * DAY_MS)
    prevStart = new Date(currentStart.getTime() - 28 * DAY_MS)
    comparisonLabel = 'so với 4 tuần trước'
    for (let i = 0; i < 4; i += 1) {
      const bStart = new Date(currentStart.getTime() + i * 7 * DAY_MS)
      const bEnd = new Date(bStart.getTime() + 7 * DAY_MS)
      buckets.push({
        label: `Tuần ${i + 1}`,
        startMs: bStart.getTime(),
        endMs: bEnd.getTime(),
        revenue: 0,
        profit: 0,
        orders: 0,
      })
    }
  } else {
    currentStart = startOfVnDayUtc(year, month - 11, 1)
    prevStart = startOfVnDayUtc(year, month - 23, 1)
    comparisonLabel = 'so với 12 tháng trước'
    for (let i = 0; i < 12; i += 1) {
      const bStart = startOfVnDayUtc(year, month - 11 + i, 1)
      const bEnd = startOfVnDayUtc(year, month - 11 + i + 1, 1)
      const parts = getVnDateParts(bStart)
      buckets.push({
        label: `T${parts.month + 1}`,
        startMs: bStart.getTime(),
        endMs: bEnd.getTime(),
        revenue: 0,
        profit: 0,
        orders: 0,
      })
    }
  }

  const allOrders = await aggregatePaidCompleted(prevStart, endExclusive)
  const currentStartMs = currentStart.getTime()
  let currentTotal = 0
  let previousTotal = 0
  let currentProfit = 0

  for (const ord of allOrders) {
    const ts = new Date(ord.createdAt).getTime()
    const amount = Number(ord.total) || 0
    const profit = Number(ord.grossProfit) || 0
    if (ts < currentStartMs) {
      previousTotal += amount
      continue
    }
    currentTotal += amount
    currentProfit += profit
    const bucket = buckets.find((b) => ts >= b.startMs && ts < b.endMs)
    if (bucket) {
      bucket.revenue += amount
      bucket.profit += profit
      bucket.orders += 1
    }
  }

  return {
    range: safeRange,
    growth: formatGrowthText(currentTotal, previousTotal, comparisonLabel),
    ...(includeCost ? { totalProfit: currentProfit } : {}),
    points: buckets.map(({ label, revenue, profit, orders }) =>
      includeCost ? { label, revenue, profit, orders } : { label, revenue, orders },
    ),
  }
}
