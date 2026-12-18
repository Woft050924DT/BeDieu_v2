---
trigger: glob
globs: src/**
description: Checklist quy chuẩn kiến trúc và viết code cho Backend (BeDieu)
---

# Checklist Quy Chuẩn Backend (`BeDieu`)

Mỗi khi tạo mới hoặc chỉnh sửa tính năng trong `BeDieu/src/`, bắt buộc đối chiếu đầy đủ các mục sau để tránh lặp lại lỗi thiết kế và lỗi kỹ thuật:

## 1. Cấu trúc thư mục & Đặt tên
- [ ] **Phân tách rõ `admin/` và `user/`**: Đặt file vào đúng nhánh vai trò (viết thường toàn bộ tên folder để tránh lỗi phân biệt hoa/thường trên Linux) trong `routes/`, `controllers/`, `services/`.
- [ ] **Đặt tên folder đúng và ứng với tên tính năng**: Ví dụ `categories/`, `products/`, `orders/`, `customers/` (tránh đặt tên gom chung chung như `catalog/`).
- [ ] **Tách hằng số dùng chung** ra `src/constants/<module>.js` (ví dụ `ORDER_STATUSES`, `NEXT_STATUS_MAP`, `ORDER_STATUS_LABELS`...) để dùng lại giữa Model, Service, Controller, Seed.
- [ ] **Mỗi chức năng Service tách ra 1 file riêng + 1 file `index.js` tổng hợp**: Không dồn nhiều hàm dài vào chung 1 file `*Service.js`. Trong mỗi thư mục tính năng (`services/{admin|user}/<module>/`), tách từng use-case ra file riêng (ví dụ `listProducts.js`, `getProductBySlug.js`, `createOrder.js`, `lookupOrder.js`...) và tạo `index.js` re-export lại để Controller chỉ import từ `.../index.js`.

## 2. Phân tầng Route → Controller → Service → Model
- [ ] **Controller mỏng**: Chỉ parse input bằng `utils/zod.js`, gọi Service, và trả response bằng `sendSuccess()`. Không gọi trực tiếp Mongoose Model trong Controller.
- [ ] **Service độc lập HTTP**: Không nhận `req`/`res`; ném `throw new AppError(status, message)` cho mọi lỗi nghiệp vụ.
- [ ] **Không viết lặp code serialize/helper**: Luôn dùng chung:
  - `src/utils/formatter.js` (`serialize` + `sendSuccess`) để tự động đổi `_id → id`, ẩn field nhạy cảm (`__v`, `passwordHash`, `tokenHash`), format `Date` theo giờ Việt Nam.
  - `src/utils/date.js` cho định dạng ngày/giờ.
  - `src/utils/zod.js` (`requiredText`, `optionalText`, `nullableId`, `flag`, `nonNegativeInt`) để khai báo schema ngắn gọn; không viết lặp các câu thông báo validate form kiểu FE ở BE.
  - `src/utils/dbHelper.js` (`isValidObjectId`, `assertObjectId`, `escapeRegex`, `ensureUniqueField`, `getDescendantIds`).
  - `src/utils/pagination.js` (`parsePagination`, `buildPaginationMeta`).

## 3. Kiểm soát luồng & Xử lý lỗi
- [ ] **Hạn chế sử dụng `try/catch`**: Tận dụng cơ chế tự bắt lỗi async của Express 5; để `AppError`, `ZodError`, lỗi JWT (`TokenExpiredError`, `JsonWebTokenError`), lỗi MongoDB (`CastError`, `11000`) chảy thẳng về `errorHandler` trong `src/utils/enrollHandler.js`. Với `jwt.verify` tùy chọn (`optionalAuth`), dùng callback `(err, payload) => ...` thay vì `try/catch`.
- [ ] **Hạn chế sử dụng `Promise.all` trong Service**: Dùng `await` tuần tự để luồng rõ ràng, dễ đọc và dừng sớm ngay khi gặp lỗi.

## 4. An toàn dữ liệu, MongoDB & Bảo mật
- [ ] **Tương thích `sanitizeFilter: true`**: Mọi toán tử truy vấn tự dựng (`$in`, `$ne`, `$regex`, `$or`, `$lte`, `$gte`, `$exists`, `$elemMatch`) đều bọc bằng `mongoose.trusted(...)`.
- [ ] **Đánh Index hợp lý**: Luôn đánh `unique` index cho mã/slug, index kép khớp với bộ lọc + `sort` thực tế; không đánh `text` index thừa nếu tìm bằng `$regex`.
- [ ] **Tồn kho & Đơn hàng phải an toàn đồng thời (Concurrency)**:
  - Bọc các luồng tạo đơn / hủy đơn / hoàn kho trong `mongoose.connection.transaction(async (session) => ...)`.
  - Gộp các dòng trùng `(productId, variantId)` trước khi trừ kho.
  - Trừ kho bằng `updateOne` có điều kiện `$gte: quantity` + `$inc: -quantity` trong `session`.
  - Không hoàn kho im lặng khi sản phẩm/phân loại đã bị xóa; ghi rõ vào `statusHistory`.
  - Hủy đơn đang giao (`shipping`) không cộng kho ngay mà chờ xác nhận nhận hàng hoàn (`restore-stock`).
- [ ] **Bảo mật API phía User**:
  - Chỉ trả danh mục & sản phẩm đang hiển thị (`status: 'active'` và danh mục `effectivelyActive: true`); không trả trường nội bộ (`hasOrders`).
  - API đặt hàng công khai (`POST /api/orders`) tuyệt đối **không nhận `shippingFee`, `paymentStatus`, `status`** từ client; BE tự tính từ giá thật trong DB.
  - Tra cứu đơn cho khách vãng lai phải khớp cả **mã đơn** lẫn **SĐT**.

## 5. Kiểm tra trước khi báo xong
- [ ] Chạy `node --check` toàn bộ file `.js` đã tạo/sửa trong `BeDieu/src/`.
- [ ] Import luôn có đuôi `.js`, nháy đơn, không dấu chấm phẩy, thụt lề 2 khoảng trắng.
