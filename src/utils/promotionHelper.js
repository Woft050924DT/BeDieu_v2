import mongoose from 'mongoose'
import { MAX_DISCOUNT_PERCENT, PRICE_ROUNDING } from '../constants/promotion.js'
import { Order } from '../models/Order.js'
import { Product } from '../models/Product.js'
import { Promotion } from '../models/Promotion.js'
import { AppError } from './appError.js'
import { isValidObjectId } from './dbHelper.js'

const EMPTY_STATS = {
  orderCount: 0,
  soldQuantity: 0,
  discountTotal: 0,
  revenueTotal: 0,
}

// Công thức khớp 100% FE: trần giảm 50% cho cả % và fixed, làm tròn LÊN tới hàng nghìn, không bao giờ về 0đ
export function calcSalePrice(basePrice, promotion) {
  const price = Math.max(0, Number(basePrice) || 0)
  if (price <= 0 || !promotion) return price

  const value = Math.max(0, Number(promotion.value) || 0)
  if (value <= 0) return price

  let raw = price
  if (promotion.type === 'percent') {
    raw = (price * (100 - Math.min(MAX_DISCOUNT_PERCENT, value))) / 100
  } else if (promotion.type === 'fixed') {
    const maxDiscount = Math.floor((price * MAX_DISCOUNT_PERCENT) / 100)
    raw = price - Math.min(value, maxDiscount)
  } else {
    return price
  }

  const rounded = Math.ceil(raw / PRICE_ROUNDING) * PRICE_ROUNDING
  return rounded <= 0 || rounded >= price ? price : rounded
}

export function getMinPositivePrice(product) {
  if (product.variants?.length) {
    const prices = product.variants.map((v) => Number(v.price) || 0).filter((p) => p > 0)
    return prices.length ? Math.min(...prices) : 0
  }
  return Math.max(0, Number(product.price) || 0)
}

export function getPromotionStatus(promo, now = new Date()) {
  if (!promo?.isActive) return 'disabled'
  const nowMs = now.getTime()
  const startMs = new Date(promo.startAt).getTime()
  const endMs = new Date(promo.endAt).getTime()
  if (nowMs < startMs) return 'upcoming'
  if (nowMs >= endMs) return 'ended'
  return 'active'
}

function toPromoSummary(promo) {
  return {
    id: String(promo._id),
    name: promo.name,
    type: promo.type,
    value: promo.value,
    startAt: promo.startAt,
    endAt: promo.endAt,
  }
}

// Tìm CT đang chạy cho danh sách productIds (1 query duy nhất)
export async function findActivePromotionMapForProducts(
  productIds,
  { now = new Date(), session } = {},
) {
  const ids = [...new Set(productIds.map((id) => String(id)).filter(isValidObjectId))]
  if (!ids.length) return new Map()

  const query = Promotion.find({
    isActive: true,
    startAt: mongoose.trusted({ $lte: now }),
    endAt: mongoose.trusted({ $gt: now }),
    productIds: mongoose.trusted({ $in: ids }),
  })
    .sort({ createdAt: -1 })
    .lean()
  if (session) query.session(session)

  const promos = await query
  const map = new Map()
  for (const promo of promos) {
    for (const pid of promo.productIds) {
      const key = String(pid)
      if (!map.has(key)) map.set(key, promo)
    }
  }
  return map
}

// Tìm các CT đang chạy hoặc sắp diễn ra cho 1 sản phẩm (dùng ở chi tiết SP Admin)
export async function findRelevantPromotionsForProduct(productId, now = new Date()) {
  if (!isValidObjectId(productId)) return []
  return Promotion.find({
    isActive: true,
    endAt: mongoose.trusted({ $gt: now }),
    productIds: productId,
  })
    .sort({ startAt: 1 })
    .lean()
}

// Gắn originalPrice / salePrice / activePromotion cho danh sách sản phẩm trả về FE
export async function decorateProductsWithPromotions(products, options = {}) {
  if (!products.length) return products
  const promoMap = await findActivePromotionMapForProducts(
    products.map((p) => p._id),
    options,
  )

  return products.map((product) => {
    const promo = promoMap.get(String(product._id))
    if (!promo) return product

    if (product.variants?.length) {
      const variants = product.variants.map((v) => {
        const originalPrice = Math.max(0, Number(v.price) || 0)
        const salePrice = calcSalePrice(originalPrice, promo)
        return {
          ...v,
          originalPrice,
          salePrice: salePrice < originalPrice ? salePrice : null,
        }
      })
      return { ...product, variants, activePromotion: toPromoSummary(promo) }
    }

    const originalPrice = Math.max(0, Number(product.price) || 0)
    const salePrice = calcSalePrice(originalPrice, promo)
    return {
      ...product,
      originalPrice,
      salePrice: salePrice < originalPrice ? salePrice : null,
      activePromotion: toPromoSummary(promo),
    }
  })
}

// Tính thống kê hiệu quả thực tế từ collection Order (không tính đơn đã hủy)
export async function loadPromotionStatsMap(promotionIds) {
  const objectIds = promotionIds.map((id) =>
    id instanceof mongoose.Types.ObjectId ? id : new mongoose.Types.ObjectId(String(id)),
  )
  if (!objectIds.length) return new Map()

  const rows = await Order.aggregate([
    {
      $match: {
        status: { $ne: 'cancelled' },
        'items.promotionId': { $in: objectIds },
      },
    },
    { $unwind: '$items' },
    { $match: { 'items.promotionId': { $in: objectIds } } },
    {
      $group: {
        _id: '$items.promotionId',
        orderIds: { $addToSet: '$_id' },
        soldQuantity: { $sum: '$items.quantity' },
        discountTotal: {
          $sum: {
            $multiply: [
              {
                $max: [
                  0,
                  {
                    $subtract: [
                      { $ifNull: ['$items.originalPrice', '$items.price'] },
                      '$items.price',
                    ],
                  },
                ],
              },
              '$items.quantity',
            ],
          },
        },
        revenueTotal: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
      },
    },
  ])

  const map = new Map()
  for (const row of rows) {
    map.set(String(row._id), {
      orderCount: row.orderIds.length,
      soldQuantity: row.soldQuantity,
      discountTotal: row.discountTotal,
      revenueTotal: row.revenueTotal,
    })
  }
  return map
}

export function withPromotionStats(promo, statsMap) {
  return {
    ...promo,
    stats: statsMap.get(String(promo._id)) || { ...EMPTY_STATS },
  }
}

// Kiểm tra sản phẩm sau khi cập nhật giá có còn tương thích với các CT giảm giá đang/sắp chạy không
export async function assertProductCompatibleWithActivePromotions(productId, productDraft) {
  const promos = await findRelevantPromotionsForProduct(productId)
  if (!promos.length) return

  const minPrice = getMinPositivePrice(productDraft)
  if (minPrice <= 0) {
    throw new AppError(
      400,
      `Sản phẩm đang thuộc chương trình giảm giá "${promos[0].name}", không thể đổi sang giá Liên hệ (0đ)`,
    )
  }

  for (const promo of promos) {
    if (promo.type === 'fixed') {
      const maxAllowed = Math.floor((minPrice * MAX_DISCOUNT_PERCENT) / 100)
      if (promo.value > maxAllowed) {
        throw new AppError(
          400,
          `Giá thấp nhất mới không tương thích với chương trình "${promo.name}" (số tiền giảm vượt quá ${MAX_DISCOUNT_PERCENT}% giá thấp nhất)`,
        )
      }
    }
    if (calcSalePrice(minPrice, promo) >= minPrice) {
      throw new AppError(
        400,
        `Giá mới làm chương trình "${promo.name}" không còn hiệu lực giảm giá sau khi làm tròn hàng nghìn`,
      )
    }
  }
}

// Validate toàn bộ quy tắc nghiệp vụ + chống trùng lịch giữa các chương trình đang bật
export async function validatePromotionRules(
  payload,
  { excludeId = null, requireFutureEnd = false, session = null } = {},
) {
  const startAt = new Date(payload.startAt)
  const endAt = new Date(payload.endAt)
  if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime()) || endAt <= startAt) {
    throw new AppError(400, 'Thời gian kết thúc phải sau thời gian bắt đầu')
  }
  if (requireFutureEnd && endAt <= new Date()) {
    throw new AppError(400, 'Thời gian kết thúc phải nằm ở tương lai')
  }

  if (payload.type === 'percent' && (payload.value < 1 || payload.value > MAX_DISCOUNT_PERCENT)) {
    throw new AppError(400, `Mức giảm theo % phải từ 1% đến ${MAX_DISCOUNT_PERCENT}%`)
  }
  if (payload.type === 'fixed' && payload.value <= 0) {
    throw new AppError(400, 'Số tiền giảm cố định phải lớn hơn 0đ')
  }

  const uniqueProductIds = [...new Set(payload.productIds.map(String))]
  if (!uniqueProductIds.length) {
    throw new AppError(400, 'Vui lòng chọn ít nhất 1 sản phẩm áp dụng')
  }
  for (const pid of uniqueProductIds) {
    if (!isValidObjectId(pid)) {
      throw new AppError(400, 'Danh sách sản phẩm có mã định danh không hợp lệ')
    }
  }

  const productQuery = Product.find({
    _id: mongoose.trusted({ $in: uniqueProductIds }),
  })
    .select('_id name price variants')
    .lean()
  if (session) productQuery.session(session)
  const products = await productQuery

  if (products.length !== uniqueProductIds.length) {
    throw new AppError(404, 'Một số sản phẩm được chọn không còn tồn tại')
  }

  for (const prod of products) {
    const minPrice = getMinPositivePrice(prod)
    if (minPrice <= 0) {
      throw new AppError(400, `Sản phẩm "${prod.name}" có giá Liên hệ, không thể áp dụng giảm giá`)
    }
    if (payload.type === 'fixed') {
      const maxAllowed = Math.floor((minPrice * MAX_DISCOUNT_PERCENT) / 100)
      if (payload.value > maxAllowed) {
        throw new AppError(
          400,
          `Sản phẩm "${prod.name}": số tiền giảm vượt quá ${MAX_DISCOUNT_PERCENT}% giá thấp nhất (${maxAllowed.toLocaleString('vi-VN')}đ)`,
        )
      }
    }
    if (calcSalePrice(minPrice, payload) >= minPrice) {
      throw new AppError(
        400,
        `Sản phẩm "${prod.name}": mức giảm quá nhỏ, sau khi làm tròn hàng nghìn giá không đổi`,
      )
    }
  }

  // Kiểm tra trùng thời gian với chương trình khác đang bật
  if (payload.isActive !== false) {
    const overlapFilter = {
      isActive: true,
      productIds: mongoose.trusted({ $in: uniqueProductIds }),
      startAt: mongoose.trusted({ $lt: endAt }),
      endAt: mongoose.trusted({ $gt: startAt }),
    }
    if (excludeId) {
      overlapFilter._id = mongoose.trusted({ $ne: excludeId })
    }
    const conflictQuery = Promotion.findOne(overlapFilter).select('name productIds').lean()
    if (session) conflictQuery.session(session)
    const conflict = await conflictQuery
    if (conflict) {
      const conflictSet = new Set(conflict.productIds.map(String))
      const overlappedProduct = products.find((p) => conflictSet.has(String(p._id)))
      throw new AppError(
        409,
        `Sản phẩm "${overlappedProduct?.name || ''}" bị trùng thời gian với chương trình "${conflict.name}"`,
      )
    }
  }

  return { startAt, endAt, productIds: uniqueProductIds, products }
}
