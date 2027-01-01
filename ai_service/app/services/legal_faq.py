"""Danh mục câu hỏi đáp pháp lý – kế toán – thuế mở rộng cho nhánh fallback của Trợ lý AI."""

from typing import Optional

LEGAL_FAQ_ENTRIES: list[dict[str, object]] = [
    {
        "keywords": ["chậm nộp", "nộp chậm", "nộp trễ", "phạt chậm", "tiền chậm nộp", "phạt thuế"],
        "reply": (
            "Quy định xử phạt khi chậm nộp tờ khai hoặc chậm nộp tiền thuế:\n"
            "• **Chậm nộp hồ sơ khai thuế:** Tùy số ngày chậm nộp (từ 1 ngày đến trên 90 ngày), "
            "mức xử phạt hành chính áp dụng từ cảnh cáo đến phạt tiền theo khung của Nghị định 125/2020/NĐ-CP "
            "(thông thường từ 2.000.000 VNĐ đến 25.000.000 VNĐ đối với tổ chức).\n"
            "• **Chậm nộp tiền thuế:** Mức tính tiền chậm nộp là **0,03%/ngày** tính trên số tiền thuế chậm nộp.\n"
            "• Doanh nghiệp nên rà soát lịch nghĩa vụ thuế định kỳ để nộp đúng hạn."
        ),
        "source_reference": "Điều 13 Nghị định 125/2020/NĐ-CP & Điều 59 Luật Quản lý thuế số 38/2019/QH14.",
    },
    {
        "keywords": ["xuất sai", "hóa đơn sai", "hủy hóa đơn", "điều chỉnh hóa đơn", "thay thế hóa đơn"],
        "reply": (
            "Khi phát hiện hóa đơn điện tử đã lập có sai sót, hướng xử lý tùy theo thời điểm và nội dung sai:\n"
            "• **Chưa gửi cho người mua:** Gửi thông báo hóa đơn điện tử có sai sót (Mẫu 04/SS-HĐĐT) cho cơ quan thuế "
            "để hủy và lập hóa đơn mới.\n"
            "• **Đã gửi cho người mua — sai tên/địa chỉ (không sai MST, tiền thuế):** Thông báo cho người mua và "
            "gửi Mẫu 04/SS-HĐĐT cho cơ quan thuế, không cần lập lại hóa đơn.\n"
            "• **Đã gửi cho người mua — sai MST, số tiền, thuế suất hoặc hàng hóa:** Chọn **lập hóa đơn điều chỉnh** "
            "hoặc **lập hóa đơn thay thế** (có thể kèm văn bản thỏa thuận giữa hai bên)."
        ),
        "source_reference": "Điều 19 Nghị định 123/2020/NĐ-CP & Điều 7 Thông tư 78/2021/TT-BTC.",
    },
    {
        "keywords": ["khấu hao", "35 triệu", "máy in", "laptop", "tài sản cố định", "tscđ"],
        "reply": (
            "Đối với thiết bị văn phòng (laptop, máy in, máy móc...) có giá trị từ **30 triệu đồng trở lên** "
            "và thời gian sử dụng trên 1 năm:\n"
            "• **Hạch toán:** Ghi nhận là Tài sản cố định hữu hình (**TK 211**) theo Thông tư 133/2016/TT-BTC "
            "(dưới 30 triệu đồng ghi nhận công cụ dụng cụ **TK 153** hoặc phân bổ **TK 242**).\n"
            "• **Thời gian trích khấu hao:** Theo khung Thông tư 45/2013/TT-BTC, máy móc thiết bị văn phòng phổ biến "
            "(máy tính, máy in...) thường có khung khấu hao từ **3 đến 8 năm** (doanh nghiệp tự chọn thời gian phù hợp và đăng ký phương pháp)."
        ),
        "source_reference": "Thông tư 45/2013/TT-BTC (Phụ lục 1) & Điều 31 Thông tư 133/2016/TT-BTC.",
    },
    {
        "keywords": ["tndn", "thu nhập doanh nghiệp", "ưu đãi thuế", "thuế suất tndn"],
        "reply": (
            "Các lưu ý cơ bản về thuế Thu nhập doanh nghiệp (TNDN) cho doanh nghiệp nhỏ:\n"
            "• **Công thức:** Thuế TNDN phải nộp = (Thu nhập tính thuế - Phần trích lập quỹ KH&CN nếu có) × Thuế suất.\n"
            "• **Thuế suất phổ thông:** Hiện hành là **20%/năm** (trừ trường hợp thuộc diện ưu đãi theo ngành nghề, địa bàn hoặc quy định mới có hiệu lực tại kỳ tính thuế).\n"
            "• **Tạm nộp hàng quý:** Doanh nghiệp tạm nộp theo quý dựa trên kết quả kinh doanh thực tế và quyết toán cuối năm (Mẫu 03/TNDN)."
        ),
        "source_reference": "Luật Thuế TNDN số 14/2008/QH12 (sửa đổi, bổ sung) & Thông tư 78/2014/TT-BTC.",
    },
    {
        "keywords": ["tiếp khách", "công tác phí", "xăng xe", "chi phí được trừ", "ăn uống"],
        "reply": (
            "Chi phí tiếp khách, công tác phí và xăng xe được tính vào chi phí được trừ khi tính thuế TNDN nếu đáp ứng đủ:\n"
            "1. **Liên quan thực tế** đến hoạt động sản xuất, kinh doanh của doanh nghiệp.\n"
            "2. **Có đầy đủ hóa đơn, chứng từ hợp pháp** (quyết định cử đi công tác, hóa đơn ăn uống/khách sạn/xăng dầu đúng MST công ty...).\n"
            "3. **Thanh toán không dùng tiền mặt** đối với từng hóa đơn có giá trị từ **20 triệu đồng trở lên**."
        ),
        "source_reference": "Điều 4 Thông tư 96/2015/TT-BTC (sửa đổi Điều 6 Thông tư 78/2014/TT-BTC).",
    },
    {
        "keywords": ["lương giám đốc", "chủ công ty tnhh", "tnhh mtv", "lương chủ doanh nghiệp"],
        "reply": (
            "Đối với **Công ty TNHH một thành viên do một cá nhân làm chủ**:\n"
            "• Tiền lương, tiền công của chủ công ty (dù có hay không trực tiếp tham gia điều hành) "
            "**không được tính vào chi phí được trừ** khi xác định thuế TNDN.\n"
            "• Ngược lại, nếu chủ sở hữu là **tổ chức** hoặc công ty thuê giám đốc bên ngoài có hợp đồng lao động, "
            "khoản lương này vẫn được tính vào chi phí hợp lý nếu đầy đủ chứng từ thanh toán."
        ),
        "source_reference": "Điểm d Khoản 2.6 Điều 4 Thông tư 96/2015/TT-BTC.",
    },
    {
        "keywords": ["thời vụ", "dưới 3 tháng", "không ký hợp đồng", "khấu trừ 10%", "thuế tncn"],
        "reply": (
            "Cách khấu trừ thuế TNCN đối với lao động thời vụ hoặc hợp đồng dưới 3 tháng (không ký HĐLĐ):\n"
            "• Mỗi lần chi trả thu nhập từ **2.000.000 VNĐ/lần trở lên**, doanh nghiệp phải khấu trừ thuế TNCN "
            "theo tỷ lệ **10%** trên tổng thu nhập trước khi trả cho cá nhân.\n"
            "• Trường hợp cá nhân chỉ có duy nhất nguồn thu nhập thuộc đối tượng khấu trừ 10% và ước tính tổng thu nhập "
            "sau khi giảm trừ gia cảnh chưa đến mức nộp thuế, cá nhân có thể làm **cam kết Mẫu 08/CK-TNCN** (khi đã có MST) để tạm thời chưa bị khấu trừ."
        ),
        "source_reference": "Điểm i Khoản 1 Điều 25 Thông tư 111/2013/TT-BTC & Thông tư 80/2021/TT-BTC.",
    },
]


def match_legal_faq(query_lower: str) -> Optional[tuple[str, str]]:
    """Tìm câu trả lời pháp lý mở rộng khớp với từ khóa trong câu hỏi."""
    for entry in LEGAL_FAQ_ENTRIES:
        keywords = entry["keywords"]
        if any(k in query_lower for k in keywords):
            return str(entry["reply"]), str(entry["source_reference"])
    return None
