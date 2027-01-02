1/ Nạp các file migration có sẵn vào database(lúc mới tạo) trống:
npx prisma migrate dev

2/ chạy lệnh để sinh data test:
- Đầy đủ dữ liệu mẫu (khách hàng, hóa đơn, hợp đồng, sao kê...):
  npm run db:seed
- Chỉ dữ liệu cốt lõi (20 công ty, tài khoản, 1 Super Admin + 3 loại nghĩa vụ dùng chung):
  npm run db:seed:core
- Nạp 1.500 hóa đơn mua vào cho đủ 20 công ty từ AI benchmark (chạy sau `db:seed:core`):
  npm run db:seed:invoices1500

3/ Tạo hoặc cập nhật model mới trong file schema.prisma
lưu và cập nhật lại vào Database:
npx prisma migrate dev --name ten_thay_doi

4/ Xóa sạch dữ liệu:
npx prisma migrate reset

5/ Chạy cập nhật Prisma Client:
npx prisma generate
