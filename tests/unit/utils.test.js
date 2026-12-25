import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { z } from 'zod'
import { filterActiveCategories } from '../../src/utils/categoryTree.js'
import { formatDate, formatDateTime } from '../../src/utils/date.js'
import { formatZodIssueMessage } from '../../src/utils/enrollHandler.js'
import { buildPaginationMeta, parsePagination } from '../../src/utils/pagination.js'
import { generateCategoryCode, slugify } from '../../src/utils/slug.js'
import { normalizePhone, requiredText, vnPhone } from '../../src/utils/zod.js'

describe('utils/zod phone validation', () => {
  it('chuẩn hóa và chấp nhận SĐT Việt Nam hợp lệ', () => {
    assert.equal(normalizePhone('+84 912-345.678'), '0912345678')
    assert.equal(normalizePhone('84397491105'), '0397491105')
    assert.equal(vnPhone().parse('0397 491 105'), '0397491105')
    assert.equal(vnPhone().parse('+84812345678'), '0812345678')
  })

  it('từ chối SĐT sai đầu số hoặc sai độ dài với thông báo tiếng Việt', () => {
    for (const bad of ['0123456789', '0291234567', '091234567', '09123456789', 'abc', '']) {
      const res = vnPhone().safeParse(bad)
      assert.equal(res.success, false, `Expected ${bad} to fail`)
      assert.match(res.error.issues[0].message, /Số điện thoại không hợp lệ/)
    }
  })
})

describe('utils/date', () => {
  it('formatDate trả đúng định dạng dd/MM/yyyy theo múi giờ Việt Nam', () => {
    assert.equal(formatDate(new Date('2026-12-25T09:00:00Z')), '25/12/2026')
    assert.equal(formatDate(new Date('2026-12-25T18:00:00Z')), '26/12/2026')
    assert.equal(formatDate(null), '')
    assert.equal(formatDate('invalid'), '')
    assert.match(formatDateTime(new Date('2026-12-25T09:00:00Z')), /25\/12\/2026/)
  })
})

describe('utils/slug & generateCategoryCode', () => {
  it('xử lý tiếng Việt có dấu, đ/Đ và giới hạn chiều dài mã danh mục <= 52 ký tự', () => {
    assert.equal(slugify('Điếu Tre Bọc Đồng Trung Vân'), 'dieu-tre-boc-dong-trung-van')
    assert.equal(generateCategoryCode('Điếu tre'), 'DM-DIEU-TRE')
    assert.equal(generateCategoryCode('   '), 'DM')

    const longCode = generateCategoryCode('Điếu cày nghệ nhân chạm khắc rồng phượng thủ công '.repeat(3))
    assert.ok(longCode.length <= 52, `Expected <= 52, got ${longCode.length}`)
    assert.ok(longCode.startsWith('DM-'))
    assert.ok(!longCode.endsWith('-'))
  })
})

describe('utils/enrollHandler.formatZodIssueMessage', () => {
  it('dịch lỗi Zod tiếng Anh mặc định sang tiếng Việt và giữ nguyên lỗi tiếng Việt tùy chỉnh', () => {
    const schema = z.object({
      address: requiredText(5),
      price: z.number().int().min(0),
      phone: vnPhone(),
    })

    const r1 = schema.safeParse({ address: '123456', price: 10.5, phone: '123' })
    assert.equal(r1.success, false)
    const messages = r1.error.issues.map(formatZodIssueMessage)
    assert.match(messages[0], /Địa chỉ không được vượt quá 5 ký tự/)
    assert.match(messages[1], /Giá bán phải là số nguyên hợp lệ/)
    assert.match(messages[2], /Số điện thoại không hợp lệ/)
  })
})

describe('utils/categoryTree.filterActiveCategories', () => {
  it('ẩn toàn bộ nhánh con khi danh mục cha ẩn và chống vòng lặp vô hạn', () => {
    const active = filterActiveCategories([
      { _id: '1', parentId: null, isActive: true },
      { _id: '2', parentId: '1', isActive: false },
      { _id: '3', parentId: '2', isActive: true },
      { _id: '4', parentId: '1', isActive: true },
      { _id: '5', parentId: '6', isActive: true },
      { _id: '6', parentId: '5', isActive: true },
    ])
    const ids = active.map((c) => c._id)
    assert.deepEqual(ids.includes('1'), true)
    assert.deepEqual(ids.includes('4'), true)
    assert.deepEqual(ids.includes('2'), false)
    assert.deepEqual(ids.includes('3'), false)
  })
})

describe('utils/pagination', () => {
  it('chuẩn hóa page/limit âm, lớn hơn maxLimit và kẹp currentPage theo totalPages', () => {
    assert.deepEqual(parsePagination({ page: '-2', limit: '999' }, { defaultLimit: 10, maxLimit: 50 }), {
      page: 1,
      limit: 50,
      skip: 0,
    })
    assert.deepEqual(buildPaginationMeta({ total: 25, page: 10, limit: 10 }), {
      page: 3,
      limit: 10,
      total: 25,
      totalPages: 3,
      hasPrev: true,
      hasNext: false,
    })
    assert.deepEqual(buildPaginationMeta({ total: 0, page: 2, limit: 10 }), {
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 1,
      hasPrev: false,
      hasNext: false,
    })
  })
})
