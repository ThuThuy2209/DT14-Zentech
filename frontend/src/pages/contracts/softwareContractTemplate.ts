// src/pages/contracts/softwareContractTemplate.ts

export interface ContractSellerInfo {
  companyName?: string;
  taxCode?: string;
  address?: string;
  representative?: string;
  position?: string;
  phone?: string;
  email?: string;
  bankAccount?: string;
  bankName?: string;
  businessRegNo?: string;
  businessRegIssuer?: string;
  businessRegDate?: string;
}

export interface SoftwareContractTerms {
  paymentPhase1Percent: string;
  paymentPhase1Days: string;
  paymentPhase2Percent: string;
  paymentPhase2Days: string;
  paymentPhase3Percent: string;
  paymentPhase3Days: string;
  latePaymentInterestRate: string;
  handoverDays: string;
  deploymentDays: string;
  handoverNoticeDays: string;
  trialDays: string;
  initialFixDays: string;
  maxFixAttempts: string;
  warrantyMonths: string;
  supportResponseHours: string;
  supportFixDays: string;
  eolNoticeDays: string;
  delayPenaltyPercent: string;
  delayPenaltyUnitDays: string;
  maxDelayDays: string;
  terminationPenaltyPercent: string;
  paymentCureDays: string;
  terminationNoticeDays: string;
  forceMajeureNoticeDays: string;
  forceMajeureMaxDays: string;
  confidentialityYears: string;
  contactChangeNoticeDays: string;
  totalCopies: string;
  copiesPerParty: string;
}

export const DEFAULT_SOFTWARE_CONTRACT_TERMS: SoftwareContractTerms = {
  paymentPhase1Percent: '40',
  paymentPhase1Days: '05',
  paymentPhase2Percent: '30',
  paymentPhase2Days: '05',
  paymentPhase3Percent: '30',
  paymentPhase3Days: '07',
  latePaymentInterestRate: '10',
  handoverDays: '07',
  deploymentDays: '15',
  handoverNoticeDays: '03',
  trialDays: '14',
  initialFixDays: '05',
  maxFixAttempts: '03',
  warrantyMonths: '12',
  supportResponseHours: '04',
  supportFixDays: '03',
  eolNoticeDays: '90',
  delayPenaltyPercent: '0,5',
  delayPenaltyUnitDays: '07',
  maxDelayDays: '30',
  terminationPenaltyPercent: '8',
  paymentCureDays: '15',
  terminationNoticeDays: '15',
  forceMajeureNoticeDays: '07',
  forceMajeureMaxDays: '60',
  confidentialityYears: '03',
  contactChangeNoticeDays: '05',
  totalCopies: '02',
  copiesPerParty: '01',
};

export const SOFTWARE_CONTRACT_TEMPLATE_NAME =
  'Hợp đồng Cung cấp Phần mềm (Điều 1–18)';

export const SOFTWARE_CONTRACT_TEMPLATE_DESC =
  'Mẫu hợp đồng cung cấp phần mềm chuẩn gồm 18 điều khoản pháp lý, bảng tóm tắt hạng mục tại Điều 2 và phần chữ ký đại diện Hai Bên (không kèm Phụ lục 01–04).';

export const SOFTWARE_CONTRACT_PLACEHOLDERS: string[] = [
  '{{contract_code}}',
  '{{sign_day}}',
  '{{sign_month}}',
  '{{sign_year}}',
  '{{signing_location}}',
  '{{customer_name}}',
  '{{customer_address}}',
  '{{customer_tax_code}}',
  '{{customer_representative}}',
  '{{customer_position}}',
  '{{customer_phone}}',
  '{{customer_email}}',
  '{{customer_bank_account}}',
  '{{customer_bank_name}}',
  '{{seller_name}}',
  '{{seller_address}}',
  '{{seller_tax_code}}',
  '{{seller_representative}}',
  '{{seller_position}}',
  '{{seller_phone}}',
  '{{seller_email}}',
  '{{seller_bank_account}}',
  '{{seller_bank_name}}',
  '{{quotation_ref}}',
  '{{contract_items_table}}',
  '{{contract_value}}',
  '{{contract_value_words}}',
  '{{delivery_location}}',
];

const DOTS = '...............';

/**
 * Tạo nội dung mẫu Hợp đồng Cung cấp Phần mềm chuẩn (Điều 1–18, đã loại bỏ Phụ lục 01–04).
 * Giữ placeholder động để map khi xem trước A4, tải HTML hoặc in/lưu PDF.
 * Lưu ý vai trò theo mẫu gốc: Bên A = Bên Mua (Khách hàng), Bên B = Bên Bán (Doanh nghiệp).
 */
export function buildSoftwareContractTemplateContent(
  seller?: ContractSellerInfo,
  terms: SoftwareContractTerms = DEFAULT_SOFTWARE_CONTRACT_TERMS
): string {
  const sellerName = seller?.companyName?.trim() || '{{seller_name}}';
  const sellerAddress = seller?.address?.trim() || '{{seller_address}}';
  const sellerTaxCode = seller?.taxCode?.trim() || '{{seller_tax_code}}';
  const sellerRep = seller?.representative?.trim() || '{{seller_representative}}';
  const sellerPos = seller?.position?.trim() || '{{seller_position}}';
  const sellerPhone = seller?.phone?.trim() || '{{seller_phone}}';
  const sellerEmail = seller?.email?.trim() || '{{seller_email}}';
  const sellerBankAccount = seller?.bankAccount?.trim() || '{{seller_bank_account}}';
  const sellerBankName = seller?.bankName?.trim() || '{{seller_bank_name}}';
  const sellerRegNo = seller?.businessRegNo?.trim() || DOTS;
  const sellerRegIssuer = seller?.businessRegIssuer?.trim() || DOTS;
  const sellerRegDate = seller?.businessRegDate?.trim() || '....../....../......';

  return `CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
Độc lập - Tự do - Hạnh phúc
---------------o0o---------------
HỢP ĐỒNG CUNG CẤP PHẦN MỀM
Số: {{contract_code}}/HĐKT
Căn cứ Bộ luật Dân sự số 91/2015/QH13 được Quốc hội nước Cộng hòa xã hội chủ nghĩa Việt Nam khóa XIII thông qua ngày 24/11/2015;
Căn cứ Luật Thương mại số 36/2005/QH11 được Quốc hội nước Cộng hòa xã hội chủ nghĩa Việt Nam khóa XI thông qua ngày 14/6/2005;
Căn cứ Luật Sở hữu trí tuệ số 50/2005/QH11 được Quốc hội nước Cộng hòa xã hội chủ nghĩa Việt Nam khóa XI thông qua ngày 29/11/2005;
Căn cứ Luật Công nghiệp công nghệ số 71/2025/QH15 được Quốc hội nước Cộng hòa xã hội chủ nghĩa Việt Nam khóa XV thông qua ngày 14 tháng 06 năm 2025;
Căn cứ Luật Chuyển đổi số số 148/2025/QH15 được Quốc hội nước Cộng hòa xã hội chủ nghĩa Việt Nam khóa XV thông qua ngày 11 tháng 12 năm 2025;
Căn cứ Luật An ninh mạng số 116/2025/QH15 được Quốc hội nước Cộng hòa xã hội chủ nghĩa Việt Nam khóa XV thông qua ngày 10 tháng 12 năm 2025;
Căn cứ Luật Giao dịch điện tử số 20/2023/QH15 được Quốc hội nước Cộng hòa xã hội chủ nghĩa Việt Nam khóa XV thông qua ngày 22/6/2023;
Căn cứ nhu cầu và khả năng của hai bên.
Hôm nay, ngày {{sign_day}} tháng {{sign_month}} năm {{sign_year}}, tại {{signing_location}}, chúng tôi gồm:

BÊN MUA (BÊN A): {{customer_name}}
Địa chỉ trụ sở: {{customer_address}}
Giấy chứng nhận đăng ký doanh nghiệp/đăng ký kinh doanh số: {{customer_business_reg_no}} do {{customer_business_reg_issuer}} cấp ngày {{customer_business_reg_date}}
Mã số thuế: {{customer_tax_code}}
Người đại diện theo pháp luật: {{customer_representative}}
Chức vụ: {{customer_position}}
Điện thoại: {{customer_phone}}
Email giao dịch chính thức: {{customer_email}}
Số tài khoản: {{customer_bank_account}} mở tại Ngân hàng {{customer_bank_name}}
(Sau đây gọi là "Bên Mua")

BÊN BÁN (BÊN B): ${sellerName}
Địa chỉ trụ sở: ${sellerAddress}
Giấy chứng nhận đăng ký doanh nghiệp/đăng ký kinh doanh số: ${sellerRegNo} do ${sellerRegIssuer} cấp ngày ${sellerRegDate}
Mã số thuế: ${sellerTaxCode}
Người đại diện theo pháp luật: ${sellerRep}
Chức vụ: ${sellerPos}
Điện thoại: ${sellerPhone}
Email giao dịch chính thức: ${sellerEmail}
Số tài khoản: ${sellerBankAccount} mở tại Ngân hàng ${sellerBankName}
(Sau đây gọi là "Bên Bán")

ĐIỀU 1. GIẢI THÍCH TỪ NGỮ
Trong Hợp đồng này, các từ ngữ dưới đây được hiểu như sau, trừ khi ngữ cảnh có yêu cầu khác:
1. "Phần Mềm" là sản phẩm phần mềm do Bên Bán cung cấp cho Bên Mua theo Hợp đồng này, bao gồm chương trình máy tính ở dạng mã máy (mã thực thi), các mô-đun, cấu phần, thư viện, giao diện, cơ sở dữ liệu cấu trúc đi kèm, cùng tên gọi, phiên bản, cấu hình, phạm vi tính năng và môi trường vận hành được mô tả chi tiết tại Điều 2 của Hợp đồng này và Báo giá đính kèm (nếu có).
2. "Tài Liệu" là toàn bộ tài liệu kỹ thuật, tài liệu hướng dẫn cài đặt, hướng dẫn quản trị, hướng dẫn sử dụng, tài liệu mô tả tính năng và các tài liệu khác mà Bên Bán có nghĩa vụ bàn giao kèm theo Phần Mềm theo Hợp đồng này và Báo giá đính kèm.
3. "Giấy Phép Sử Dụng" là quyền sử dụng Phần Mềm mà Bên Bán cấp cho Bên Mua theo phạm vi, hình thức, số lượng người dùng/thiết bị/máy chủ và thời hạn được xác định tại Điều 7 của Hợp đồng này và theo thỏa thuận của Hai Bên / Báo giá đính kèm.
4. "Khóa Kích Hoạt" là khóa bản quyền, mã kích hoạt, tệp giấy phép, tài khoản quản trị hoặc phương tiện kỹ thuật khác cho phép Bên Mua kích hoạt và sử dụng hợp pháp Phần Mềm.
5. "Mã Nguồn" là tập hợp các câu lệnh, chương trình được viết bằng ngôn ngữ lập trình ở dạng con người đọc được dùng để tạo ra Phần Mềm; Mã Nguồn chỉ được bàn giao cho Bên Mua khi Hai Bên có thỏa thuận rõ ràng bằng văn bản.
6. "Cài Đặt và Triển Khai" là các công việc Bên Bán thực hiện để cài đặt, cấu hình, tích hợp và đưa Phần Mềm vào hoạt động trên môi trường, hạ tầng do Hai Bên thống nhất tại Hợp đồng này hoặc theo thỏa thuận bằng văn bản.
7. "Nghiệm Thu" là việc Hai Bên cùng kiểm tra, xác nhận rằng Phần Mềm đã được cài đặt, vận hành đúng và đầy đủ các tính năng, tiêu chí kỹ thuật theo Điều 2 và Báo giá đính kèm, đồng thời lập thành Biên bản nghiệm thu có xác nhận của Hai Bên.
8. "Lỗi" là bất kỳ sai sót, khiếm khuyết, sự cố nào của Phần Mềm khiến Phần Mềm không vận hành đúng, đầy đủ theo mô tả tính năng và tiêu chí kỹ thuật tại Điều 2 và Báo giá đính kèm, không bao gồm các sự cố phát sinh do nguyên nhân thuộc trường hợp loại trừ bảo hành quy định tại khoản 4 Điều 8 của Hợp đồng này.
9. "Cập Nhật" là các bản vá, bản chỉnh sửa, phiên bản hiệu chỉnh do Bên Bán phát hành nhằm khắc phục Lỗi hoặc duy trì khả năng vận hành ổn định của Phần Mềm. "Nâng Cấp" là phiên bản mới có bổ sung, thay đổi tính năng đáng kể của Phần Mềm.
10. "Giá Trị Hợp Đồng" là tổng giá trị Hợp đồng được xác định tại khoản 1 Điều 3 của Hợp đồng này.
11. "Thông Tin Bảo Mật" được hiểu theo quy định tại khoản 1 Điều 15 của Hợp đồng này.
12. "Thông Báo" được hiểu theo quy định tại khoản 3 Điều 16 của Hợp đồng này.
13. "Sự Kiện Bất Khả Kháng" được hiểu theo quy định tại khoản 1 Điều 14 của Hợp đồng này.
14. "Ngày làm việc" là các ngày từ thứ Hai đến thứ Sáu hằng tuần, không bao gồm thứ Bảy, Chủ nhật và các ngày nghỉ lễ, Tết theo lịch nghỉ chung được áp dụng tại Việt Nam.

ĐIỀU 2. ĐỐI TƯỢNG VÀ PHẠM VI HỢP ĐỒNG
1. Bên Bán đồng ý cung cấp và Bên Mua đồng ý nhận, thanh toán cho Phần Mềm cùng các công việc, dịch vụ đi kèm theo đúng nội dung, phạm vi, tính năng, tiêu chí kỹ thuật, phiên bản, số lượng Giấy Phép Sử Dụng và thời gian sử dụng được mô tả chi tiết tại bảng kê hạng mục dưới đây và Báo giá đính kèm (nếu có):
{{quotation_ref}}
{{contract_items_table}}
2. Phạm vi cung cấp của Bên Bán theo Hợp đồng này bao gồm các hạng mục được Hai Bên lựa chọn và ghi nhận cụ thể tại khoản 1 Điều này và Báo giá đính kèm, có thể gồm một, một số hoặc toàn bộ các hạng mục sau:
a) Cấp Giấy Phép Sử Dụng Phần Mềm và cung cấp Khóa Kích Hoạt cho Bên Mua;
b) Bàn giao bộ cài đặt Phần Mềm và Tài Liệu đi kèm;
c) Cài Đặt và Triển Khai Phần Mềm trên môi trường, hạ tầng của Bên Mua hoặc môi trường do Hai Bên thống nhất;
d) Chuyển đổi, nhập liệu, tích hợp Phần Mềm với các hệ thống hiện có của Bên Mua (nếu có);
đ) Đào tạo, hướng dẫn sử dụng cho nhân sự của Bên Mua;
e) Bảo hành Phần Mềm và cung cấp dịch vụ hỗ trợ kỹ thuật, bảo trì trong thời hạn thỏa thuận;
g) Bàn giao Mã Nguồn (chỉ áp dụng nếu Hai Bên thỏa thuận rõ bằng văn bản).
3. Báo giá đính kèm và các văn bản sửa đổi, bổ sung khác được Hai Bên ký kết là bộ phận không tách rời của Hợp đồng và có giá trị thực hiện như Hợp đồng. Trường hợp có mâu thuẫn giữa nội dung các điều khoản của Hợp đồng và Báo giá hoặc tài liệu đính kèm về cùng một vấn đề, nội dung của các điều khoản Hợp đồng được ưu tiên áp dụng, trừ khi văn bản sửa đổi, bổ sung được Hai Bên ký kết sau và ghi rõ nội dung sửa đổi điều khoản tương ứng.
4. Khi có bất kỳ thay đổi nào về Phần Mềm, phạm vi cung cấp hoặc các yếu tố dẫn đến thay đổi Giá Trị Hợp Đồng, Hai Bên sẽ cùng thống nhất và lập văn bản sửa đổi, bổ sung Hợp đồng. Bên Bán không được tự ý thay đổi phạm vi, tính năng hoặc phiên bản Phần Mềm so với phạm vi tại Hợp đồng này và Báo giá đính kèm nếu không có sự đồng ý bằng văn bản của Bên Mua.

ĐIỀU 3. GIÁ TRỊ HỢP ĐỒNG
1. Tổng giá trị Hợp đồng là: {{contract_value}} đồng (Bằng chữ: {{contract_value_words}}./.) (sau đây gọi là "Giá Trị Hợp Đồng").
2. Giá Trị Hợp Đồng nêu trên là giá trọn gói, đã bao gồm thuế giá trị gia tăng (VAT), chi phí Giấy Phép Sử Dụng Phần Mềm, chi phí bộ cài đặt và Tài Liệu, chi phí Cài Đặt và Triển Khai, đào tạo, chi phí bảo hành trong thời hạn bảo hành và toàn bộ các chi phí, lệ phí khác cần thiết để Bên Bán hoàn thành nghĩa vụ theo đúng nội dung, tiêu chí kỹ thuật và tiến độ thỏa thuận tại Hợp đồng này, trừ các hạng mục được Hai Bên ghi rõ là tính phí riêng tại Báo giá đính kèm hoặc thỏa thuận bằng văn bản (nếu có). Ngoài Giá Trị Hợp Đồng và các khoản đã được thỏa thuận riêng bằng văn bản, Bên Mua không phải chịu bất kỳ khoản tiền nào khác liên quan đến hoặc phát sinh từ giao dịch này.
3. Đơn giá chi tiết của từng hạng mục được quy định cụ thể tại bảng kê Điều 2 của Hợp đồng này và Báo giá đính kèm. Đơn giá này là đơn giá cố định, không thay đổi trong suốt thời gian thực hiện Hợp đồng, kể cả khi có biến động về tỷ giá, giá thị trường hoặc chi phí đầu vào của Bên Bán, trừ trường hợp Hai Bên có thỏa thuận khác bằng văn bản.
4. Trường hợp Hai Bên thỏa thuận về phí duy trì Giấy Phép Sử Dụng, phí thuê bao hoặc phí dịch vụ hỗ trợ, bảo trì cho các kỳ tiếp theo sau thời hạn bảo hành, mức phí, kỳ thanh toán và điều kiện áp dụng sẽ được ghi nhận cụ thể theo Báo giá đính kèm hoặc thỏa thuận riêng bằng văn bản và không thuộc Giá Trị Hợp Đồng quy định tại khoản 1 Điều này.

ĐIỀU 4. PHƯƠNG THỨC VÀ TIẾN ĐỘ THANH TOÁN
1. Đồng tiền thanh toán là Đồng Việt Nam (VND). Hình thức thanh toán: chuyển khoản vào tài khoản của Bên Bán nêu tại phần đầu Hợp đồng này hoặc tài khoản khác do Bên Bán chỉ định bằng văn bản hợp lệ. Giá trị hóa đơn bằng tổng số tiền thực tế mà Bên Mua đã thanh toán cho Bên Bán.
2. Bên Mua thanh toán Giá Trị Hợp Đồng cho Bên Bán theo các đợt sau:
a) Đợt 1 (tạm ứng): Bên Mua tạm ứng cho Bên Bán {{payment_phase1_percent}}% Giá Trị Hợp Đồng trong vòng {{payment_phase1_days}} ngày làm việc kể từ ngày Hợp đồng được Hai Bên ký kết và Bên Mua nhận được hồ sơ đề nghị tạm ứng hợp lệ của Bên Bán;
b) Đợt 2: Bên Mua thanh toán {{payment_phase2_percent}}% Giá Trị Hợp Đồng trong vòng {{payment_phase2_days}} ngày làm việc kể từ ngày Hai Bên ký Biên bản bàn giao và cài đặt Phần Mềm có xác nhận của Hai Bên và Bên Mua nhận được hồ sơ thanh toán hợp lệ;
c) Đợt 3 (quyết toán): Bên Mua thanh toán {{payment_phase3_percent}}% Giá Trị Hợp Đồng còn lại trong vòng {{payment_phase3_days}} ngày làm việc kể từ ngày Hai Bên ký Biên bản nghiệm thu xác nhận Phần Mềm vận hành đạt yêu cầu và Bên Mua nhận được hồ sơ thanh toán hợp lệ.
3. Hồ sơ thanh toán của mỗi đợt bao gồm:
a) Văn bản đề nghị thanh toán của Bên Bán;
b) Hóa đơn giá trị gia tăng hợp lệ tương ứng với số tiền của đợt thanh toán;
c) Biên bản bàn giao, Biên bản cài đặt và/hoặc Biên bản nghiệm thu tương ứng có đủ chữ ký, đóng dấu (nếu có) của Hai Bên, tùy theo đợt thanh toán.
4. Bên Bán có nghĩa vụ xuất hóa đơn giá trị gia tăng hợp lệ cho Bên Mua tương ứng với từng đợt thanh toán hoặc theo thỏa thuận bằng văn bản giữa Hai Bên.
5. Trường hợp Bên Mua chậm thanh toán so với thời hạn quy định mà không phải do lỗi của Bên Bán và không thuộc trường hợp Bên Mua có quyền tạm dừng thanh toán theo Hợp đồng này, Bên Mua phải trả cho Bên Bán tiền lãi trên số tiền chậm thanh toán tương ứng với số ngày chậm. Mức lãi suất chậm trả do Hai Bên thỏa thuận là {{late_payment_interest_rate}}%/năm; trường hợp Hai Bên không thỏa thuận được mức lãi suất, áp dụng mức lãi suất nợ quá hạn trung bình trên thị trường tại thời điểm thanh toán.

ĐIỀU 5. BÀN GIAO, CÀI ĐẶT VÀ TRIỂN KHAI
1. Địa điểm bàn giao, Cài Đặt và Triển Khai Phần Mềm: {{delivery_location}} hoặc thực hiện từ xa qua phương thức điện tử đối với phần có thể triển khai từ xa, theo thỏa thuận của Hai Bên.
2. Tiến độ bàn giao và triển khai:
a) Bên Bán bàn giao bộ cài đặt Phần Mềm, Khóa Kích Hoạt và Tài Liệu cho Bên Mua trong vòng {{handover_days}} ngày làm việc kể từ ngày Hợp đồng được Hai Bên ký kết và Bên Bán nhận được đủ tiền tạm ứng theo điểm a khoản 2 Điều 4;
b) Bên Bán hoàn thành Cài Đặt và Triển Khai Phần Mềm trên môi trường thống nhất trong vòng {{deployment_days}} ngày làm việc kể từ ngày bàn giao bộ cài đặt và Bên Mua đã chuẩn bị xong hạ tầng, môi trường, dữ liệu và các điều kiện cần thiết theo yêu cầu hợp lý của Bên Bán đã thông báo trước.
3. Hình thức bàn giao Phần Mềm có thể là một hoặc kết hợp các hình thức: bàn giao trên vật mang tin, cung cấp đường dẫn tải về cùng Khóa Kích Hoạt, kích hoạt tài khoản truy cập hoặc cấp quyền sử dụng trên môi trường điện toán đám mây, theo thỏa thuận của Hai Bên. Việc bàn giao bằng phương thức điện tử được Hai Bên thừa nhận giá trị pháp lý và được lập Biên bản bàn giao xác nhận.
4. Bên Bán có trách nhiệm thông báo cho Bên Mua trước {{handover_notice_days}} ngày làm việc về lịch bàn giao, cài đặt để Bên Mua cử người có trách nhiệm phối hợp tiếp nhận và chuẩn bị điều kiện triển khai. Trường hợp Bên Bán không thông báo hoặc thông báo không đúng thời hạn dẫn đến chậm trễ, Bên Mua không phải chịu trách nhiệm đối với hậu quả của sự chậm trễ này.
5. Khi bàn giao và sau khi cài đặt, Hai Bên cùng kiểm tra tại địa điểm thực hiện và lập Biên bản bàn giao và cài đặt Phần Mềm có chữ ký của đại diện Hai Bên, ghi nhận hiện trạng Phần Mềm, phiên bản, Khóa Kích Hoạt, Tài Liệu đã bàn giao và các vấn đề tồn tại (nếu có).
6. Bên Mua có quyền từ chối tiếp nhận, cài đặt hoặc tạm dừng tiếp nhận Phần Mềm nếu Bên Bán không thông báo hoặc thông báo không đúng thỏa thuận; bàn giao không đúng phiên bản, phạm vi, tính năng đã thỏa thuận; bàn giao thiếu Khóa Kích Hoạt hoặc Tài Liệu; hoặc bàn giao không đúng thời gian, địa điểm đã thỏa thuận. Mọi chi phí phát sinh của Hai Bên do việc Bên Mua từ chối tiếp nhận trong các trường hợp nêu trên do Bên Bán chịu.
7. Bên Mua có trách nhiệm chuẩn bị hạ tầng, thiết bị, đường truyền, quyền truy cập, dữ liệu nguồn và bố trí nhân sự phối hợp theo yêu cầu hợp lý đã được Bên Bán thông báo trước bằng văn bản. Thời gian Bên Mua chậm trễ thực hiện trách nhiệm này không tính vào thời gian thực hiện nghĩa vụ của Bên Bán.
8. Rủi ro mất mát, hư hỏng đối với vật mang tin, thiết bị (nếu có) chứa Phần Mềm chuyển từ Bên Bán sang Bên Mua kể từ thời điểm Hai Bên ký Biên bản bàn giao và cài đặt Phần Mềm. Kể từ thời điểm này, Bên Mua chịu trách nhiệm bảo quản, kiểm soát quyền truy cập đối với Khóa Kích Hoạt, tài khoản quản trị và môi trường vận hành thuộc phạm vi quản lý của mình; rủi ro do Bên Mua hoặc người được Bên Mua cho phép gây ra đối với Phần Mềm sau thời điểm này không thuộc trách nhiệm của Bên Bán. Việc chuyển rủi ro nêu trên không làm ảnh hưởng đến nghĩa vụ bảo hành và các nghĩa vụ khác của Bên Bán đối với bản thân Phần Mềm theo Hợp đồng này.

ĐIỀU 6. CHẠY THỬ, NGHIỆM THU VÀ KHẮC PHỤC LỖI BAN ĐẦU
1. Sau khi hoàn thành Cài Đặt và Triển Khai, Hai Bên tiến hành chạy thử Phần Mềm trong thời gian {{trial_days}} ngày để kiểm tra, đối chiếu các tính năng, tiêu chí kỹ thuật của Phần Mềm so với mô tả tại Điều 2 và Báo giá đính kèm.
2. Trong thời gian chạy thử, nếu Bên Mua phát hiện Phần Mềm có Lỗi hoặc không đáp ứng tính năng, tiêu chí kỹ thuật đã thỏa thuận, Bên Mua thông báo cho Bên Bán theo phương thức quy định tại Điều 16 của Hợp đồng này. Bên Bán có trách nhiệm khắc phục, hiệu chỉnh và hoàn thiện Phần Mềm trong vòng {{initial_fix_days}} ngày làm việc kể từ ngày nhận được thông báo, bằng chi phí của Bên Bán. Sau khi khắc phục, Hai Bên tiến hành kiểm tra lại; quá trình kiểm tra, khắc phục được lặp lại cho đến khi Phần Mềm đáp ứng tiêu chí nghiệm thu.
3. Khi Phần Mềm đã vận hành đúng và đầy đủ các tính năng, tiêu chí nghiệm thu theo Điều 2 và Báo giá đính kèm, Hai Bên ký Biên bản nghiệm thu xác nhận hoàn thành nghiệm thu. Ngày ký Biên bản nghiệm thu là căn cứ xác định thời điểm hoàn thành cung cấp Phần Mềm và là thời điểm bắt đầu tính thời hạn bảo hành, trừ khi Hai Bên có thỏa thuận khác.
4. Trường hợp kết quả chạy thử cho thấy Phần Mềm có Lỗi nghiêm trọng không thể khắc phục được hoặc sau {{max_fix_attempts}} lần khắc phục mà Phần Mềm vẫn không đáp ứng tiêu chí nghiệm thu, Bên Mua có quyền nghiệm thu một phần đối với hạng mục đạt yêu cầu, gia hạn thời gian khắc phục, hoặc đơn phương chấm dứt Hợp đồng và xử lý hậu quả theo Điều 12 và Điều 13 của Hợp đồng này.
5. Trường hợp quá thời hạn chạy thử và khắc phục nêu tại khoản 1 và khoản 2 Điều này mà Bên Mua không nêu ý kiến bằng văn bản hoặc qua phương thức điện tử và đã đưa Phần Mềm vào sử dụng chính thức cho hoạt động nghiệp vụ, Phần Mềm được coi là đã được nghiệm thu trên thực tế, trừ các Lỗi tiềm ẩn không thể phát hiện được bằng kiểm tra thông thường.
6. Việc Hai Bên ký Biên bản nghiệm thu không làm chấm dứt hoặc giảm nhẹ nghĩa vụ bảo hành, nghĩa vụ bảo đảm quyền sở hữu trí tuệ và các nghĩa vụ khác của Bên Bán theo Hợp đồng này.

ĐIỀU 7. GIẤY PHÉP SỬ DỤNG VÀ QUYỀN SỞ HỮU TRÍ TUỆ
1. Kể từ thời điểm Bên Mua hoàn thành thanh toán theo từng đợt tương ứng và được cấp Khóa Kích Hoạt, Bên Bán cấp cho Bên Mua Giấy Phép Sử Dụng Phần Mềm với phạm vi, hình thức (độc quyền hoặc không độc quyền), số lượng người dùng/thiết bị/máy chủ, lãnh thổ và thời hạn sử dụng được xác định cụ thể theo Báo giá đính kèm hoặc thỏa thuận bằng văn bản của Hai Bên. Trừ khi Hai Bên có thỏa thuận khác bằng văn bản, Giấy Phép Sử Dụng là không độc quyền, không được chuyển nhượng cho bên thứ ba và phục vụ cho hoạt động nội bộ của Bên Mua.
2. Trừ trường hợp Hai Bên có thỏa thuận khác bằng văn bản về chuyển nhượng quyền sở hữu, các quyền sở hữu trí tuệ đối với Phần Mềm, bao gồm Mã Nguồn, kiến trúc, thuật toán, giao diện và Tài Liệu (không bao gồm dữ liệu của Bên Mua), vẫn thuộc về Bên Bán hoặc bên thứ ba có quyền hợp pháp mà Bên Bán được phép phân phối lại. Bên Mua chỉ có quyền sử dụng Phần Mềm trong phạm vi Giấy Phép Sử Dụng được cấp.
3. Trong phạm vi Giấy Phép Sử Dụng, Bên Mua không được thực hiện các hành vi sau nếu không có sự đồng ý trước bằng văn bản của Bên Bán: sao chép Phần Mềm ngoài số lượng và mục đích cho phép; bán, cho thuê, cho mượn, phân phối lại, cấp phép lại Phần Mềm cho bên thứ ba; dịch ngược, phân tách, biên dịch ngược nhằm tiếp cận Mã Nguồn; gỡ bỏ, che giấu thông tin về quyền sở hữu trí tuệ gắn trên Phần Mềm.
4. Trường hợp Hai Bên thỏa thuận Bên Bán bàn giao Mã Nguồn cho Bên Mua hoặc ký gửi Mã Nguồn cho bên thứ ba giữ hộ, điều kiện, phạm vi và thời điểm bàn giao, quyền của Bên Mua đối với Mã Nguồn được quy định cụ thể bằng văn bản thỏa thuận giữa Hai Bên. Khi đó, Bên Mua được quyền chỉnh sửa, bảo trì Phần Mềm phục vụ nhu cầu nội bộ theo phạm vi thỏa thuận.
5. Bên Bán cam kết và bảo đảm rằng Phần Mềm, mọi cấu phần, thư viện, công cụ của bên thứ ba được tích hợp trong Phần Mềm là hợp pháp, Bên Bán có đầy đủ quyền để cung cấp và cấp Giấy Phép Sử Dụng cho Bên Mua, không vi phạm quyền sở hữu trí tuệ hoặc quyền hợp pháp khác của bất kỳ bên thứ ba nào.
6. Bên Bán có nghĩa vụ tự mình giải quyết và chịu toàn bộ trách nhiệm, chi phí phát sinh đối với mọi khiếu nại, tranh chấp, yêu cầu của bên thứ ba cho rằng Phần Mềm vi phạm quyền sở hữu trí tuệ hoặc quyền hợp pháp của họ. Nếu việc sử dụng Phần Mềm của Bên Mua bị ngăn cấm hoặc hạn chế do khiếu nại đó, Bên Bán phải bằng chi phí của mình thực hiện một trong các biện pháp: thu xếp để Bên Mua tiếp tục được quyền sử dụng Phần Mềm; thay thế hoặc chỉnh sửa Phần Mềm để không còn vi phạm mà vẫn bảo đảm tính năng tương đương; hoặc hoàn trả phần Giá Trị Hợp Đồng tương ứng và bồi thường thiệt hại cho Bên Mua theo Hợp đồng này.

ĐIỀU 8. BẢO ĐẢM CHẤT LƯỢNG, BẢO HÀNH, HỖ TRỢ KỸ THUẬT VÀ BẢO TRÌ
1. Bên Bán bảo đảm Phần Mềm khi bàn giao và nghiệm thu vận hành đúng, đầy đủ các tính năng, tiêu chí kỹ thuật, hiệu năng và tính ổn định theo mô tả tại Điều 2 và Báo giá đính kèm; tương thích với môi trường vận hành đã thỏa thuận; và đáp ứng đúng phiên bản, phạm vi, số lượng Giấy Phép Sử Dụng đã cam kết.
2. Bên Bán bảo hành Phần Mềm trong thời hạn {{warranty_months}} tháng kể từ ngày Hai Bên ký Biên bản nghiệm thu. Trong thời hạn bảo hành, Bên Bán có trách nhiệm khắc phục miễn phí các Lỗi của Phần Mềm và cung cấp các bản Cập Nhật cần thiết để duy trì Phần Mềm vận hành đúng, đầy đủ theo mô tả tại Điều 2 và Báo giá đính kèm.
3. Khi phát hiện Lỗi, Bên Mua thông báo cho Bên Bán theo phương thức quy định tại Điều 16 của Hợp đồng này, mô tả hiện tượng Lỗi và mức độ ảnh hưởng. Trừ khi Hai Bên có thỏa thuận cam kết chất lượng dịch vụ (SLA) riêng bằng văn bản, Bên Bán tiếp nhận, phản hồi trong vòng {{support_response_hours}} giờ làm việc và khắc phục trong vòng {{support_fix_days}} ngày làm việc kể từ khi tiếp nhận thông báo Lỗi.
4. Phạm vi bảo hành không bao gồm và Bên Bán được miễn trách nhiệm bảo hành đối với các sự cố phát sinh do: Bên Mua hoặc bên thứ ba (không phải Bên Bán) tự ý can thiệp, chỉnh sửa, cấu hình lại Phần Mềm trái với Tài Liệu hướng dẫn; sử dụng Phần Mềm sai mục đích, sai hướng dẫn; lỗi của hạ tầng, phần cứng, hệ điều hành, mạng, phần mềm của bên thứ ba không thuộc phạm vi cung cấp của Bên Bán; vi-rút, mã độc, tấn công mạng không bắt nguồn từ Phần Mềm; hoặc Sự Kiện Bất Khả Kháng. Đối với các sự cố này, nếu Bên Mua yêu cầu, Bên Bán hỗ trợ xử lý theo mức phí và điều kiện thỏa thuận riêng.
5. Trong và sau thời hạn bảo hành, theo thỏa thuận của Hai Bên, Bên Bán cung cấp dịch vụ hỗ trợ kỹ thuật và bảo trì Phần Mềm bao gồm: tư vấn, hỗ trợ vận hành, sao lưu, khắc phục sự cố, cung cấp bản Cập Nhật và Nâng Cấp. Nội dung, phạm vi, mức phí và thời hạn của dịch vụ hỗ trợ, bảo trì sau bảo hành được quy định theo thỏa thuận hoặc hợp đồng bảo trì riêng giữa Hai Bên.
6. Bên Bán cam kết duy trì khả năng hỗ trợ, cung cấp bản Cập Nhật và bảo đảm tính tương thích của Phần Mềm với môi trường vận hành đã thỏa thuận trong thời hạn theo thỏa thuận của Hai Bên. Trường hợp Bên Bán ngừng phát triển, ngừng hỗ trợ Phần Mềm, Bên Bán phải thông báo cho Bên Mua trước ít nhất {{eol_notice_days}} ngày và phối hợp với Bên Mua thực hiện các biện pháp chuyển tiếp hợp lý để bảo đảm hoạt động liên tục của Bên Mua, bao gồm việc bàn giao Mã Nguồn nếu Hai Bên đã có thỏa thuận bằng văn bản.

ĐIỀU 9. BẢO ĐẢM AN TOÀN THÔNG TIN VÀ DỮ LIỆU
1. Bên Bán cam kết Phần Mềm không chứa mã độc, vi-rút, cổng hậu (backdoor) hoặc đoạn mã ẩn cho phép truy cập, thu thập, phá hủy dữ liệu của Bên Mua một cách trái phép; không chứa cơ chế tự động vô hiệu hóa Phần Mềm ngoài các điều kiện đã được Hai Bên thỏa thuận và thông báo trước.
2. Bên Bán cam kết Phần Mềm được xây dựng theo các nguyên tắc, tiêu chuẩn an toàn thông tin hợp lý phù hợp với tính chất của Phần Mềm; trong quá trình Cài Đặt, Triển Khai, hỗ trợ và bảo trì, Bên Bán áp dụng các biện pháp cần thiết để bảo vệ an toàn cho dữ liệu và hệ thống của Bên Mua.
3. Toàn bộ dữ liệu do Bên Mua nhập, lưu trữ, xử lý trên Phần Mềm thuộc quyền sở hữu của Bên Mua. Bên Bán chỉ được tiếp cận, xử lý dữ liệu của Bên Mua trong phạm vi cần thiết để thực hiện nghĩa vụ theo Hợp đồng và theo chỉ dẫn của Bên Mua; không được sử dụng dữ liệu của Bên Mua cho mục đích khác hoặc cung cấp cho bên thứ ba nếu không có sự đồng ý bằng văn bản của Bên Mua, trừ trường hợp cơ quan nhà nước có thẩm quyền yêu cầu.
4. Trường hợp việc thực hiện Hợp đồng có liên quan đến xử lý dữ liệu cá nhân, mỗi Bên có trách nhiệm thực hiện các nghĩa vụ về bảo vệ dữ liệu cá nhân áp dụng đối với mình; Bên Bán chỉ xử lý dữ liệu cá nhân theo phạm vi, mục đích đã được Bên Mua chỉ định và áp dụng biện pháp bảo vệ phù hợp.
5. Khi kết thúc Hợp đồng hoặc khi Bên Mua có yêu cầu hợp lý, Bên Bán có trách nhiệm bàn giao đầy đủ dữ liệu của Bên Mua theo định dạng có thể sử dụng được và xóa bỏ an toàn các bản sao dữ liệu của Bên Mua đang lưu giữ, trừ phần Bên Bán buộc phải lưu giữ để tuân thủ nghĩa vụ pháp lý của mình.

ĐIỀU 10. QUYỀN VÀ NGHĨA VỤ CỦA BÊN MUA
1. Quyền của Bên Mua:
a) Được nhận Phần Mềm, Khóa Kích Hoạt, Tài Liệu và được cấp Giấy Phép Sử Dụng đúng phạm vi, tính năng, phiên bản, số lượng và thời hạn theo Hợp đồng này và Báo giá đính kèm;
b) Được Bên Bán Cài Đặt, Triển Khai, đào tạo, bảo hành, hỗ trợ kỹ thuật theo đúng nội dung và tiến độ thỏa thuận;
c) Kiểm tra, giám sát quá trình thực hiện của Bên Bán; yêu cầu Bên Bán khắc phục Lỗi, hoàn thiện Phần Mềm cho đúng thỏa thuận;
d) Từ chối tiếp nhận, tạm dừng tiếp nhận hoặc tạm dừng thanh toán đối với phần Bên Bán thực hiện không đúng thỏa thuận theo các quy định tại Hợp đồng này;
đ) Yêu cầu Bên Bán chịu phạt vi phạm và bồi thường thiệt hại theo Hợp đồng nếu Bên Bán vi phạm;
e) Các quyền khác theo Hợp đồng này.
2. Nghĩa vụ của Bên Mua:
a) Thanh toán cho Bên Bán đầy đủ, đúng hạn theo quy định tại Điều 4;
b) Cung cấp thông tin, yêu cầu nghiệp vụ, chuẩn bị hạ tầng, môi trường, dữ liệu nguồn và bố trí nhân sự phối hợp theo yêu cầu hợp lý đã được Bên Bán thông báo trước;
c) Cử đại diện phối hợp với Bên Bán trong việc bàn giao, cài đặt, chạy thử, nghiệm thu và đào tạo;
d) Sử dụng Phần Mềm đúng phạm vi Giấy Phép Sử Dụng và tuân thủ các hạn chế về quyền sở hữu trí tuệ quy định tại Điều 7;
đ) Bảo quản và không tiết lộ Khóa Kích Hoạt, tài khoản quản trị cho bên không có thẩm quyền;
e) Các nghĩa vụ khác theo Hợp đồng này.

ĐIỀU 11. QUYỀN VÀ NGHĨA VỤ CỦA BÊN BÁN
1. Quyền của Bên Bán:
a) Được Bên Mua thanh toán đầy đủ, đúng hạn Giá Trị Hợp Đồng theo Điều 4;
b) Yêu cầu Bên Mua cung cấp thông tin, chuẩn bị hạ tầng, môi trường, dữ liệu và phối hợp cần thiết để Bên Bán thực hiện nghĩa vụ;
c) Được bảo lưu quyền sở hữu trí tuệ đối với Phần Mềm trong phạm vi quy định tại Điều 7;
d) Tạm dừng thực hiện hoặc tạm ngừng cung cấp dịch vụ hỗ trợ tương ứng nếu Bên Mua vi phạm nghiêm trọng nghĩa vụ thanh toán, sau khi đã thông báo bằng văn bản và Bên Mua không khắc phục trong thời hạn hợp lý;
đ) Các quyền khác theo Hợp đồng này.
2. Nghĩa vụ của Bên Bán:
a) Cung cấp Phần Mềm, Khóa Kích Hoạt, Tài Liệu đúng phạm vi, tính năng, tiêu chí kỹ thuật, phiên bản, số lượng, thời gian và địa điểm theo Hợp đồng này và Báo giá đính kèm;
b) Bảo đảm Phần Mềm sử dụng được ngay sau khi cài đặt, kích hoạt và nghiệm thu; cấp Giấy Phép Sử Dụng hợp pháp cho Bên Mua;
c) Thực hiện Cài Đặt, Triển Khai, chuyển đổi dữ liệu (nếu có), đào tạo và hướng dẫn sử dụng cho nhân sự của Bên Mua;
d) Bảo hành, hỗ trợ kỹ thuật, khắc phục Lỗi theo Điều 8; bảo đảm an toàn thông tin, dữ liệu theo Điều 9;
đ) Bảo đảm Phần Mềm không vi phạm quyền sở hữu trí tuệ của bên thứ ba và chịu trách nhiệm theo Điều 7;
e) Cung cấp đầy đủ hồ sơ, chứng từ, hóa đơn phục vụ thanh toán theo quy định;
g) Bố trí nhân sự có đủ năng lực để thực hiện Hợp đồng; các nghĩa vụ khác theo Hợp đồng này.

ĐIỀU 12. PHẠT VI PHẠM VÀ BỒI THƯỜNG THIỆT HẠI
1. Trường hợp Bên Bán chậm bàn giao, chậm hoàn thành Cài Đặt, Triển Khai hoặc chậm nghiệm thu so với tiến độ thỏa thuận mà không do lỗi của Bên Mua và không do Sự Kiện Bất Khả Kháng, Bên Bán phải chịu phạt {{delay_penalty_percent}}% giá trị phần nghĩa vụ bị chậm cho mỗi {{delay_penalty_unit_days}} ngày chậm. Tổng mức phạt vi phạm theo Hợp đồng này không vượt quá 8% giá trị phần nghĩa vụ hợp đồng bị vi phạm. Thời gian chậm tối đa không quá {{max_delay_days}} ngày.
2. Trường hợp Bên Bán chậm thực hiện nghĩa vụ quá {{max_delay_days}} ngày so với thời hạn quy định mà không do lỗi của Bên Mua, Bên Mua có quyền đơn phương chấm dứt Hợp đồng. Trong trường hợp này, Bên Mua có quyền thực hiện một hoặc một số hành động sau:
a) Yêu cầu Bên Bán hoàn trả khoản tạm ứng và các khoản đã thanh toán mà Bên Bán đã nhận tương ứng với phần nghĩa vụ chưa hoàn thành;
b) Ngừng mọi khoản thanh toán còn lại cho Bên Bán đối với phần nghĩa vụ chưa hoàn thành;
c) Áp dụng mức phạt vi phạm theo khoản 1 Điều này.
3. Bên vi phạm nghĩa vụ Hợp đồng phải bồi thường cho Bên bị vi phạm toàn bộ thiệt hại thực tế, trực tiếp mà Bên bị vi phạm phải gánh chịu do hành vi vi phạm gây ra. Phạt vi phạm và bồi thường thiệt hại được áp dụng đồng thời.
4. Trường hợp một Bên đơn phương chấm dứt Hợp đồng mà không xuất phát từ lỗi của Bên kia và không thuộc các trường hợp được quyền đơn phương chấm dứt theo Hợp đồng, Bên đó phải chịu phạt vi phạm {{termination_penalty_percent}}% giá trị phần nghĩa vụ hợp đồng còn lại nhưng tổng mức phạt không vượt quá 8% giá trị phần nghĩa vụ hợp đồng bị vi phạm, đồng thời hoàn trả cho Bên kia những gì đã nhận và bồi thường thiệt hại thực tế phát sinh.
5. Trường hợp một Bên vi phạm nghĩa vụ cơ bản của Hợp đồng và không khắc phục trong thời hạn hợp lý theo yêu cầu của Bên kia, Bên bị vi phạm có quyền đơn phương chấm dứt Hợp đồng và yêu cầu Bên vi phạm chịu phạt vi phạm với mức không vượt quá 8% giá trị phần nghĩa vụ hợp đồng bị vi phạm cùng bồi thường thiệt hại.

ĐIỀU 13. TẠM DỪNG, ĐƠN PHƯƠNG CHẤM DỨT HỢP ĐỒNG VÀ HẬU QUẢ
1. Hợp đồng chấm dứt trong các trường hợp: Hai Bên đã hoàn thành toàn bộ nghĩa vụ và tiến hành thanh lý; Hai Bên thỏa thuận chấm dứt bằng văn bản; một Bên đơn phương chấm dứt hợp pháp theo Hợp đồng; hoặc các trường hợp khác mà việc tiếp tục thực hiện Hợp đồng không còn khả thi.
2. Một Bên có quyền tạm dừng thực hiện nghĩa vụ tương ứng và thông báo cho Bên kia khi có căn cứ rõ ràng cho thấy Bên kia không thể hoặc sẽ không thực hiện được nghĩa vụ cơ bản, hoặc khi Bên kia vi phạm nghĩa vụ thanh toán, nghĩa vụ phối hợp. Việc tạm dừng không bị coi là vi phạm Hợp đồng và thời gian tạm dừng không tính vào thời hạn thực hiện nghĩa vụ của Bên tạm dừng.
3. Bên Mua có quyền đơn phương chấm dứt Hợp đồng trong các trường hợp: Bên Bán chậm thực hiện nghĩa vụ vượt quá thời hạn quy định tại Điều 12; Phần Mềm không đáp ứng tiêu chí nghiệm thu theo quy định tại khoản 4 Điều 6; Phần Mềm bị xác định vi phạm quyền sở hữu trí tuệ của bên thứ ba mà Bên Bán không khắc phục được; hoặc Bên Bán vi phạm nghiêm trọng nghĩa vụ khác và không khắc phục trong thời hạn hợp lý theo yêu cầu của Bên Mua.
4. Bên Bán có quyền đơn phương chấm dứt Hợp đồng nếu Bên Mua vi phạm nghiêm trọng nghĩa vụ thanh toán và không khắc phục trong thời hạn {{payment_cure_days}} ngày kể từ ngày nhận được thông báo bằng văn bản của Bên Bán.
5. Bên đơn phương chấm dứt Hợp đồng phải thông báo bằng văn bản cho Bên kia trước {{termination_notice_days}} ngày, trừ trường hợp Hai Bên có thỏa thuận khác; thời điểm chấm dứt được xác định theo nội dung thông báo.
6. Hậu quả của việc chấm dứt Hợp đồng:
a) Hai Bên dừng thực hiện các nghĩa vụ chưa thực hiện, trừ các nghĩa vụ về thanh toán phần đã hoàn thành, bảo mật, bảo đảm quyền sở hữu trí tuệ, bồi thường thiệt hại và các nghĩa vụ có bản chất tiếp tục có hiệu lực sau khi chấm dứt;
b) Hai Bên đối chiếu, xác định khối lượng công việc đã hoàn thành và lập biên bản; Bên Mua thanh toán cho phần giá trị tương ứng với khối lượng Bên Bán đã hoàn thành và được Bên Mua chấp nhận; Bên Bán hoàn trả khoản đã nhận vượt quá phần nghĩa vụ đã hoàn thành;
c) Trường hợp chấm dứt do lỗi của Bên Bán dẫn đến Giấy Phép Sử Dụng không còn giá trị, Bên Bán hoàn trả phần Giá Trị Hợp Đồng tương ứng cho Bên Mua; trường hợp chấm dứt do lỗi của Bên Mua, Bên Mua chấm dứt việc sử dụng và gỡ bỏ Phần Mềm, hoàn trả Tài Liệu, Khóa Kích Hoạt theo yêu cầu của Bên Bán;
d) Bên Bán bàn giao lại cho Bên Mua dữ liệu của Bên Mua và các kết quả công việc đã hoàn thành mà Bên Mua đã thanh toán; thực hiện chuyển tiếp hợp lý để hạn chế gián đoạn hoạt động của Bên Mua;
đ) Việc chấm dứt Hợp đồng không miễn trừ trách nhiệm của Bên vi phạm đối với các hành vi vi phạm đã xảy ra trước thời điểm chấm dứt.

ĐIỀU 14. BẤT KHẢ KHÁNG
1. Sự kiện bất khả kháng là sự kiện xảy ra một cách khách quan, không thể lường trước được và không thể khắc phục được mặc dù đã áp dụng mọi biện pháp cần thiết và khả năng cho phép, nằm ngoài khả năng kiểm soát của một Bên, làm cho Bên đó không thể thực hiện được nghĩa vụ theo Hợp đồng, bao gồm nhưng không giới hạn: thiên tai, hỏa hoạn, cháy nổ, động đất, bão, lũ, lụt, sóng thần, lở đất; chiến tranh hoặc nguy cơ chiến tranh, bạo loạn, khủng bố; đình công, bãi công; dịch bệnh; sự cố hạ tầng viễn thông, điện, mạng truyền dẫn trên diện rộng không do lỗi của Bên bị ảnh hưởng; thay đổi chính sách hoặc yêu cầu của cơ quan nhà nước có thẩm quyền ("Sự Kiện Bất Khả Kháng").
2. Bên không thực hiện được nghĩa vụ do Sự Kiện Bất Khả Kháng ("Bên Bị Ảnh Hưởng") không bị coi là vi phạm Hợp đồng và không phải là cơ sở để Bên kia chấm dứt Hợp đồng nếu Bên Bị Ảnh Hưởng đã:
a) Áp dụng các biện pháp ngăn ngừa, khắc phục hợp lý và các biện pháp thay thế cần thiết để hạn chế tối đa ảnh hưởng;
b) Thông báo cho Bên kia về Sự Kiện Bất Khả Kháng trong vòng {{force_majeure_notice_days}} ngày kể từ ngày xảy ra sự kiện và cung cấp bằng chứng hợp lý khi được yêu cầu.
3. Trong thời gian xảy ra Sự Kiện Bất Khả Kháng, thời hạn thực hiện Hợp đồng được kéo dài thêm một khoảng thời gian tương ứng với thời gian xảy ra Sự Kiện Bất Khả Kháng và thời gian khắc phục hậu quả mà Bên Bị Ảnh Hưởng không thể thực hiện nghĩa vụ.
4. Trường hợp Sự Kiện Bất Khả Kháng kéo dài quá {{force_majeure_max_days}} ngày khiến một trong các Bên không thể thực hiện nghĩa vụ, mỗi Bên có quyền đơn phương chấm dứt Hợp đồng. Trong trường hợp này, Hai Bên cùng bàn bạc giải quyết quyền lợi trên cơ sở hoàn trả cho nhau những gì đã nhận vượt quá lợi ích được hưởng và không Bên nào phải chịu phạt vi phạm hay bồi thường thiệt hại đối với phần nghĩa vụ không thực hiện được do Sự Kiện Bất Khả Kháng.

ĐIỀU 15. BẢO MẬT THÔNG TIN
1. "Thông Tin Bảo Mật" là mọi thông tin, tài liệu, dữ liệu mà một Bên ("Bên Tiết Lộ") cung cấp hoặc Bên kia ("Bên Nhận") biết được trong quá trình giao kết, thực hiện Hợp đồng, bao gồm nhưng không giới hạn: nội dung Hợp đồng, thông tin kỹ thuật về Phần Mềm, Mã Nguồn, tài liệu thiết kế, dữ liệu, thông tin kinh doanh, khách hàng, bí mật kinh doanh của mỗi Bên.
2. Mỗi Bên có nghĩa vụ giữ bí mật Thông Tin Bảo Mật, chỉ sử dụng cho mục đích thực hiện Hợp đồng, không tiết lộ cho bất kỳ bên thứ ba nào nếu không có sự đồng ý trước bằng văn bản của Bên kia, trừ trường hợp cung cấp cho người lao động, đơn vị tư vấn của mình theo nguyên tắc cần phải biết và ràng buộc họ bằng nghĩa vụ bảo mật tương đương, hoặc khi cơ quan nhà nước có thẩm quyền yêu cầu.
3. Nghĩa vụ bảo mật theo Điều này vẫn tiếp tục có hiệu lực trong thời hạn {{confidentiality_years}} năm kể từ ngày Hợp đồng chấm dứt hoặc thanh lý, kể cả khi toàn bộ công việc đã được thực hiện xong.
4. Bên vi phạm nghĩa vụ bảo mật phải bồi thường toàn bộ thiệt hại thực tế phát sinh cho Bên kia.

ĐIỀU 16. SỬA ĐỔI, BỔ SUNG, CHUYỂN NHƯỢNG VÀ THÔNG BÁO
1. Mọi sửa đổi, bổ sung Hợp đồng chỉ có giá trị khi được lập thành văn bản và được người đại diện có thẩm quyền của Hai Bên ký kết. Không một hành vi, thói quen, tập quán hay hình thức sử dụng nào được coi là sửa đổi Hợp đồng. Việc một Bên không thực hiện hoặc chậm thực hiện quyền theo Hợp đồng không được coi là từ bỏ quyền đó.
2. Không Bên nào được chuyển nhượng toàn bộ hoặc một phần quyền, nghĩa vụ theo Hợp đồng cho bên thứ ba nếu không có sự đồng ý trước bằng văn bản của Bên kia.
3. Trừ trường hợp Hợp đồng có quy định khác, mọi thỏa thuận, biên bản, thông báo, yêu cầu, chấp thuận phát sinh từ hoặc liên quan đến Hợp đồng ("Thông Báo") của một Bên ("Bên Gửi") gửi cho Bên kia ("Bên Nhận") được gửi theo một trong các phương thức: gửi bảo đảm qua bưu điện hoặc dịch vụ chuyển phát; giao trực tiếp; gửi qua fax; gửi qua thư điện tử (email) từ địa chỉ giao dịch chính thức của Bên Gửi đến địa chỉ giao dịch chính thức của Bên Nhận; hoặc gửi qua tin nhắn SMS, ứng dụng nhắn tin (như Zalo) hoặc phương thức điện tử khác mà Hai Bên đã đăng ký tại Hợp đồng này hoặc thông báo cho nhau bằng văn bản.
4. Thông Báo gửi từ địa chỉ email hoặc tài khoản nhắn tin đã được Hai Bên xác nhận theo Hợp đồng này được coi là đã được người đại diện có thẩm quyền của Bên Gửi phê duyệt và có giá trị như văn bản. Tuy nhiên, hồ sơ, chứng từ phục vụ thanh toán và các văn bản về sửa đổi, bổ sung, chấm dứt Hợp đồng phải được gửi bằng phương thức giao trực tiếp hoặc qua bưu điện, dịch vụ chuyển phát để bảo đảm Bên Nhận nhận được bản gốc; việc gửi qua fax, email hoặc tin nhắn đối với các văn bản này chỉ có giá trị tham khảo.
5. Thời điểm Thông Báo được coi là đã nhận được xác định như sau:
a) Theo xác nhận của bưu điện hoặc hãng chuyển phát, nếu gửi qua bưu điện hoặc dịch vụ chuyển phát;
b) Theo biên bản giao nhận, nếu giao trực tiếp;
c) Vào thời điểm hệ thống xác nhận gửi thành công, nếu gửi qua fax, email hoặc tin nhắn; trường hợp gửi ngoài giờ làm việc thì được coi là nhận được vào đầu giờ làm việc của Ngày làm việc kế tiếp.
6. Thông tin địa chỉ, email và số điện thoại giao dịch chính thức của Hai Bên được ghi tại phần đầu Hợp đồng này. Khi có thay đổi, Bên thay đổi phải thông báo cho Bên kia chậm nhất {{contact_change_notice_days}} ngày làm việc kể từ ngày thay đổi theo phương thức quy định tại Điều này; nếu không thông báo thì Thông Báo gửi đến địa chỉ cũ vẫn có giá trị.

ĐIỀU 17. LUẬT ÁP DỤNG VÀ GIẢI QUYẾT TRANH CHẤP
1. Hợp đồng này được điều chỉnh và giải thích theo pháp luật của nước Cộng hòa xã hội chủ nghĩa Việt Nam.
2. Mọi tranh chấp phát sinh từ hoặc liên quan đến Hợp đồng này trước hết được Hai Bên nỗ lực giải quyết thông qua thương lượng, hòa giải trên tinh thần thiện chí và hợp tác.
3. Trường hợp tranh chấp không giải quyết được bằng thương lượng, hòa giải trong thời hạn ba mươi (30) ngày kể từ ngày một Bên gửi thông báo bằng văn bản cho Bên kia về việc phát sinh tranh chấp, thì tranh chấp được giải quyết tại Tòa án nhân dân có thẩm quyền. Phán quyết, quyết định có hiệu lực của Tòa án có giá trị bắt buộc thi hành đối với Hai Bên.
4. Trong thời gian giải quyết tranh chấp, Hai Bên vẫn phải tiếp tục thực hiện các nghĩa vụ của mình theo Hợp đồng, trừ phần nội dung đang có tranh chấp.
5. Trường hợp một hoặc một số điều, khoản, điểm của Hợp đồng bị tuyên vô hiệu hoặc không thể thi hành, các điều, khoản, điểm còn lại vẫn có hiệu lực thi hành đối với Hai Bên. Hai Bên thống nhất sửa đổi phần bị vô hiệu hoặc không thể thi hành theo hướng phù hợp với ý chí ban đầu của Hai Bên.

ĐIỀU 18. ĐIỀU KHOẢN CHUNG VÀ HIỆU LỰC HỢP ĐỒNG
1. Hợp đồng này có hiệu lực kể từ ngày ký và hết hiệu lực khi Hai Bên hoàn thành nghĩa vụ và tiến hành thanh lý, trừ các điều khoản về bảo đảm quyền sở hữu trí tuệ, bảo mật thông tin, bảo hành và các điều khoản có bản chất tiếp tục có hiệu lực sau khi Hợp đồng chấm dứt.
2. Báo giá đính kèm, các Biên bản bàn giao, Biên bản nghiệm thu và văn bản sửa đổi, bổ sung được Hai Bên ký kết là bộ phận không tách rời của Hợp đồng và có giá trị pháp lý như Hợp đồng.
3. Hợp đồng này thể hiện toàn bộ thỏa thuận giữa Hai Bên về nội dung giao dịch và thay thế mọi thỏa thuận, trao đổi, cam kết trước đó (nếu có) trái với Hợp đồng này.
4. Hợp đồng này được lập thành {{total_copies}} bản gốc bằng tiếng Việt có giá trị pháp lý như nhau, mỗi Bên giữ {{copies_per_party}} bản để thực hiện.
5. Hai Bên đã đọc, hiểu rõ và tự nguyện ký kết Hợp đồng này tại địa điểm và thời gian ghi ở phần đầu Hợp đồng để cùng thực hiện.
Hai Bên cam kết thực hiện đúng và đầy đủ các điều khoản đã thỏa thuận trong Hợp đồng này. Trong quá trình thực hiện, nếu có vấn đề phát sinh, Hai Bên cùng nhau bàn bạc, giải quyết trên tinh thần hợp tác, thiện chí và bảo đảm hài hòa lợi ích của Hai Bên.
Hai Bên đã cùng nhau ký tên, đóng dấu dưới đây để làm căn cứ thực hiện.
| ĐẠI DIỆN BÊN A (Ký, ghi rõ họ tên, đóng dấu) | ĐẠI DIỆN BÊN B (Ký, ghi rõ họ tên, đóng dấu) |`
    .replace(/\{\{payment_phase1_percent\}\}/g, terms.paymentPhase1Percent)
    .replace(/\{\{payment_phase1_days\}\}/g, terms.paymentPhase1Days)
    .replace(/\{\{payment_phase2_percent\}\}/g, terms.paymentPhase2Percent)
    .replace(/\{\{payment_phase2_days\}\}/g, terms.paymentPhase2Days)
    .replace(/\{\{payment_phase3_percent\}\}/g, terms.paymentPhase3Percent)
    .replace(/\{\{payment_phase3_days\}\}/g, terms.paymentPhase3Days)
    .replace(/\{\{late_payment_interest_rate\}\}/g, terms.latePaymentInterestRate)
    .replace(/\{\{handover_days\}\}/g, terms.handoverDays)
    .replace(/\{\{deployment_days\}\}/g, terms.deploymentDays)
    .replace(/\{\{handover_notice_days\}\}/g, terms.handoverNoticeDays)
    .replace(/\{\{trial_days\}\}/g, terms.trialDays)
    .replace(/\{\{initial_fix_days\}\}/g, terms.initialFixDays)
    .replace(/\{\{max_fix_attempts\}\}/g, terms.maxFixAttempts)
    .replace(/\{\{warranty_months\}\}/g, terms.warrantyMonths)
    .replace(/\{\{support_response_hours\}\}/g, terms.supportResponseHours)
    .replace(/\{\{support_fix_days\}\}/g, terms.supportFixDays)
    .replace(/\{\{eol_notice_days\}\}/g, terms.eolNoticeDays)
    .replace(/\{\{delay_penalty_percent\}\}/g, terms.delayPenaltyPercent)
    .replace(/\{\{delay_penalty_unit_days\}\}/g, terms.delayPenaltyUnitDays)
    .replace(/\{\{max_delay_days\}\}/g, terms.maxDelayDays)
    .replace(/\{\{termination_penalty_percent\}\}/g, terms.terminationPenaltyPercent)
    .replace(/\{\{payment_cure_days\}\}/g, terms.paymentCureDays)
    .replace(/\{\{termination_notice_days\}\}/g, terms.terminationNoticeDays)
    .replace(/\{\{force_majeure_notice_days\}\}/g, terms.forceMajeureNoticeDays)
    .replace(/\{\{force_majeure_max_days\}\}/g, terms.forceMajeureMaxDays)
    .replace(/\{\{confidentiality_years\}\}/g, terms.confidentialityYears)
    .replace(/\{\{contact_change_notice_days\}\}/g, terms.contactChangeNoticeDays)
    .replace(/\{\{total_copies\}\}/g, terms.totalCopies)
    .replace(/\{\{copies_per_party\}\}/g, terms.copiesPerParty);
}
