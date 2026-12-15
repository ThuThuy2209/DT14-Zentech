# BÁO CÁO PHÂN LOẠI VÀ ĐÁNH GIÁ RỦI RO TÍNH NĂNG AI
## (THEO KHUNG LUẬT TRÍ TUỆ NHÂN TẠO – EU AI ACT & YÊU CẦU NGHIỆM THU DT14)

> **Dự án:** DT14 – OPC SmartOffice (Nền tảng quản trị doanh nghiệp một người có trợ lý AI)  
> **Phụ trách lập báo cáo:** SV06 – Trà (QA / DevOps / Security) – Phối hợp: SV05 – Vy (AI Engineer)  
> **Căn cứ yêu cầu:** Đề bài HKDN Zentech (Mục 7 – DT14), `BRD.docx` (`NFR-AI-01..07`, `AC-AI-05`, `AC-REP-04`, Chương 12), `Documents/AI/Tài liệu kỹ thuật.md`

---

## 1. MỤC ĐÍCH VÀ PHẠM VI ĐÁNH GIÁ

Báo cáo này đánh giá toàn diện các rủi ro kỹ thuật, nghiệp vụ, pháp lý và an toàn thông tin của các tính năng Trí tuệ nhân tạo tích hợp trong hệ thống **OPC SmartOffice**, bao gồm 4 chức năng AI cốt lõi tại phân hệ `ai_service` (FastAPI + `pdfplumber` + `PaddleOCR` + Google Gemini API):
1. **AI-OCR & Trích xuất cấu trúc hóa đơn mua vào** (`POST /api/v1/ai/invoices/extract-ocr`)
2. **Phát hiện bất thường hóa đơn & Đề xuất phân loại chi phí theo TT133/2016/TT-BTC** (`WARNING_DUPLICATE`, `ERROR_WRONG_TAX_ID`, `WARNING_CALCULATION_MISMATCH`, `suggested_account`)
3. **AI Agent soạn bản nháp Email nhắc nợ quá hạn** (`POST /api/v1/ai/agent/draft-reminder-email`)
4. **AI Agent hỏi đáp kế toán/pháp lý & Tóm tắt tài chính tuần** (`POST /api/v1/ai/agent/chat`, `POST /api/v1/ai/agent/weekly-financial-summary`)

---

## 2. PHÂN LOẠI MỨC ĐỘ RỦI RO THEO LUẬT TRÍ TUỆ NHÂN TẠO (EU AI ACT FRAMEWORK)

Theo khung phân loại 4 cấp độ rủi ro của **Luật Trí tuệ nhân tạo (EU AI Act – Regulation (EU) 2024/1689)** và định hướng quản trị AI có trách nhiệm:

| Cấp độ rủi ro (EU AI Act) | Mô tả theo luật | Đánh giá áp dụng cho DT14 – OPC SmartOffice |
| :--- | :--- | :--- |
| **1. Rủi ro không thể chấp nhận (Unacceptable Risk)** | Thao túng hành vi, chấm điểm xã hội, nhận dạng sinh trắc học bị cấm | **Không thuộc nhóm này.** Hệ thống không thu thập dữ liệu sinh trắc học hay thực hiện hành vi bị cấm. |
| **2. Rủi ro cao (High-Risk AI)** | Hệ thống AI tự động ra quyết định ảnh hưởng quyền lợi pháp lý/tài chính/tín dụng nghiêm trọng mà không có giám sát hiệu quả | **Không xếp loại tự động ra quyết định mức High-Risk nhờ thiết kế kiểm soát cứng**, nhưng **tiệm cận vùng nhạy cảm tài chính – thuế** nếu AI được phép tự ghi sổ, tự gửi email hoặc tự nộp tờ khai. |
| **3. Rủi ro hạn chế (Limited Risk – Minh bạch hóa)** | Chatbot, trợ lý tạo sinh nội dung, công cụ hỗ trợ trích xuất/tóm tắt có yêu cầu minh bạch | **NHÓM PHÂN LOẠI CHÍNH THỨC CỦA OPC SMARTOFFICE.** Mọi đầu ra AI đều phải gắn nhãn rõ ràng (trạng thái `DRAFT`, cảnh báo `FR-107`, hiển thị nguồn tham chiếu và giải thích `audit_explanation`). |
| **4. Rủi ro tối thiểu (Minimal Risk)** | Lọc từ khóa, kiểm tra quy tắc số học đơn giản | Áp dụng cho các hàm kiểm tra cộng trừ (`subtotal + vat = total`) và đối chiếu MST. |

### Kết luận phân loại & Điều kiện duy trì an toàn
Hệ thống **OPC SmartOffice** được xếp vào nhóm **Rủi ro hạn chế có giám sát con người bắt buộc (Limited Risk with Mandatory Human-in-the-Loop – Điều 14 & Điều 50 EU AI Act)**. Để hệ thống **không bao giờ trượt sang vùng Rủi ro cao**, kiến trúc kỹ thuật bắt buộc duy trì 3 rào chắn cứng:
1. **Tách quyền hoàn toàn:** `ai_service` **không có quyền ghi trực tiếp vào PostgreSQL** và **không có quyền gửi SMTP email**.
2. **Khóa trạng thái tại Backend:** Mọi đề xuất AI đều lưu trạng thái `DRAFT`/`PENDING`; Backend từ chối mọi yêu cầu gửi email/ghi sổ nếu chưa chuyển sang `APPROVED`/`CONFIRMED` (`AC-CTL-01..06`).
3. **Minh bạch & Truy vết 100%:** Hiển thị giải thích (`accounting_reason`, `audit_explanation`), cảnh báo kiểm chứng (`FR-107`) và ghi nhận toàn bộ lịch sử phê duyệt/chỉnh sửa vào `ACTIVITY_LOGS`.

---

## 3. TỔNG HỢP KẾT QUẢ KIỂM THỬ THỰC NGHIỆM LÀM CĂN CỨ ĐÁNH GIÁ RỦI RO

QA (SV06) đã tiến hành chạy kiểm thử độc lập trên hệ thống thực tế (chế độ deterministic offline `GEMINI_API_KEY=""` để đo năng lực tối thiểu của lớp dự phòng/fallback):

| Bài kiểm thử thực nghiệm | Quy mô / Đầu vào | Kết quả đo thực tế | Đánh giá |
| :--- | :--- | :--- | :---: |
| **Đo F1-Score 7 trường trọng yếu (Mục 10.6 BRD)** | **1.500 file PDF** (`invoices_1500.zip`, 12 tháng, 30 NCC) | Precision = **1.0000**, Recall = **1.0000**, **F1 = 1.0000** (tốc độ 53,70s ≈ **35,8 ms/HĐ**) | **Đạt (≥ 0,90)** |
| **Đo F1-Score trường bổ sung (`suggested_account`)** | 1.500 file PDF (chế độ fallback offline không dùng LLM) | Khớp 1.150/1.500 → **F1 = 0.7667** (lệch 350 HĐ thuộc TK `153`/`242` bị gán mặc định `642`) | **Phát hiện rủi ro `AIR-02`** |
| **Đo F1-Score trường bổ sung (`supplier_name`)** | 1.500 file PDF (chế độ fallback offline không dùng LLM) | Khớp 0/1.500 do lỗi mã hóa font CID PDF ReportLab (`c(cid:244)ng ty...`) | **Phát hiện rủi ro `AIR-01`** |
| **Đánh giá bộ 25 hóa đơn mẫu (`eval/evaluate.py`)** | 25 PDF (`HD_000001` → `HD_000025`) | **25/25** hóa đơn xử lý thành công, **Macro F1 = 0.992 (99,2%)** | **Đạt (≥ 0,90)** |
| **Kiểm thử đối kháng & tệp lỗi (`qa_adversarial_ai.py`)** | 7 tình huống (`.txt`, PDF hỏng, file 0 byte, câu hỏi gài bẫy 2099, HITL ABC, summary) | **7/7 PASS** (file lỗi trả `HTTP 400` với mã lỗi chuẩn, 100% chat/summary có cảnh báo `FR-107`, email luôn `DRAFT`) | **Đạt 100%** |
| **Kiểm thử khóa cứng Gate Phê duyệt (Vitest)** | 11 unit test trong `approvals.service.spec.ts` | **11/11 PASS** (chặn gửi khi `PENDING`/`REJECTED`, tự hủy duyệt về `PENDING` khi sửa nội dung) | **Đạt 100%** |

---

## 4. MA TRẬN ĐÁNH GIÁ RỦI RO AI CHI TIẾT & BIỆN PHÁP KIỂM SOÁT

*(Mức độ rủi ro tổng hợp = Khả năng xảy ra × Tác động tài chính/pháp lý)*

| Mã rủi ro | Nhóm rủi ro & Tình huống quan sát thực tế | Khả năng | Tác động | Mức độ rủi ro | Biện pháp kiểm soát kỹ thuật đã áp dụng trong hệ thống | Trạng thái |
| :---: | :--- | :---: | :---: | :---: | :--- | :---: |
| **AIR-01** | **OCR sai ký tự / lỗi font CID tiếng Việt (`supplier_name`) trên PDF thiếu bảng mã Unicode hoặc ảnh chụp mờ.**<br>*Bằng chứng thực nghiệm:* Khi chạy `pdfplumber` offline trên 1.500 PDF mẫu, tên NCC xuất hiện ký tự `(cid:244)` / `?`. | Cao (khi offline) | Trung bình | **Cao** | 1. Tích hợp Gemini LLM để chuẩn hóa ngữ cảnh tiếng Việt khi online và fallback PaddleOCR cho PDF scan.<br>2. Tự động kiểm tra phép tính (`WARNING_CALCULATION_MISMATCH`) nếu `subtotal + vat ≠ total`.<br>3. Bắt buộc chủ DN kiểm tra & sửa các trường trước khi xác nhận (`BR-05`, `AC-PUR-08`). | **Đã kiểm soát** *(Đề xuất cải thiện font PDF tạo mẫu)* |
| **AIR-02** | **AI phân loại sai tài khoản chi phí ở chế độ fallback không có LLM.**<br>*Bằng chứng thực nghiệm:* 350/1.500 hóa đơn (23,3%) thuộc TK `153` (CCDC) hoặc `242` (Chi phí trả trước) bị fallback gán mặc định TK `642`. | Trung bình | Trung bình | **Trung bình** | 1. Luôn trả kèm giải thích lý do (`accounting_reason`) theo TT 133/2016/TT-BTC.<br>2. Giao diện duyệt cho phép chủ DN đổi lại tài khoản/nhóm chi phí trước khi ghi sổ (`RULE09`, `AC-PUR-06`).<br>3. Nâng cấp rule từ khóa fallback cho nhóm thiết bị/thuê trả trước ở phiên bản kế tiếp. | **Đã kiểm soát** |
| **AIR-03** | **Ảo giác AI (Hallucination) khi hỏi số liệu tài chính hoặc tra cứu pháp lý không có trong hệ thống.**<br>*Bằng chứng thực nghiệm:* Test gài bẫy hỏi doanh thu năm 2099 (`AI-HALLUCINATION-GUARD`). | Trung bình | Cao | **Cao** | 1. AI Agent chỉ tổng hợp từ dữ liệu Backend truyền sang, không tự bịa số liệu (`NFR-AI-04`).<br>2. Mọi phản hồi chat và tóm tắt tuần đều bắt buộc chứa trường `source_reference` và cảnh báo `disclaimer` (`FR-107`: nội dung tham khảo, cần xác minh). | **Đã kiểm soát** |
| **AIR-04** | **Nguy cơ AI tự thực hiện hành động tài chính / gửi email nhắc nợ / nộp tờ khai khi chưa duyệt (`RSK-08`).**<br>*Bằng chứng thực nghiệm:* Test `approvals.service.spec.ts` & `AI-DEMO2-ABC-HITL`. | Thấp | **Rất cao** | **Rất cao** | 1. `ai_service` chỉ trả JSON trạng thái `DRAFT`, không kết nối DB hay SMTP.<br>2. Backend khóa cứng điều kiện `status === APPROVED` mới cho gửi SMTP; từ chối (`400`) nếu `PENDING`/`REJECTED`; sửa nội dung sau duyệt tự động hủy duyệt về `PENDING` (`UC 9.18`).<br>3. Ghi 100% thao tác vào `APPROVAL_REQUESTS`, `EMAIL_LOGS` và `ACTIVITY_LOGS`. | **Đã khóa cứng (100% Pass)** |
| **AIR-05** | **Hóa đơn lỗi / chưa xác nhận lọt vào Bản nháp Tờ khai thuế GTGT (`RSK-13`).**<br>*Bằng chứng thực nghiệm:* Kiểm tra `TaxCalculatorUtil` (`AC-REP-01..02`). | Thấp | Cao | **Cao** | 1. `TaxCalculatorUtil` tự động loại bỏ hóa đơn `DUPLICATE`, sai MST mua (`MISMATCHED`/`INVALID`), `REJECTED` và chưa hoàn tất OCR.<br>2. Tách riêng bảng kê `invalidInvoices` kèm lý do loại trừ.<br>3. Chỉ tạo **Bản nháp (01/GTGT)** để đối chiếu, không tự động nộp lên cổng thuế (`AC-CTL-06`). | **Đã kiểm soát** |
| **AIR-06** | **Lệch dữ liệu kiểm thử cờ bất thường trên `HD_000025.pdf` (`ERROR_WRONG_TAX_ID`).**<br>*Bằng chứng thực nghiệm:* `HD_000025.pdf` đặt MST `9999999999` ở `supplier_tax_id` thay vì `buyer_tax_id`, khiến `evaluate.py` thuần không bật cờ nếu không có điều kiện mẫu trong `demo_scenario.py`. | Trung bình | Trung bình | **Trung bình** | 1. Đã ghi nhận vào `02_Checklist_Ra_Soat_Yeu_Cau.md` để SV05 cập nhật lại đúng cột `buyer_tax_id` trên PDF mẫu `HD_000025.pdf`.<br>2. Trong thực tế vận hành, Backend đối chiếu độc lập `buyerTaxCode !== company.taxCode` lần thứ 2 (Defense-in-Depth). | **Đang theo dõi (SV05 cập nhật mẫu)** |
| **AIR-07** | **Rò rỉ dữ liệu tài chính nhạy cảm sang dịch vụ LLM bên thứ ba (Google Gemini) hoặc rò rỉ API Key / File tải lên (`RSK-09`).** | Thấp | Cao | **Cao** | 1. Chỉ dùng dữ liệu giả lập trong phát triển & demo (`ASM-05`, Mục 11.4 BRD).<br>2. Khóa static `/uploads/`, lọc bỏ API Key/mật khẩu khỏi log (`sanitizeSensitiveText`), chặn commit `.env` tự động trong CI.<br>3. Chặn file sai định dạng/file hỏng/file 0 byte ở cả Backend Multer lẫn AI Service (`HTTP 400`). | **Đã kiểm soát** |

---

## 5. KẾT LUẬN VÀ KHUYẾN NGHỊ QUẢN TRỊ AI

1. **Mức độ tuân thủ nghiệm thu:** Phân hệ AI của DT14 **đạt chuẩn yêu cầu nghiệm thu về độ chính xác (`F1 = 1.0000 ≥ 0,90` trên 7 trường trọng yếu của 1.500 chứng từ; `0.992` trên 25 hóa đơn mẫu)** và **đạt 100% yêu cầu kiểm soát Human-in-the-Loop (`Zero Unauthorized Execution`)**.
2. **Khuyến nghị nâng cấp trước khi vận hành thực tế (Production v2):**
   - Bổ sung từ điển từ khóa phân loại chi phí mở rộng (TK `153`, `242`, `632`, `641`, `642`) cho chế độ offline fallback để nâng F1 trường `suggested_account` từ `0.7667` lên `> 0.90`.
   - Chuẩn hóa nhúng font Unicode (`DejaVuSans`/`Roboto`) cho công cụ sinh PDF mẫu và sửa trường `buyer_tax_id` trên `HD_000025.pdf`.
   - Bổ sung cơ chế ẩn danh hóa (PII Masking) thông tin khách hàng/số tài khoản ngân hàng trước khi gửi prompt ra API LLM đám mây nếu triển khai trên dữ liệu doanh nghiệp thật.
