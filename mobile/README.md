# OPC SmartOffice Mobile (React Native + Expo + TypeScript)

Ứng dụng di động chính thức của **OPC SmartOffice** (tách biệt hoàn toàn với `frontend/` Web), hỗ trợ cả **iOS** và **Android** từ cùng một mã nguồn TypeScript, kết nối trực tiếp Backend NestJS (`/api/v1`) và dịch vụ AI OCR.

## Công nghệ sử dụng
- **React Native 0.88** + **Expo SDK 58** + **TypeScript (strict)**
- **React Navigation v7** (`native-stack` + `bottom-tabs` 5 tab)
- **react-native-svg** vẽ biểu trưng chữ **OPC** lồng 3D đồng nhất 100% với bản Web và bộ biểu đồ thống kê (Biểu đồ cột đơn/đôi, Thanh ngang & Biểu đồ tròn Donut tương tác)
- **AsyncStorage** lưu JWT phiên đăng nhập và cấu hình máy chủ LAN
- **expo-image-picker** & **expo-document-picker** chụp ảnh hóa đơn bằng Camera thật và chọn tệp PDF/Ảnh gửi AI OCR

## Các màn hình & nghiệp vụ đã kết nối API thật
1. **Xác thực (`LoginScreen`)**: Đăng nhập JWT (`POST /auth/login`), khôi phục phiên tự động (`GET /auth/me`), cấu hình địa chỉ máy chủ LAN ngay trên app.
2. **Tổng quan (`DashboardScreen`)**: 4 KPI thời gian thực, **Biểu đồ cột Toàn cảnh Tài chính & Dòng tiền**, **Biểu đồ Donut Cơ cấu chi phí**, tóm tắt tài chính/pháp lý và danh sách chờ duyệt.
3. **Báo cáo & Biểu đồ thống kê (`ReportsScreen`)**: Đầy đủ **5 tab biểu đồ phân tích** (Tổng quan Thu – Chi – Lợi nhuận, So sánh & Kiểm soát Hóa đơn, Top Công nợ & Tuổi nợ, Hợp đồng theo trạng thái, Tỷ lệ tuân thủ Pháp lý).
3. **Thông báo (`NotificationsScreen`)**: Danh sách cảnh báo, quét cảnh báo mới (`POST /notifications/sync-alerts`), đánh dấu đã đọc và xóa.
4. **Trung tâm Phê duyệt (`ApprovalsScreen`)**: Yêu cầu duyệt & Nhật ký Email; hỗ trợ Xem chi tiết, Sửa bản nháp, Phê duyệt, Từ chối có lý do và Gửi Email.
5. **Hóa đơn & Chứng từ (`InvoicesScreen`)**: Quản lý Hóa đơn mua vào (lọc Cần kiểm tra / Hợp lệ / Từ chối, cảnh báo trùng số & sai MST, Sửa, Xác nhận, Từ chối) và Hóa đơn bán ra (Phát hành, Hủy).
6. **Chụp & Tải hóa đơn OCR (`InvoiceCaptureScreen`)**: Mở Camera chụp hóa đơn giấy, chọn ảnh thư viện hoặc chọn PDF gửi trực tiếp `POST /purchase-invoices/upload` và hiển thị kết quả bóc tách tức thì.
7. **Công nợ & Nhắc nợ (`DebtRemindersScreen`)**: Tổng hợp công nợ quá hạn, ghi nhận thu tiền và soạn/duyệt gửi Email nhắc nợ.
8. **Tài chính & Chi phí (`FinanceScreen`)**: Số dư tài khoản ngân hàng, giao dịch sao kê, sổ chi phí và thêm/xóa phiếu chi nhanh.
9. **Lịch pháp lý & Tờ khai GTGT (`TaxCalendarScreen`)**: Theo dõi kỳ nghĩa vụ pháp lý, đánh dấu hoàn thành và xem Tờ khai Mẫu 01/GTGT theo quý (đồng bộ bản đã duyệt).
10. **Trợ lý OPC (`CopilotScreen`)**: Chat tra cứu nhanh dòng tiền, công nợ, chi phí và ước tính thuế GTGT từ số liệu thật.
11. **Kinh doanh & Hồ sơ (`BusinessHubScreen`, `ProfileScreen`)**: Danh bạ Khách hàng (thêm mới), Báo giá (gửi Email, chuyển hợp đồng), Hợp đồng (ký số VNPT-CA Sandbox), cập nhật thông tin pháp nhân và đổi mật khẩu.

## Hướng dẫn cài đặt & chạy thử

### 1. Cài dependencies
```bash
cd mobile
npm install
```

### 2. Đảm bảo Backend đang chạy ở cổng `8080`
```bash
cd ../backend
npm run start:dev
```

### 3. Khởi chạy Expo
```bash
cd ../mobile
npx expo start
```

### 4. Mở trên thiết bị
- **Điện thoại thật (iOS / Android — khuyên dùng):**
  1. Cài ứng dụng **Expo Go** trên App Store hoặc Google Play.
  2. Đảm bảo điện thoại và máy tính **dùng chung Wi-Fi**.
  3. Quét mã QR hiện trong terminal — app tự động nhận IP LAN của máy tính trỏ vào cổng `8080` (hoặc chỉnh nhanh trong mục *"Cấu hình địa chỉ máy chủ LAN"* trên màn hình Đăng nhập).
  4. *(Windows)* Nếu điện thoại chưa gọi được cổng `8080`, mở PowerShell quyền Administrator và cho phép cổng:
     ```powershell
     New-NetFirewallRule -DisplayName "OPC Backend 8080" -Direction Inbound -Protocol TCP -LocalPort 8080 -Action Allow
     ```
- **Android Emulator:** Nhấn `a` trong terminal `expo start` (mặc định dùng `http://10.0.2.2:8080/api/v1`).

## Kiểm tra kiểu TypeScript
```bash
cd mobile
npx tsc --noEmit
```
