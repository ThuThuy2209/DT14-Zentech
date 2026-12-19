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


def create_invoice_pdf(data: dict, out_path: pathlib.Path) -> None:
    """Tạo file PDF hóa đơn chuẩn 1.4 thuần Python, tương thích 100% với pdfplumber."""
    inv_no = data["Số hóa đơn"]
    ky_hieu = data["Ký hiệu hóa đơn"]
    inv_date = data["Ngày lập"]
    seller_name = to_ascii(data["Tên bên bán"])
    seller_tax = data["MST bên bán (giả lập)"]
    seller_addr = to_ascii(data["Địa chỉ bên bán (giả lập)"])
    buyer_name = to_ascii(data["Tên bên mua"])
    buyer_tax = data["MST bên mua"]
    buyer_addr = to_ascii(data["Địa chỉ bên mua"])

    item_name = to_ascii(data["Tên hàng hóa/dịch vụ"])
    dvt = to_ascii(data["ĐVT"])
    sl = data["Số lượng"]
    don_gia = float(data["Đơn giá (VNĐ)"])
    subtotal = float(data["Tiền trước thuế (VNĐ)"])
    thue_suat = data["Thuế suất mô phỏng"]
    vat = float(data["Tiền thuế (VNĐ)"])
    total = float(data["Tổng thanh toán (VNĐ)"])

    lines = [
        "HOA DON GIA TRI GIA TANG",
        "(HOA DON MUA VAO - DU LIEU MO PHONG)",
        f"Mau so: 01GTKT Ky hieu: {ky_hieu} So hoa don: {inv_no} Ngay: {inv_date}",
        "-" * 85,
        f"DON VI BAN HANG (NGUOI BAN): {seller_name}",
        f"Ma so thue ben ban: {seller_tax}",
        f"Dia chi: {seller_addr}",
        "-" * 85,
        f"DON VI MUA HANG (NGUOI MUA): {buyer_name}",
        f"Ma so thue ben mua: {buyer_tax}",
        f"Dia chi: {buyer_addr}",
        "-" * 85,
        "STT | TEN HANG HOA, DICH VU | DVT | SL | DON GIA | THANH TIEN",
        f"1 | {item_name} | {dvt} | {sl} | {don_gia:,.0f} | {subtotal:,.0f} VND",
        "-" * 85,
        f"Cong tien hang (chua thue): {subtotal:,.0f} VND",
        f"Tien thue GTGT ({thue_suat}): {vat:,.0f} VND",
        f"TONG CONG TIEN THANH TOAN: {total:,.0f} VND",
        "Han thanh toan: 30 ngay ke tu ngay lap hoa don",
        "NGUOI MUA HANG               NGUOI BAN HANG",
        "(Ky, ghi ro ho ten)          (Ky, ghi ro ho ten)",
    ]

    stream_content = "BT\n/F1 9 Tf\n40 800 Td\n15 TL\n"
    for line in lines:
        clean = line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        stream_content += f"({clean}) '\n"
    stream_content += "ET"
    stream_bytes = stream_content.encode("latin1", errors="replace")

    pdf = bytearray()
    pdf.extend(b"%PDF-1.4\n")
    offsets = []

    def add_obj(obj_str: str) -> None:
        offsets.append(len(pdf))
        pdf.extend(obj_str.encode("latin1"))

    add_obj("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n")
    add_obj("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n")
    add_obj(
        "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n"
    )
    add_obj(f"4 0 obj\n<< /Length {len(stream_bytes)} >>\nstream\n")
    pdf.extend(stream_bytes)
    pdf.extend(b"\nendstream\nendobj\n")
    add_obj("5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n")

    xref_offset = len(pdf)
    pdf.extend(f"xref\n0 {len(offsets)+1}\n0000000000 65535 f \n".encode("latin1"))
    for off in offsets:
        pdf.extend(f"{off:010d} 00000 n \n".encode("latin1"))

    pdf.extend(
        f"trailer\n<< /Size {len(offsets)+1} /Root 1 0 R >>\nstartxref\n{xref_offset}\n%%EOF\n".encode("latin1")
    )

    with open(out_path, "wb") as f:
        f.write(pdf)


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
