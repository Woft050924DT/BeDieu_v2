import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import mongoose from 'mongoose'
import { Product } from '../../src/models/Product.js'
import { buildStockFilter } from '../../src/services/admin/products/listProducts.js'
import {
  assertProductRules,
  buildProductFields,
  computeProductMinPrice,
} from '../../src/services/admin/products/productHelper.js'

describe('productHelper.computeProductMinPrice', () => {
  it('tính đúng giá nhỏ nhất cho SP đơn, SP biến thể và SP Liên hệ', () => {
    assert.equal(computeProductMinPrice({ price: 180000, variants: [] }), 180000)
    assert.equal(computeProductMinPrice({ price: 0, variants: [] }), 0)
    assert.equal(
      computeProductMinPrice({
        price: 0,
        variants: [{ price: 300000 }, { price: 250000 }, { price: 0 }],
      }),
      250000,
    )
  })
})

describe('productHelper.buildProductFields', () => {
  it('đồng bộ minPrice khi tạo/sửa SP có biến thể', () => {
    const fields = buildProductFields({
      name: 'Điếu tre Trung Vân',
      categoryId: '507f1f77bcf86cd799439011',
      hasVariants: true,
      price: 999999,
      stock: 50,
      variants: [
        { name: 'Màu Cafe', imageIndex: 0, price: 280000, stock: 5 },
        { name: 'Màu Đen', imageIndex: 5, price: 250000, stock: 3 },
      ],
      images: [{ src: '/a.png', alt: '' }],
      badge: 'Hot',
      status: 'active',
      description: 'Mô tả',
      material: 'Tre',
      origin: '',
    })

    assert.equal(fields.price, 0)
    assert.equal(fields.minPrice, 250000)
    assert.equal(fields.stock, 0)
    assert.equal(fields.variants[1].imageIndex, 0)
    assert.equal(fields.origin, 'Điếu Cày Trung Vân')
  })
})

describe('productHelper.assertProductRules', () => {
  it('chặn SP đang bán không có ảnh, có phân loại rỗng hoặc trùng tên phân loại', () => {
    assert.throws(
      () => assertProductRules({ status: 'active', images: [], hasVariants: false, variants: [] }),
      (err) => err.status === 400,
    )
    assert.throws(
      () =>
        assertProductRules({
          status: 'hidden',
          images: [],
          hasVariants: true,
          variants: [],
        }),
      (err) => err.status === 400,
    )
    assert.throws(
      () =>
        assertProductRules({
          status: 'active',
          images: [{ src: '/a.png' }],
          hasVariants: true,
          variants: [{ name: 'Màu Đen' }, { name: 'màu đen' }],
        }),
      (err) => err.status === 400 && /trùng tên/.test(err.message),
    )
  })
})

describe('listProducts.buildStockFilter (tương thích sanitizeFilter: true)', () => {
  it('không bị sanitizeFilter bọc thành $eq và cast hợp lệ với cả stock=low và stock=out', () => {
    for (const stockMode of ['low', 'out']) {
      const q = Product.find({ status: 'active', $or: buildStockFilter(stockMode) })
      mongoose.sanitizeFilter(q.getFilter())
      q.cast(Product)

      const serialized = JSON.stringify(q.getFilter())
      assert.doesNotMatch(serialized, /"\$eq":\{"\$exists"/)
      assert.doesNotMatch(serialized, /"\$eq":\{"\$lte"/)
    }
    assert.equal(buildStockFilter('all'), null)
  })
})
