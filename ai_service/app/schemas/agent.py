"""Định nghĩa các Pydantic Schema cho các API của AI Agent (nhắc nợ, hỏi đáp, tóm tắt tài chính)."""

from typing import Any, Dict, List, Optional
from pydantic import AliasChoices, BaseModel, Field


# ============================================================================
# CÁC SCHEMA CHO TÍNH NĂNG SOẠN BẢN NHÁP EMAIL NHẮC NỢ (BR-AI-06)
# ============================================================================

class ReminderInstallmentItem(BaseModel):
    label: Optional[str] = Field(default="", description="Tên đợt thanh toán (vd: Đợt 1)")
    description: Optional[str] = Field(default="", description="Nội dung/điều kiện đợt thanh toán")
    due_date: Optional[str] = Field(default="", description="Hạn thanh toán của đợt (YYYY-MM-DD hoặc DD/MM/YYYY)")
    amount: float = Field(default=0.0, description="Số tiền của đợt (VNĐ)")
    remaining_amount: Optional[float] = Field(
        default=None, description="Số tiền còn phải thu của đợt (VNĐ)"
    )
    overdue_days: int = Field(default=0, description="Số ngày quá hạn của đợt")


class ReminderEmailRequest(BaseModel):
    customer_name: str = Field(description="Tên khách hàng hoặc doanh nghiệp cần nhắc nợ")
    invoice_no: str = Field(description="Mã số hóa đơn nợ (ví dụ: HD-00123)")
    overdue_days: int = Field(default=30, description="Số ngày đã quá hạn thanh toán")
    amount: float = Field(description="Số tiền quá hạn thanh toán (VNĐ)")
    recipient_email: Optional[str] = Field(
        default="accounting@customer.com",
        description="Email người nhận / phòng kế toán bên mua",
    )
    due_date: Optional[str] = Field(
        default="", description="Ngày hết hạn ban đầu (định dạng YYYY-MM-DD nếu có)"
    )
    issue_date: Optional[str] = Field(
        default="", description="Ngày phát hành hóa đơn (định dạng YYYY-MM-DD nếu có)"
    )
    status_text: Optional[str] = Field(
        default="", description="Mô tả tình trạng công nợ (ví dụ: Đã quá hạn 30 ngày)"
    )
    bank_account_holder: Optional[str] = Field(
        default=None,
        description="Tên chủ tài khoản ngân hàng nhận thanh toán (nếu đã cấu hình)",
    )
    bank_account_number: Optional[str] = Field(
        default=None,
        description="Số tài khoản ngân hàng nhận thanh toán (nếu đã cấu hình)",
    )
    bank_name: Optional[str] = Field(
        default=None,
        description="Tên ngân hàng nhận thanh toán (nếu đã cấu hình)",
    )
    company_phone: Optional[str] = Field(
        default=None, description="Hotline liên hệ công ty (nếu có)"
    )
    company_email: Optional[str] = Field(
        default=None, description="Email liên hệ bộ phận kế toán (nếu có)"
    )
    representative: Optional[str] = Field(
        default=None, description="Người đại diện ký tên cuối thư (nếu có)"
    )
    company_name: Optional[str] = Field(
        default=None, description="Tên doanh nghiệp gửi email nhắc nợ (multi-tenant)"
    )
    custom_prompt: Optional[str] = Field(
        default=None, description="Yêu cầu chỉnh sửa lời văn tùy chọn từ người dùng"
    )
    installments: List[ReminderInstallmentItem] = Field(
        default_factory=list,
        description="Danh sách các đợt thanh toán quá hạn/đến hạn (nếu hóa đơn chia theo đợt hợp đồng)",
    )


class ReminderEmailData(BaseModel):
    action_type: str = Field(
        default="DRAFT_EMAIL_REMINDER", description="Loại hành động mà AI Agent thực hiện"
    )
    status: str = Field(
        default="DRAFT",
        description="Trạng thái đề xuất (luôn là DRAFT chờ người dùng phê duyệt)",
    )
    recipient_email: str = Field(
        default="accounting@customer.com", description="Email người nhận"
    )
    email_subject: str = Field(description="Tiêu đề email nhắc nợ")
    email_body: str = Field(description="Nội dung chi tiết thư nhắc nợ")
    audit_explanation: str = Field(
        description="Giải trình nhật ký kiểm toán (Audit Log) về lý do AI Agent kích hoạt đề xuất"
    )


# ============================================================================
# CÁC SCHEMA CHO TÍNH NĂNG TRỢ LÝ HỎI ĐÁP & TRA CỨU PHÁP LÝ (FR-102 -> FR-107)
# ============================================================================

class ChatMessage(BaseModel):
    role: str = Field(default="user", description="Vai trò phát ngôn: 'user' hoặc 'model'")
    content: str = Field(description="Nội dung tin nhắn")


class ChatRequest(BaseModel):
    message: str = Field(description="Câu hỏi của chủ doanh nghiệp cần hỗ trợ hoặc tra cứu")
    history: Optional[List[ChatMessage]] = Field(
        default_factory=list, description="Lịch sử đối thoại trước đó (nếu có) để duy trì ngữ cảnh"
    )
    context_type: Optional[str] = Field(
        default="GENERAL",
        description="Ngữ cảnh câu hỏi: GENERAL, LEGAL_TAX, ACCOUNTING, DEBT, INVOICE",
    )
    business_context: Optional[dict] = Field(
        default=None,
        description="Dữ liệu nghiệp vụ thực tế truyền từ Backend (công nợ quá hạn, lịch thuế, bảo hiểm...)",
    )


class ChatResponseData(BaseModel):
    reply: str = Field(description="Nội dung phản hồi hỗ trợ của Trợ lý AI")
    source_reference: Optional[str] = Field(
        default="",
        description="Căn cứ pháp lý, thông tư, điều luật trích dẫn (theo FR-106)",
    )
    disclaimer: str = Field(
        default="Lưu ý: Thông tin do AI cung cấp chỉ mang tính chất tham khảo hỗ trợ vận hành, không thay thế văn bản tư vấn pháp lý chính thức (theo FR-107).",
        description="Cảnh báo nội dung chưa xác minh theo FR-107",
    )
    interaction_type: str = Field(
        default="LEGAL_QA",
        description="Loại tương tác để lưu vào bảng ai_interactions của Database",
    )
    suggested_action: Optional[str] = Field(
        default=None,
        description="Hành động đề xuất cho Backend thực thi (ví dụ: 'CREATE_DEBT_REMINDER_DRAFT' hoặc None)",
    )
    target_invoice_no: Optional[str] = Field(
        default=None,
        description="Mã hóa đơn mục tiêu khi suggested_action là 'CREATE_DEBT_REMINDER_DRAFT'",
    )


# ============================================================================
# CÁC SCHEMA CHO TÍNH NĂNG TÓM TẮT TÌNH HÌNH TÀI CHÍNH TUẦN (BR-AI-07)
# ============================================================================

class OverdueReceivableItem(BaseModel):
    customer_name: str = Field(description="Tên khách hàng nợ")
    invoice_no: Optional[str] = Field(default="", description="Mã hóa đơn liên quan")
    amount: float = Field(description="Số tiền nợ quá hạn (VNĐ)")
    overdue_days: int = Field(description="Số ngày đã quá hạn thanh toán")


class UpcomingObligationItem(BaseModel):
    title: str = Field(description="Tên nghĩa vụ pháp lý/thuế (ví dụ: Thuế GTGT Quý 4, Đóng BHXH)")
    deadline: str = Field(description="Hạn chót thực hiện (YYYY-MM-DD)")
    estimated_amount: Optional[float] = Field(
        default=0.0, description="Số tiền ước tính phải nộp (nếu có)"
    )


class WeeklySummaryRequest(BaseModel):
    company_name: Optional[str] = Field(
        default=None,
        description="Tên doanh nghiệp cần tóm tắt tài chính (multi-tenant)",
    )
    period: Optional[str] = Field(
        default="Tuần này",
        description="Kỳ tóm tắt, ví dụ: 'Tuần 47/2026 (17/11 - 23/11/2026)'",
    )
    total_revenue: float = Field(default=0.0, description="Tổng doanh thu phát sinh trong tuần (VNĐ)")
    total_expense: float = Field(default=0.0, description="Tổng chi phí hóa đơn đầu vào phát sinh trong tuần (VNĐ)")
    net_cashflow: Optional[float] = Field(
        default=None, description="Dòng tiền ròng trong tuần (Doanh thu - Chi phí)"
    )
    overdue_receivables: Optional[List[OverdueReceivableItem]] = Field(
        default_factory=list, description="Danh sách các khoản công nợ khách hàng đang quá hạn"
    )
    upcoming_obligations: Optional[List[UpcomingObligationItem]] = Field(
        default_factory=list, description="Danh sách các nghĩa vụ thuế, bảo hiểm sắp đến hạn tuần tới"
    )


class WeeklyKeyMetrics(BaseModel):
    total_revenue: float = Field(default=0.0, description="Tổng doanh thu trong tuần (VNĐ)")
    total_expense: float = Field(default=0.0, description="Tổng chi phí trong tuần (VNĐ)")
    net_cashflow: float = Field(default=0.0, description="Dòng tiền ròng (VNĐ)")
    profit_margin: str = Field(default="0.0%", description="Tỷ suất lợi nhuận gộp tạm tính")
    overdue_count: int = Field(default=0, description="Số khoản công nợ quá hạn")
    overdue_total_amount: float = Field(default=0.0, description="Tổng tiền công nợ quá hạn (VNĐ)")


class WeeklySummaryResponseData(BaseModel):
    period: str = Field(description="Kỳ báo cáo tóm tắt")
    executive_summary: str = Field(
        description="Tóm tắt nhận định điều hành tổng quan về sức khỏe tài chính trong tuần"
    )
    key_metrics: WeeklyKeyMetrics = Field(
        description="Các chỉ số tài chính cơ bản trong tuần (doanh thu, chi phí, dòng tiền ròng, tỷ suất)"
    )
    risks_and_alerts: List[str] = Field(
        default_factory=list, description="Danh sách các rủi ro, cảnh báo cần chú ý (nợ xấu, hạn thuế cận kề...)"
    )
    action_recommendations: List[str] = Field(
        default_factory=list, description="Đề xuất hành động cụ thể cho chủ doanh nghiệp trong tuần tới"
    )
    disclaimer: str = Field(
        default="Lưu ý (FR-107): Báo cáo tóm tắt được khởi tạo tự động bởi AI nhằm mục đích tham khảo hỗ trợ quản trị, không thay thế cho báo cáo tài chính chính thức.",
        description="Cảnh báo pháp lý và miễn trừ trách nhiệm theo FR-107",
    )
    audit_explanation: str = Field(
        default="AI Agent tự động tổng hợp tình hình tài chính tuần theo quy tắc nghiệp vụ BR-AI-07 và BR-AI-10.",
        description="Giải trình nhật ký kiểm toán (Audit Trail)",
    )


# ============================================================================
# CÁC SCHEMA CHO TÍNH NĂNG LẬP BẢN NHÁP TỜ KHAI THUẾ GTGT 01/GTGT (BR-AI-08)
# ============================================================================

class TaxCompanyInfo(BaseModel):
    name: str = Field(default="", description="Tên doanh nghiệp")
    tax_code: str = Field(
        default="",
        validation_alias=AliasChoices("tax_code", "taxCode"),
        description="Mã số thuế doanh nghiệp",
    )
    address: str = Field(default="", description="Địa chỉ doanh nghiệp")
    representative: str = Field(default="", description="Người đại diện pháp luật")


class TaxDeclarationDraftRequest(BaseModel):
    company: Optional[TaxCompanyInfo] = Field(
        default=None,
        description="Thông tin doanh nghiệp lập tờ khai (multi-tenant)",
    )
    period_name: str = Field(
        default="Quý 4/2026",
        description="Tên kỳ kê khai thuế GTGT (vd: Quý 4/2026)",
    )
    start_date: str = Field(
        default="",
        description="Ngày bắt đầu kỳ kê khai (YYYY-MM-DD)",
    )
    end_date: str = Field(
        default="",
        description="Ngày kết thúc kỳ kê khai (YYYY-MM-DD)",
    )
    item22_previous_deduction: float = Field(
        default=0.0,
        description="Chỉ tiêu [22] Thuế GTGT còn được khấu trừ kỳ trước chuyển sang",
    )
    sales_invoices: List[Dict[str, Any]] = Field(
        default_factory=list,
        description="Danh sách hóa đơn bán ra trong kỳ",
    )
    purchase_invoices: List[Dict[str, Any]] = Field(
        default_factory=list,
        description="Danh sách hóa đơn mua vào trong kỳ",
    )


class TaxDeclarationIndicators(BaseModel):
    item21_noTransactions: bool = Field(default=False, description="[21] Không phát sinh hoạt động mua, bán trong kỳ")
    item22_previousVatDeduction: int = Field(default=0, description="[22] Thuế GTGT còn được khấu trừ kỳ trước chuyển sang")
    item23_inputPreTaxAmount: int = Field(default=0, description="[23] Giá trị HHDV mua vào chưa thuế")
    item23a_importPreTaxAmount: int = Field(default=0, description="[23a] Trong đó: HHDV nhập khẩu chưa thuế")
    item24_inputTaxAmount: int = Field(default=0, description="[24] Thuế GTGT của HHDV mua vào")
    item24a_importTaxAmount: int = Field(default=0, description="[24a] Trong đó: Thuế GTGT của HHDV nhập khẩu")
    item25_deductibleInputTax: int = Field(default=0, description="[25] Thuế GTGT của HHDV mua vào được khấu trừ kỳ này")
    item26_nonTaxableRevenue: int = Field(default=0, description="[26] HHDV bán ra không chịu thuế GTGT")
    item27_taxableRevenue: int = Field(default=0, description="[27] Giá trị HHDV bán ra chịu thuế GTGT ([29]+[30]+[32]+[32a])")
    item28_taxableOutputTax: int = Field(default=0, description="[28] Thuế GTGT của HHDV bán ra chịu thuế GTGT ([31]+[33])")
    item29_zeroTaxRevenue: int = Field(default=0, description="[29] HHDV bán ra chịu thuế suất 0%")
    item30_fivePercentRevenue: int = Field(default=0, description="[30] HHDV bán ra chịu thuế suất 5%")
    item31_fivePercentTax: int = Field(default=0, description="[31] Thuế GTGT của HHDV bán ra chịu thuế suất 5%")
    item32_tenPercentRevenue: int = Field(default=0, description="[32] HHDV bán ra chịu thuế suất 10%")
    item33_tenPercentTax: int = Field(default=0, description="[33] Thuế GTGT của HHDV bán ra chịu thuế suất 10%")
    item32a_notCalculatedTaxRevenue: int = Field(default=0, description="[32a] HHDV bán ra không tính thuế")
    item34_totalRevenue: int = Field(default=0, description="[34] Tổng doanh thu của HHDV bán ra ([26]+[27])")
    item35_totalOutputTax: int = Field(default=0, description="[35] Tổng thuế GTGT của HHDV bán ra (= [28])")
    item36_taxDifference: int = Field(default=0, description="[36] Thuế GTGT phát sinh trong kỳ ([35]-[25])")
    item37_decreaseAdjustment: int = Field(default=0, description="[37] Điều chỉnh giảm thuế GTGT còn được khấu trừ các kỳ trước")
    item38_increaseAdjustment: int = Field(default=0, description="[38] Điều chỉnh tăng thuế GTGT còn được khấu trừ các kỳ trước")
    item39a_transferredDeductibleTax: int = Field(default=0, description="[39a] Thuế GTGT nhận bàn giao được khấu trừ trong kỳ")
    item40a_businessTaxPayable: int = Field(default=0, description="[40a] Thuế GTGT phải nộp của HĐ SXKD trong kỳ")
    item40b_investmentOffsetTax: int = Field(default=0, description="[40b] Thuế GTGT mua vào dự án đầu tư được bù trừ")
    item40_taxPayable: int = Field(default=0, description="[40] Thuế GTGT còn phải nộp trong kỳ ([40a]-[40b])")
    item41_undeductedTax: int = Field(default=0, description="[41] Thuế GTGT chưa khấu trừ hết kỳ này")
    item42_refundRequestedTax: int = Field(default=0, description="[42] Thuế GTGT đề nghị hoàn")
    item43_taxCarriedForward: int = Field(default=0, description="[43] Thuế GTGT còn được khấu trừ chuyển kỳ sau ([41]-[42])")


class TaxDeclarationAiNarrative(BaseModel):
    executive_explanation: str = Field(
        description="Đoạn giải trình ngắn gọn kết quả tờ khai thuế GTGT 01/GTGT cho chủ doanh nghiệp"
    )
    warnings: List[str] = Field(
        default_factory=list,
        description="Danh sách cảnh báo chi tiết từng hóa đơn bị loại trừ và hạn nộp tờ khai",
    )
    audit_explanation: str = Field(
        description="Giải trình nhật ký kiểm toán (Audit Trail)"
    )


class TaxDeclarationDraftResponseData(BaseModel):
    action_type: str = Field(default="DRAFT_TAX_DECLARATION")
    status: str = Field(default="DRAFT")
    periodName: str = Field(description="Kỳ kê khai thuế GTGT")
    startDate: str = Field(default="", description="Ngày bắt đầu kỳ")
    endDate: str = Field(default="", description="Ngày kết thúc kỳ")
    company: TaxCompanyInfo
    indicators: TaxDeclarationIndicators
    input_invoices_summary: Dict[str, Any] = Field(
        default_factory=dict,
        description="Bảng kê đối chiếu hóa đơn đầu vào (hợp lệ & bị loại trừ)",
    )
    output_invoices_summary: Dict[str, Any] = Field(
        default_factory=dict,
        description="Bảng kê đối chiếu hóa đơn đầu ra",
    )
    executive_explanation: str
    warnings: List[str] = Field(default_factory=list)
    disclaimer: str = Field(
        default="Lưu ý (FR-107): Bản nháp tờ khai 01/GTGT và lời giải trình do AI hỗ trợ tổng hợp ở trạng thái DRAFT, cần chủ doanh nghiệp kiểm tra và phê duyệt trước khi nộp.",
        description="Cảnh báo pháp lý theo FR-107",
    )
    audit_explanation: str

