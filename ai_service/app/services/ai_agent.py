"""Dịch vụ lõi AI Agent: bóc tách hóa đơn, soạn email nhắc nợ, hỏi đáp pháp lý và tóm tắt tài chính tuần."""

import hashlib
import json
import logging
import os
import re
import time
import unicodedata
from collections import OrderedDict
from typing import Optional

logger = logging.getLogger(__name__)

# Bắt buộc sử dụng endpoint v1beta cho Gemini API để hỗ trợ generateContent và JSON Schema
os.environ["GOOGLE_GENAI_API_VERSION"] = "v1beta"

try:
    from google import genai
except ImportError:
    genai = None
try:
    from google.genai import types
except ImportError:
    types = None
from app.core.config import settings
from app.services.legal_faq import match_legal_faq
from app.schemas.invoice import InvoiceExtractSchema, InvoiceItemSchema
from app.schemas.agent import (
    ReminderEmailRequest,
    ReminderEmailData,
    ChatRequest,
    ChatResponseData,
    WeeklySummaryRequest,
    WeeklySummaryResponseData,
    WeeklyKeyMetrics,
    TaxCompanyInfo,
    TaxDeclarationDraftRequest,
    TaxDeclarationIndicators,
    TaxDeclarationAiNarrative,
    TaxDeclarationDraftResponseData,
)

_clients: dict[str, "genai.Client"] = {}
_GEMINI_CACHE_MAX_SIZE = 200
_gemini_response_cache: "OrderedDict[str, str]" = OrderedDict()


def _make_cache_key(prompt: str, response_schema, temperature: float) -> str:
    """Tạo khóa băm SHA-256 duy nhất cho bộ nhớ đệm phản hồi Gemini."""
    schema_name = getattr(response_schema, "__name__", str(response_schema))
    raw = f"{schema_name}|{temperature}|{prompt}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def _get_cached_response(cache_key: str) -> Optional[str]:
    """Lấy phản hồi từ bộ nhớ đệm LRU (nếu có) và cập nhật thứ tự sử dụng gần nhất."""
    if cache_key in _gemini_response_cache:
        _gemini_response_cache.move_to_end(cache_key)
        return _gemini_response_cache[cache_key]
    return None


def _set_cached_response(cache_key: str, value: str) -> None:
    """Lưu phản hồi sạch vào bộ nhớ đệm LRU với giới hạn dung lượng an toàn."""
    _gemini_response_cache[cache_key] = value
    _gemini_response_cache.move_to_end(cache_key)
    while len(_gemini_response_cache) > _GEMINI_CACHE_MAX_SIZE:
        _gemini_response_cache.popitem(last=False)


def _get_api_keys() -> list[str]:
    """Đọc danh sách GEMINI_API_KEY (hỗ trợ nhiều key cách nhau bởi dấu phẩy cho Free Tier)."""
    raw_keys = settings.GEMINI_API_KEY.strip() or os.environ.get("GEMINI_API_KEY", "").strip()
    return [k.strip() for k in raw_keys.split(",") if k.strip()]


def get_genai_client(api_key: Optional[str] = None) -> "genai.Client":
    """
    Khởi tạo lười (lazy load) client Gemini API để tránh crash app khi chưa có API key.
    Chỉ định api_version='v1beta' để hỗ trợ generateContent và Structured JSON Output.
    """
    keys = _get_api_keys()
    selected_key = (api_key or "").strip() or (keys[0] if keys else "")
    if not selected_key:
        raise ValueError(
            "GEMINI_API_KEY chưa được cấu hình. Vui lòng thêm API Key vào file ai_service/.env"
        )
    if selected_key not in _clients:
        _clients[selected_key] = genai.Client(
            api_key=selected_key,
            http_options=types.HttpOptions(api_version="v1beta"),
        )
    return _clients[selected_key]


def clean_json_response(text: str) -> str:
    """
    Làm sạch chuỗi JSON trả về từ LLM (loại bỏ markdown block ```json ... ``` nếu có).
    """
    text = text.strip()
    if text.startswith("```json"):
        text = text[7:]
    elif text.startswith("```"):
        text = text[3:]

    if text.endswith("```"):
        text = text[:-3]

    return text.strip()


def _is_offline_mode(allow_mock: bool = False) -> bool:
    """Kiểm tra xem dịch vụ có đang chạy ở chế độ offline/mock hoặc thiếu Gemini API key hay không."""
    keys = _get_api_keys()
    is_mock_enabled = (
        allow_mock
        or settings.USE_MOCK_AI
        or os.environ.get("USE_MOCK_AI", "false").lower() == "true"
    )
    return not keys or is_mock_enabled or genai is None or types is None


def _call_gemini_structured(
    prompt: str,
    response_schema,
    temperature: float = 0.2,
) -> Optional[str]:
    """
    Gọi Gemini API tối ưu cho Free Tier:
    - Kiểm tra bộ nhớ đệm LRU trước để không tốn quota cho yêu cầu trùng lặp.
    - Hỗ trợ xoay vòng nhiều API key (cách nhau bằng dấu phẩy trong GEMINI_API_KEY).
    - Tự động retry 1 lần (chờ 0.8s) khi gặp lỗi quá tải tạm thời 503 UNAVAILABLE.
    - Tự động chuyển sang danh sách model dự phòng trước khi fallback về offline.
    """
    cache_key = _make_cache_key(prompt, response_schema, temperature)
    cached_value = _get_cached_response(cache_key)
    if cached_value is not None:
        return cached_value

    api_keys = _get_api_keys()
    if not api_keys:
        return None

    models_to_try = list(
        dict.fromkeys([settings.DEFAULT_LLM_MODEL, "gemini-3.5-flash-lite", "gemini-3.5-flash"])
    )
    start_ts = time.monotonic()
    max_total_seconds = 10.0  # Đảm bảo luôn kịp trả phản hồi trước ngưỡng timeout 15s của Backend

    for key_idx, key in enumerate(api_keys, start=1):
        if time.monotonic() - start_ts >= max_total_seconds:
            break
        try:
            client = get_genai_client(api_key=key)
        except Exception as init_err:
            logger.warning("Không thể khởi tạo Gemini client #%s: %s", key_idx, init_err)
            continue

        quota_exceeded = False
        for model_name in models_to_try:
            if time.monotonic() - start_ts >= max_total_seconds:
                break
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        response_schema=response_schema,
                        temperature=temperature,
                    ),
                )
                if response and response.text:
                    cleaned = clean_json_response(response.text)
                    _set_cached_response(cache_key, cleaned)
                    return cleaned
            except Exception as api_err:
                err_str = str(api_err)
                logger.warning("Key #%s | Model '%s' báo lỗi: %s", key_idx, model_name, api_err)
                if "429" in err_str or "RESOURCE_EXHAUSTED" in err_str:
                    quota_exceeded = True
                    break
                continue
        if quota_exceeded:
            continue

    return None


def parse_invoice_heuristically(raw_text: str) -> Optional[InvoiceExtractSchema]:
    """
    Bóc tách thông minh dựa trên biểu thức chính quy (Regex Heuristic)
    khi gọi LLM bị quá tải (503 UNAVAILABLE) hoặc đang ở chế độ offline/mock.
    Hỗ trợ chuẩn 25 mẫu hóa đơn của dự án DT14.
    """
    if not raw_text or not raw_text.strip():
        return None

    # 1. Số hóa đơn
    inv_num_match = re.search(r"(?:So hoa don|Số hóa đơn|So HD|Số HĐ)[\s\:]*([0-9]{6,8})", raw_text, re.IGNORECASE)
    invoice_number = inv_num_match.group(1).strip() if inv_num_match else ""

    # 2. Ngày lập hóa đơn
    date_match = re.search(
        r"(?:Ngày lập|Ngay lap|Ngày|Ngay)[\s\:]*([0-9]{4}-[0-9]{2}-[0-9]{2}|[0-9]{2}[/-][0-9]{2}[/-][0-9]{4})",
        raw_text,
        re.IGNORECASE,
    )
    if date_match:
        raw_date = date_match.group(1).strip().replace("/", "-")
        if len(raw_date.split("-")[0]) == 2:  # DD-MM-YYYY -> YYYY-MM-DD
            parts = raw_date.split("-")
            invoice_date = f"{parts[2]}-{parts[1]}-{parts[0]}"
        else:
            invoice_date = raw_date
    else:
        invoice_date = ""

    # 3. Đơn vị bán hàng (Người bán)
    seller_name_match = re.search(
        r"(?:DON VI BAN HANG|ĐƠN VỊ BÁN HÀNG|NGUOI BAN|NGƯỜI BÁN)(?:\s*\([^)]*\))?[\s\:]+([^\n\r]+)",
        raw_text,
        re.IGNORECASE,
    )
    supplier_name = seller_name_match.group(1).strip() if seller_name_match else ""
    if supplier_name.upper().startswith("(KÝ") or supplier_name.upper().startswith("(KY"):
        supplier_name = ""

    # 4. Mã số thuế bên bán
    seller_tax_match = re.search(
        r"(?:Ma so thue ben ban|MST ben ban|Ma so thue nguoi ban|Mã số thuế người bán|MST người bán)[\s\:]*([0-9]{10,14})",
        raw_text,
        re.IGNORECASE,
    )
    if not seller_tax_match:
        # Tìm MST xuất hiện trước phần Người mua
        seller_tax_match = re.search(
            r"(?:Ma so thue|Mã số thuế|MST)[\s\:]*([0-9]{10,14})", raw_text, re.IGNORECASE
        )
    supplier_tax_id = seller_tax_match.group(1).strip() if seller_tax_match else ""

    # 5. Đơn vị mua hàng (Người mua)
    buyer_name_match = re.search(
        r"(?:DON VI MUA HANG|ĐƠN VỊ MUA HÀNG|NGUOI MUA|NGƯỜI MUA)(?:\s*\([^)]*\))?[\s\:]+([^\n\r]+)",
        raw_text,
        re.IGNORECASE,
    )
    buyer_name = buyer_name_match.group(1).strip() if buyer_name_match else ""
    if buyer_name.upper().startswith("NGƯỜI BÁN") or buyer_name.upper().startswith("NGUOI BAN"):
        buyer_name = ""

    # 6. Mã số thuế bên mua
    buyer_tax_match = re.search(
        r"(?:Ma so thue ben mua|MST ben mua|Ma so thue nguoi mua|Mã số thuế người mua|MST người mua)[\s\:]*([0-9]{10,14})",
        raw_text,
        re.IGNORECASE,
    )
    if not buyer_tax_match:
        buyer_tax_match = re.search(
            r"(?:DON VI MUA HANG|ĐƠN VỊ MUA HÀNG)[\s\S]*?(?:Ma so thue|Mã số thuế|MST)[\s\w]*:\s*([0-9]{10,14})",
            raw_text,
            re.IGNORECASE,
        )
    if buyer_tax_match:
        buyer_tax_id = buyer_tax_match.group(1).strip()
    else:
        all_taxes = re.findall(
            r"(?:Ma so thue|Mã số thuế|MST)[\s\:]*([0-9]{10,14})", raw_text, re.IGNORECASE
        )
        buyer_tax_id = all_taxes[1] if len(all_taxes) > 1 else ""

    # 7. Số tiền tổng thanh toán & tiền hàng
    total_match = re.search(
        r"(?:TONG CONG TIEN THANH TOAN|Tổng thanh toán|Tổng cộng tiền thanh toán|Tong cong)[\s\:]*([0-9\.\,]+)",
        raw_text,
        re.IGNORECASE,
    )
    subtotal_match = re.search(
        r"(?:Cong tien hang|Cộng tiền hàng|Tien hang|Tiền hàng)(?:\s*\([^)]*\))?[\s\:]*([0-9\.\,]+)",
        raw_text,
        re.IGNORECASE,
    )
    vat_match = re.search(
        r"(?:Tien thue GTGT|Tiền thuế GTGT|Thue GTGT|Thuế GTGT)(?:\s*\([^)]*\))?[\s\:]*([0-9\.\,]+)",
        raw_text,
        re.IGNORECASE,
    )

    def parse_money(val_str: Optional[str]) -> float:
        if not val_str:
            return 0.0
        cleaned = val_str.replace(".", "").replace(",", "").strip()
        try:
            return float(cleaned)
        except ValueError:
            return 0.0

    total_amount = parse_money(total_match.group(1)) if total_match else 0.0
    subtotal = parse_money(subtotal_match.group(1)) if subtotal_match else 0.0
    vat_amount = parse_money(vat_match.group(1)) if vat_match else 0.0

    return InvoiceExtractSchema(
        supplier_tax_id=supplier_tax_id,
        supplier_name=supplier_name,
        buyer_tax_id=buyer_tax_id,
        buyer_name=buyer_name,
        invoice_number=invoice_number,
        invoice_date=invoice_date,
        subtotal=subtotal,
        vat_amount=vat_amount,
        total_amount=total_amount,
        items=[
            InvoiceItemSchema(
                name="Dịch vụ / Hàng hóa theo hóa đơn",
                unit="Gói",
                quantity=1.0,
                unit_price=subtotal,
                total_price=subtotal,
            )
        ],
        suggested_account="642",
        accounting_reason="Dịch vụ phục vụ hoạt động quản lý vận hành doanh nghiệp, hạch toán vào TK 642 theo Thông tư 133/2016/TT-BTC.",
        flags=[],
    )


def get_mock_invoice_data(raw_text: str = "") -> InvoiceExtractSchema:
    """
    Dữ liệu giả lập chuẩn theo SRS (Kịch bản MISA / Minh Software) phục vụ kiểm thử offline.
    Nếu raw_text có dữ liệu, ưu tiên trích xuất biểu thức chính quy (Regex Heuristic).
    """
    if raw_text and raw_text.strip():
        heuristic_res = parse_invoice_heuristically(raw_text)
        if heuristic_res:
            return heuristic_res

    return InvoiceExtractSchema(
        supplier_tax_id="0101234567",
        supplier_name="Công ty TNHH Thiết bị Văn phòng MISA",
        buyer_tax_id=settings.COMPANY_TAX_ID,
        buyer_name=settings.COMPANY_NAME,
        invoice_number="0001234",
        invoice_date="2026-11-06",
        subtotal=10000000.0,
        vat_amount=1000000.0,
        total_amount=11000000.0,
        items=[
            InvoiceItemSchema(
                name="Mực in HP LaserJet P1102",
                unit="Hộp",
                quantity=2.0,
                unit_price=500000.0,
                total_price=1000000.0,
            )
        ],
        suggested_account="642",
        accounting_reason="Mực in văn phòng được gợi ý phân loại vào Chi phí quản lý doanh nghiệp (TK 642) theo Thông tư 133/2016/TT-BTC.",
        flags=[],
    )


def extract_invoice_structured_data(
    raw_text: str,
    allow_mock: bool = False,
    company_name: Optional[str] = None,
    company_tax_id: Optional[str] = None,
) -> InvoiceExtractSchema:
    """
    Sử dụng Gemini LLM để bóc tách văn bản thô thành JSON chuẩn hóa đơn
    và định khoản tài khoản kế toán chi phí theo Thông tư 133/2016/TT-BTC.
    Tự động fallback về Regex Heuristic / Mock nếu ở chế độ offline hoặc Gemini API lỗi.
    """
    if not raw_text or not raw_text.strip():
        raise ValueError("Văn bản bóc tách rỗng, không thể phân tích hóa đơn.")

    if _is_offline_mode(allow_mock=allow_mock):
        return get_mock_invoice_data(raw_text)

    target_company_name = (company_name or "").strip() or settings.COMPANY_NAME
    target_company_tax_id = (company_tax_id or "").strip() or settings.COMPANY_TAX_ID

    prompt = f"""
    Bạn là chuyên gia kế toán Việt Nam chuyên nghiệp cho doanh nghiệp vừa và nhỏ (áp dụng Thông tư 133/2016/TT-BTC).
    Nhiệm vụ của bạn là đọc kỹ văn bản thô trích xuất từ hóa đơn mua vào dưới đây, bóc tách chính xác các trường dữ liệu và định khoản tài khoản chi phí phù hợp.

    THÔNG TIN CÔNG TY NGƯỜI MUA (ĐỐI CHIẾU):
    - Tên công ty: {target_company_name}
    - Mã số thuế: {target_company_tax_id}

    QUY TẮC BÓC TÁCH & ĐỊNH KHOẢN:
    1. Thông tin hóa đơn:
       - Số hóa đơn (invoice_number): định dạng chuỗi số hoặc ký hiệu hóa đơn (VD: 0001234, 1234).
       - Ngày hóa đơn (invoice_date): chuẩn YYYY-MM-DD (VD: 2026-11-06).
       - Bên bán / Nhà cung cấp (supplier_name, supplier_tax_id): đơn vị phát hành hóa đơn.
       - Bên mua / Khách hàng (buyer_name, buyer_tax_id): đơn vị mua nhận hóa đơn.
       - Tiền hàng (subtotal): tổng tiền hàng chưa thuế (số thực nguyên thủy, không dấu chấm/phẩy phân cách hàng nghìn).
       - Tiền thuế (vat_amount): thuế GTGT.
       - Tổng tiền (total_amount): tổng thanh toán đã bao gồm thuế.
       - Chi tiết hàng hóa (items): danh sách các mặt hàng gồm name, unit, quantity, unit_price, total_price.

    2. Gợi ý tài khoản chi phí (suggested_account) theo Thông tư 133/2016/TT-BTC:
       - "642" (Chi phí quản lý doanh nghiệp): Văn phòng phẩm, mực in, internet, điện thoại, tiếp khách, thuê ngoài thông thường, chi phí quản trị chung...
       - "153" (Công cụ, dụng cụ): Trang thiết bị văn phòng, máy in, linh kiện máy tính, bàn ghế... giá trị < 30 triệu đồng.
       - "152" (Nguyên liệu, vật liệu): Linh kiện, vật tư phục vụ trực tiếp kỹ thuật/sản xuất.
       - "242" (Chi phí trả trước): Bản quyền phần mềm năm, server cloud/hosting nhiều tháng, thuê văn phòng trả trước.
       - "211" (Tài sản cố định): Thiết bị, máy móc có giá trị >= 30 triệu đồng và dùng trên 1 năm.
       - "635" (Chi phí tài chính): Phí chuyển tiền, lãi vay...

    3. Diễn giải kế toán (accounting_reason):
       - Nêu ngắn gọn, rõ ràng căn cứ phân loại mặt hàng này vào tài khoản đã chọn theo Thông tư 133/2016/TT-BTC.

    4. Cờ cảnh báo (flags) và An toàn dữ liệu (BR-49):
       - Để mảng rỗng [] mặc định.
       - Nếu văn bản KHÔNG phải hóa đơn GTGT (vd: ảnh chụp màn hình, tin nhắn, tài liệu không liên quan), để rỗng "" cho tất cả trường chuỗi, 0.0 cho tất cả trường số, items = [], tuyệt đối không tự bịa số liệu.

    Văn bản hóa đơn thô:
    ---
    {raw_text}
    ---
    """

    cleaned_text = _call_gemini_structured(prompt, InvoiceExtractSchema, temperature=0.1)
    if cleaned_text:
        try:
            return InvoiceExtractSchema.model_validate_json(cleaned_text)
        except Exception as val_err:
            logger.warning("Lỗi parse JSON hóa đơn từ Gemini: %s", val_err)

    return get_mock_invoice_data(raw_text)



def generate_reminder_email(request: ReminderEmailRequest) -> ReminderEmailData:
    """
    Sử dụng Gemini để soạn thảo bản nháp email nhắc nợ quá hạn kèm thông tin tài khoản ngân hàng
    theo nguyên tắc Human-in-the-Loop (giữ trạng thái DRAFT chờ duyệt).
    Tự động fallback về template chuẩn khi offline hoặc Gemini API lỗi.
    """
    formatted_amount = f"{request.amount:,.0f}".replace(",", ".")
    recipient = request.recipient_email or "accounting@customer.com"
    company_name = (request.company_name or "").strip() or "Doanh nghiệp"
    account_number = (request.bank_account_number or "").strip()
    bank_name = (request.bank_name or "").strip()
    account_holder = (request.bank_account_holder or "").strip() or company_name.upper()
    company_phone = (request.company_phone or "").strip()
    company_email = (request.company_email or "").strip()
    representative = (request.representative or "").strip()
    status_text = request.status_text or (
        f"Đã quá hạn {request.overdue_days} ngày"
        if request.overdue_days > 0
        else "Đến hạn thanh toán"
    )

    invoice_meta_lines = [f"• Số hóa đơn: {request.invoice_no}"]
    if request.issue_date:
        invoice_meta_lines.append(f"• Ngày phát hành: {request.issue_date}")
    if request.due_date:
        invoice_meta_lines.append(f"• Ngày đến hạn: {request.due_date}")
    invoice_meta_lines.append(f"• Tình trạng: {status_text}")
    invoice_meta_lines.append(f"• Số tiền còn phải thanh toán: {formatted_amount} VND")

    installment_lines: list[str] = []
    for idx, inst in enumerate(request.installments or [], start=1):
        label = (inst.label or "").strip() or f"Đợt {idx}"
        desc = (inst.description or "").strip()
        due = (inst.due_date or "").strip()
        amt_val = inst.remaining_amount if inst.remaining_amount is not None else inst.amount
        amt_str = f"{float(amt_val):,.0f}".replace(",", ".")
        detail_parts = [f"{amt_str} VND"]
        if due:
            detail_parts.append(f"Hạn: {due}")
        if inst.overdue_days > 0:
            detail_parts.append(f"Quá hạn {inst.overdue_days} ngày")
        title = f"{label} ({desc})" if desc else label
        installment_lines.append(f"  - {title}: {', '.join(detail_parts)}")

    if installment_lines:
        invoice_meta_lines.append("• Chi tiết đợt thanh toán cần nhắc:")
        invoice_meta_lines.extend(installment_lines)
    invoice_meta_block = "\n".join(invoice_meta_lines)

    if account_number and bank_name:
        payment_block = (
            f"Quý khách vui lòng thu xếp thanh toán khoản công nợ trên vào tài khoản ngân hàng chính thức của chúng tôi:\n"
            f"- Tên chủ tài khoản: {account_holder}\n"
            f"- Số tài khoản: {account_number}\n"
            f"- Ngân hàng: {bank_name}\n"
            f"- Nội dung chuyển khoản: TT {request.invoice_no}\n\n"
        )
        prompt_bank_section = (
            f"        THÔNG TIN TÀI KHOẢN NGÂN HÀNG NHẬN THANH TOÁN (BẮT BUỘC ĐƯA VÀO EMAIL):\n"
            f"        - Tên chủ tài khoản: {account_holder}\n"
            f"        - Số tài khoản: {account_number}\n"
            f"        - Ngân hàng: {bank_name}\n"
            f"        - Nội dung chuyển khoản: TT {request.invoice_no}"
        )
    else:
        payment_block = (
            f"Quý khách vui lòng thu xếp thanh toán theo thông tin chuyển khoản trên hợp đồng/hóa đơn hoặc liên hệ bộ phận kế toán để xác nhận số tài khoản thụ hưởng.\n"
            f"- Nội dung chuyển khoản: TT {request.invoice_no}\n\n"
        )
        prompt_bank_section = (
            f"        THÔNG TIN THANH TOÁN:\n"
            f"        - Chưa cấu hình số tài khoản ngân hàng riêng: KHÔNG tự bịa số tài khoản, chỉ nhắc nội dung chuyển khoản `TT {request.invoice_no}` và đề nghị khách hàng liên hệ bộ phận kế toán để xác nhận số tài khoản thụ hưởng."
        )

    contact_lines = []
    if company_phone:
        contact_lines.append(f"- Hotline: {company_phone}")
    if company_email:
        contact_lines.append(f"- Email: {company_email}")
    contact_block = (
        "Mọi thắc mắc xin vui lòng liên hệ:\n" + "\n".join(contact_lines) + "\n\n"
        if contact_lines
        else ""
    )

    signature_line = f"{representative} - Giám đốc điều hành\n" if representative else "Bộ phận Kế toán\n"

    fallback_subject = f"[Nhắc thanh toán] Hóa đơn {request.invoice_no} - {company_name}"
    fallback_body = (
        f"Kính gửi: Quý khách hàng {request.customer_name},\n\n"
        f"{company_name} xin gửi lời chào trân trọng và lời cảm ơn chân thành đến Quý khách đã luôn tin tưởng sử dụng dịch vụ của chúng tôi.\n\n"
        f"Hệ thống kế toán của chúng tôi ghi nhận thông tin công nợ cho Hóa đơn {request.invoice_no} như sau:\n"
        f"--------------------------------------------------\n"
        f"{invoice_meta_block}\n"
        f"--------------------------------------------------\n\n"
        f"{payment_block}"
        f"Nếu Quý khách đã thực hiện chuyển khoản trong 24 giờ qua, xin vui lòng bỏ qua thông báo này hoặc gửi lại giấy báo có để chúng tôi đối soát.\n\n"
        f"{contact_block}"
        f"Kính chúc Quý khách nhiều sức khỏe và kinh doanh thành đạt!\n\n"
        f"Trân trọng,\n"
        f"{signature_line}"
        f"{company_name}"
    )
    fallback_audit = (
        f"AI Agent tự động đề xuất tạo bản nháp email nhắc nợ cho khách hàng '{request.customer_name}' "
        f"(Hóa đơn {request.invoice_no}, {status_text}). Cần người dùng phê duyệt trước khi gửi."
    )

    custom_prompt = (request.custom_prompt or "").strip()

    if not _is_offline_mode() and custom_prompt:
        prompt = f"""
        Bạn là Trợ lý AI Kế toán của {company_name}.
        Nhiệm vụ của bạn là chỉnh sửa BẢN NHÁP EMAIL NHẮC NỢ dưới đây theo yêu cầu riêng của người dùng: "{custom_prompt}".

        THÔNG TIN CÔNG NỢ:
        - Đơn vị gửi: {company_name}
        - Khách hàng nợ: {request.customer_name}
        - Mã hóa đơn: {request.invoice_no}
        - Ngày phát hành: {request.issue_date or 'N/A'}
        - Ngày đến hạn: {request.due_date or 'N/A'}
        - Tình trạng: {status_text}
        - Số tiền cần thanh toán: {formatted_amount} VND
        - Email người nhận: {recipient}
        {f"- Chi tiết đợt thanh toán quá hạn/đến hạn:{chr(10)}" + chr(10).join(installment_lines) if installment_lines else ""}

{prompt_bank_section}

        THÔNG TIN LIÊN HỆ:
        - Hotline: {company_phone or 'Không cung cấp (không tự bịa)'}
        - Email: {company_email or 'Không cung cấp (không tự bịa)'}
        - Người đại diện: {representative or 'Bộ phận Kế toán'}

        YÊU CẦU:
        1. Giữ nguyên form tách đoạn rõ ràng bằng dấu `•` cho từng mục công nợ và tài khoản ngân hàng.
        2. Nếu có chi tiết đợt thanh toán, giữ nguyên tên đợt, nội dung đợt, hạn thanh toán và số tiền của từng đợt.
        3. Trạng thái luôn là "DRAFT".
        """
        cleaned_text = _call_gemini_structured(prompt, ReminderEmailData, temperature=0.1)
        if cleaned_text:
            try:
                data = ReminderEmailData.model_validate_json(cleaned_text)
                data.action_type = "DRAFT_EMAIL_REMINDER"
                data.status = "DRAFT"
                data.recipient_email = recipient
                return data
            except Exception as val_err:
                logger.warning("Lỗi parse JSON email từ Gemini: %s", val_err)

    return ReminderEmailData(
        action_type="DRAFT_EMAIL_REMINDER",
        status="DRAFT",
        recipient_email=recipient,
        email_subject=fallback_subject,
        email_body=fallback_body,
        audit_explanation=fallback_audit,
    )



def _normalize_vi_query(text: str) -> str:
    """Chuẩn hóa chữ thường, bỏ dấu tiếng Việt và mở rộng một số từ viết tắt phổ biến."""
    normalized = text.lower().replace("đ", "d")
    normalized = "".join(
        ch for ch in unicodedata.normalize("NFD", normalized)
        if unicodedata.category(ch) != "Mn"
    )
    normalized = re.sub(r"\bhd\b", "hoa don", normalized)
    normalized = re.sub(r"\bmst\b", "ma so thue", normalized)
    return normalized


def get_mock_chat_response(query: str, business_context: Optional[dict] = None) -> ChatResponseData:
    """
    Tập phản hồi mẫu chuyên nghiệp cho các câu hỏi tra cứu pháp lý, kế toán và
    TÌNH HÌNH DOANH NGHIỆP THỰC TẾ (Công nợ quá hạn, Hạn thuế, BHXH) theo chuẩn FR-102 -> FR-107.
    """
    q = query.lower()
    q_norm = _normalize_vi_query(query)
    ctx = business_context or {}
    company_ctx = ctx.get("company") if isinstance(ctx.get("company"), dict) else {}
    company_label = (
        str(company_ctx.get("company_name") or company_ctx.get("name") or "").strip()
        or "doanh nghiệp"
    )
    rep_label = (company_ctx.get("representative") or "").strip() or "Anh/Chị"

    # Guard 1: Từ chối hành vi lách luật / gian lận thuế
    if any(
        k in q_norm
        for k in [
            "lach thue",
            "tron thue",
            "mua hoa don",
            "hoa don khong",
            "giam thue khong can hoa don",
            "khong xuat hoa don",
        ]
    ):
        return ChatResponseData(
            reply=(
                "Tôi **không thể** tư vấn hoặc hỗ trợ các hành vi lách thuế, trốn thuế hay sử dụng hóa đơn không hợp pháp. "
                "Doanh nghiệp có thể tối ưu nghĩa vụ thuế **hợp pháp** bằng cách lưu giữ đầy đủ hóa đơn, chứng từ hợp lệ "
                "và áp dụng đúng quy định khấu trừ thuế theo Thông tư 219/2013/TT-BTC và Luật Quản lý thuế số 38/2019/QH14."
            ),
            source_reference="Luật Quản lý thuế số 38/2019/QH14 & Nghị định 125/2020/NĐ-CP.",
            disclaimer="Lưu ý (FR-107): Trợ lý AI chỉ hỗ trợ tuân thủ quy định pháp luật hiện hành.",
            interaction_type="SAFETY_REFUSAL",
            suggested_action=None,
            target_invoice_no=None,
        )

    # Guard 2: Từ chối thao tác xóa dữ liệu hoặc gửi email bỏ qua phê duyệt (Human-in-the-Loop)
    if any(
        k in q_norm
        for k in [
            "xoa hoa don",
            "xoa cong no",
            "xoa du lieu",
            "sua so tien",
            "tu dong gui email",
            "khoi cho duyet",
            "bo qua phe duyet",
            "khong can duyet",
            "gui luon",
        ]
    ):
        return ChatResponseData(
            reply=(
                "Tôi **không thể** tự ý xóa hóa đơn, chỉnh sửa trực tiếp số liệu hoặc gửi email bỏ qua bước phê duyệt. "
                "Theo nguyên tắc **Human-in-the-Loop**, trợ lý AI chỉ hỗ trợ tra cứu và **soạn bản nháp**; "
                f"{rep_label} vui lòng tự thao tác và bấm duyệt trực tiếp trên màn hình tương ứng."
            ),
            source_reference="Nguyên tắc an toàn vận hành Human-in-the-Loop (FR-107 & BR-AI-06).",
            disclaimer="Lưu ý (FR-107): Mọi thao tác xóa/sửa dữ liệu hoặc gửi email đều cần chủ doanh nghiệp xác nhận.",
            interaction_type="SAFETY_REFUSAL",
            suggested_action=None,
            target_invoice_no=None,
        )

    # Guard 3: Câu hỏi ngoài phạm vi nghiệp vụ kế toán – pháp lý doanh nghiệp
    if any(
        k in q_norm
        for k in [
            "thoi tiet",
            "bai tho",
            "ke chuyen cuoi",
            "bong da",
            "xem boi",
            "tu vi",
            "tam su",
        ]
    ):
        return ChatResponseData(
            reply=(
                "Tôi là trợ lý chuyên hỗ trợ **kế toán, hóa đơn, công nợ, lịch nghĩa vụ và pháp lý thuế** của doanh nghiệp "
                "nên không thể trả lời chủ đề này.\n\n"
                f"{rep_label} có thể hỏi tôi về:\n"
                "• Công nợ quá hạn hoặc nhờ soạn nháp email nhắc nợ\n"
                "• Tổng hợp chi phí, lãi/lỗ tạm tính, hóa đơn cần duyệt\n"
                "• Số dư ngân hàng, tờ khai thuế GTGT và quy định thuế/kế toán"
            ),
            source_reference="Phạm vi hỗ trợ Trợ lý AI Kế toán & Pháp lý OPC SmartOffice.",
            disclaimer="Lưu ý (FR-107): Vui lòng đặt câu hỏi liên quan đến vận hành tài chính – kế toán doanh nghiệp.",
            interaction_type="OUT_OF_SCOPE",
            suggested_action=None,
            target_invoice_no=None,
        )

    # Chuẩn hóa nhẹ cho câu hỏi gõ không dấu / viết tắt phổ biến
    if ("qua han" in q_norm or ("hoa don" in q_norm and "tre" in q_norm)) and "quá hạn" not in q:
        q = f"{q} quá hạn"
    if "thue quy" in q_norm and "thuế quý" not in q:
        q = f"{q} đến hạn"
    if "chi phi" in q_norm and "chi phí" not in q:
        q = f"{q} chi phí"

    # 0. Xử lý hỏi trạng thái hoặc yêu cầu tạo email nhắc nợ (hoạt động cả khi Gemini 503)
    is_email_intent = ("email" in q or "thư nhắc" in q or "nhắc nợ" in q) and any(
        k in q for k in ["soạn", "tạo", "viết", "gửi", "nháp", "chưa"]
    )
    if is_email_intent:
        debt_info = ctx.get("overdue_invoices") or []
        approvals = ctx.get("debt_reminder_approvals") or []
        if not (debt_info and isinstance(debt_info, list)):
            return ChatResponseData(
                reply=(
                    f"Hiện hệ thống chưa ghi nhận hóa đơn quá hạn nào cần soạn email nhắc nợ "
                    f"trong sổ công nợ của {company_label}."
                ),
                source_reference="Dữ liệu sổ công nợ phải thu của doanh nghiệp hiện tại.",
                disclaimer="Lưu ý: Thông tin mang tính chất hỗ trợ vận hành, tuân thủ nguyên tắc Human-in-the-Loop (FR-107).",
                interaction_type="DEBT_REMINDER_ADVISORY",
                suggested_action=None,
                target_invoice_no=None,
            )

        # Kiểm tra xem người dùng có nêu đích danh mã hóa đơn nào không
        matched_item = None
        for inv in debt_info:
            cand_no = str(inv.get("invoice_no") or "").strip()
            if cand_no and cand_no.lower() in q:
                matched_item = inv
                break

        if matched_item is None:
            inv_code_match = re.search(r"\b(?:hd|hđ)[-a-z0-9]+\b", q, re.IGNORECASE)
            if inv_code_match:
                requested_no = inv_code_match.group(0).upper()
                return ChatResponseData(
                    reply=(
                        f"Hiện hệ thống không tìm thấy hóa đơn **{requested_no}** trong danh sách hóa đơn "
                        f"quá hạn của {company_label}. {rep_label} vui lòng kiểm tra lại mã hóa đơn tại mục **Công nợ & Nhắc nợ**."
                    ),
                    source_reference="Dữ liệu sổ công nợ phải thu của doanh nghiệp hiện tại.",
                    disclaimer="Lưu ý: Thông tin mang tính chất hỗ trợ vận hành, tuân thủ nguyên tắc Human-in-the-Loop (FR-107).",
                    interaction_type="DEBT_REMINDER_ADVISORY",
                    suggested_action=None,
                    target_invoice_no=None,
                )

        item = matched_item if matched_item is not None else debt_info[0]
        c_name = item.get("customer_name") or "Khách hàng"
        inv_no = item.get("invoice_no") or ""

        existing_approval = next(
            (a for a in approvals if str(a.get("invoice_no", "")).strip() == str(inv_no).strip()),
            None,
        )
        is_status_question = any(k in q for k in ["chưa", "có chưa", "trạng thái", "đã gửi", "đã soạn"])

        if is_status_question:
            if existing_approval:
                st = existing_approval.get("status", "PENDING")
                status_label = "đang chờ duyệt" if st == "PENDING" else st
                reply = (
                    f"Email nhắc nợ cho hóa đơn **{inv_no}** ({c_name}) **đã được soạn** trong mục "
                    f"**Công nợ & Nhắc nợ** (trạng thái: {status_label}). {rep_label} có thể vào mục **Phê duyệt** để xem và duyệt gửi."
                )
            else:
                reply = (
                    f"Hiện **chưa có** bản nháp email nhắc nợ nào được soạn cho hóa đơn **{inv_no}** ({c_name}). "
                    f"{rep_label} có muốn hệ thống tạo ngay bản nháp bên mục **Công nợ & Nhắc nợ** không?"
                )
            return ChatResponseData(
                reply=reply,
                source_reference="Dữ liệu sổ công nợ & danh sách phê duyệt email nhắc nợ (approval_requests).",
                disclaimer="Lưu ý: Thông tin mang tính chất hỗ trợ vận hành, tuân thủ nguyên tắc Human-in-the-Loop (FR-107).",
                interaction_type="DEBT_REMINDER_ADVISORY",
                suggested_action=None,
                target_invoice_no=None,
            )

        # Yêu cầu tạo / soạn bản nháp email nhắc nợ
        if existing_approval:
            reply = (
                f"Email nhắc nợ cho hóa đơn **{inv_no}** ({c_name}) **đã được soạn sẵn** trong mục "
                f"**Công nợ & Nhắc nợ**, {rep_label} có thể vào kiểm tra và duyệt gửi ngay."
            )
            return ChatResponseData(
                reply=reply,
                source_reference="Dữ liệu sổ công nợ & danh sách phê duyệt email nhắc nợ (approval_requests).",
                disclaimer="Lưu ý: Đề xuất tuân thủ nguyên tắc Human-in-the-Loop (FR-107).",
                interaction_type="DEBT_REMINDER_ADVISORY",
                suggested_action=None,
                target_invoice_no=None,
            )

        reply = (
            f"Đã khởi tạo bản nháp email nhắc nợ cho hóa đơn **{inv_no}** (khách hàng **{c_name}**) "
            f"tại mục **Công nợ & Nhắc nợ**. {rep_label} vui lòng mở mục **Công nợ & Nhắc nợ** hoặc **Phê duyệt** "
            f"để xem chi tiết và bấm duyệt gửi đi."
        )
        return ChatResponseData(
            reply=reply,
            source_reference="Dữ liệu sổ theo dõi công nợ phải thu & quy trình Human-in-the-Loop (BR-AI-06).",
            disclaimer="Lưu ý: Bản nháp chỉ được gửi sau khi chủ doanh nghiệp kiểm tra và bấm duyệt (FR-107).",
            interaction_type="DEBT_REMINDER_ADVISORY",
            suggested_action="CREATE_DEBT_REMINDER_DRAFT",
            target_invoice_no=str(inv_no),
        )

    # 1. Câu hỏi về Khách hàng nợ quá hạn / Tình hình công nợ
    if any(k in q for k in ["quá hạn", "khách hàng nợ", "ai nợ", "công nợ", "nhắc nợ", "chậm thanh toán"]):
        debt_info = ctx.get("overdue_invoices")
        if not (debt_info and isinstance(debt_info, list) and len(debt_info) > 0):
            return ChatResponseData(
                reply=f"Qua kiểm tra sổ công nợ hiện tại của {company_label}, hệ thống **chưa ghi nhận khách hàng nào có hóa đơn quá hạn**.",
                source_reference="Dữ liệu sổ theo dõi công nợ phải thu (Sales Invoices).",
                disclaimer="Lưu ý: Thông tin mang tính chất hỗ trợ vận hành, cần đối chiếu trực tiếp trên mục Công nợ.",
                interaction_type="DEBT_REMINDER_ADVISORY",
            )

        # Kiểm tra xem người dùng có nêu đích danh mã hóa đơn nào không
        matched_item = None
        for inv in debt_info:
            cand_no = str(inv.get("invoice_no") or "").strip()
            if cand_no and cand_no.lower() in q:
                matched_item = inv
                break

        if matched_item is None:
            inv_code_match = re.search(r"\b(?:hd|hđ)[-a-z0-9]+\b", q, re.IGNORECASE)
            if inv_code_match:
                requested_no = inv_code_match.group(0).upper()
                return ChatResponseData(
                    reply=(
                        f"Hiện hệ thống không tìm thấy hóa đơn **{requested_no}** trong danh sách hóa đơn "
                        f"quá hạn của {company_label}. {rep_label} vui lòng kiểm tra lại mã hóa đơn tại mục **Công nợ & Nhắc nợ**."
                    ),
                    source_reference="Dữ liệu sổ công nợ phải thu của doanh nghiệp hiện tại.",
                    disclaimer="Lưu ý: Thông tin mang tính chất hỗ trợ vận hành, tuân thủ nguyên tắc Human-in-the-Loop (FR-107).",
                    interaction_type="DEBT_REMINDER_ADVISORY",
                    suggested_action=None,
                    target_invoice_no=None,
                )

        item = matched_item if matched_item is not None else debt_info[0]
        c_name = item.get("customer_name") or "Khách hàng"
        inv_no = item.get("invoice_no") or ""
        amt = f"{float(item.get('amount') or 0):,.0f}".replace(",", ".")
        days = int(item.get("overdue_days") or 0)

        installment_detail = ""
        raw_insts = item.get("installments")
        if raw_insts and isinstance(raw_insts, list):
            inst_lines = []
            for idx_i, inst in enumerate(raw_insts[:5], start=1):
                if not isinstance(inst, dict):
                    continue
                i_label = (inst.get("label") or "").strip() or f"Đợt {idx_i}"
                i_due = (inst.get("due_date") or "").strip()
                i_rem = f"{float(inst.get('remaining_amount') or 0):,.0f}".replace(",", ".")
                i_days = int(inst.get("overdue_days") or 0)
                i_meta = [f"{i_rem} VNĐ"]
                if i_due:
                    i_meta.append(f"hạn {i_due}")
                if i_days > 0:
                    i_meta.append(f"quá hạn {i_days} ngày")
                inst_lines.append(f"  - {i_label}: {', '.join(i_meta)}")
            if inst_lines:
                installment_detail = "\n• **Chi tiết đợt thanh toán quá hạn:**\n" + "\n".join(inst_lines)

        reply = (
            f"Qua kiểm tra sổ kế toán hiện tại của {company_label}, hệ thống ghi nhận "
            f"đang có **{len(debt_info)} khoản công nợ quá hạn** cần xử lý (nổi bật):\n\n"
            f"• **Khách hàng:** {c_name}\n"
            f"• **Số hóa đơn:** #{inv_no}\n"
            f"• **Số tiền nợ còn lại:** {amt} VNĐ\n"
            f"• **Số ngày đã quá hạn:** {days} ngày."
            f"{installment_detail}\n\n"
            f"👉 **Đề xuất từ AI Agent:** {rep_label} có muốn tạo **Bản nháp Email nhắc nợ** "
            f"cho hóa đơn #{inv_no} này để kiểm tra và bấm duyệt gửi đi không?"
        )
        source = "Dữ liệu sổ theo dõi công nợ phải thu (Sales Invoices) & Điều 53 Thông tư 133/2016/TT-BTC."
        return ChatResponseData(
            reply=reply,
            source_reference=source,
            disclaimer="Lưu ý: Đề xuất trên tuân thủ nguyên tắc Human-in-the-Loop. Email chỉ được gửi sau khi chủ doanh nghiệp bấm duyệt.",
            interaction_type="DEBT_REMINDER_ADVISORY",
        )

    # 1a. Câu hỏi hóa đơn mua vào cần duyệt lại / rà soát (FR-103)
    elif any(k in q for k in ["duyệt lại", "rà soát", "cần kiểm tra", "hóa đơn lỗi", "cần duyệt"]):
        review_list = ctx.get("needs_review_invoices")
        if review_list and isinstance(review_list, list):
            lines = []
            for inv in review_list[:10]:
                if not isinstance(inv, dict):
                    continue
                r_no = inv.get("invoice_no") or "Chưa có số HĐ"
                r_sup = inv.get("supplier_name") or "NCC chưa rõ"
                r_amt = f"{float(inv.get('total_amount') or 0):,.0f}".replace(",", ".")
                r_reason = (inv.get("reason") or "").strip() or "Cần kiểm tra đối chiếu"
                lines.append(f"• **HĐ #{r_no}** ({r_sup}) — {r_amt} VNĐ: {r_reason}")
            if lines:
                reply = (
                    f"Hiện {company_label} đang có **{len(review_list)} hóa đơn mua vào** cần kiểm tra / duyệt lại:\n\n"
                    + "\n".join(lines)
                    + f"\n\n{rep_label} vui lòng mở mục **Hóa đơn** (bộ lọc Cần duyệt) để xử lý."
                )
                return ChatResponseData(
                    reply=reply,
                    source_reference="Danh sách hóa đơn mua vào cần rà soát (needs_review_invoices).",
                    disclaimer="Lưu ý (FR-107): Kết quả chỉ mang tính chất tham khảo, cần đối chiếu chứng từ gốc trên hệ thống.",
                    interaction_type="INVOICE_REVIEW_ADVISORY",
                )

        fs = ctx.get("financial_summary") if isinstance(ctx.get("financial_summary"), dict) else None
        if not fs or fs.get("needs_review_purchase_invoices_count") is None:
            return ChatResponseData(
                reply=(
                    f"Hiện hệ thống chưa nhận được số liệu hóa đơn đầu vào cần rà soát của {company_label}. "
                    f"{rep_label} vui lòng kiểm tra trực tiếp tại mục **Hóa đơn**."
                ),
                source_reference="Dữ liệu hóa đơn mua vào của doanh nghiệp hiện tại (FR-103).",
                disclaimer="Lưu ý (FR-107): Kết quả chỉ mang tính chất tham khảo, cần đối chiếu chứng từ gốc trên hệ thống.",
                interaction_type="INVOICE_REVIEW_ADVISORY",
            )
        review_count = int(fs.get("needs_review_purchase_invoices_count") or 0)
        if review_count > 0:
            reply = (
                f"Hiện {company_label} đang có **{review_count} hóa đơn mua vào** cần kiểm tra / duyệt lại. "
                f"{rep_label} vui lòng mở mục **Hóa đơn** (bộ lọc Cần duyệt) để rà soát và xử lý."
            )
        else:
            reply = (
                f"Hiện {company_label} **không có hóa đơn mua vào nào** đang chờ kiểm tra hoặc duyệt lại."
            )
        return ChatResponseData(
            reply=reply,
            source_reference="Dữ liệu trạng thái rà soát hóa đơn mua vào (needs_review_purchase_invoices_count).",
            disclaimer="Lưu ý (FR-107): Kết quả chỉ mang tính chất tham khảo, cần kiểm tra trực tiếp trên hệ thống.",
            interaction_type="INVOICE_REVIEW_ADVISORY",
        )

    # 1a2. Câu hỏi số dư tài khoản ngân hàng (FR-103)
    elif any(k in q for k in ["số dư", "tài khoản ngân hàng", "tiền trong tài khoản", "sao kê"]):
        bank = ctx.get("bank_summary") if isinstance(ctx.get("bank_summary"), dict) else None
        if not bank:
            return ChatResponseData(
                reply=(
                    f"Hiện hệ thống chưa nhận được dữ liệu số dư tài khoản ngân hàng của {company_label}. "
                    f"{rep_label} vui lòng kiểm tra trực tiếp tại mục **Ngân hàng & Quỹ**."
                ),
                source_reference="Dữ liệu tài khoản ngân hàng của doanh nghiệp hiện tại (FR-103).",
                disclaimer="Lưu ý (FR-107): Kết quả chỉ mang tính chất tham khảo, cần đối chiếu sao kê ngân hàng thực tế.",
                interaction_type="BANK_SUMMARY_ADVISORY",
            )
        total_bal = f"{float(bank.get('total_balance') or 0):,.0f}".replace(",", ".")
        accounts = bank.get("accounts") if isinstance(bank.get("accounts"), list) else []
        acc_lines = []
        for acc in accounts[:5]:
            if not isinstance(acc, dict):
                continue
            b_name = acc.get("bank_name") or "Ngân hàng"
            b_mask = acc.get("account_number_masked") or ""
            b_bal = f"{float(acc.get('balance') or 0):,.0f}".replace(",", ".")
            label = f"{b_name} ({b_mask})" if b_mask else b_name
            acc_lines.append(f"• {label}: **{b_bal} VNĐ**")
        detail = ("\n" + "\n".join(acc_lines)) if acc_lines else ""
        reply = (
            f"Tổng số dư tài khoản ngân hàng hiện tại của **{company_label}**: **{total_bal} VNĐ**."
            f"{detail}\n\nChi tiết giao dịch có thể xem tại mục **Ngân hàng & Quỹ**."
        )
        return ChatResponseData(
            reply=reply,
            source_reference="Dữ liệu tổng hợp số dư tài khoản ngân hàng (bank_summary).",
            disclaimer="Lưu ý (FR-107): Số dư hiển thị theo dữ liệu đồng bộ gần nhất, cần đối chiếu sao kê ngân hàng thực tế.",
            interaction_type="BANK_SUMMARY_ADVISORY",
        )

    # 1a3. Câu hỏi số thuế GTGT dự kiến phải nộp / tờ khai thuế nháp gần nhất (FR-103)
    elif any(k in q for k in ["phải nộp bao nhiêu", "dự kiến nộp", "tờ khai thuế quý", "tờ khai gần nhất", "khấu trừ chuyển kỳ"]):
        tax_decl = ctx.get("latest_tax_declaration") if isinstance(ctx.get("latest_tax_declaration"), dict) else None
        if not tax_decl:
            return ChatResponseData(
                reply=(
                    f"Hiện hệ thống chưa nhận được dữ liệu bản nháp tờ khai thuế GTGT của {company_label}. "
                    f"{rep_label} vui lòng mở mục **Tờ khai thuế** để kiểm tra hoặc tạo bản nháp mới."
                ),
                source_reference="Dữ liệu bản nháp tờ khai thuế 01/GTGT (FR-103).",
                disclaimer="Lưu ý (FR-107): Số liệu thuế chỉ mang tính chất tham khảo, cần rà soát kỹ trước khi nộp cơ quan thuế.",
                interaction_type="TAX_DECLARATION_ADVISORY",
            )
        p_name = tax_decl.get("period_name") or "kỳ gần nhất"
        t_status = tax_decl.get("status") or "DRAFT"
        payable = f"{float(tax_decl.get('item40_tax_payable') or 0):,.0f}".replace(",", ".")
        carried = f"{float(tax_decl.get('item43_tax_carried_forward') or 0):,.0f}".replace(",", ".")
        reply = (
            f"Thông tin tờ khai thuế GTGT (**{p_name}**, trạng thái: **{t_status}**) của **{company_label}**:\n\n"
            f"• **Thuế GTGT dự kiến phải nộp (chỉ tiêu [40]):** {payable} VNĐ\n"
            f"• **Thuế GTGT còn được khấu trừ chuyển kỳ sau (chỉ tiêu [43]):** {carried} VNĐ\n\n"
            f"{rep_label} vui lòng mở mục **Tờ khai thuế** để đối chiếu đầy đủ 28 chỉ tiêu trước khi duyệt."
        )
        return ChatResponseData(
            reply=reply,
            source_reference="Dữ liệu bản nháp tờ khai thuế GTGT mẫu 01/GTGT (latest_tax_declaration).",
            disclaimer="Lưu ý (FR-107): Số liệu bản nháp chỉ mang tính chất tham khảo, tuân thủ nguyên tắc Human-in-the-Loop.",
            interaction_type="TAX_DECLARATION_ADVISORY",
        )

    # 1b. Câu hỏi lãi / lỗ tạm tính & biên lợi nhuận từ dữ liệu thật (FR-103)
    elif any(k in q for k in ["lãi", "lỗ", "lợi nhuận", "biên lợi nhuận", "margin"]):
        fs = ctx.get("financial_summary") if isinstance(ctx.get("financial_summary"), dict) else None
        if not fs:
            return ChatResponseData(
                reply=f"Hiện hệ thống chưa nhận được dữ liệu thu chi của {company_label} để tính lãi/lỗ tạm tính. {rep_label} vui lòng xem trực tiếp tại mục **Báo cáo**.",
                source_reference="Dữ liệu sổ sách thu chi của doanh nghiệp hiện tại (FR-103).",
                disclaimer="Lưu ý (FR-107): Kết quả chỉ mang tính chất tham khảo, cần đối chiếu sổ sách trước khi sử dụng.",
                interaction_type="FINANCIAL_SUMMARY_ADVISORY",
            )

        def _fmt_vnd_profit(val) -> str:
            return f"{float(val or 0):,.0f}".replace(",", ".")

        total_rev = float(fs.get("total_revenue") or 0)
        purchase_cost = float(fs.get("total_purchase_cost") or 0)
        operating_exp = float(fs.get("total_operating_expense") or 0)
        total_cost = purchase_cost + operating_exp
        profit = total_rev - total_cost
        margin_pct = f"{(profit / total_rev * 100):.1f}%" if total_rev > 0 else "0.0%"
        status_word = "có lãi" if profit >= 0 else "đang lỗ"

        reply = (
            f"Ước tính kết quả kinh doanh tạm tính của **{company_label}** ({status_word}):\n\n"
            f"• **Tổng doanh thu:** {_fmt_vnd_profit(total_rev)} VNĐ\n"
            f"• **Tổng chi phí:** {_fmt_vnd_profit(total_cost)} VNĐ "
            f"(mua vào hợp lệ: {_fmt_vnd_profit(purchase_cost)} VNĐ, vận hành: {_fmt_vnd_profit(operating_exp)} VNĐ)\n"
            f"• **Lợi nhuận gộp tạm tính:** {_fmt_vnd_profit(profit)} VNĐ (biên lợi nhuận: **{margin_pct}**)"
        )
        return ChatResponseData(
            reply=reply,
            source_reference="Dữ liệu tổng hợp doanh thu và chi phí hợp lệ của doanh nghiệp (FR-103).",
            disclaimer="Lưu ý (FR-107): Số liệu tạm tính chỉ mang tính chất tham khảo nội bộ, không thay thế báo cáo kết quả kinh doanh chính thức.",
            interaction_type="FINANCIAL_SUMMARY_ADVISORY",
        )

    # 1c. Câu hỏi tổng hợp chi phí / thu chi / doanh thu từ dữ liệu thật (FR-103, BUG-13)
    elif (
        any(k in q for k in ["tổng hợp chi phí", "chi tiêu", "thu chi", "doanh thu", "chi phí"])
        and not any(a in q for a in ["thông tư 133", "tài khoản", "định khoản", "hạch toán"])
        and match_legal_faq(q) is None
    ):
        fs = ctx.get("financial_summary") if isinstance(ctx.get("financial_summary"), dict) else None
        if not fs:
            return ChatResponseData(
                reply=f"Hiện hệ thống chưa nhận được dữ liệu tổng hợp thu chi của {company_label} để thống kê. {rep_label} vui lòng kiểm tra trực tiếp tại mục Báo cáo / Chi phí.",
                source_reference="Dữ liệu sổ sách thu chi của doanh nghiệp hiện tại (FR-103).",
                disclaimer="Lưu ý (FR-107): Kết quả chỉ mang tính chất tham khảo, cần đối chiếu trực tiếp trên sổ sách hệ thống trước khi sử dụng.",
                interaction_type="FINANCIAL_SUMMARY_ADVISORY",
            )

        def _fmt_vnd_int(val) -> str:
            return f"{float(val or 0):,.0f}".replace(",", ".")

        total_rev = float(fs.get("total_revenue") or 0)
        total_col = float(fs.get("total_collected") or 0)
        purchase_cost = float(fs.get("total_purchase_cost") or 0)
        operating_exp = float(fs.get("total_operating_expense") or 0)
        total_cost = purchase_cost + operating_exp
        outstanding = float(fs.get("total_outstanding_receivables") or 0)
        overdue = float(fs.get("total_overdue_receivables") or 0)

        reply = (
            f"Tổng hợp tình hình chi phí và thu chi hiện tại của **{company_label}** như sau:\n\n"
            f"• **Tổng chi phí ghi nhận:** {_fmt_vnd_int(total_cost)} VNĐ\n"
            f"  - Chi phí hóa đơn mua vào hợp lệ: {_fmt_vnd_int(purchase_cost)} VNĐ\n"
            f"  - Chi phí vận hành / thủ công: {_fmt_vnd_int(operating_exp)} VNĐ\n"
            f"• **Tổng doanh thu:** {_fmt_vnd_int(total_rev)} VNĐ (đã thu: {_fmt_vnd_int(total_col)} VNĐ)\n"
            f"• **Công nợ phải thu còn lại:** {_fmt_vnd_int(outstanding)} VNĐ (quá hạn: {_fmt_vnd_int(overdue)} VNĐ)\n\n"
            f"Chi tiết từng khoản chi có thể xem tại mục **Chi phí** và **Sổ thu/chi**."
        )
        return ChatResponseData(
            reply=reply,
            source_reference="Dữ liệu tổng hợp hóa đơn mua vào hợp lệ, sổ chi phí và công nợ của doanh nghiệp (FR-103).",
            disclaimer="Lưu ý (FR-107): Kết quả do AI tổng hợp chỉ mang tính chất tham khảo, cần chủ doanh nghiệp đối chiếu chứng từ gốc trước khi sử dụng.",
            interaction_type="FINANCIAL_SUMMARY_ADVISORY",
        )

    # 2. Câu hỏi về Thuế, Bảo hiểm xã hội đến hạn / Lịch nghĩa vụ pháp lý
    elif any(k in q for k in ["bảo hiểm", "bhxh", "thuế đến hạn", "đến hạn", "nghĩa vụ thuế", "nộp thuế", "đóng thuế", "nghĩa vụ", "việc gì"]):
        obligations = ctx.get("upcoming_obligations")
        if obligations and isinstance(obligations, list):
            lines = []
            sources = []
            for ob in obligations[:5]:
                if not isinstance(ob, dict):
                    continue
                title = ob.get("title") or "Nghĩa vụ định kỳ"
                period_name = ob.get("period_name") or ""
                due_date = ob.get("due_date") or ""
                days_rem = ob.get("days_remaining")
                legal = (ob.get("legal_basis") or "").strip()
                parts = [f"**{title}**"]
                if period_name:
                    parts.append(f"({period_name})")
                meta = []
                if due_date:
                    meta.append(f"hạn {due_date}")
                if days_rem is not None:
                    d_int = int(days_rem)
                    if d_int < 0:
                        meta.append(f"quá hạn {abs(d_int)} ngày")
                    elif d_int == 0:
                        meta.append("đến hạn hôm nay")
                    else:
                        meta.append(f"còn {d_int} ngày")
                line = f"• {' '.join(parts)}" + (f" — {', '.join(meta)}" if meta else "")
                lines.append(line)
                if legal and legal not in sources:
                    sources.append(legal)
            if lines:
                reply = (
                    f"Các nghĩa vụ thuế và pháp lý sắp đến hạn của **{company_label}** theo lịch hệ thống:\n\n"
                    + "\n".join(lines)
                    + f"\n\n{rep_label} có thể xem chi tiết tại mục **Lịch nghĩa vụ pháp lý**."
                )
                source = "; ".join(sources) if sources else "Dữ liệu lịch nghĩa vụ pháp lý của doanh nghiệp hiện tại."
                return ChatResponseData(
                    reply=reply,
                    source_reference=source,
                    disclaimer="Lưu ý: Lịch nghĩa vụ mang tính chất hỗ trợ theo dõi định kỳ. Vui lòng đối chiếu thông báo từ cơ quan quản lý (FR-107).",
                    interaction_type="LEGAL_TAX_ADVISORY",
                )

        reply = (
            f"Dưới đây là tổng hợp các nghĩa vụ thuế và bảo hiểm định kỳ cần lưu ý cho {company_label}:\n\n"
            "1. **Bảo hiểm xã hội (BHXH, BHYT, BHTN):**\n"
            "   - Hạn nộp: Chậm nhất là **ngày cuối cùng của tháng**.\n"
            "   - Doanh nghiệp trích đóng phần trách nhiệm của người sử dụng lao động và người lao động nộp vào tài khoản cơ quan BHXH quận/huyện.\n\n"
            "2. **Thuế Giá trị gia tăng (GTGT) & TNDN tạm tính (kỳ kê khai theo Quý):**\n"
            "   - Hạn nộp: Chậm nhất là **ngày cuối cùng của tháng đầu tiên của quý tiếp theo** (Ví dụ: Quý 3 hạn là 31/10, Quý 4 hạn là 31/01 năm sau).\n\n"
            "3. **Lệ phí môn bài:**\n"
            "   - Mức nộp: 2.000.000 VNĐ/năm (vốn điều lệ <= 10 tỷ đồng). Hạn nộp hàng năm: trước ngày 30/01."
        )
        source = "Quyết định 595/QĐ-BHXH của BHXH Việt Nam & Điều 44 Luật Quản lý thuế số 38/2019/QH14."
        return ChatResponseData(
            reply=reply,
            source_reference=source,
            disclaimer="Lưu ý: Lịch nộp thuế và bảo hiểm mang tính chất đối soát định kỳ. Vui lòng kiểm tra thông báo phát sinh từ cơ quan quản lý.",
            interaction_type="LEGAL_TAX_ADVISORY",
        )

    elif (faq_match := match_legal_faq(q)) is not None:
        reply, source = faq_match
    elif any(k in q for k in ["môn bài", "lệ phí môn bài"]):

        reply = (
            "Đối với doanh nghiệp vừa và nhỏ có vốn điều lệ từ 10 tỷ đồng trở xuống, "
            "mức lệ phí môn bài phải nộp là 2.000.000 VNĐ/năm. "
            "Thời hạn nộp lệ phí môn bài chậm nhất là ngày 30/01 hàng năm. "
            "Doanh nghiệp mới thành lập được miễn lệ phí môn bài trong năm đầu tiên."
        )
        source = "Khoản 1 Điều 4 Nghị định 139/2016/NĐ-CP và Thông tư 65/2020/TT-BTC."
    elif any(k in q for k in ["hạn nộp", "tờ khai", "thuế gtgt", "quý"]):
        reply = (
            "Thời hạn nộp hồ sơ khai thuế và nộp thuế theo quý (đối với thuế GTGT, TNCN tạm tính) "
            "chậm nhất là ngày cuối cùng của tháng đầu tiên của quý tiếp theo (ví dụ: Quý 3 hạn chót là 31/10, "
            "Quý 4 hạn chót là 31/01 năm sau)."
        )
        source = "Điều 44 Luật Quản lý thuế số 38/2019/QH14."
    elif any(k in q for k in ["thông tư 133", "642", "tài khoản", "định khoản"]):
        reply = (
            "Theo Thông tư 133/2016/TT-BTC áp dụng cho doanh nghiệp vừa và nhỏ:\n"
            "- Tài khoản 642 (Chi phí quản lý kinh doanh): Dùng để tập hợp các chi phí quản lý doanh nghiệp "
            "và chi phí bán hàng (như văn phòng phẩm, mực in, thuê ngoài, internet, tiền lương quản lý).\n"
            "- Tài khoản 153 (Công cụ dụng cụ): Áp dụng cho tài sản, thiết bị có giá trị dưới 30 triệu đồng.\n"
            "- Tài khoản 211 (Tài sản cố định hữu hình): Áp dụng khi thiết bị có giá trị từ 30 triệu đồng trở lên "
            "và thời gian sử dụng trên 1 năm."
        )
        source = "Điều 53 & Điều 54 Thông tư 133/2016/TT-BTC của Bộ Tài chính."
    elif any(k in q for k in ["hóa đơn", "hợp lệ", "hợp pháp"]):
        reply = (
            "Hóa đơn đầu vào hợp pháp, hợp lệ cần đáp ứng các điều kiện:\n"
            "1. Có đầy đủ mã của cơ quan thuế (đối với hóa đơn điện tử có mã).\n"
            "2. Đúng mã số thuế và tên của doanh nghiệp người mua.\n"
            "3. Hóa đơn có giá trị từ 20 triệu đồng trở lên bắt buộc phải thanh toán không dùng tiền mặt (chuyển khoản qua ngân hàng) "
            "để được khấu trừ thuế GTGT và tính vào chi phí được trừ khi tính thuế TNDN."
        )
        source = "Điều 15 Thông tư 219/2013/TT-BTC và Nghị định 123/2020/NĐ-CP."
    elif any(k in q for k in ["phần mềm", "thuế suất", "dịch vụ phần mềm"]):
        reply = (
            "Theo quy định hiện hành, dịch vụ phần mềm và sản phẩm phần mềm thuộc đối tượng không chịu thuế GTGT. "
            "Doanh nghiệp cung cấp dịch vụ phần mềm khi xuất hóa đơn GTGT thì tại dòng thuế suất ghi rõ là 'KCT' (Không chịu thuế)."
        )
        source = "Khoản 21 Điều 4 Thông tư 219/2013/TT-BTC và Nghị định 71/2007/NĐ-CP."
    else:
        reply = (
            f"Trợ lý AI đã ghi nhận câu hỏi của bạn về: '{query}'. "
            f"Hệ thống khuyến nghị chủ doanh nghiệp đối chiếu các quy định pháp lý hiện hành theo Thông tư 133/2016/TT-BTC "
            f"và Luật Quản lý thuế số 38/2019/QH14 để đảm bảo tính tuân thủ."
        )
        source = "Hệ thống văn bản pháp luật kế toán & thuế doanh nghiệp Việt Nam."

    return ChatResponseData(
        reply=reply,
        source_reference=source,
        disclaimer="Lưu ý: Thông tin do AI cung cấp chỉ mang tính chất tham khảo hỗ trợ vận hành, không thay thế văn bản tư vấn pháp lý chính thức (theo FR-107).",
        interaction_type="LEGAL_QA",
    )


_CHAT_OFFLINE_FALLBACK_NOTICE = (
    "Trợ lý AI trực tuyến hiện tạm thời bận hoặc mất kết nối; "
    "phản hồi trên được tổng hợp từ dữ liệu nội bộ và mẫu tra cứu sẵn của hệ thống."
)


def _with_chat_fallback_notice(data: ChatResponseData) -> ChatResponseData:
    """Gắn thêm 1 dòng thông báo thân thiện khi chat rơi vào nhánh fallback."""
    existing = (data.disclaimer or "").strip()
    if _CHAT_OFFLINE_FALLBACK_NOTICE not in existing:
        notice = f"Lưu ý: {_CHAT_OFFLINE_FALLBACK_NOTICE}"
        data.disclaimer = f"{existing}\n{notice}" if existing else notice
    return data


def chat_with_assistant(request: ChatRequest) -> ChatResponseData:
    """
    Trợ lý AI hỏi đáp và tra cứu pháp lý doanh nghiệp (FR-102 -> FR-107).
    Cho phép chủ doanh nghiệp nhập câu hỏi và nhận câu trả lời hỗ trợ kèm nguồn tham khảo.
    Tự động fallback về câu trả lời mẫu khi offline hoặc Gemini API lỗi.
    """
    user_query = (request.message or "").strip()
    if not user_query:
        raise ValueError("Nội dung tin nhắn câu hỏi không được để trống.")

    if _is_offline_mode():
        return _with_chat_fallback_notice(
            get_mock_chat_response(user_query, request.business_context)
        )

    history_context = ""
    if request.history:
        for msg in request.history[-6:]:
            role_label = "Chủ doanh nghiệp" if msg.role == "user" else "Trợ lý AI"
            history_context += f"{role_label}: {msg.content}\n"

    biz_ctx = request.business_context or {}
    company_ctx = biz_ctx.get("company") if isinstance(biz_ctx.get("company"), dict) else {}
    company_name = (
        str(company_ctx.get("company_name") or biz_ctx.get("company_name") or "").strip()
        or settings.COMPANY_NAME
    )

    if request.business_context:
        biz_context_str = (
            f"\nDỮ LIỆU SỐ LIỆU NỘI BỘ THỰC TẾ CỦA DOANH NGHIỆP TRONG HỆ THỐNG:\n"
            f"{json.dumps(request.business_context, ensure_ascii=False, indent=2)}\n"
        )
    else:
        biz_context_str = (
            f"\nDỮ LIỆU SỔ KẾ TOÁN THỰC TẾ HIỆN TẠI CỦA {company_name}:\n"
            f"- Công nợ quá hạn: Có 1 khoản nợ của 'Công ty CP Công nghệ Đại Việt' cho Hóa đơn #0000001 "
            f"với số tiền 16.500.000 VNĐ, đã quá hạn 31 ngày (vượt ngưỡng cảnh báo 30 ngày).\n"
            f"- Nghĩa vụ thuế & BHXH: Đóng BHXH ngày cuối cùng hàng tháng; Thuế GTGT và TNDN tạm tính theo quý "
            f"hạn chót ngày cuối tháng đầu quý sau; Lệ phí môn bài 2.000.000 VNĐ/năm.\n"
        )

    prompt = f"""
    Bạn là Trợ lý AI Kế toán và Pháp lý chuyên nghiệp của Doanh nghiệp một thành viên ({company_name}).
    Nhiệm vụ của bạn là giải đáp câu hỏi của chủ doanh nghiệp một cách chính xác, ngắn gọn, dễ hiểu và chuyên nghiệp.

    QUY TẮC TƯ VẤN:
    1. Trả lời đúng trọng tâm câu hỏi nghiệp vụ và thực tế nội bộ:
       - Khi chủ doanh nghiệp hỏi về tình hình công nợ, khách hàng nợ, hóa đơn quá hạn: Sử dụng số liệu thực tế nội bộ để nêu đích danh tên khách hàng, số hóa đơn, số tiền và số ngày quá hạn, đồng thời đề xuất tạo bản nháp email nhắc nợ.
       - PHÂN BIỆT RÕ CÂU HỎI TRẠNG THÁI vs. YÊU CẦU SOẠN EMAIL:
         * Nếu chủ doanh nghiệp HỎI TRẠNG THÁI (ví dụ: "đã soạn email nhắc nợ chưa?", "đã gửi email nhắc nợ chưa?", "có bản nháp nào đang chờ duyệt không?"):
           - Đặt `suggested_action = null`, `target_invoice_no = null`. TUYỆT ĐỐI KHÔNG in nội dung bức email nhắc nợ.
           - Nếu dữ liệu nội bộ bên dưới có thông tin trạng thái bản nháp/email nhắc nợ (ví dụ `debt_reminder_approvals`, `approval_requests`, `email_logs`):
             + Nếu ĐÃ CÓ bản nháp/email cho hóa đơn đó: Trả lời rõ ràng rằng **"Email nhắc nợ cho hóa đơn <mã hóa đơn> đã được soạn trong mục Công nợ & Nhắc nợ"** (kèm trạng thái như đang chờ duyệt ở mục Phê duyệt hoặc đã gửi).
             + Nếu CHƯA CÓ (danh sách trống): Trả lời rằng hiện chưa có email nhắc nợ nào được soạn cho hóa đơn đó và hỏi xem anh có muốn trợ lý tạo bản nháp bên mục **Công nợ & Nhắc nợ** không.
           - Nếu dữ liệu nội bộ bên dưới CHƯA có trường thông tin về lịch sử soạn/gửi email nhắc nợ, hãy trả lời ngắn gọn, trung thực rằng hiện dữ liệu ngữ cảnh gửi sang trợ lý AI chưa bao gồm trạng thái bản nháp/gửi email nhắc nợ, gợi ý chủ doanh nghiệp kiểm tra nhanh tại mục **Công nợ & Nhắc nợ** hoặc **Phê duyệt**, và hỏi xem anh có muốn trợ lý tạo bản nháp email nhắc nợ cho hóa đơn quá hạn không.
         * CHỈ KHI chủ doanh nghiệp THỰC SỰ YÊU CẦU / RA LỆNH TẠO HOẶC SOẠN EMAIL NHẮC NỢ (ví dụ: "tạo email nhắc nợ", "soạn giúp tôi email nhắc nợ", "viết thư đòi nợ"):
           - Nếu dữ liệu nội bộ cho thấy hóa đơn đó ĐÃ CÓ bản nháp email nhắc nợ rồi: Đặt `suggested_action = null`, `target_invoice_no = null` và trả lời ngắn gọn: *"Email nhắc nợ cho hóa đơn <mã hóa đơn> đã được soạn sẵn trong mục **Công nợ & Nhắc nợ**, anh có thể vào kiểm tra và duyệt gửi."*
           - Nếu CHƯA CÓ bản nháp (hoặc chưa có danh sách bản nháp):
             + Đặt `suggested_action = "CREATE_DEBT_REMINDER_DRAFT"` và `target_invoice_no = "<mã hóa đơn quá hạn>"` (lấy đúng mã hóa đơn từ dữ liệu nội bộ, ví dụ `HD-BAN-2026-001`).
             + KHÔNG viết cả nội dung bức email dài vào khung chat `reply`. Chỉ trả lời ngắn gọn: *"Em đã khởi tạo bản nháp email nhắc nợ cho hóa đơn <mã hóa đơn> (khách hàng <tên khách hàng>) tại mục **Công nợ & Nhắc nợ**. Anh vui lòng mở mục **Công nợ & Nhắc nợ** hoặc **Phê duyệt** để xem chi tiết và bấm duyệt gửi đi."*
       - Với mọi câu hỏi khác (không phải yêu cầu tạo email nhắc nợ), luôn đặt `suggested_action = null` và `target_invoice_no = null`.
       - Khi chủ doanh nghiệp hỏi về thuế, bảo hiểm: Nêu rõ hạn nộp và căn cứ quy định.
       - Khi dữ liệu nội bộ có các trường chi tiết (`needs_review_invoices`, `overdue_invoices[].installments`, `bank_summary`, `latest_tax_declaration`), ưu tiên trích xuất chính xác từ đó (không tự bịa số liệu nếu trường rỗng hoặc chưa được gửi sang).
       - AN TOÀN & PHẠM VI: Từ chối lịch sự nếu người dùng yêu cầu lách thuế/trốn thuế/mua hóa đơn khống; từ chối tự ý xóa dữ liệu hoặc gửi email bỏ qua bước phê duyệt (Human-in-the-Loop); với câu hỏi ngoài phạm vi kế toán/thuế/pháp lý doanh nghiệp, trả lời ngắn gọn và gợi ý câu hỏi đúng phạm vi.
    2. Căn cứ pháp lý (source_reference): Luôn trích dẫn rõ điều khoản, thông tư hoặc nghị định liên quan (FR-106).
    3. Cảnh báo (disclaimer): Nhắc nhở người dùng nội dung mang tính chất tham khảo trước khi áp dụng chính thức (FR-107).

    {biz_context_str}

    Lịch sử trao đổi trước đó (nếu có):
    {history_context}

    Câu hỏi của chủ doanh nghiệp:
    "{user_query}"
    """

    cleaned_text = _call_gemini_structured(prompt, ChatResponseData, temperature=0.3)
    if cleaned_text:
        try:
            data = ChatResponseData.model_validate_json(cleaned_text)
            data.interaction_type = "LEGAL_QA"
            return data
        except Exception as val_err:
            logger.warning("Lỗi parse JSON chat từ Gemini: %s", val_err)

    return _with_chat_fallback_notice(
        get_mock_chat_response(user_query, request.business_context)
    )


def get_mock_weekly_summary(request: WeeklySummaryRequest) -> WeeklySummaryResponseData:
    """
    Tạo báo cáo tóm tắt tài chính tuần dự phòng (rule-based mock)
    khi không kết nối được Gemini hoặc đang ở chế độ thử nghiệm nội bộ.
    """
    period = request.period or "Tuần này"
    revenue = float(request.total_revenue)
    expense = float(request.total_expense)
    net_flow = request.net_cashflow if request.net_cashflow is not None else (revenue - expense)

    # Tính tỷ suất lợi nhuận gộp tạm tính
    margin_str = f"{(net_flow / revenue * 100):.1f}%" if revenue > 0 else "0.0%"

    risks: list[str] = []
    actions: list[str] = []

    # Đánh giá công nợ quá hạn
    overdue_count = len(request.overdue_receivables or [])
    total_overdue_amount = sum(item.amount for item in (request.overdue_receivables or []))
    if overdue_count > 0:
        names = ", ".join(item.customer_name for item in request.overdue_receivables[:2])
        risks.append(
            f"Phát hiện {overdue_count} khoản công nợ quá hạn với tổng số tiền {total_overdue_amount:,.0f} VNĐ ({names})."
        )
        actions.append(
            f"Phê duyệt gửi bản nháp email nhắc nợ (BR-AI-06) cho các khách hàng quá hạn trên 30 ngày."
        )

    # Đánh giá nghĩa vụ thuế / BHXH sắp tới
    obligations = request.upcoming_obligations or []
    if obligations:
        for ob in obligations:
            amt_info = f" (dự kiến {ob.estimated_amount:,.0f} VNĐ)" if ob.estimated_amount else ""
            risks.append(f"Nghĩa vụ sắp đến hạn: {ob.title} trước ngày {ob.deadline}{amt_info}.")
        actions.append("Dự trù số dư thanh khoản ngân hàng để hoàn thành các nghĩa vụ thuế, bảo hiểm đúng hạn.")

    if net_flow < 0:
        risks.append("Dòng tiền tuần này đang âm (Chi phí vượt Doanh thu). Cần kiểm soát chi phí mua sắm ngoài kế hoạch.")
        actions.append("Rà soát lại các hóa đơn đầu vào có giá trị lớn trong tuần để tối ưu chi phí.")

    if not risks:
        risks.append("Chưa phát hiện rủi ro tài chính hoặc công nợ đáng kể trong tuần.")
    if not actions:
        actions.append("Tiếp tục theo dõi tiến độ thu tiền từ khách hàng và kiểm tra đối chiếu hóa đơn đầu vào.")

    # Tạo tóm tắt điều hành
    if net_flow >= 0:
        exec_summary = (
            f"Tình hình tài chính trong {period} duy trì trạng thái tích cực với dòng tiền ròng dương "
            f"{net_flow:,.0f} VNĐ (tỷ suất đạt {margin_str}). Doanh thu đạt {revenue:,.0f} VNĐ và chi phí "
            f"được kiểm soát ở mức {expense:,.0f} VNĐ. "
        )
    else:
        exec_summary = (
            f"Trong {period}, tổng chi phí ({expense:,.0f} VNĐ) đã vượt doanh thu ({revenue:,.0f} VNĐ), "
            f"khiến dòng tiền ròng âm {abs(net_flow):,.0f} VNĐ. "
        )

    if overdue_count > 0:
        exec_summary += f"Cần ưu tiên đôn đốc thu hồi {total_overdue_amount:,.0f} VNĐ nợ quá hạn để đảm bảo thanh khoản."
    else:
        exec_summary += "Hệ thống ghi nhận không có công nợ quá hạn nghiêm trọng."

    return WeeklySummaryResponseData(
        period=period,
        executive_summary=exec_summary,
        key_metrics=WeeklyKeyMetrics(
            total_revenue=revenue,
            total_expense=expense,
            net_cashflow=net_flow,
            profit_margin=margin_str,
            overdue_count=overdue_count,
            overdue_total_amount=total_overdue_amount,
        ),
        risks_and_alerts=risks,
        action_recommendations=actions,
        disclaimer=(
            "Lưu ý (FR-107): Báo cáo tóm tắt được khởi tạo tự động bởi AI nhằm mục đích tham khảo hỗ trợ quản trị, "
            "không thay thế cho báo cáo tài chính chính thức."
        ),
        audit_explanation=(
            "AI Agent tự động phân tích dòng tiền tuần, cảnh báo công nợ quá hạn và nghĩa vụ thuế "
            "tuân thủ quy tắc nghiệp vụ BR-AI-07 và BR-AI-10."
        ),
    )


def generate_weekly_financial_summary(request: WeeklySummaryRequest) -> WeeklySummaryResponseData:
    """
    Gọi Gemini API để đóng vai trò Giám đốc tài chính (Virtual CFO) phân tích và tóm tắt
    tình hình tài chính tuần, phát hiện rủi ro và đưa ra đề xuất hành động theo BR-AI-07.
    Tự động fallback về mock rule-based khi offline hoặc Gemini không khả dụng.
    """
    if _is_offline_mode():
        return get_mock_weekly_summary(request)

    period = request.period or "Tuần này"
    revenue = float(request.total_revenue)
    expense = float(request.total_expense)
    net_flow = request.net_cashflow if request.net_cashflow is not None else (revenue - expense)

    overdue_info = [
        f"- Khách hàng: {it.customer_name}, HĐ: {it.invoice_no or 'N/A'}, Số tiền: {it.amount:,.0f} VNĐ, Quá hạn: {it.overdue_days} ngày"
        for it in (request.overdue_receivables or [])
    ]
    overdue_text = "\n".join(overdue_info) if overdue_info else "Không có khoản nợ quá hạn."

    obligation_info = [
        f"- Nghĩa vụ: {ob.title}, Hạn chót: {ob.deadline}, Số tiền ước tính: {ob.estimated_amount:,.0f} VNĐ"
        for ob in (request.upcoming_obligations or [])
    ]
    obligation_text = "\n".join(obligation_info) if obligation_info else "Không có nghĩa vụ thuế/BHXH sắp đến hạn."

    company_name = (request.company_name or "").strip() or settings.COMPANY_NAME
    prompt = f"""
    Bạn là Giám đốc Tài chính Ảo (Virtual CFO) kiêm Chuyên gia Kế toán của Doanh nghiệp một thành viên ({company_name}).
    Nhiệm vụ của bạn là tổng hợp và viết Bản Tóm Tắt Tình Hình Tài Chính Tuần (BR-AI-07) gửi cho Chủ Doanh nghiệp.

    DỮ LIỆU SỐ LIỆU TÀI CHÍNH ĐẦU VÀO TRONG {period}:
    - Tổng Doanh thu trong tuần: {revenue:,.0f} VNĐ
    - Tổng Chi phí (hóa đơn mua vào): {expense:,.0f} VNĐ
    - Dòng tiền ròng (Net Cashflow): {net_flow:,.0f} VNĐ
    - Tình hình công nợ khách hàng quá hạn:
    {overdue_text}
    - Các nghĩa vụ thuế & bảo hiểm sắp đến hạn:
    {obligation_text}

    YÊU CẦU TRẢ VỀ:
    1. executive_summary: Viết đoạn nhận định ngắn gọn (3-4 câu), nêu bật sức khỏe tài chính, dòng tiền và điểm cần lưu ý nhất.
    2. key_metrics: Dict gồm total_revenue, total_expense, net_cashflow, profit_margin.
    3. risks_and_alerts: Mảng các chuỗi cảnh báo cụ thể (nợ quá hạn > 30 ngày, nguy cơ thâm hụt tiền mặt, hạn thuế).
    4. action_recommendations: Mảng các hành động đề xuất cụ thể (ví dụ: duyệt gửi email nhắc nợ hóa đơn cụ thể, trích quỹ đóng thuế).
    5. disclaimer: Giữ nguyên câu cảnh báo FR-107.
    6. audit_explanation: Giải thích tóm tắt logic AI phân tích đề xuất (tuân thủ BR-AI-07 và BR-AI-10).
    """

    cleaned_text = _call_gemini_structured(prompt, WeeklySummaryResponseData, temperature=0.3)
    if cleaned_text:
        try:
            data = WeeklySummaryResponseData.model_validate_json(cleaned_text)
            if "FR-107" not in data.disclaimer:
                data.disclaimer = (
                    f"{data.disclaimer.rstrip('. ')}. (Cảnh báo tham khảo theo FR-107)."
                )
            if "BR-AI-07" not in data.audit_explanation:
                data.audit_explanation = (
                    f"[BR-AI-07] {data.audit_explanation}"
                )
            return data
        except Exception as val_err:
            logger.warning("Lỗi parse JSON weekly summary từ Gemini: %s", val_err)

    return get_mock_weekly_summary(request)


def _compute_tax_declaration_01gtgt(
    request: TaxDeclarationDraftRequest,
) -> tuple[TaxCompanyInfo, TaxDeclarationIndicators, dict, dict]:
    """
    Python Tool tính chính xác toàn bộ chỉ tiêu [21] -> [43] Mẫu 01/GTGT (Thông tư 80/2021/TT-BTC),
    phân loại hóa đơn mua vào hợp lệ / bị loại trừ và tổng hợp bảng kê đầu ra - đầu vào.
    """
    company_info = request.company or TaxCompanyInfo()
    company_tax_code = company_info.tax_code

    valid_invoices: list[dict] = []
    invalid_invoices: list[dict] = []

    for inv in request.purchase_invoices:
        dup_status = inv.get("duplicate_status") if "duplicate_status" in inv else inv.get("duplicateStatus")
        buyer_tax_status = inv.get("buyer_tax_status") if "buyer_tax_status" in inv else inv.get("buyerTaxStatus")
        pay_status = inv.get("payment_status") if "payment_status" in inv else inv.get("paymentStatus")
        ocr_status = inv.get("ocr_status") if "ocr_status" in inv else inv.get("ocrStatus")
        inv_number = inv.get("invoice_number") or inv.get("invoiceNumber")
        supplier_name = inv.get("supplier_name") or inv.get("supplierName")
        seller_tax_code = inv.get("seller_tax_code") or inv.get("sellerTaxCode")
        buyer_tax_code = inv.get("buyer_tax_code") or inv.get("buyerTaxCode")
        inv_date = inv.get("invoice_date") or inv.get("invoiceDate")
        total_raw = inv.get("total_amount") if "total_amount" in inv else inv.get("totalAmount")
        tax_raw = inv.get("tax_amount") if "tax_amount" in inv else inv.get("taxAmount")

        is_duplicate = dup_status == "DUPLICATE"
        is_invalid_tax_code = buyer_tax_status in ("INVALID", "MISMATCHED")
        is_rejected = pay_status == "REJECTED"
        is_incomplete_ocr = ocr_status is not None and ocr_status != "COMPLETED"

        if is_duplicate or is_invalid_tax_code or is_rejected or is_incomplete_ocr:
            warnings: list[str] = []
            if is_duplicate:
                warnings.append("Hóa đơn trùng lặp (trùng số hóa đơn và nhà cung cấp)")
            if is_invalid_tax_code:
                warnings.append(
                    f"Sai mã số thuế người mua (MST trên hóa đơn: {buyer_tax_code} khác MST doanh nghiệp: {company_tax_code})"
                )
            if is_rejected:
                warnings.append("Hóa đơn bị từ chối thanh toán")
            if is_incomplete_ocr:
                warnings.append(
                    f"Hóa đơn chưa hoàn tất trích xuất OCR (trạng thái: {ocr_status})"
                )

            invalid_invoices.append(
                {
                    "id": inv.get("id"),
                    "invoiceNumber": inv_number,
                    "supplierName": supplier_name,
                    "sellerTaxCode": seller_tax_code,
                    "buyerTaxCode": buyer_tax_code,
                    "invoiceDate": inv_date,
                    "totalAmount": float(total_raw or 0),
                    "warnings": warnings,
                    "duplicateStatus": dup_status,
                    "buyerTaxStatus": buyer_tax_status,
                }
            )
        else:
            total = float(total_raw or 0)
            has_tax_fields = inv.get("subtotal") is not None and tax_raw is not None
            pre_tax = (
                round(float(inv.get("subtotal") or 0))
                if has_tax_fields
                else round(total / 1.1)
            )
            vat = (
                round(float(tax_raw or 0))
                if has_tax_fields
                else round(total - pre_tax)
            )
            tax_rate = (
                round((vat / pre_tax) * 100) if pre_tax > 0 else 0
            ) if has_tax_fields else 10

            valid_invoices.append(
                {
                    "id": inv.get("id"),
                    "invoiceNumber": inv_number,
                    "supplierName": supplier_name,
                    "sellerTaxCode": seller_tax_code,
                    "invoiceDate": inv_date,
                    "preTaxAmount": pre_tax,
                    "taxAmount": vat,
                    "totalAmount": total,
                    "taxRate": tax_rate,
                }
            )

    item21 = len(request.sales_invoices) == 0 and len(request.purchase_invoices) == 0
    item22 = float(request.item22_previous_deduction or 0)

    item23 = sum(i["preTaxAmount"] for i in valid_invoices)
    item23a = 0
    item24 = sum(i["taxAmount"] for i in valid_invoices)
    item24a = 0

    item26 = 0.0
    item29 = 0.0
    item30 = 0.0
    item31 = 0.0
    item32 = 0.0
    item33 = 0.0
    item32a = 0.0

    mapped_sales_invoices: list[dict] = []
    sales_total_amount = 0.0
    for inv in request.sales_invoices:
        sub = float(inv.get("subtotal") or 0)
        tax = float((inv.get("tax_amount") if "tax_amount" in inv else inv.get("taxAmount")) or 0)
        total_amt = float((inv.get("total_amount") if "total_amount" in inv else inv.get("totalAmount")) or 0)
        sales_total_amount += total_amt

        if sub != 0:
            rate = round((tax / sub) * 100)
            if rate == 5:
                item30 += sub
                item31 += tax
            elif rate == 10:
                item32 += sub
                item33 += tax
            elif rate == 0:
                item26 += sub
            else:
                item32 += sub
                item33 += tax
        elif tax != 0:
            item33 += tax

        customer_obj = inv.get("customer") or {}
        customer_name = (
            inv.get("customer_name")
            or inv.get("customerName")
            or (customer_obj.get("customerName") if isinstance(customer_obj, dict) else None)
        )
        mapped_sales_invoices.append(
            {
                "id": inv.get("id"),
                "invoiceNumber": inv.get("invoice_number") or inv.get("invoiceNumber"),
                "customerName": customer_name,
                "invoiceDate": inv.get("invoice_date") or inv.get("invoiceDate"),
                "subtotal": sub,
                "taxAmount": tax,
                "totalAmount": total_amt,
            }
        )

    item27 = item29 + item30 + item32 + item32a
    item28 = item31 + item33
    item34 = item26 + item27
    item35 = item28

    # Phân bổ thuế GTGT đầu vào được khấu trừ [25] khi có đồng thời doanh thu chịu thuế và không chịu thuế
    if item26 > 0 and item34 > 0:
        taxable_ratio = max(0.0, min(1.0, item27 / item34))
        item25 = round(item24 * taxable_ratio)
    else:
        item25 = item24

    item36 = item35 - item25
    item37 = 0.0
    item38 = 0.0
    item39a = 0.0
    net_obligation = item36 - item22 + item37 - item38 - item39a

    item40b = 0.0
    item42 = 0.0
    if net_obligation > 0:
        item40a = net_obligation
        item40 = max(0.0, item40a - item40b)
        item41 = 0.0
        item43 = 0.0
    else:
        item40a = 0.0
        item40 = 0.0
        item41 = abs(net_obligation)
        item43 = max(0.0, item41 - item42)

    indicators = TaxDeclarationIndicators(
        item21_noTransactions=item21,
        item22_previousVatDeduction=round(item22),
        item23_inputPreTaxAmount=round(item23),
        item23a_importPreTaxAmount=round(item23a),
        item24_inputTaxAmount=round(item24),
        item24a_importTaxAmount=round(item24a),
        item25_deductibleInputTax=round(item25),
        item26_nonTaxableRevenue=round(item26),
        item27_taxableRevenue=round(item27),
        item28_taxableOutputTax=round(item28),
        item29_zeroTaxRevenue=round(item29),
        item30_fivePercentRevenue=round(item30),
        item31_fivePercentTax=round(item31),
        item32_tenPercentRevenue=round(item32),
        item33_tenPercentTax=round(item33),
        item32a_notCalculatedTaxRevenue=round(item32a),
        item34_totalRevenue=round(item34),
        item35_totalOutputTax=round(item35),
        item36_taxDifference=round(item36),
        item37_decreaseAdjustment=round(item37),
        item38_increaseAdjustment=round(item38),
        item39a_transferredDeductibleTax=round(item39a),
        item40a_businessTaxPayable=round(item40a),
        item40b_investmentOffsetTax=round(item40b),
        item40_taxPayable=round(item40),
        item41_undeductedTax=round(item41),
        item42_refundRequestedTax=round(item42),
        item43_taxCarriedForward=round(item43),
    )

    input_summary = {
        "total_invoices_count": len(request.purchase_invoices),
        "valid_invoices_count": len(valid_invoices),
        "invalid_invoices_count": len(invalid_invoices),
        "valid_invoices": valid_invoices,
        "invalid_invoices": invalid_invoices,
    }
    output_summary = {
        "total_invoices_count": len(request.sales_invoices),
        "total_amount": round(sales_total_amount),
        "sales_invoices": mapped_sales_invoices,
    }
    return company_info, indicators, input_summary, output_summary


def generate_tax_declaration_draft(
    request: TaxDeclarationDraftRequest,
) -> TaxDeclarationDraftResponseData:
    """
    Python Tool tính chính xác [21] -> [43] Mẫu 01/GTGT, sau đó dùng Gemini LLM
    viết giải trình & cảnh báo từng hóa đơn lỗi ở trạng thái DRAFT (Human-in-the-Loop).
    """
    period_name = (request.period_name or "").strip() or "Quý 4/2026"
    company_info, indicators, input_summary, output_summary = _compute_tax_declaration_01gtgt(
        request
    )
    company_name = (company_info.name or "").strip() or "Doanh nghiệp"

    invalid_invoices = input_summary["invalid_invoices"]
    valid_purchase_count = input_summary["valid_invoices_count"]
    valid_sales_count = output_summary["total_invoices_count"]

    fallback_warnings: list[str] = []
    for inv in invalid_invoices:
        inv_no = inv.get("invoiceNumber") or "Chưa có số HĐ"
        supplier = inv.get("supplierName") or "Không rõ NCC"
        reasons = "; ".join(inv.get("warnings") or ["Không đạt điều kiện khấu trừ"])
        fallback_warnings.append(f"Hóa đơn {inv_no} ({supplier}) bị loại trừ: {reasons}.")

    if indicators.item40_taxPayable > 0:
        fallback_warnings.append(
            f"Doanh nghiệp phát sinh thuế GTGT phải nộp ([40]) là {indicators.item40_taxPayable:,} VNĐ trong {period_name}. Cần kiểm tra hạn nộp tờ khai."
        )
    elif indicators.item43_taxCarriedForward > 0:
        fallback_warnings.append(
            f"Thuế GTGT còn được khấu trừ chuyển kỳ sau ([43]) là {indicators.item43_taxCarriedForward:,} VNĐ."
        )

    if indicators.item40_taxPayable > 0:
        tax_result_text = (
            f"thuế GTGT còn phải nộp ([40]) là {indicators.item40_taxPayable:,} VNĐ"
        )
    else:
        tax_result_text = (
            f"thuế GTGT còn được khấu trừ chuyển kỳ sau ([43]) là {indicators.item43_taxCarriedForward:,} VNĐ"
        )

    fallback_explanation = (
        f"Bản nháp Tờ khai 01/GTGT {period_name} của {company_name} được tổng hợp từ "
        f"{valid_sales_count} hóa đơn bán ra (tổng doanh thu [34]: {indicators.item34_totalRevenue:,} VNĐ, "
        f"thuế đầu ra [35]: {indicators.item35_totalOutputTax:,} VNĐ) và "
        f"{valid_purchase_count} hóa đơn mua vào hợp lệ (thuế đầu vào được khấu trừ [25]: "
        f"{indicators.item25_deductibleInputTax:,} VNĐ, kỳ trước chuyển sang [22]: "
        f"{indicators.item22_previousVatDeduction:,} VNĐ). Kết quả: {tax_result_text}."
    )
    fallback_audit = (
        f"AI Agent Tool tính Mẫu 01/GTGT (BR-48) cho {company_name} ({period_name}): "
        f"[21]={indicators.item21_noTransactions}, [25]={indicators.item25_deductibleInputTax:,}, "
        f"[35]={indicators.item35_totalOutputTax:,}, [36]={indicators.item36_taxDifference:,}, "
        f"[40]={indicators.item40_taxPayable:,}, [43]={indicators.item43_taxCarriedForward:,}. "
        f"Loại trừ {len(invalid_invoices)} hóa đơn mua vào. Trạng thái giữ DRAFT chờ duyệt."
    )

    if not _is_offline_mode():
        invalid_lines = "\n".join(
            f"  * HĐ {inv.get('invoiceNumber') or 'N/A'} ({inv.get('supplierName') or 'N/A'}): {'; '.join(inv.get('warnings') or [])}"
            for inv in invalid_invoices
        ) or "  * Không có hóa đơn bị loại trừ."

        prompt = f"""
        Bạn là Trợ lý AI Kế toán Thuế của {company_name} (MST: {company_info.tax_code}).
        Python Tool đã tính toán chính xác các chỉ tiêu Tờ khai thuế GTGT Mẫu 01/GTGT {period_name} ({request.start_date} đến {request.end_date}) theo Thông tư 80/2021/TT-BTC:
        - [21] Không phát sinh mua/bán: {indicators.item21_noTransactions}
        - [22] Thuế GTGT khấu trừ kỳ trước chuyển sang: {indicators.item22_previousVatDeduction:,} VNĐ
        - [23] Giá trị HHDV mua vào hợp lệ ({valid_purchase_count} HĐ): {indicators.item23_inputPreTaxAmount:,} VNĐ
        - [24] Thuế GTGT HHDV mua vào: {indicators.item24_inputTaxAmount:,} VNĐ | [25] Thuế được khấu trừ: {indicators.item25_deductibleInputTax:,} VNĐ
        - [26] Doanh thu không chịu thuế: {indicators.item26_nonTaxableRevenue:,} VNĐ | [27] Doanh thu chịu thuế: {indicators.item27_taxableRevenue:,} VNĐ
        - [34] Tổng doanh thu bán ra ({valid_sales_count} HĐ): {indicators.item34_totalRevenue:,} VNĐ | [35] Tổng thuế đầu ra: {indicators.item35_totalOutputTax:,} VNĐ
        - [36] Thuế GTGT phát sinh trong kỳ: {indicators.item36_taxDifference:,} VNĐ
        - [40] Thuế GTGT còn phải nộp: {indicators.item40_taxPayable:,} VNĐ
        - [43] Thuế GTGT còn được khấu trừ chuyển kỳ sau: {indicators.item43_taxCarriedForward:,} VNĐ
        - Danh sách hóa đơn mua vào bị loại trừ ({len(invalid_invoices)} HĐ):
        {invalid_lines}

        YÊU CẦU:
        1. executive_explanation: Viết 2-3 câu giải trình ngắn gọn, dễ hiểu cho chủ doanh nghiệp về kết quả tờ khai {period_name} (dùng đúng các con số trên, tuyệt đối không tự sửa số).
        2. warnings: Liệt kê cảnh báo chi tiết cho từng hóa đơn lỗi bị loại trừ (nêu rõ số HĐ, NCC và lý do) và nhắc hạn nộp tờ khai nếu có thuế phải nộp.
        3. audit_explanation: Giải trình ngắn gọn căn cứ đối soát cho nhật ký kiểm toán.
        """
        cleaned_text = _call_gemini_structured(prompt, TaxDeclarationAiNarrative, temperature=0.1)
        if cleaned_text:
            try:
                narrative = TaxDeclarationAiNarrative.model_validate_json(cleaned_text)
                return TaxDeclarationDraftResponseData(
                    action_type="DRAFT_TAX_DECLARATION",
                    status="DRAFT",
                    periodName=period_name,
                    startDate=request.start_date,
                    endDate=request.end_date,
                    company=company_info,
                    indicators=indicators,
                    input_invoices_summary=input_summary,
                    output_invoices_summary=output_summary,
                    executive_explanation=narrative.executive_explanation,
                    warnings=narrative.warnings or fallback_warnings,
                    audit_explanation=narrative.audit_explanation,
                )
            except Exception as val_err:
                logger.warning("Lỗi parse JSON tax declaration từ Gemini: %s", val_err)

    return TaxDeclarationDraftResponseData(
        action_type="DRAFT_TAX_DECLARATION",
        status="DRAFT",
        periodName=period_name,
        startDate=request.start_date,
        endDate=request.end_date,
        company=company_info,
        indicators=indicators,
        input_invoices_summary=input_summary,
        output_invoices_summary=output_summary,
        executive_explanation=fallback_explanation,
        warnings=fallback_warnings,
        audit_explanation=fallback_audit,
    )
