"""Sinh lại bộ dữ liệu 1.500 chứng từ mua vào chia đều cho 20 công ty trong 12 tháng (2026).

- 20 doanh nghiệp khớp 100% với `backend/prisma/seeds/01-users-company.seed.ts`.
- Mỗi doanh nghiệp có đúng 75 hóa đơn (1.500 / 20 = 75), rải đều 12 tháng năm 2026.
- Mỗi doanh nghiệp có 1 hóa đơn trùng (`WARNING_DUPLICATE`), 1 hóa đơn sai MST người mua
  (`ERROR_WRONG_TAX_ID`), và 73 hóa đơn hợp lệ.
- Xuất ra: `invoices_1500_dataset.csv`, `benchmark_1500.json`, và 1.500 file PDF trong `invoices_1500/`.
"""

import csv
import json
import pathlib
import random
import shutil
import unicodedata

CURRENT_DIR = pathlib.Path(__file__).resolve().parent
INVOICES_DIR = CURRENT_DIR / "invoices_1500"
DATASET_CSV = CURRENT_DIR / "invoices_1500_dataset.csv"
BENCHMARK_JSON = CURRENT_DIR / "benchmark_1500.json"

# 20 doanh nghiệp đồng bộ từ backend/prisma/seeds/01-users-company.seed.ts
COMPANIES_20 = [
    {"company_id": "1", "folder": "01_0319002001_Minh_Software", "company_name": "Công ty TNHH Một thành viên Minh Software", "tax_code": "0319002001", "address": "Số 2 Võ Oanh, P. Thạnh Mỹ Tây, TP.HCM"},
    {"company_id": "2", "folder": "02_0319002002_Lan_Creative_Studio", "company_name": "Công ty TNHH MTV Lan Creative Studio", "tax_code": "0319002002", "address": "142 Điện Biên Phủ, Quận 3, TP.HCM"},
    {"company_id": "3", "folder": "03_0319002003_Hung_Digital_Marketing", "company_name": "Công ty TNHH MTV Hùng Digital Marketing", "tax_code": "0319002003", "address": "85 Hoàng Văn Thụ, Quận Phú Nhuận, TP.HCM"},
    {"company_id": "4", "folder": "04_0109002004_Thao_Content_Media", "company_name": "Công ty TNHH MTV Thảo Content & Media", "tax_code": "0109002004", "address": "28 Láng Hạ, Quận Đống Đa, Hà Nội"},
    {"company_id": "5", "folder": "05_0319002005_Dat_Tech_Solutions", "company_name": "Công ty TNHH MTV Đạt Tech Solutions", "tax_code": "0319002005", "address": "19 Tân Thuận, Quận 7, TP.HCM"},
    {"company_id": "6", "folder": "06_0109002006_Mai_Translation", "company_name": "Công ty TNHH MTV Mai Translation Services", "tax_code": "0109002006", "address": "64 Trần Hưng Đạo, Quận Hoàn Kiếm, Hà Nội"},
    {"company_id": "7", "folder": "07_0319002007_Khoa_Architecture", "company_name": "Công ty TNHH MTV Khoa Architecture", "tax_code": "0319002007", "address": "215 Nguyễn Đình Chiểu, Quận 3, TP.HCM"},
    {"company_id": "8", "folder": "08_0319002008_Linh_Event_PR", "company_name": "Công ty TNHH MTV Linh Event & PR", "tax_code": "0319002008", "address": "50 Phan Xích Long, Quận Bình Thạnh, TP.HCM"},
    {"company_id": "9", "folder": "09_0109002009_Quan_Data_Analytics", "company_name": "Công ty TNHH MTV Quân Data Analytics", "tax_code": "0109002009", "address": "108 Duy Tân, Quận Cầu Giấy, Hà Nội"},
    {"company_id": "10", "folder": "10_0319002010_Vy_Legal_Consulting", "company_name": "Công ty TNHH MTV Vy Legal Consulting", "tax_code": "0319002010", "address": "112 Pasteur, Quận 1, TP.HCM"},
    {"company_id": "11", "folder": "11_0319002011_Bao_E_Commerce", "company_name": "Công ty TNHH MTV Bảo E-Commerce", "tax_code": "0319002011", "address": "390 Cộng Hòa, Quận Tân Bình, TP.HCM"},
    {"company_id": "12", "folder": "12_0109002012_Thuy_Education", "company_name": "Công ty TNHH MTV Thủy Education & Coaching", "tax_code": "0109002012", "address": "75 Nguyễn Chí Thanh, Quận Đống Đa, Hà Nội"},
    {"company_id": "13", "folder": "13_0409002013_Duc_Photography", "company_name": "Công ty TNHH MTV Đức Photography", "tax_code": "0409002013", "address": "45 Bạch Đằng, Quận Hải Châu, Đà Nẵng"},
    {"company_id": "14", "folder": "14_0319002014_Huong_HR_Consulting", "company_name": "Công ty TNHH MTV Hương HR Consulting", "tax_code": "0319002014", "address": "18A Nguyễn Thị Minh Khai, Quận 1, TP.HCM"},
    {"company_id": "15", "folder": "15_0319002015_Son_Logistics", "company_name": "Công ty TNHH MTV Sơn Logistics Agency", "tax_code": "0319002015", "address": "62 Trường Sơn, Quận Tân Bình, TP.HCM"},
    {"company_id": "16", "folder": "16_0109002016_Tra_Interior_Design", "company_name": "Công ty TNHH MTV Trà Interior Design", "tax_code": "0109002016", "address": "92 Bà Triệu, Quận Hai Bà Trưng, Hà Nội"},
    {"company_id": "17", "folder": "17_0319002017_Quynh_Mobile_App", "company_name": "Công ty TNHH MTV Quỳnh Mobile App", "tax_code": "0319002017", "address": "234 Quang Trung, Quận Gò Vấp, TP.HCM"},
    {"company_id": "18", "folder": "18_0109002018_Yen_Financial_Advisory", "company_name": "Công ty TNHH MTV Yến Financial Advisory", "tax_code": "0109002018", "address": "54 Liễu Giai, Quận Ba Đình, Hà Nội"},
    {"company_id": "19", "folder": "19_0409002019_Tien_Video_Production", "company_name": "Công ty TNHH MTV Tiến Video Production", "tax_code": "0409002019", "address": "120 Nguyễn Văn Linh, Quận Thanh Khê, Đà Nẵng"},
    {"company_id": "20", "folder": "20_0319002020_Ha_Brand_Strategy", "company_name": "Công ty TNHH MTV Hà Brand Strategy", "tax_code": "0319002020", "address": "30 Lê Lợi, Quận 1, TP.HCM"},
]

SUPPLIERS = [
    ("Công ty TNHH Thiết bị Tin học Sao Việt", "9901000001", "12 Nguyễn Văn Bảo, TP.HCM"),
    ("Công ty CP Công nghệ Đông Á", "9901000002", "45 Phan Đăng Lưu, TP.HCM"),
    ("Công ty TNHH Văn phòng phẩm Hòa Bình", "9901000003", "18 Lê Quang Định, TP.HCM"),
    ("Công ty TNHH Viễn thông Kết Nối", "9901000004", "72 Cộng Hòa, TP.HCM"),
    ("Công ty TNHH Dịch vụ Đám mây Việt", "9901000005", "105 Nguyễn Huệ, TP.HCM"),
    ("Công ty CP Giải pháp Phần mềm An Phát", "9901000006", "33 Võ Thị Sáu, TP.HCM"),
    ("Công ty TNHH Giao nhận Nhanh 247", "9901000007", "88 Trường Sơn, TP.HCM"),
    ("Công ty TNHH In ấn & Bao bì Tân Tiến", "9901000008", "210 Lý Thường Kiệt, TP.HCM"),
    ("Công ty CP Tư vấn Thuế & Kế toán Bắc Nam", "9901000009", "15 Kim Mã, Hà Nội"),
    ("Công ty TNHH Thiết bị Văn phòng Thành Công", "9901000010", "56 Cầu Giấy, Hà Nội"),
]

ITEMS_CATALOG = [
    ("Văn phòng phẩm tổng hợp", "642", "Bộ", 350000, 1200000),
    ("Cước Internet doanh nghiệp", "642", "Tháng", 550000, 950000),
    ("Dịch vụ chuyển phát nhanh chứng từ", "642", "Lần", 120000, 480000),
    ("Mực in Laser văn phòng", "642", "Hộp", 450000, 850000),
    ("Thuê máy chủ Cloud VPS", "242", "Năm", 4800000, 14400000),
    ("Bản quyền phần mềm văn phòng", "242", "Gói", 2500000, 6500000),
    ("Thiết bị mạng Router Wi-Fi", "153", "Chiếc", 1500000, 4200000),
    ("Màn hình làm việc 27 inch", "153", "Chiếc", 4200000, 8500000),
    ("Linh kiện bảo trì máy tính", "152", "Bộ", 800000, 2600000),
    ("Máy trạm Workstation đồ họa", "211", "Bộ", 32000000, 45000000),
]


def to_ascii(text: str) -> str:
    """Chuyển tiếng Việt có dấu sang không dấu để ghi PDF Type1 Helvetica an toàn."""
    normalized = unicodedata.normalize("NFD", text)
    no_marks = "".join(c for c in normalized if unicodedata.category(c) != "Mn")
    return no_marks.replace("đ", "d").replace("Đ", "D")


def _fmt_vnd(value: float) -> str:
    return f"{value:,.0f}".replace(",", ".")


def _register_vn_fonts() -> tuple[str, str]:
    """Đăng ký font TrueType tiếng Việt (Arial trên Windows) cho reportlab."""
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont

    reg_name, bold_name = "ArialVN", "ArialVN-Bold"
    if reg_name not in pdfmetrics.getRegisteredFontNames():
        pdfmetrics.registerFont(TTFont(reg_name, "C:/Windows/Fonts/arial.ttf"))
    if bold_name not in pdfmetrics.getRegisteredFontNames():
        pdfmetrics.registerFont(TTFont(bold_name, "C:/Windows/Fonts/arialbd.ttf"))
    return reg_name, bold_name


def create_invoice_pdf(data: dict, out_path: pathlib.Path) -> None:
    """Tạo file PDF hóa đơn GTGT dạng bảng biểu tiếng Việt có dấu (vector, đọc tốt bằng pdfplumber)."""
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.lib.units import mm
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

    font_reg, font_bold = _register_vn_fonts()

    inv_no = data["Số hóa đơn"]
    ky_hieu = data["Ký hiệu hóa đơn"]
    raw_date = data["Ngày lập"]  # YYYY-MM-DD
    parts = raw_date.split("-")
    display_date = f"{parts[2]}/{parts[1]}/{parts[0]}" if len(parts) == 3 else raw_date

    seller_name = data["Tên bên bán"]
    seller_tax = data["MST bên bán (giả lập)"]
    seller_addr = data["Địa chỉ bên bán (giả lập)"]
    sup_idx = int(seller_tax[-2:]) if seller_tax[-2:].isdigit() else 1
    seller_phone = f"028 3500 {sup_idx:04d} (giả lập)"
    seller_email = f"muahang{sup_idx:02d}@company.example (giả lập)"
    seller_rep = "Nguyễn Văn An (giả lập) – Giám đốc"
    seller_bank = f"1900{seller_tax[-6:]} – BIDV (giả lập)"

    buyer_name = data["Tên bên mua"]
    buyer_tax = data["MST bên mua"]
    buyer_addr = data["Địa chỉ bên mua"]
    comp_id_num = int(data["company_id"])
    buyer_phone = f"028 3512 {2000 + comp_id_num:04d} (giả lập)"
    buyer_email = f"ketoan@company{comp_id_num:02d}.example"

    item_name = data["Tên hàng hóa/dịch vụ"]
    dvt = data["ĐVT"]
    sl = data["Số lượng"]
    don_gia = float(data["Đơn giá (VNĐ)"])
    subtotal = float(data["Tiền trước thuế (VNĐ)"])
    thue_suat = data["Thuế suất mô phỏng"]
    vat = float(data["Tiền thuế (VNĐ)"])
    total = float(data["Tổng thanh toán (VNĐ)"])

    doc = SimpleDocTemplate(
        str(out_path),
        pagesize=A4,
        leftMargin=14 * mm,
        rightMargin=14 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
    )
    content_w = A4[0] - 28 * mm  # ~182mm

    blue_dark = colors.HexColor("#1F4E79")
    red_dark = colors.HexColor("#9C0006")
    header_bg = colors.HexColor("#DCE6F1")
    total_bg = colors.HexColor("#E2EFDA")
    grid_color = colors.HexColor("#333333")

    title_style = ParagraphStyle(
        "TitleVN", fontName=font_bold, fontSize=16, leading=20, alignment=1, textColor=blue_dark
    )
    sub_style = ParagraphStyle(
        "SubVN", fontName=font_bold, fontSize=9.5, leading=13, alignment=1, textColor=red_dark
    )
    cell_style = ParagraphStyle("CellVN", fontName=font_reg, fontSize=9, leading=11.5)
    cell_bold = ParagraphStyle("CellBoldVN", fontName=font_bold, fontSize=9, leading=11.5)
    note_style = ParagraphStyle("NoteVN", fontName=font_reg, fontSize=8.5, leading=12)

    story = [
        Paragraph("HÓA ĐƠN GIÁ TRỊ GIA TĂNG", title_style),
        Spacer(1, 2 * mm),
        Paragraph("(HÓA ĐƠN MUA VÀO – DỮ LIỆU MÔ PHỎNG)", sub_style),
        Spacer(1, 5 * mm),
    ]

    # Bảng 1: Mẫu số, Ký hiệu, Số hóa đơn, Ngày lập
    meta_table = Table(
        [
            [Paragraph("Mẫu số: 01GTKT", cell_bold), Paragraph(f"Ký hiệu: {ky_hieu}", cell_bold)],
            [Paragraph(f"Số hóa đơn: {inv_no}", cell_bold), Paragraph(f"Ngày lập: {display_date}", cell_bold)],
        ],
        colWidths=[content_w * 0.5, content_w * 0.5],
    )
    meta_table.setStyle(
        TableStyle(
            [
                ("GRID", (0, 0), (-1, -1), 0.7, grid_color),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.extend([meta_table, Spacer(1, 5 * mm)])

    # Bảng 2: Thông tin người bán & người mua
    party_rows = [
        [Paragraph("NGƯỜI BÁN", cell_bold), Paragraph(seller_name, cell_style)],
        [Paragraph("Mã số thuế người bán", cell_bold), Paragraph(seller_tax, cell_style)],
        [Paragraph("Địa chỉ người bán", cell_bold), Paragraph(seller_addr, cell_style)],
        [Paragraph("Điện thoại người bán", cell_bold), Paragraph(seller_phone, cell_style)],
        [Paragraph("Email người bán", cell_bold), Paragraph(seller_email, cell_style)],
        [Paragraph("Người đại diện", cell_bold), Paragraph(seller_rep, cell_style)],
        [Paragraph("Tài khoản ngân hàng", cell_bold), Paragraph(seller_bank, cell_style)],
        [Paragraph("NGƯỜI MUA", cell_bold), Paragraph(buyer_name, cell_style)],
        [Paragraph("Mã số thuế người mua", cell_bold), Paragraph(buyer_tax, cell_style)],
        [Paragraph("Địa chỉ người mua", cell_bold), Paragraph(buyer_addr, cell_style)],
        [Paragraph("Điện thoại người mua", cell_bold), Paragraph(buyer_phone, cell_style)],
        [Paragraph("Email người mua", cell_bold), Paragraph(buyer_email, cell_style)],
    ]
    party_table = Table(party_rows, colWidths=[content_w * 0.42, content_w * 0.58])
    party_table.setStyle(
        TableStyle(
            [
                ("GRID", (0, 0), (-1, -1), 0.6, grid_color),
                ("BACKGROUND", (0, 0), (-1, 0), header_bg),
                ("BACKGROUND", (0, 7), (-1, 7), header_bg),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 3.2),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3.2),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ]
        )
    )
    story.extend([party_table, Spacer(1, 5 * mm)])

    # Bảng 3: Hàng hóa dịch vụ & Tổng cộng
    col_w = [
        content_w * 0.06,  # STT
        content_w * 0.34,  # Tên hàng hóa
        content_w * 0.09,  # ĐVT
        content_w * 0.07,  # SL
        content_w * 0.15,  # Đơn giá
        content_w * 0.17,  # Thành tiền
        content_w * 0.12,  # Thuế suất
    ]
    items_rows = [
        [
            Paragraph("STT", cell_bold),
            Paragraph("Tên hàng hóa, dịch vụ", cell_bold),
            Paragraph("ĐVT", cell_bold),
            Paragraph("SL", cell_bold),
            Paragraph("Đơn giá", cell_bold),
            Paragraph("Thành tiền", cell_bold),
            Paragraph("Thuế suất", cell_bold),
        ],
        [
            Paragraph("1", cell_style),
            Paragraph(item_name, cell_style),
            Paragraph(dvt, cell_style),
            Paragraph(str(sl), cell_style),
            Paragraph(_fmt_vnd(don_gia), cell_style),
            Paragraph(_fmt_vnd(subtotal), cell_style),
            Paragraph(thue_suat, cell_style),
        ],
        [
            Paragraph("Cộng tiền hàng (trước thuế)", cell_style),
            "", "", "",
            Paragraph(f"{_fmt_vnd(subtotal)} VNĐ", cell_style),
            "", "",
        ],
        [
            Paragraph(f"Thuế GTGT ({thue_suat})", cell_style),
            "", "", "",
            Paragraph(f"{_fmt_vnd(vat)} VNĐ", cell_style),
            "", "",
        ],
        [
            Paragraph("Tổng thanh toán", cell_bold),
            "", "", "",
            Paragraph(f"{_fmt_vnd(total)} VNĐ", cell_bold),
            "", "",
        ],
        [
            Paragraph("Hạn thanh toán (quy ước)", cell_style),
            "", "", "",
            Paragraph("30 ngày kể từ ngày lập hóa đơn", cell_style),
            "", "",
        ],
    ]
    items_table = Table(items_rows, colWidths=col_w)
    items_table.setStyle(
        TableStyle(
            [
                ("GRID", (0, 0), (-1, -1), 0.6, grid_color),
                ("BACKGROUND", (0, 0), (-1, 0), header_bg),
                ("BACKGROUND", (0, 4), (-1, 4), total_bg),
                ("SPAN", (0, 2), (3, 2)),
                ("SPAN", (4, 2), (6, 2)),
                ("SPAN", (0, 3), (3, 3)),
                ("SPAN", (4, 3), (6, 3)),
                ("SPAN", (0, 4), (3, 4)),
                ("SPAN", (4, 4), (6, 4)),
                ("SPAN", (0, 5), (3, 5)),
                ("SPAN", (4, 5), (6, 5)),
                ("LEFTPADDING", (0, 0), (-1, -1), 5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                ("TOPPADDING", (0, 0), (-1, -1), 3.5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ]
        )
    )
    story.extend([items_table, Spacer(1, 5 * mm)])

    story.append(Paragraph(f"<b>Ghi chú kiểm thử:</b> Thông tin giả lập theo danh sách nguồn.", note_style))
    story.append(Spacer(1, 5 * mm))

    sig_table = Table(
        [
            [Paragraph("NGƯỜI MUA", cell_bold), Paragraph("NGƯỜI BÁN", cell_bold)],
            [Paragraph("(Ký, ghi rõ họ tên)", cell_bold), Paragraph("(Ký, ghi rõ họ tên)", cell_bold)],
        ],
        colWidths=[content_w * 0.5, content_w * 0.5],
    )
    sig_table.setStyle(
        TableStyle(
            [
                ("ALIGN", (0, 0), (-1, -1), "LEFT"),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 1),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 1),
            ]
        )
    )
    story.append(sig_table)
    doc.build(story)


def main() -> None:
    random.seed(20261219)

    # Xóa sạch thư mục PDF cũ trước khi sinh lại
    if INVOICES_DIR.exists():
        shutil.rmtree(INVOICES_DIR)
    INVOICES_DIR.mkdir(parents=True, exist_ok=True)

    rows = []
    benchmark_cases = []
    stt = 0

    for comp_idx, comp in enumerate(COMPANIES_20):
        # 75 hóa đơn / công ty (20 * 75 = 1.500), rải đều 12 tháng
        comp_dir = INVOICES_DIR / comp["folder"]
        comp_dir.mkdir(parents=True, exist_ok=True)
        first_valid_record = None

        for local_idx in range(75):
            stt += 1
            month = (local_idx % 12) + 1
            day = ((local_idx * 3 + comp_idx) % 28) + 1
            inv_date = f"2026-{month:02d}-{day:02d}"
            inv_no = f"{stt:06d}"

            sup_name, sup_tax, sup_addr = SUPPLIERS[(stt + comp_idx) % len(SUPPLIERS)]
            item_name, account_code, unit, min_p, max_p = ITEMS_CATALOG[(stt + comp_idx) % len(ITEMS_CATALOG)]
            qty = 1 if account_code == "211" else ((local_idx % 4) + 1)
            unit_price = round(random.randint(min_p // 10000, max_p // 10000) * 10000)
            subtotal = float(qty * unit_price)
            vat_amount = round(subtotal * 0.10, 2)
            total_amount = round(subtotal + vat_amount, 2)

            buyer_name = comp["company_name"]
            buyer_tax = comp["tax_code"]
            buyer_addr = comp["address"]
            flags = []
            status_label = "Hợp lệ (dữ liệu giả lập)"

            # Mỗi công ty: hóa đơn thứ 74 (local_idx == 73) cố tình sai MST người mua
            if local_idx == 73:
                buyer_tax = "0399999999"
                flags = ["ERROR_WRONG_TAX_ID"]
                status_label = "Lỗi sai MST người mua (giả lập)"
            # Mỗi công ty: hóa đơn thứ 75 (local_idx == 74) cố tình trùng hoàn toàn với hóa đơn đầu tiên của công ty đó
            elif local_idx == 74 and first_valid_record is not None:
                inv_no = first_valid_record["Số hóa đơn"]
                inv_date = first_valid_record["Ngày lập"]
                sup_name = first_valid_record["Tên bên bán"]
                sup_tax = first_valid_record["MST bên bán (giả lập)"]
                sup_addr = first_valid_record["Địa chỉ bên bán (giả lập)"]
                item_name = first_valid_record["Tên hàng hóa/dịch vụ"]
                account_code = first_valid_record["Nhóm chi phí đề xuất"]
                unit = first_valid_record["ĐVT"]
                qty = int(first_valid_record["Số lượng"])
                unit_price = float(first_valid_record["Đơn giá (VNĐ)"])
                subtotal = float(first_valid_record["Tiền trước thuế (VNĐ)"])
                vat_amount = float(first_valid_record["Tiền thuế (VNĐ)"])
                total_amount = float(first_valid_record["Tổng thanh toán (VNĐ)"])
                flags = ["WARNING_DUPLICATE"]
                status_label = "Cảnh báo trùng hóa đơn (giả lập)"

            row = {
                "STT": str(stt),
                "company_id": comp["company_id"],
                "Số hóa đơn": inv_no,
                "Ký hiệu hóa đơn": f"1C26C{int(comp['company_id']):02d}",
                "Ngày lập": inv_date,
                "Tên bên bán": sup_name,
                "MST bên bán (giả lập)": sup_tax,
                "Địa chỉ bên bán (giả lập)": sup_addr,
                "Tên bên mua": buyer_name,
                "MST bên mua": buyer_tax,
                "Địa chỉ bên mua": buyer_addr,
                "Tên hàng hóa/dịch vụ": item_name,
                "Nhóm chi phí đề xuất": account_code,
                "ĐVT": unit,
                "Số lượng": str(qty),
                "Đơn giá (VNĐ)": f"{unit_price:.0f}",
                "Tiền trước thuế (VNĐ)": f"{subtotal:.0f}",
                "Thuế suất mô phỏng": "10%",
                "Tiền thuế (VNĐ)": f"{vat_amount:.0f}",
                "Tổng thanh toán (VNĐ)": f"{total_amount:.0f}",
                "Trạng thái kiểm tra": status_label,
                "Ghi chú": "Dữ liệu mô phỏng 20 doanh nghiệp (12 tháng), không phải hóa đơn điện tử có giá trị pháp lý",
            }
            if local_idx == 0:
                first_valid_record = row

            rows.append(row)

            month_prefix = inv_date[:7]
            suffix = ""
            if "ERROR_WRONG_TAX_ID" in flags:
                suffix = "_SAI_MST"
            elif "WARNING_DUPLICATE" in flags:
                suffix = "_TRUNG"

            pdf_filename = f"{month_prefix}_HD_{stt:06d}{suffix}.pdf"
            create_invoice_pdf(row, comp_dir / pdf_filename)

            benchmark_cases.append(
                {
                    "file_path": f"ai_service/eval/invoices_1500/{comp['folder']}/{pdf_filename}",
                    "company_id": comp["company_id"],
                    "expected_company_tax_id": comp["tax_code"],
                    "expected": {
                        "supplier_tax_id": sup_tax,
                        "supplier_name": sup_name,
                        "buyer_tax_id": buyer_tax,
                        "buyer_name": buyer_name,
                        "invoice_number": inv_no,
                        "invoice_date": inv_date,
                        "subtotal": subtotal,
                        "vat_amount": vat_amount,
                        "total_amount": total_amount,
                        "suggested_account": account_code,
                        "flags": flags,
                    },
                }
            )

    fieldnames = list(rows[0].keys())
    with open(DATASET_CSV, "w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    with open(BENCHMARK_JSON, "w", encoding="utf-8") as f:
        json.dump(benchmark_cases, f, ensure_ascii=False, indent=2)

    print(f"Đã sinh {len(rows)} chứng từ cho {len(COMPANIES_20)} công ty (75/công ty, 12 tháng).")
    print(f"CSV: {DATASET_CSV}")
    print(f"Benchmark JSON: {BENCHMARK_JSON}")
    print(f"Thư mục PDF: {INVOICES_DIR}")


if __name__ == "__main__":
    main()
