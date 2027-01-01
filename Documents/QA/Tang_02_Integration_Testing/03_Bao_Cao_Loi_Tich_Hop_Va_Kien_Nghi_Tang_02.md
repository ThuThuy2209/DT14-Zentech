# BÁO CÁO LỖI TÍCH HỢP & KIẾN NGHỊ KHẮC PHỤC (TẦNG 2 – v2 MULTI-TENANT)
## DỰ ÁN DT14 – OPC SMARTOFFICE

| Thuộc tính | Nội dung |
| :--- | :--- |
| **Phụ trách phát hiện & phân tích** | **SV06 – Trà** *(QA / DevOps / Security)* |
| **Ngày cập nhật** | 01/01/2027 *(đối chiếu trên nhánh `origin/develop` commit **`0c2d14a`**)* |
| **Môi trường kiểm thử** | Local (`http://localhost:3000`, `http://localhost:8080/api/v1`, `http://localhost:5000`, PostgreSQL 16) |
| **Tổng kết trạng thái lỗi** | **5 lỗi đợt 1 ĐÃ ĐÓNG (`CLOSED`)** · **6 lỗi ĐANG MỞ (`OPEN`: 4 Major, 2 Minor)** · **0 lỗi Critical** |

---

## 1. BẢNG ĐỐI CHIẾU CÁC LỖI ĐỢT 1 ĐÃ ĐÓNG (`CLOSED – PASS`)

| Mã lỗi | Mức độ cũ | Nội dung lỗi | Bằng chứng đóng lỗi (01/01/2027) |
| :-: | :-: | :--- | :--- |
| **Issue `#66`** | Major | Hóa đơn bán ra cho phép `dueDate < invoiceDate` | **CLOSED** (`INT-NEG-06` PASS: `HTTP 400`) |
| **`BUG-INT-01`** | **Critical** | Thiếu OWASP HTTP Security Headers & lộ `X-Powered-By: Express` | **CLOSED** (`INT-SEC-05` PASS sau commit `b10ae00`: ẩn `X-Powered-By`, đủ `nosniff`, `DENY`, `Referrer-Policy`, `no-store`) |
| **`BUG-INT-02`** | **Major** | Thiếu nhật ký `ACTIVITY_LOGS` cho đăng nhập & các thao tác lõi | **CLOSED** (`INT-XSVC-04` PASS: ghi đủ `LOGIN_SUCCESS`, `LOGIN_FAILED`, `LOGOUT`... và `leaked_secret=False`) |
| **`BUG-INT-05`** | Minor | Thẻ đếm *"Hóa đơn & Thuế"* ở `/documents` hiện `0 tài liệu` | **CLOSED** (Web `/documents` đã đếm đúng **`9 tài liệu`** / `15 tệp`) |
| **`BUG-INT-06`** | Minor | Thanh tab lọc trạng thái ở `/contracts` bị tràn ngang | **CLOSED** (Web `/contracts` 5 tab nằm gọn gàng trong khung) |
| **`BUG-INT-07`** | Minor | Dữ liệu seed bị sửa tên đại diện `"hihi"` & có dịch vụ rác trong code | **CLOSED trên mã nguồn** (tên đại diện chuẩn `Nguyễn Minh Tuấn`, thư mục `backend/prisma/seeds/` hoàn toàn sạch). *Lưu ý vận hành: luôn chạy `npx prisma migrate reset --force` trước ngày bảo vệ để xóa các bản ghi QA test tồn đọng trong volume PostgreSQL cục bộ.* |

---

## 2. DANH SÁCH 6 LỖI ĐANG MỞ (`OPEN`) CẦN XỬ LÝ TRƯỚC KHI CHỐT TẦNG 3

### 2.1. Nhóm 4 Lỗi Major

#### [BUG-09] (`BUG-INT-03`) | [Major – FE↔BE Contract] Cột `"NGÀY TẠO"` trên màn hình `/approvals` hiển thị toàn bộ `—`
- **Phát hiện tại:** `INT-CRUD-06` & màn hình Web `http://localhost:3000/approvals` (cả 6/6 dòng hiển thị `NGÀY TẠO: —`).
- **Nguyên nhân gốc rễ (đã kiểm chứng trên API `0c2d14a`):** `GET /api/v1/approvals` tại `backend/src/modules/approvals/approvals.service.ts` (dòng 99) không trả trường `createdAt` (`approvals.createdAt = False`).
- **Hướng khắc phục & Phụ trách:** Bổ sung trường `createdAt` vào payload trả về của `ApprovalsService.findAll()` và `findOne()` (**SV03 – Tiến**).

---

#### [BUG-10] (`BUG-INT-04`) | [Major – FE↔BE Contract] Lệch tên trường `totalSpent` (BE) vs `totalAmount` (FE) vẫn gây hiển thị `0 đ` trên `/gemini` và biểu đồ chi phí
- **Phát hiện tại:** `INT-CRUD-06` & màn hình `http://localhost:3000/gemini` (*"Tổng chi phí đã ghi nhận trong năm: 0 đ"*). *(Lưu ý: `/expenses` và `/cashflow-ledger` đã hiển thị đúng `-18.200.000 đ` do tự cộng từ sổ thu chi.)*
- **Nguyên nhân gốc rễ:**
  - Backend `GET /api/v1/expenses/statistics` (`backend/src/modules/expenses/expenses.service.ts`, dòng 427) trả về `{ year, totalSpent, totalTransactions, categories }`.
  - Frontend vẫn định nghĩa và đọc `totalAmount` / `categoryBreakdown` tại:
    1. `frontend/src/services/financeService.ts` (dòng 41–46)
    2. `frontend/src/components/web/dashboard/DashboardCharts.tsx` (dòng 69, 89)
    3. `frontend/src/pages/copilot/CopilotPage.tsx` (dòng 166)
- **Hướng khắc phục & Phụ trách:** Đồng bộ `ExpenseStatistics` và các component FE đọc đúng `totalSpent` & `categories` (**SV04 – Đạt**).

---

#### [BUG-11] (`BUG-INT-08`) | [Major – FE Logic] Bộ lọc lịch chọn ngày ở `/dashboard` không cập nhật kỳ query API (không xem lại được dữ liệu năm 2026 khi sang năm 2027)
- **Phát hiện tại:** Màn hình `http://localhost:3000/dashboard` vào ngày 01/01/2027.
- **Biểu hiện thực tế:**
  1. Mặc định Dashboard hiển thị `Quý 1/2027` (`01/01/2027 - 31/03/2027`) với toàn bộ KPI `0 đ`.
  2. Khi người dùng mở lịch chọn `Ngày 15/12/2026` hoặc `Ngày 20/12/2026`, chỉ có nhãn nút đổi sang `Ngày 20/12/2026`; khoảng thời gian hiển thị vẫn giữ cứng `01/01/2027 - 31/03/2027` (hoặc `01/01/2027 - 31/12/2027` khi bấm `Năm nay`) và **không gọi lại API theo năm 2026**.
  3. Ngoài ra, khối **Bản tin Giám đốc Tài chính AI (Virtual CFO)** gắn nhãn `"Kỳ phân tích: Tuần (01/01/2027 - 31/03/2027)"` (dùng chữ `"Tuần"` cho khoảng thời gian Quý/Năm).
- **Nguyên nhân gốc rễ:** `frontend/src/pages/dashboard/DashboardPage.tsx` (dòng 72–73) tính `periodRange = useMemo(() => getPeriodDateRange(periodPreset), [periodPreset])` luôn dựa trên `new Date()` hiện tại, không sử dụng ngày/tháng/năm người dùng chọn từ lịch (`viewYear`, `viewMonth`, `selectedDay`).
- **Hướng khắc phục & Phụ trách:** Truyền ngày mốc được chọn từ lịch vào `getPeriodDateRange(periodPreset, anchorDate)` để người dùng xem lại được số liệu các kỳ năm 2026; đồng thời khớp nhãn kỳ trên Virtual CFO (**SV04 – Đạt**).

---

#### [BUG-12] (`BUG-INT-09`) | [Major – FE↔BE Contract] Trang `/bank-accounts` hiển thị ngược dòng thu sao kê `+11.000.000 đ` thành `-0 đ (Tiền ra)` và trống thông tin lịch sử tải sao kê
- **Phát hiện tại:** Màn hình `http://localhost:3000/bank-accounts` (đối chiếu trực tiếp với `http://localhost:3000/bank-reconcile` trên cùng tệp sao kê giả lập `sao_ke_seed_t10_2026.xlsx`). *(Không tính phần số dư tài khoản gốc `0 đ` do ngân hàng là mô phỏng theo `OOS-02`.)*
- **Biểu hiện thực tế:**
  - Bên `/bank-reconcile` hiển thị chính xác giao dịch **`+11.000.000 đ` (Tiền vào)** và lịch sử tệp **`1 giao dịch · 17:22 31/12/2026`**.
  - Bên `/bank-accounts` lại hiển thị chính giao dịch đó là **`-0 đ` (`Tiền ra`)** và lịch sử tệp bị trống **`•  giao dịch • —`** (vi phạm `AC-49`).
- **Nguyên nhân gốc rễ:** `frontend/src/components/web/finance/BankTab.tsx`:
  - Dòng 230–241 đọc `tx.type === 'CREDIT'` và `tx.amount` trong khi Backend trả về `creditAmount` và `debitAmount`.
  - Dòng 285–286 đọc `stmt.totalTransactions` và `stmt.uploadedAt` trong khi Backend trả về `stmt._count.transactions` và `stmt.importedAt`.
- **Hướng khắc phục & Phụ trách:** Sửa `BankTab.tsx` đọc đúng `creditAmount`/`debitAmount` và `_count.transactions`/`importedAt` giống cách `CashflowLedgerTab.tsx` và `BankReconcileModals.tsx` đang làm (**SV04 – Đạt**).

---

### 2.2. Nhóm 2 Lỗi Minor

#### [BUG-13] (`BUG-INT-11`) | [Minor – UI Localization & AI Disclaimer] Lộ mã enum tiếng Anh trên `/tax-calendar` và thiếu cảnh báo `FR-107` trên popup Trợ lý Gemini
- **Phát hiện tại:**
  1. Màn hình `http://localhost:3000/tax-calendar`: thẻ tần suất nghĩa vụ hiển thị nguyên mã tiếng Anh chưa Việt hóa (`EVERY_SECOND`, `PERIODIC`, `ANNUALLY`).
  2. Popup mini **Trợ lý Gemini** (nút robot góc dưới phải): sau khi gửi câu hỏi `"tổng hợp chi phí trong năm"`, khung chat hiển thị câu trả lời mẫu pháp lý chung và **không hiển thị dòng cảnh báo miễn trừ `FR-107`** *(dù API `/api/v1/ai-assistant/chat` đã trả về trường `disclaimer`)*.
- **Hướng khắc phục & Phụ trách:**
  - Bổ sung bảng ánh xạ tiếng Việt cho enum tần suất trên `/tax-calendar` (**SV04 – Đạt**).
  - Hiển thị dòng `disclaimer` (`FR-107`) dưới câu trả lời trong popup Trợ lý Gemini và kiểm tra định tuyến intent chi phí trên AI Service (**SV04 – Đạt & SV05 – Vy**).

---

#### (`BUG-INT-10` – Đã có nhánh fix) | [Minor – Multi-tenant UI] Tiêu đề tab trình duyệt (`<title>`) bị ghi cứng `"OPC SmartOffice — Minh Software"` trên mọi tenant & `/admin`
- **Phát hiện tại:** Tab Chrome (`document.title`) tại `/login`, `/admin/login`, `/admin/companies` và khi đăng nhập bằng **Lan Creative Studio (`0319002002`)** hoặc **Hùng Digital Marketing (`0319002003`)**.
- **Nguyên nhân gốc rễ:** `frontend/index.html` (dòng 7) ghi cứng `<title>OPC SmartOffice — Minh Software</title>`.
- **Trạng thái xử lý:** Nhánh `origin/fix/remove-minh-software-hardcode` (`2734956` – Tiến) đã có bản sửa cho `frontend/index.html`, chỉ cần review & merge vào `develop` (**SV03 – Tiến & SV01 – Thủy**).

---

## 3. ĐIỀU KIỆN CHUYỂN GIAI ĐOẠN & LỘ TRÌNH TIẾP THEO (TẦNG 3 – E2E & DEMO)

1. **Điều kiện đóng Tầng 2 đạt 100%:**
   - Merge nhánh `origin/fix/remove-minh-software-hardcode` vào `develop` (sửa `<title>` cứng trong `frontend/index.html`).
   - Khắc phục 4 lỗi Major (**`BUG-09`**, **`BUG-10`**, **`BUG-11`**, **`BUG-12`**) và 1 lỗi Minor (**`BUG-13`**) theo các GitHub Issues đã mở.
   - Reset sạch DB demo (`npx prisma migrate reset --force`) và chạy lại `scripts/qa_layer2_integration_test.py` để đạt **76/76 PASS (100%)**.
2. **Bước tiếp theo (Bước 2 trong lộ trình QA):** Chuyển sang **Tầng 3 (E2E 2 Kịch bản Demo 25 hóa đơn + Công ty ABC quá hạn 30 ngày, đo thời gian duyệt ≤ 15 phút)** và **Tầng 4 (chạy lại đánh giá F1-Score độc lập trên bộ 1.500 PDF bảng biểu tiếng Việt mới sau PR `#155`)**.
