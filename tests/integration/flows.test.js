import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import mongoose from 'mongoose'

// Integration tests chỉ chạy khi cung cấp TEST_MONGODB_URI (MongoDB Replica Set riêng cho test)
const TEST_URI = process.env.TEST_MONGODB_URI

describe('Integration flows (MongoDB Replica Set)', { skip: !TEST_URI }, () => {
  let Category
  let Product
  let Promotion
  let Order
  let createCategory
  let createProduct
  let updateProduct
  let deleteProduct
  let createPromotion
  let togglePromotion
  let listPublicProducts
  let createPublicOrder
  let updateOrderStatus
  let confirmOrderReturnStock

  before(async () => {
    process.env.MONGODB_URI = TEST_URI
    process.env.JWT_ACCESS_SECRET ||= 'test-secret-key-at-least-32-characters-long'

    await mongoose.connect(TEST_URI, { serverSelectionTimeoutMS: 5000 })
    ;({ Category } = await import('../../src/models/Category.js'))
    ;({ Product } = await import('../../src/models/Product.js'))
    ;({ Promotion } = await import('../../src/models/Promotion.js'))
    ;({ Order } = await import('../../src/models/Order.js'))
    ;({ createCategory } = await import('../../src/services/admin/categories/createCategory.js'))
    ;({ createProduct } = await import('../../src/services/admin/products/createProduct.js'))
    ;({ updateProduct } = await import('../../src/services/admin/products/updateProduct.js'))
    ;({ deleteProduct } = await import('../../src/services/admin/products/deleteProduct.js'))
    ;({ createPromotion } = await import('../../src/services/admin/promotions/createPromotion.js'))
    ;({ togglePromotion } = await import('../../src/services/admin/promotions/togglePromotion.js'))
    ;({ listPublicProducts } = await import('../../src/services/user/products/listPublicProducts.js'))
    ;({ createPublicOrder } = await import('../../src/services/user/orders/createPublicOrder.js'))
    ;({ updateOrderStatus } = await import('../../src/services/admin/orders/updateOrderStatus.js'))
    ;({ confirmOrderReturnStock } = await import(
      '../../src/services/admin/orders/confirmOrderReturnStock.js'
    ))

    await Promise.all([
      Order.deleteMany({}),
      Promotion.deleteMany({}),
      Product.deleteMany({}),
      Category.deleteMany({}),
    ])
  })

  after(async () => {
    if (mongoose.connection.readyState === 1) {
      await Promise.all([
        Order.deleteMany({}),
        Promotion.deleteMany({}),
        Product.deleteMany({}),
        Category.deleteMany({}),
      ])
      await mongoose.disconnect()
    }
  })

  it('sort price_asc / price_desc hoạt động đúng cho cả SP đơn, SP biến thể và SP Liên hệ', async () => {
    const cat = await createCategory({ name: 'Danh mục Sort', code: '', note: '', parentId: null, isActive: true })
    await createProduct({
      name: 'SP Biến Thể Đắt',
      categoryId: String(cat._id),
      hasVariants: true,
      price: 0,
      stock: 0,
      variants: [
        { name: 'V1', imageIndex: 0, price: 800000, stock: 5 },
        { name: 'V2', imageIndex: 0, price: 900000, stock: 5 },
      ],
      images: [{ src: '/a.png', alt: 'a' }],
      badge: '',
      status: 'active',
      description: '',
      material: '',
      origin: 'Trung Vân',
    })
    await createProduct({
      name: 'SP Đơn Rẻ',
      categoryId: String(cat._id),
      hasVariants: false,
      price: 150000,
      stock: 5,
      variants: [],
      images: [{ src: '/a.png', alt: 'a' }],
      badge: '',
      status: 'active',
      description: '',
      material: '',
      origin: 'Trung Vân',
    })
    await createProduct({
      name: 'SP Liên Hệ',
      categoryId: String(cat._id),
      hasVariants: false,
      price: 0,
      stock: 5,
      variants: [],
      images: [{ src: '/a.png', alt: 'a' }],
      badge: '',
      status: 'active',
      description: '',
      material: '',
      origin: 'Trung Vân',
    })

    const asc = await listPublicProducts({ categoryId: String(cat._id), sort: 'price_asc' })
    assert.deepEqual(
      asc.items.map((p) => p.name),
      ['SP Đơn Rẻ', 'SP Biến Thể Đắt', 'SP Liên Hệ'],
    )

    const desc = await listPublicProducts({ categoryId: String(cat._id), sort: 'price_desc' })
    assert.deepEqual(
      desc.items.map((p) => p.name),
      ['SP Biến Thể Đắt', 'SP Đơn Rẻ', 'SP Liên Hệ'],
    )
  })

  it('chặn hạ giá SP làm vượt trần 50% của CT khuyến mãi, chặn xóa SP đang trong CT bật, và chặn bật lại CT quá hạn', async () => {
    const cat = await createCategory({ name: 'Danh mục KM', code: '', note: '', parentId: null, isActive: true })
    const prod = await createProduct({
      name: 'Điếu Tre KM',
      categoryId: String(cat._id),
      hasVariants: false,
      price: 200000,
      stock: 10,
      variants: [],
      images: [{ src: '/a.png', alt: 'a' }],
      badge: '',
      status: 'active',
      description: '',
      material: '',
      origin: 'Trung Vân',
    })

    const now = Date.now()
    await createPromotion({
      name: 'Giảm 80k',
      description: '',
      type: 'fixed',
      value: 80000,
      startAt: new Date(now - 60_000).toISOString(),
      endAt: new Date(now + 3600_000).toISOString(),
      isActive: true,
      productIds: [String(prod._id)],
    })

    // Hạ giá xuống 100k -> 80k > 50% của 100k -> phải bị chặn 400
    await assert.rejects(
      () =>
        updateProduct(String(prod._id), {
          name: 'Điếu Tre KM',
          categoryId: String(cat._id),
          hasVariants: false,
          price: 100000,
          stock: 10,
          variants: [],
          images: [{ src: '/a.png', alt: 'a' }],
          badge: '',
          status: 'active',
          description: '',
          material: '',
          origin: 'Trung Vân',
        }),
      (err) => err.status === 400,
    )

    // Xóa SP đang trong CT bật -> phải bị chặn 409
    await assert.rejects(() => deleteProduct(String(prod._id)), (err) => err.status === 409)

    // CT đã tắt nhưng quá hạn -> toggle phải bị chặn 400
    const expiredDisabled = await Promotion.create({
      name: 'CT Quá Hạn Đã Tắt',
      type: 'percent',
      value: 10,
      startAt: new Date(now - 7200_000),
      endAt: new Date(now - 3600_000),
      isActive: false,
      productIds: [prod._id],
    })
    await assert.rejects(
      () => togglePromotion(String(expiredDisabled._id)),
      (err) => err.status === 400,
    )
  })

  it('đặt hàng đồng thời chiếc cuối cùng, Idempotency-Key replay & hủy đơn shipping chờ hoàn kho', async () => {
    const cat = await createCategory({ name: 'Danh mục Order', code: '', note: '', parentId: null, isActive: true })
    const prod = await createProduct({
      name: 'Điếu Giới Hạn',
      categoryId: String(cat._id),
      hasVariants: false,
      price: 300000,
      stock: 1,
      variants: [],
      images: [{ src: '/a.png', alt: 'a' }],
      badge: '',
      status: 'active',
      description: '',
      material: '',
      origin: 'Trung Vân',
    })

    const basePayload = {
      customerName: 'Khách Test',
      phone: '0912345678',
      address: '123 Cầu Giấy, Hà Nội',
      note: '',
      paymentMethod: 'cod',
      items: [{ productId: String(prod._id), variantId: null, quantity: 1 }],
    }

    // 2 khách đặt cùng lúc chiếc cuối -> chỉ đúng 1 thành công
    const results = await Promise.allSettled([
      createPublicOrder(basePayload, null, 'idem-key-concurrent-0001'),
      createPublicOrder(
        { ...basePayload, phone: '0987654321' },
        null,
        'idem-key-concurrent-0002',
      ),
    ])
    const fulfilled = results.filter((r) => r.status === 'fulfilled')
    const rejected = results.filter((r) => r.status === 'rejected')
    assert.equal(fulfilled.length, 1)
    assert.equal(rejected.length, 1)
    assert.equal(rejected[0].reason.status, 409)

    const createdOrder = fulfilled[0].value.order
    const freshAfterOrder = await Product.findById(prod._id).lean()
    assert.equal(freshAfterOrder.stock, 0)

    // Chuyển pending -> confirmed -> shipping -> hủy (chưa cộng kho) -> xác nhận hoàn kho (cộng về 1)
    await updateOrderStatus(String(createdOrder._id), { status: 'confirmed' }, 'Admin')
    await updateOrderStatus(String(createdOrder._id), { status: 'shipping' }, 'Admin')
    await updateOrderStatus(String(createdOrder._id), { status: 'cancelled', note: 'Khách không nhận' }, 'Admin')

    const afterCancelShipping = await Product.findById(prod._id).lean()
    assert.equal(afterCancelShipping.stock, 0)

    await confirmOrderReturnStock(String(createdOrder._id), 'Admin')
    const afterRestore = await Product.findById(prod._id).lean()
    assert.equal(afterRestore.stock, 1)

    // Hoàn kho lần 2 phải bị chặn 409
    await assert.rejects(
      () => confirmOrderReturnStock(String(createdOrder._id), 'Admin'),
      (err) => err.status === 409,
    )
  })
})
