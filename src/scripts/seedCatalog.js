import { connectDB, disconnectDB } from '../config/db.js'
import { Category } from '../models/Category.js'
import { Product } from '../models/Product.js'
import { slugify } from '../utils/slug.js'

const CATEGORY_SEEDS = [
  // Cấp 1 (5 danh mục gốc)
  {
    key: 'tre',
    name: 'Điếu tre',
    code: 'DM-TRE',
    note: 'Các dòng điếu cày làm từ tre già, tre gai tuyển chọn thủ công',
    parentKey: null,
    sortOrder: 0,
    isActive: true,
  },
  {
    key: 'bat',
    name: 'Điếu bát',
    code: 'DM-BAT',
    note: 'Điếu bát gốm sứ, men rạn cổ truyền thống Bát Tràng',
    parentKey: null,
    sortOrder: 1,
    isActive: true,
  },
  {
    key: 'coi',
    name: 'Điếu cối',
    code: 'DM-COI',
    note: 'Điếu cối gọn nhẹ, chắc chắn, tiện mang theo khi di chuyển',
    parentKey: null,
    sortOrder: 2,
    isActive: true,
  },
  {
    key: 'go',
    name: 'Điếu gỗ',
    code: 'DM-GO',
    note: 'Điếu gỗ quý chạm khắc thủ công, thích hợp trưng bày và biếu tặng',
    parentKey: null,
    sortOrder: 3,
    isActive: true,
  },
  {
    key: 'nua',
    name: 'Điếu nứa',
    code: 'DM-NUA',
    note: 'Điếu nứa ống dài, kêu giòn, hút êm đặc trưng vùng cao',
    parentKey: null,
    sortOrder: 4,
    isActive: true,
  },

  // Cấp 2 — Điếu tre
  {
    key: 'tre-gai',
    name: 'Điếu tre gai',
    code: 'DM-TRE-GAI',
    note: 'Tre gai già trên 5 năm, thân dày, lên nước bóng đẹp',
    parentKey: 'tre',
    sortOrder: 0,
    isActive: true,
  },
  {
    key: 'tre-boc-dong',
    name: 'Điếu tre bọc đồng',
    code: 'DM-TRE-DONG',
    note: 'Điếu tre bọc đồng nguyên chất chống nứt, họa tiết tinh xảo',
    parentKey: 'tre',
    sortOrder: 1,
    isActive: true,
  },
  {
    key: 'tre-mini',
    name: 'Điếu tre mini du lịch',
    code: 'DM-TRE-MINI',
    note: 'Kích thước gọn 40–45cm, chống đổ nước, tiện đi xa',
    parentKey: 'tre',
    sortOrder: 2,
    isActive: true,
  },
  // Cấp 3 — dưới Điếu tre bọc đồng
  {
    key: 'tre-dong-rong',
    name: 'Điếu tre bọc đồng rồng phượng',
    code: 'DM-TRE-DONG-RP',
    note: 'Phiên bản chạm nổi rồng phượng thủ công cao cấp',
    parentKey: 'tre-boc-dong',
    sortOrder: 0,
    isActive: true,
  },

  // Cấp 2 — Điếu bát
  {
    key: 'bat-men-ran',
    name: 'Điếu bát men rạn',
    code: 'DM-BAT-MR',
    note: 'Men rạn cổ truyền thống, càng dùng càng lên màu đẹp',
    parentKey: 'bat',
    sortOrder: 0,
    isActive: true,
  },
  {
    key: 'bat-gom-bt',
    name: 'Điếu bát gốm Bát Tràng',
    code: 'DM-BAT-BT',
    note: 'Gốm Bát Tràng vẽ tay họa tiết sơn thủy, trúc lâm',
    parentKey: 'bat',
    sortOrder: 1,
    isActive: true,
  },
  {
    key: 'bat-boc-dong',
    name: 'Điếu bát bọc đồng cổ',
    code: 'DM-BAT-DONG',
    note: 'Bát gốm bọc viền đồng vàng giả cổ sang trọng',
    parentKey: 'bat',
    sortOrder: 2,
    isActive: true,
  },

  // Cấp 2 — Điếu cối
  {
    key: 'coi-go',
    name: 'Điếu cối gỗ tự nhiên',
    code: 'DM-COI-GO',
    note: 'Điếu cối tiện từ gỗ hương, gỗ cẩm nguyên khối',
    parentKey: 'coi',
    sortOrder: 0,
    isActive: true,
  },
  {
    key: 'coi-da',
    name: 'Điếu cối bọc da',
    code: 'DM-COI-DA',
    note: 'Thân bọc da bò khâu tay êm ái, bền đẹp',
    parentKey: 'coi',
    sortOrder: 1,
    isActive: false,
  },

  // Cấp 2 — Điếu gỗ
  {
    key: 'go-huong',
    name: 'Điếu gỗ hương',
    code: 'DM-GO-HUONG',
    note: 'Gỗ hương đỏ tự nhiên, vân mịn, thoảng mùi thơm nhẹ',
    parentKey: 'go',
    sortOrder: 0,
    isActive: true,
  },
  {
    key: 'go-trac',
    name: 'Điếu gỗ trắc',
    code: 'DM-GO-TRAC',
    note: 'Gỗ trắc đỏ đen quý hiếm, nặng tay, bền bỉ theo năm tháng',
    parentKey: 'go',
    sortOrder: 1,
    isActive: true,
  },
  {
    key: 'go-cam',
    name: 'Điếu gỗ cẩm lai',
    code: 'DM-GO-CAM',
    note: 'Gỗ cẩm lai vân chun độc bản, chạm khắc tinh tế',
    parentKey: 'go',
    sortOrder: 2,
    isActive: true,
  },

  // Cấp 2 — Điếu nứa
  {
    key: 'nua-th',
    name: 'Điếu nứa Thanh Hóa',
    code: 'DM-NUA-TH',
    note: 'Nứa Thanh Hóa nỏ giòn, tiếng rít vang đặc trưng',
    parentKey: 'nua',
    sortOrder: 0,
    isActive: true,
  },
  {
    key: 'nua-tb',
    name: 'Điếu nứa Tây Bắc',
    code: 'DM-NUA-TB',
    note: 'Nứa rừng Tây Bắc tự nhiên, ống thẳng, thành dày',
    parentKey: 'nua',
    sortOrder: 1,
    isActive: true,
  },
  {
    key: 'nua-may',
    name: 'Điếu nứa đan mây',
    code: 'DM-NUA-MAY',
    note: 'Thân nứa bọc mây rừng đan thủ công chống trơn trượt',
    parentKey: 'nua',
    sortOrder: 2,
    isActive: true,
  },
]

const GROUP_TEMPLATES = {
  tre: {
    categoryKeys: ['tre-gai', 'tre-boc-dong', 'tre-mini', 'tre-dong-rong', 'tre'],
    images: [
      { src: '/Điếu đồng cafe.png', alt: 'Điếu tre bọc đồng màu cafe' },
      { src: '/Điếu đồng nâu.png', alt: 'Điếu tre bọc đồng màu nâu' },
      { src: '/Điếu đồng đen.png', alt: 'Điếu tre bọc đồng màu đen' },
      { src: '/Điều đồng vàng.png', alt: 'Điếu tre bọc đồng màu vàng' },
    ],
    material: 'Tre già tự nhiên và đồng nguyên chất',
    basePrice: 240000,
    names: [
      'Điếu tre gai già Thanh Hóa',
      'Điếu tre bọc đồng Trung Vân',
      'Điếu tre chạm rồng nổi thủ công',
      'Điếu tre mini du lịch chống đổ',
      'Điếu tre đốt trúc tự nhiên',
      'Điếu tre bọc đồng hoa văn trống đồng',
      'Điếu tre hun khói cổ điển',
      'Điếu tre gai mộc chân quỳ',
      'Điếu tre bọc đồng khảm tam khí',
      'Điếu tre ngắn gọn bỏ balo',
      'Điếu tre già sơn bóng 2 lớp',
      'Điếu tre chạm phượng hoàng cổ',
      'Điếu tre bọc đồng đen nhám',
      'Điếu tre gai chọn đốt đều',
      'Điếu tre bọc đồng trơn tối giản',
      'Điếu tre nghệ nhân khắc chữ thư pháp',
      'Điếu tre đặc biệt nỏ gỗ cẩm',
      'Điếu tre chống đổ phiên bản 2026',
      'Điếu tre chạm tứ linh cao cấp',
      'Điếu tre cổ điển ống 60cm',
    ],
    variantSets: [
      ['Màu Cafe', 'Màu Nâu', 'Màu Đen', 'Màu Vàng'],
      ['Size 55cm', 'Size 60cm', 'Size 65cm'],
      ['Bản thường', 'Bản chống đổ'],
    ],
  },
  bat: {
    categoryKeys: ['bat-men-ran', 'bat-gom-bt', 'bat-boc-dong', 'bat'],
    images: [{ src: '/Điếu đồng nâu.png', alt: 'Điếu bát gốm sứ thủ công' }],
    material: 'Gốm sứ Bát Tràng, đồng và xe điếu trúc',
    basePrice: 380000,
    names: [
      'Điếu bát men rạn cổ vẽ sơn thủy',
      'Điếu bát Bát Tràng họa tiết trúc lâm',
      'Điếu bát bọc đồng vàng chạm sen',
      'Điếu bát men lam vẽ rồng chầu',
      'Điếu bát gốm tử sa kèm xe trúc',
      'Điếu bát men ngọc lục bảo cổ điển',
      'Điếu bát họa tiết cá chép hóa rồng',
      'Điếu bát mini để bàn trà',
      'Điếu bát bọc đồng giả cổ cao cấp',
      'Điếu bát men rạn đắp nổi tứ quý',
      'Điếu bát vẽ hoa đào ngày xuân',
      'Điếu bát men nâu trầm phong cách xưa',
      'Điếu bát gốm vẽ tay tích cổ',
      'Điếu bát bọc đồng hoa văn mây cuốn',
      'Điếu bát dáng quả lê men trắng',
      'Điếu bát thủ công kèm khay gỗ hương',
      'Điếu bát nghệ nhân phiên bản giới hạn',
    ],
    variantSets: [
      ['Xe điếu trúc', 'Xe điếu đồng'],
      ['Size vừa', 'Size đại'],
    ],
  },
  coi: {
    categoryKeys: ['coi-go', 'coi-da', 'coi'],
    images: [{ src: '/Điếu đồng đen.png', alt: 'Điếu cối thủ công' }],
    material: 'Gỗ tự nhiên kết hợp da bò và đồng',
    basePrice: 460000,
    names: [
      'Điếu cối gỗ hương tiện nguyên khối',
      'Điếu cối bọc da bò khâu tay nâu',
      'Điếu cối mini chống đổ du lịch',
      'Điếu cối gỗ cẩm lai vân chun',
      'Điếu cối bọc da đen viền đồng',
      'Điếu cối cổ điển chân đế chắc chắn',
      'Điếu cối gỗ mun sừng cao cấp',
      'Điếu cối chạm hoa văn đồng cổ',
      'Điếu cối du lịch kèm túi vải bố',
      'Điếu cối nỏ đồng kêu thanh',
      'Điếu cối gỗ gõ đỏ đánh vecni',
      'Điếu cối bọc da màu bò sáp',
      'Điếu cối thủ công dáng bầu',
      'Điếu cối gỗ trắc phiên bản đặc biệt',
      'Điếu cối gọn nhẹ bỏ cốp xe',
    ],
    variantSets: [
      ['Màu Nâu da bò', 'Màu Đen tuyền'],
      ['Kèm bao da', 'Không bao da'],
    ],
  },
  go: {
    categoryKeys: ['go-huong', 'go-trac', 'go-cam', 'go'],
    images: [{ src: '/Điều đồng vàng.png', alt: 'Điếu gỗ chạm khắc' }],
    material: 'Gỗ quý tự nhiên nguyên khối',
    basePrice: 550000,
    names: [
      'Điếu gỗ hương đỏ chạm long phụng',
      'Điếu gỗ trắc đỏ đen nguyên khối',
      'Điếu gỗ cẩm lai vân chun tự nhiên',
      'Điếu gỗ hương đá bọc đồng vàng',
      'Điếu gỗ trắc chạm tứ linh thủ công',
      'Điếu gỗ mun hoa Lào cao cấp',
      'Điếu gỗ cẩm lai dáng trơn sang trọng',
      'Điếu gỗ hương chạm bát mã truy phong',
      'Điếu gỗ trắc khảm trai truyền thống',
      'Điếu gỗ gụ mật đánh bóng tay',
      'Điếu gỗ hương mini chống đổ',
      'Điếu gỗ cẩm lai chạm hoa sen nổi',
      'Điếu gỗ trắc đen viền bạc giả cổ',
      'Điếu gỗ hương kèm hộp quà biếu tặng',
      'Điếu gỗ quý nghệ nhân khắc rồng',
      'Điếu gỗ cẩm chỉ tuyển vân đẹp',
      'Điếu gỗ hương cổ điển ống 58cm',
    ],
    variantSets: [
      ['Ống 55cm', 'Ống 60cm'],
      ['Bọc đồng trơn', 'Bọc đồng chạm nổi'],
    ],
  },
  nua: {
    categoryKeys: ['nua-th', 'nua-tb', 'nua-may', 'nua'],
    images: [{ src: '/Điếu đồng cafe.png', alt: 'Điếu nứa tự nhiên' }],
    material: 'Nứa rừng già tự nhiên và mây đan',
    basePrice: 170000,
    names: [
      'Điếu nứa Thanh Hóa nỏ gỗ nhãn',
      'Điếu nứa Tây Bắc ống thẳng 60cm',
      'Điếu nứa đan mây rừng thủ công',
      'Điếu nứa mộc kêu giòn truyền thống',
      'Điếu nứa bọc đồng hai đầu gọn nhẹ',
      'Điếu nứa rừng già lên nước mật ong',
      'Điếu nứa mini đi phượt chống đổ',
      'Điếu nứa Thanh Hóa chân đế gỗ',
      'Điếu nứa đan mây họa tiết xương cá',
      'Điếu nứa Tây Bắc thành dày hút êm',
      'Điếu nứa bọc đồng đen tinh gọn',
      'Điếu nứa nỏ 2 tầng chống bắn nước',
      'Điếu nứa cổ điển dài 65cm',
      'Điếu nứa đan mây màu nâu trầm',
      'Điếu nứa mộc tuyển đốt thẳng',
      'Điếu nứa giá xưởng phổ thông',
    ],
    variantSets: [
      ['Nỏ thường', 'Nỏ kêu to'],
      ['Dài 55cm', 'Dài 62cm'],
    ],
  },
}

const BADGES = ['Bán chạy', 'Mới về', 'Thủ công', 'Cao cấp', '', '', '']

async function seed() {
  await connectDB()
  console.log('Đang xóa dữ liệu mẫu cũ của Category và Product...')
  await Product.deleteMany({})
  await Category.deleteMany({})

  // 1. Chèn 20 danh mục theo thứ tự cấp cha trước, con sau
  const keyToId = new Map()
  for (const item of CATEGORY_SEEDS) {
    const parentId = item.parentKey ? keyToId.get(item.parentKey) : null
    const doc = await Category.create({
      name: item.name,
      code: item.code,
      slug: slugify(item.name),
      note: item.note,
      parentId,
      sortOrder: item.sortOrder,
      isActive: item.isActive,
    })
    keyToId.set(item.key, doc._id)
  }

  // 2. Chèn 85 sản phẩm thực tế phân bổ đều qua các danh mục
  const productDocs = []
  let globalIndex = 0

  for (const [groupKey, group] of Object.entries(GROUP_TEMPLATES)) {
    group.names.forEach((name, idx) => {
      globalIndex += 1
      const catKey = group.categoryKeys[idx % group.categoryKeys.length]
      const categoryId = keyToId.get(catKey)
      const hasVariants = globalIndex % 3 === 0
      const basePrice = group.basePrice + (idx % 6) * 45000
      const isHidden = globalIndex % 9 === 0
      const hasOrders = globalIndex % 5 === 0
      const badge = BADGES[globalIndex % BADGES.length]

      // Tạo đủ các mức tồn kho: hết hàng (0), sắp hết (1-5), còn nhiều (8-35)
      let stock = 0
      let variants = []

      if (hasVariants) {
        const preset = group.variantSets[idx % group.variantSets.length]
        variants = preset.map((vName, vIdx) => {
          let vStock = 6 + ((globalIndex + vIdx * 3) % 20)
          if (globalIndex % 12 === 0 && vIdx === 0) vStock = 0
          else if (globalIndex % 6 === 0 && vIdx === 0) vStock = 2 + (vIdx % 3)
          return {
            name: vName,
            imageIndex: vIdx % group.images.length,
            price: basePrice + vIdx * 30000,
            stock: vStock,
          }
        })
      } else {
        if (globalIndex % 11 === 0) stock = 0
        else if (globalIndex % 4 === 0) stock = 1 + (globalIndex % 5)
        else stock = 8 + ((globalIndex * 3) % 30)
      }

      const positiveVariantPrices = variants.map((v) => v.price).filter((p) => p > 0)
      const minPrice = hasVariants
        ? positiveVariantPrices.length
          ? Math.min(...positiveVariantPrices)
          : 0
        : basePrice

      productDocs.push({
        name,
        slug: `${slugify(name)}-${globalIndex}`,
        categoryId,
        price: hasVariants ? 0 : basePrice,
        minPrice,
        stock: hasVariants ? 0 : stock,
        variants,
        images: group.images,
        badge,
        status: isHidden ? 'hidden' : 'active',
        description: `${name} được chế tác thủ công tại xưởng Điếu Cày Trung Vân. Hoàn thiện tỉ mỉ, đảm bảo độ bền đẹp và trải nghiệm hút êm, chuẩn vị truyền thống.`,
        material: group.material,
        origin: 'Điếu Cày Trung Vân',
        hasOrders,
      })
    })
  }

  await Product.insertMany(productDocs)

  console.log(`Seed thành công: ${CATEGORY_SEEDS.length} danh mục và ${productDocs.length} sản phẩm (tổng ${CATEGORY_SEEDS.length + productDocs.length} bản ghi).`)
  await disconnectDB()
}

seed().catch(async (err) => {
  console.error('Lỗi seed dữ liệu:', err)
  await disconnectDB()
  process.exit(1)
})
