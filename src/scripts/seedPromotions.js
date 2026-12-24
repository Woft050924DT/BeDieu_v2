import mongoose from 'mongoose'
import { connectDB, disconnectDB } from '../config/db.js'
import { DEFAULT_SHIPPING_FEE, FREE_SHIPPING_THRESHOLD } from '../constants/order.js'
import { Order } from '../models/Order.js'
import { Product } from '../models/Product.js'
import { Promotion } from '../models/Promotion.js'
import { buildItemSummary } from '../services/admin/orders/orderHelper.js'
import { calcSalePrice, getMinPositivePrice } from '../utils/promotionHelper.js'

const SEED_PROMO_ORDER_PREFIX = 'TV9900'

function buildPromoOrderSnapshot(product, promo, quantity = 1, variantIdx = 0) {
  if (product.variants?.length) {
    const validVariants = product.variants.filter((v) => (Number(v.price) || 0) > 0)
    const variant = validVariants[variantIdx % validVariants.length] || product.variants[0]
    const originalPrice = variant.price
    const price = calcSalePrice(originalPrice, promo)
    return {
      productId: product._id,
      productName: product.name,
      variantId: variant._id,
      variantName: variant.name,
      image: product.images?.[variant.imageIndex]?.src || product.images?.[0]?.src || '',
      originalPrice,
      price,
      quantity,
      promotionId: price < originalPrice ? promo._id : null,
      promotionName: price < originalPrice ? promo.name : '',
    }
  }

  const originalPrice = product.price
  const price = calcSalePrice(originalPrice, promo)
  return {
    productId: product._id,
    productName: product.name,
    variantId: null,
    variantName: '',
    image: product.images?.[0]?.src || '',
    originalPrice,
    price,
    quantity,
    promotionId: price < originalPrice ? promo._id : null,
    promotionName: price < originalPrice ? promo.name : '',
  }
}

function makeOrderDoc({ code, customer, items, status, paymentMethod, createdAt }) {
  const originalSubtotal = items.reduce((sum, it) => sum + it.originalPrice * it.quantity, 0)
  const payableSubtotal = items.reduce((sum, it) => sum + it.price * it.quantity, 0)
  const discountTotal = originalSubtotal - payableSubtotal
  const shippingFee = payableSubtotal >= FREE_SHIPPING_THRESHOLD ? 0 : DEFAULT_SHIPPING_FEE
  const total = payableSubtotal + shippingFee
  const paymentStatus =
    status === 'completed' || (paymentMethod === 'bank' && status !== 'cancelled')
      ? 'paid'
      : 'unpaid'

  const statusHistory = [
    { status: 'pending', note: 'Khách đặt đơn hàng mới (có áp khuyến mãi)', changedBy: 'Khách hàng', changedAt: createdAt },
  ]
  if (['confirmed', 'shipping', 'completed'].includes(status)) {
    statusHistory.push({
      status: 'confirmed',
      note: 'Đã xác nhận đơn hàng',
      changedBy: 'Admin',
      changedAt: new Date(createdAt.getTime() + 20 * 60 * 1000),
    })
  }
  if (['shipping', 'completed'].includes(status)) {
    statusHistory.push({
      status: 'shipping',
      note: 'Đã bàn giao cho đơn vị vận chuyển',
      changedBy: 'Admin',
      changedAt: new Date(createdAt.getTime() + 90 * 60 * 1000),
    })
  }
  if (status === 'completed') {
    statusHistory.push({
      status: 'completed',
      note: 'Giao hàng thành công',
      changedBy: 'Admin',
      changedAt: new Date(createdAt.getTime() + 18 * 60 * 60 * 1000),
    })
  }
  if (status === 'cancelled') {
    statusHistory.push({
      status: 'cancelled',
      note: 'Khách hủy đơn đổi mẫu (đã hoàn tồn kho)',
      changedBy: 'Admin',
      changedAt: new Date(createdAt.getTime() + 30 * 60 * 1000),
    })
  }

  return {
    code,
    customerName: customer.name,
    phone: customer.phone,
    address: customer.address,
    note: 'Đơn mẫu kiểm thử chương trình giảm giá',
    items,
    itemSummary: buildItemSummary(items),
    subtotal: originalSubtotal,
    discountTotal,
    shippingFee,
    total,
    paymentMethod,
    paymentStatus,
    status,
    cancelReason: status === 'cancelled' ? 'Khách hủy đơn đổi mẫu' : '',
    stockRestored: status === 'cancelled',
    statusHistory,
    createdAt,
    updatedAt: createdAt,
  }
}

async function seedPromotions() {
  await connectDB()

  // Lấy sản phẩm đang bán có giá hợp lệ để gắn khuyến mãi (ưu tiên mới nhất để thấy ngay trang 1 Storefront)
  const products = await Product.find({ status: 'active' }).sort({ updatedAt: -1 }).lean()
  const pricedProducts = products.filter((p) => getMinPositivePrice(p) >= 20000)

  if (pricedProducts.length < 8) {
    console.error('Cần ít nhất 8 sản phẩm đang bán có giá >= 20.000đ. Hãy chạy seedCatalog.js trước.')
    await disconnectDB()
    process.exit(1)
  }

  console.log('Đang dọn dữ liệu khuyến mãi & đơn khuyến mãi mẫu cũ...')
  await Promotion.deleteMany({})
  await Order.deleteMany({ code: mongoose.trusted({ $regex: `^${SEED_PROMO_ORDER_PREFIX}` }) })

  const now = Date.now()
  const day = 24 * 60 * 60 * 1000
  const usedActiveIds = new Set()

  // 1) CT Đang chạy — Giảm 15% (6 SP đầu tiên ở trang chủ)
  const percentActiveProducts = pricedProducts.slice(0, 6)
  percentActiveProducts.forEach((p) => usedActiveIds.add(String(p._id)))

  // 2) CT Đang chạy — Giảm cố định 30.000đ (4 SP tiếp theo có giá tối thiểu >= 60.000đ để <= 50%)
  const fixedActiveProducts = pricedProducts
    .filter((p) => !usedActiveIds.has(String(p._id)) && getMinPositivePrice(p) >= 60000)
    .slice(0, 4)
  fixedActiveProducts.forEach((p) => usedActiveIds.add(String(p._id)))

  // 3) CT Sắp diễn ra — Giảm 20% (4 SP khác, chưa chạy nên không trùng thời gian với CT đang chạy)
  const upcomingProducts = pricedProducts
    .filter((p) => !usedActiveIds.has(String(p._id)))
    .slice(0, 4)

  // 4) CT Đã tắt — Giảm cố định 50.000đ (3 SP có giá >= 100.000đ)
  const disabledProducts = pricedProducts
    .filter((p) => !usedActiveIds.has(String(p._id)) && getMinPositivePrice(p) >= 100000)
    .slice(0, 3)

  // 5) CT Đã kết thúc — Giảm 10% (3 SP mẫu đã chạy tuần trước)
  const endedProducts = pricedProducts.slice(0, 3)

  const [promoActivePercent, promoActiveFixed, promoUpcoming, promoDisabled, promoEnded] =
    await Promotion.insertMany([
      {
        name: 'Ưu đãi cuối năm Trung Vân 15%',
        description: 'Giảm trực tiếp 15% cho các mẫu điếu nổi bật đang bán chạy.',
        type: 'percent',
        value: 15,
        startAt: new Date(now - 2 * day),
        endAt: new Date(now + 10 * day),
        isActive: true,
        productIds: percentActiveProducts.map((p) => p._id),
      },
      {
        name: 'Flash Sale giảm thẳng 30K',
        description: 'Giảm ngay 30.000đ cho mỗi sản phẩm trong danh sách Flash Sale.',
        type: 'fixed',
        value: 30000,
        startAt: new Date(now - 1 * day),
        endAt: new Date(now + 5 * day),
        isActive: true,
        productIds: fixedActiveProducts.map((p) => p._id),
      },
      {
        name: 'Săn Sale Đầu Năm 20%',
        description: 'Chương trình sắp mở bán sau 2 ngày, giảm mạnh 20%.',
        type: 'percent',
        value: 20,
        startAt: new Date(now + 2 * day),
        endAt: new Date(now + 7 * day),
        isActive: true,
        productIds: upcomingProducts.map((p) => p._id),
      },
      {
        name: 'Tri ân khách quen giảm 50K (Tạm tắt)',
        description: 'Chương trình đang tạm tắt để kiểm tra bật/tắt trên giao diện quản trị.',
        type: 'fixed',
        value: 50000,
        startAt: new Date(now - 1 * day),
        endAt: new Date(now + 14 * day),
        isActive: false,
        productIds: disabledProducts.length ? disabledProducts.map((p) => p._id) : fixedActiveProducts.slice(0, 2).map((p) => p._id),
      },
      {
        name: 'Tuần lễ Điếu Nghệ Nhân (Đã kết thúc)',
        description: 'Chương trình tuần trước đã kết thúc để xem báo cáo hiệu quả.',
        type: 'percent',
        value: 10,
        startAt: new Date(now - 10 * day),
        endAt: new Date(now - 3 * day),
        isActive: true,
        productIds: endedProducts.map((p) => p._id),
      },
    ])

  // Tạo 8 đơn hàng mẫu có áp khuyến mãi để Dashboard & Báo cáo hiệu quả có số liệu thật ngay
  const sampleCustomers = [
    { name: 'Nguyễn Minh Tuấn', phone: '0912345678', address: '124 Cầu Giấy, Quận Cầu Giấy, Hà Nội' },
    { name: 'Trần Đức Anh', phone: '0987654321', address: '45 Nguyễn Trãi, Quận Thanh Xuân, Hà Nội' },
    { name: 'Lê Hoàng Nam', phone: '0934222888', address: '18 Lê Lợi, TP. Thanh Hóa, Thanh Hóa' },
    { name: 'Phạm Văn Hùng', phone: '0905111999', address: '72 Trần Phú, Quận Hải Châu, Đà Nẵng' },
    { name: 'Hoàng Gia Bảo', phone: '0904555666', address: '302 Cách Mạng Tháng 8, Quận 3, TP.HCM' },
  ]

  const promoOrders = [
    makeOrderDoc({
      code: `${SEED_PROMO_ORDER_PREFIX}01`,
      customer: sampleCustomers[0],
      items: [
        buildPromoOrderSnapshot(percentActiveProducts[0], promoActivePercent, 2, 0),
        buildPromoOrderSnapshot(percentActiveProducts[1], promoActivePercent, 1, 1),
      ],
      status: 'completed',
      paymentMethod: 'bank',
      createdAt: new Date(now - 36 * 60 * 60 * 1000),
    }),
    makeOrderDoc({
      code: `${SEED_PROMO_ORDER_PREFIX}02`,
      customer: sampleCustomers[1],
      items: [buildPromoOrderSnapshot(percentActiveProducts[2], promoActivePercent, 1, 0)],
      status: 'completed',
      paymentMethod: 'cod',
      createdAt: new Date(now - 28 * 60 * 60 * 1000),
    }),
    makeOrderDoc({
      code: `${SEED_PROMO_ORDER_PREFIX}03`,
      customer: sampleCustomers[2],
      items: [buildPromoOrderSnapshot(percentActiveProducts[3], promoActivePercent, 2, 1)],
      status: 'shipping',
      paymentMethod: 'cod',
      createdAt: new Date(now - 10 * 60 * 60 * 1000),
    }),
    makeOrderDoc({
      code: `${SEED_PROMO_ORDER_PREFIX}04`,
      customer: sampleCustomers[3],
      items: [buildPromoOrderSnapshot(percentActiveProducts[4], promoActivePercent, 1, 0)],
      status: 'pending',
      paymentMethod: 'bank',
      createdAt: new Date(now - 3 * 60 * 60 * 1000),
    }),
    // 1 đơn hủy để kiểm chứng báo cáo hiệu quả KHÔNG cộng đơn đã hủy
    makeOrderDoc({
      code: `${SEED_PROMO_ORDER_PREFIX}05`,
      customer: sampleCustomers[4],
      items: [buildPromoOrderSnapshot(percentActiveProducts[5], promoActivePercent, 1, 0)],
      status: 'cancelled',
      paymentMethod: 'cod',
      createdAt: new Date(now - 15 * 60 * 60 * 1000),
    }),
    makeOrderDoc({
      code: `${SEED_PROMO_ORDER_PREFIX}06`,
      customer: sampleCustomers[0],
      items: [
        buildPromoOrderSnapshot(fixedActiveProducts[0], promoActiveFixed, 1, 0),
        buildPromoOrderSnapshot(fixedActiveProducts[1], promoActiveFixed, 2, 1),
      ],
      status: 'completed',
      paymentMethod: 'bank',
      createdAt: new Date(now - 12 * 60 * 60 * 1000),
    }),
    makeOrderDoc({
      code: `${SEED_PROMO_ORDER_PREFIX}07`,
      customer: sampleCustomers[2],
      items: [buildPromoOrderSnapshot(fixedActiveProducts[2], promoActiveFixed, 1, 0)],
      status: 'confirmed',
      paymentMethod: 'cod',
      createdAt: new Date(now - 2 * 60 * 60 * 1000),
    }),
    makeOrderDoc({
      code: `${SEED_PROMO_ORDER_PREFIX}08`,
      customer: sampleCustomers[3],
      items: [buildPromoOrderSnapshot(endedProducts[0], promoEnded, 2, 0)],
      status: 'completed',
      paymentMethod: 'cod',
      createdAt: new Date(now - 6 * day),
    }),
  ]

  await Order.insertMany(promoOrders)

  const orderedPids = [...new Set(promoOrders.flatMap((o) => o.items.map((it) => String(it.productId))))]
  await Product.updateMany(
    { _id: mongoose.trusted({ $in: orderedPids }) },
    { $set: { hasOrders: true } },
  )

  console.log('\n=== SEED CHƯƠNG TRÌNH GIẢM GIÁ THÀNH CÔNG ===')
  console.log(`1. [Đang chạy]   ${promoActivePercent.name} — ${percentActiveProducts.length} SP`)
  console.log(`2. [Đang chạy]   ${promoActiveFixed.name} — ${fixedActiveProducts.length} SP`)
  console.log(`3. [Sắp diễn ra] ${promoUpcoming.name} — ${upcomingProducts.length} SP`)
  console.log(`4. [Đã tắt]      ${promoDisabled.name} — ${promoDisabled.productIds.length} SP`)
  console.log(`5. [Đã kết thúc] ${promoEnded.name} — ${endedProducts.length} SP`)
  console.log(`\nĐã tạo ${promoOrders.length} đơn mẫu có áp khuyến mãi (${SEED_PROMO_ORDER_PREFIX}01 → ${SEED_PROMO_ORDER_PREFIX}08).`)

  console.log('\nMột số sản phẩm đang giảm giá nổi bật ở trang chủ:')
  for (const p of [...percentActiveProducts.slice(0, 3), ...fixedActiveProducts.slice(0, 2)]) {
    const promo = percentActiveProducts.includes(p) ? promoActivePercent : promoActiveFixed
    const minOrig = getMinPositivePrice(p)
    const minSale = calcSalePrice(minOrig, promo)
    console.log(
      `- ${p.name} (/san-pham/${p.slug}): ${minOrig.toLocaleString('vi-VN')}đ -> ${minSale.toLocaleString('vi-VN')}đ (${promo.name})`,
    )
  }

  await disconnectDB()
}

seedPromotions().catch(async (err) => {
  console.error('Lỗi seed khuyến mãi:', err)
  await disconnectDB()
  process.exit(1)
})
