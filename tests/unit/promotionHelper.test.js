import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  calcSalePrice,
  getMinPositivePrice,
  getPromotionStatus,
} from '../../src/utils/promotionHelper.js'

describe('promotionHelper.calcSalePrice', () => {
  it('tính đúng giá giảm theo % và làm tròn lên hàng nghìn', () => {
    assert.equal(calcSalePrice(240000, { type: 'percent', value: 15 }), 204000)
    assert.equal(calcSalePrice(255000, { type: 'percent', value: 15 }), 217000)
    assert.equal(calcSalePrice(200000, { type: 'percent', value: 50 }), 100000)
  })

  it('kẹp mức giảm theo % ở tối đa 50%', () => {
    assert.equal(calcSalePrice(200000, { type: 'percent', value: 80 }), 100000)
    assert.equal(calcSalePrice(200000, { type: 'percent', value: 100 }), 100000)
  })

  it('tính đúng giảm cố định và kẹp trần 50% (không bao giờ về 0đ)', () => {
    assert.equal(calcSalePrice(200000, { type: 'fixed', value: 30000 }), 170000)
    // Khi Admin hạ giá SP sau khi tạo CT giảm 100k: phải kẹp 50%, không được về 0đ hay giảm 83%
    assert.equal(calcSalePrice(120000, { type: 'fixed', value: 100000 }), 60000)
    assert.equal(calcSalePrice(50000, { type: 'fixed', value: 100000 }), 25000)
    assert.equal(calcSalePrice(1000, { type: 'fixed', value: 100000 }), 1000)
  })

  it('trả nguyên giá với giá Liên hệ (0đ), mức giảm không hợp lệ hoặc làm tròn không đổi giá', () => {
    assert.equal(calcSalePrice(0, { type: 'percent', value: 20 }), 0)
    assert.equal(calcSalePrice(-5000, { type: 'percent', value: 20 }), 0)
    assert.equal(calcSalePrice(100000, null), 100000)
    assert.equal(calcSalePrice(100000, { type: 'percent', value: 0 }), 100000)
    assert.equal(calcSalePrice(50000, { type: 'percent', value: 1 }), 50000)
    assert.equal(calcSalePrice(100000, { type: 'unknown', value: 20 }), 100000)
  })
})

describe('promotionHelper.getPromotionStatus', () => {
  const now = new Date('2026-12-25T10:00:00Z')

  it('trả đúng các trạng thái active, upcoming, ended, disabled', () => {
    assert.equal(
      getPromotionStatus(
        { isActive: true, startAt: '2026-12-25T10:00:00Z', endAt: '2026-12-26T10:00:00Z' },
        now,
      ),
      'active',
    )
    assert.equal(
      getPromotionStatus(
        { isActive: true, startAt: '2026-12-26T00:00:00Z', endAt: '2026-12-27T00:00:00Z' },
        now,
      ),
      'upcoming',
    )
    assert.equal(
      getPromotionStatus(
        { isActive: true, startAt: '2026-12-20T00:00:00Z', endAt: '2026-12-25T10:00:00Z' },
        now,
      ),
      'ended',
    )
    assert.equal(
      getPromotionStatus(
        { isActive: false, startAt: '2026-12-20T00:00:00Z', endAt: '2026-12-28T00:00:00Z' },
        now,
      ),
      'disabled',
    )
  })
})

describe('promotionHelper.getMinPositivePrice', () => {
  it('lấy giá dương thấp nhất cho cả SP đơn và SP biến thể', () => {
    assert.equal(getMinPositivePrice({ price: 250000, variants: [] }), 250000)
    assert.equal(getMinPositivePrice({ price: 0, variants: [] }), 0)
    assert.equal(
      getMinPositivePrice({
        price: 0,
        variants: [{ price: 0 }, { price: 320000 }, { price: 280000 }],
      }),
      280000,
    )
    assert.equal(
      getMinPositivePrice({ price: 0, variants: [{ price: 0 }, { price: 0 }] }),
      0,
    )
  })
})
