import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  buildItemSummary,
  mergeOrderItems,
} from '../../src/services/admin/orders/orderHelper.js'
import { toPublicOrder } from '../../src/services/user/orders/orderPublicHelper.js'

describe('orderHelper.mergeOrderItems', () => {
  it('gộp các dòng trùng (productId, variantId) và sắp xếp cố định theo khóa', () => {
    const merged = mergeOrderItems([
      { productId: 'prod-b', variantId: null, quantity: 2 },
      { productId: 'prod-a', variantId: 'var-1', quantity: 3 },
      { productId: 'prod-b', variantId: '', quantity: 4 },
      { productId: 'prod-a', variantId: 'var-1', quantity: 2 },
    ])

    assert.deepEqual(merged, [
      { productId: 'prod-a', variantId: 'var-1', quantity: 5 },
      { productId: 'prod-b', variantId: null, quantity: 6 },
    ])
  })

  it('chặn tổng số lượng sau khi gộp vượt trần 100', () => {
    assert.throws(
      () =>
        mergeOrderItems([
          { productId: 'prod-a', variantId: null, quantity: 60 },
          { productId: 'prod-a', variantId: null, quantity: 41 },
        ]),
      (err) => err.status === 400 && /100/.test(err.message),
    )
  })
})

describe('orderHelper.buildItemSummary', () => {
  it('ghép tên sản phẩm, phân loại và số lượng chuẩn xác', () => {
    const summary = buildItemSummary([
      { productName: 'Điếu tre', variantName: 'Màu Cafe', quantity: 2 },
      { productName: 'Điếu bát', variantName: '', quantity: 1 },
    ])
    assert.equal(summary, 'Điếu tre (Màu Cafe) × 2, Điếu bát × 1')
  })
})

describe('orderPublicHelper.toPublicOrder', () => {
  it('loại bỏ các trường nội bộ nhưng giữ nguyên dữ liệu công khai của đơn', () => {
    const pub = toPublicOrder({
      code: 'TV123456',
      customerName: 'Nguyễn Văn A',
      total: 350000,
      idempotencyKey: 'secret-key-1234567890',
      payloadHash: 'abc123',
      stockRestored: false,
      userId: '507f1f77bcf86cd799439011',
    })

    assert.equal(pub.code, 'TV123456')
    assert.equal(pub.total, 350000)
    assert.equal('idempotencyKey' in pub, false)
    assert.equal('payloadHash' in pub, false)
    assert.equal('stockRestored' in pub, false)
    assert.equal('userId' in pub, false)
  })
})
