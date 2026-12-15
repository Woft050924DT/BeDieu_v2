# AGENTS.md - BeDieu (Backend)

Backend Node.js cho ShopVui: Express 5 + MongoDB (Mongoose), xác thực bằng JWT (access token) và refresh token lưu trong cookie httpOnly.

## Agents / Skills của dự án
Dùng đúng vai trò theo yêu cầu của người dùng:
- `ba-analyst`: giải thích nghiệp vụ bằng ngôn ngữ đơn giản. Chỉ đọc. (`.agents/skills/ba-analyst/SKILL.md`)
- `code-developer`: viết mới, sửa lỗi, thay đổi code. Không commit, không push. (`.agents/skills/code-developer/SKILL.md`)
- `reviewer`: review tài liệu BA hoặc code. Chỉ đọc và đánh giá. (`.agents/skills/reviewer/SKILL.md`)

Khi người dùng nhắc tên một vai trò ở trên, đọc file SKILL.md tương ứng và làm theo đầy đủ trước khi trả lời.

## Cấu trúc thư mục
- `src/server.js`: khởi tạo Express, CORS, middleware, kết nối DB.
- `src/config/`: biến môi trường (`env.js`) và kết nối MongoDB (`db.js`).
- `src/routes/`: khai báo route; `index.js` gom tất cả route dưới tiền tố `/api`.
- `src/controllers/`: xử lý request.
- `src/models/`: Mongoose model.
- `src/utils/`: tiện ích dùng chung (token, xử lý lỗi `enrollHandler.js`).

## Quy ước code
- ES Modules (`import`/`export`), luôn ghi đuôi `.js` khi import file nội bộ.
- Không dùng dấu chấm phẩy, dùng nháy đơn, thụt lề 2 khoảng trắng.
- Validate input bằng `zod` ngay đầu controller (`schema.parse(req.body)`); lỗi zod được `errorHandler` trả về 400.
- Không tự bắt lỗi rồi bỏ qua; để lỗi chảy về `errorHandler` trong `src/utils/enrollHandler.js`.
- Thông báo trả cho người dùng viết bằng tiếng Việt, dạng `{ message: '...' }`.
- Mật khẩu băm bằng `argon2`; không bao giờ trả `passwordHash` hay token thô ra ngoài.
- Route mới: tạo file trong `src/routes/`, đăng ký trong `src/routes/index.js`.

## Lệnh
- Cài đặt: `npm install` (phải hỏi trước khi thêm thư viện mới).
- Chạy dev: `npm run dev` (cổng mặc định `http://localhost:3000`, cần `.env` có `MONGODB_URI`, `JWT_ACCESS_SECRET`).
- Kiểm tra cú pháp (thay cho build): `node --check <file>` cho từng file đã sửa.
- Test: dự án CHƯA có test và lint. Không tự thêm thư viện test khi chưa được đồng ý; báo rõ trong phần Verification là "chưa có lệnh test/lint".

## Không được làm
- Không sửa `.env`, `package-lock.json`, `node_modules/`.
- Không commit, không push.
- Không đưa secret, key, mật khẩu vào code.
