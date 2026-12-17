import mongoose from 'mongoose'
import { connectDB, disconnectDB } from '../config/db.js'
import { DEFAULT_SHIPPING_FEE, FREE_SHIPPING_THRESHOLD } from '../constants/order.js'
import { Order } from '../models/Order.js'
import { Product } from '../models/Product.js'
import { buildItemSummary } from '../services/admin/orders/orderHelper.js'

const CUSTOMERS = [
  { name: 'Nguyễn Minh Tuấn', phone: '0912345678', address: '124 Cầu Giấy, Quận Cầu Giấy, Hà Nội' },
  { name: 'Trần Đức Anh', phone: '0987654321', address: '45 Nguyễn Trãi, Quận Thanh Xuân, Hà Nội' },
  { name: 'Lê Hoàng Nam', phone: '0934222888', address: '18 Lê Lợi, TP. Thanh Hóa, Thanh Hóa' },
  { name: 'Phạm Văn Hùng', phone: '0905111999', address: '72 Trần Phú, Quận Hải Châu, Đà Nẵng' },
  { name: 'Vũ Quang Huy', phone: '0978444555', address: '210 Lạch Tray, Quận Ngô Quyền, Hải Phòng' },
  { name: 'Đỗ Thành Công', phone: '0966333222', address: '89 Quang Trung, Quận Hà Đông, Hà Nội' },
  { name: 'Bùi Xuân Trường', phone: '0919888777', address: '15 Lý Thường Kiệt, TP. Vinh, Nghệ An' },
  { name: 'Hoàng Gia Bảo', phone: '0904555666', address: '302 Cách Mạng Tháng 8, Quận 3, TP.HCM' },
  { name: 'Ngô Quốc Khánh', phone: '0945777111', address: '66 Hùng Vương, TP. Bắc Giang, Bắc Giang' },
  { name: 'Đặng Văn Lâm', phone: '0983222444', address: '54 Điện Biên Phủ, TP. Nam Định, Nam Định' },
  { name: 'Phan Mạnh Quỳnh', phone: '0917666333', address: '109 Trần Hưng Đạo, TP. Thái Bình, Thái Bình' },
  { name: 'Tạ Quang Thắng', phone: '0938999000', address: '23 Nguyễn Văn Cừ, Quận Long Biên, Hà Nội' },
  { name: 'Lý Hải Dương', phone: '0902123987', address: '412 Tôn Đức Thắng, Quận Đống Đa, Hà Nội' },
  { name: 'Trịnh Công Sơn', phone: '0977888111', address: '88 Hùng Vương, TP. Huế, Thừa Thiên Huế' },
  { name: 'Võ Hoàng Yến', phone: '0961234000', address: '17 Nguyễn Huệ, Quận 1, TP.HCM' },
]

const STATUS_CYCLE = [
  'pending',
  'pending',
  'confirmed',
  'shipping',
  'completed',
  'completed',
  'completed',
  'cancelled',
]

function buildSnapshot(product, quantity, variantIdx = 0) {
  if (product.variants?.length) {
    const variant = product.variants[variantIdx % product.variants.length]
    return {
      productId: product._id,
      productName: product.name,
      variantId: variant._id,
      variantName: variant.name,
      image: product.images?.[variant.imageIndex]?.src || product.images?.[0]?.src || '',
      price: variant.price,
      quantity,
    }
  }
  return {
    productId: product._id,
    productName: product.name,
    variantId: null,
    variantName: '',
    image: product.images?.[0]?.src || '',
    price: product.price,
    quantity,
  }
}

async function seedOrders() {
  await connectDB()
  const products = await Product.find().lean()
  if (!products.length) {
    console.error('Chưa có sản phẩm trong DB. Hãy chạy node src/scripts/seedCatalog.js trước.')
    await disconnectDB()
    process.exit(1)
  }

  console.log('Đang xóa dữ liệu đơn hàng mẫu cũ...')
  await Order.deleteMany({})

  const now = Date.now()
  const ordersToInsert = []
  const orderedProductIds = new Set()

  for (let i = 0; i < 40; i += 1) {
    const customer = CUSTOMERS[i % CUSTOMERS.length]
    const status = STATUS_CYCLE[i % STATUS_CYCLE.length]
    const paymentMethod = i % 3 === 0 ? 'bank' : 'cod'
    const paymentStatus =
      status === 'completed' || (paymentMethod === 'bank' && status !== 'cancelled')
        ? 'paid'
        : 'unpaid'

    const prod1 = products[(i * 2) % products.length]
    const items = [buildSnapshot(prod1, (i % 2) + 1, i)]
    orderedProductIds.add(String(prod1._id))

    if (i % 3 === 0) {
      const prod2 = products[(i * 2 + 5) % products.length]
      items.push(buildSnapshot(prod2, 1, i + 1))
      orderedProductIds.add(String(prod2._id))
    }

    const subtotal = items.reduce((sum, it) => sum + it.price * it.quantity, 0)
    const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : DEFAULT_SHIPPING_FEE
    const total = subtotal + shippingFee
    const createdAt = new Date(now - i * 5 * 60 * 60 * 1000)

    const statusHistory = [
      { status: 'pending', note: 'Khách đặt đơn hàng mới', changedBy: 'Hệ thống', changedAt: createdAt },
    ]
    if (['confirmed', 'shipping', 'completed'].includes(status)) {
      statusHistory.push({
        status: 'confirmed',
        note: 'Đã xác nhận đơn và chuẩn bị hàng',
        changedBy: 'Admin',
        changedAt: new Date(createdAt.getTime() + 30 * 60 * 1000),
      })
    }
    if (['shipping', 'completed'].includes(status)) {
      statusHistory.push({
        status: 'shipping',
        note: 'Đã bàn giao cho đơn vị vận chuyển',
        changedBy: 'Admin',
        changedAt: new Date(createdAt.getTime() + 2 * 60 * 60 * 1000),
      })
    }
    if (status === 'completed') {
      statusHistory.push({
        status: 'completed',
        note: 'Giao hàng thành công',
        changedBy: 'Admin',
        changedAt: new Date(createdAt.getTime() + 24 * 60 * 60 * 1000),
      })
    }
    if (status === 'cancelled') {
      statusHistory.push({
        status: 'cancelled',
        note: 'Khách yêu cầu đổi mẫu khác (đã hoàn tồn kho)',
        changedBy: 'Admin',
        changedAt: new Date(createdAt.getTime() + 45 * 60 * 1000),
      })
    }

    ordersToInsert.push({
      code: `TV${843000 - i * 13}`,
      customerName: customer.name,
      phone: customer.phone,
      address: customer.address,
      note: i % 4 === 0 ? 'Gọi trước khi giao 15 phút' : '',
      items,
      itemSummary: buildItemSummary(items),
      subtotal,
      shippingFee,
      total,
      paymentMethod,
      paymentStatus,
      status,
      cancelReason: status === 'cancelled' ? 'Khách yêu cầu đổi mẫu khác' : '',
      stockRestored: status === 'cancelled',
      statusHistory,
      createdAt,
      updatedAt: createdAt,
    })
  }

  await Order.insertMany(ordersToInsert)
  await Product.updateMany(
    { _id: mongoose.trusted({ $in: [...orderedProductIds] }) },
    { $set: { hasOrders: true } },
  )

  console.log(`Seed thành công: ${ordersToInsert.length} đơn hàng mẫu trên ${CUSTOMERS.length} khách hàng.`)
  await disconnectDB()
}

seedOrders().catch(async (err) => {
  console.error('Lỗi seed đơn hàng:', err)
  await disconnectDB()
  process.exit(1)
})
