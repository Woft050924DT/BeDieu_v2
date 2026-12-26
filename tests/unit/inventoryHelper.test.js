import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  computeLineCost,
  computeOrderCostAndProfit,
  computeReversedAverageCost,
  computeWeightedAverageCost,
  stripOrderCostFields,
} from '../../src/utils/costHelper.js'

describe('costHelper', () => {
  it('computeLineCost sums material, labor, other costs and rounds unitCost', () => {
    const res = computeLineCost({
      quantity: 10,
      materialCost: 800000,
      laborCost: 400000,
      otherCost: 55000,
    })
    assert.equal(res.lineTotalCost, 1255000)
    assert.equal(res.unitCost, 125500)

    const zero = computeLineCost({ quantity: 5, materialCost: 0, laborCost: 0, otherCost: 0 })
    assert.equal(zero.lineTotalCost, 0)
    assert.equal(zero.unitCost, 0)
  })

  it('computeWeightedAverageCost computes moving weighted average accurately', () => {
    // Tồn cũ 0 -> lấy giá mới
    assert.equal(
      computeWeightedAverageCost({ oldStock: 0, oldAvgCost: 0, addedQty: 10, addedUnitCost: 120000 }),
      120000,
    )
    // Tồn cũ có hàng nhưng chưa khai báo giá vốn (oldAvgCost = 0) -> lấy giá mới
    assert.equal(
      computeWeightedAverageCost({ oldStock: 5, oldAvgCost: 0, addedQty: 10, addedUnitCost: 140000 }),
      140000,
    )
    // 10 @ 120k + 10 @ 140k = 20 @ 130k
    assert.equal(
      computeWeightedAverageCost({
        oldStock: 10,
        oldAvgCost: 120000,
        addedQty: 10,
        addedUnitCost: 140000,
      }),
      130000,
    )
  })

  it('computeReversedAverageCost restores previous avgCost on batch cancel', () => {
    // Hủy ngay lập tức khi chưa có biến động xen giữa
    assert.equal(
      computeReversedAverageCost({
        currentStock: 20,
        currentAvgCost: 130000,
        removedQty: 10,
        removedUnitCost: 140000,
        prevStock: 10,
        prevAvgCost: 120000,
      }),
      120000,
    )
    // Tồn về 0 -> avgCost về 0
    assert.equal(
      computeReversedAverageCost({
        currentStock: 10,
        currentAvgCost: 140000,
        removedQty: 10,
        removedUnitCost: 140000,
        prevStock: 0,
        prevAvgCost: 0,
      }),
      0,
    )
    // Có biến động xen giữa -> tính ngược bình quân và kẹp >= 0
    assert.equal(
      computeReversedAverageCost({
        currentStock: 15,
        currentAvgCost: 130000,
        removedQty: 5,
        removedUnitCost: 150000,
        prevStock: 10,
        prevAvgCost: 120000,
      }),
      120000,
    )
  })

  it('computeOrderCostAndProfit computes grossProfit excluding shipping and flags missing cost', () => {
    const res = computeOrderCostAndProfit(
      [
        { unitCost: 150000, quantity: 2 },
        { unitCost: 80000, quantity: 1 },
      ],
      600000,
    )
    assert.equal(res.costTotal, 380000)
    assert.equal(res.grossProfit, 220000)
    assert.equal(res.hasMissingCost, false)

    const missing = computeOrderCostAndProfit(
      [
        { unitCost: 0, quantity: 1 },
        { unitCost: 100000, quantity: 1 },
      ],
      350000,
    )
    assert.equal(missing.costTotal, 100000)
    assert.equal(missing.grossProfit, 250000)
    assert.equal(missing.hasMissingCost, true)

    // Bán lỗ -> grossProfit âm hợp lệ
    const loss = computeOrderCostAndProfit([{ unitCost: 200000, quantity: 1 }], 150000)
    assert.equal(loss.grossProfit, -50000)
  })

  it('stripOrderCostFields removes all cost and profit fields from order and items', () => {
    const order = {
      code: 'TV123456',
      total: 500000,
      costTotal: 250000,
      grossProfit: 250000,
      hasMissingCost: false,
      items: [
        { productName: 'Điếu Tre', price: 250000, unitCost: 125000, quantity: 2 },
      ],
    }
    const stripped = stripOrderCostFields(order)
    assert.equal('costTotal' in stripped, false)
    assert.equal('grossProfit' in stripped, false)
    assert.equal('hasMissingCost' in stripped, false)
    assert.equal('unitCost' in stripped.items[0], false)
    assert.equal(stripped.total, 500000)
    assert.equal(stripped.items[0].price, 250000)
  })
})
