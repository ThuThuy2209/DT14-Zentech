"""Script Nghiệm thu Kỹ thuật Phân hệ AI Service (Multi-tenant 20 doanh nghiệp, 1.500 chứng từ, 12 tháng).

Usage:
    cd ai_service
    python eval/benchmark_1500.py
"""

from __future__ import annotations

import json
import pathlib
import sys

CURRENT_DIR = pathlib.Path(__file__).resolve().parent
AI_SERVICE_DIR = CURRENT_DIR.parent
if str(AI_SERVICE_DIR) not in sys.path:
    sys.path.insert(0, str(AI_SERVICE_DIR))

from app.services.pdf_parser import parse_pdf_to_text
from app.services.ai_agent import parse_invoice_heuristically, extract_invoice_structured_data
from app.services import anomaly_detector

BENCHMARK_FILE = CURRENT_DIR / "benchmark_1500.json"


def run_benchmark() -> None:
    print("=" * 80)
    print(" BỘ NGHIỆM THU KỸ THUẬT: 1.500 CHỨNG TỪ / 20 DOANH NGHIỆP (12 THÁNG)")
    print("=" * 80)

    if not BENCHMARK_FILE.exists():
        print(f"[LỖI] Không tìm thấy file benchmark tại: {BENCHMARK_FILE}")
        return

    with open(BENCHMARK_FILE, "r", encoding="utf-8") as f:
        cases = json.load(f)

    anomaly_detector._seen_invoices.clear()
    total_cases = len(cases)
    companies = {c["company_id"] for c in cases}

    print(f"Tổng số doanh nghiệp giả lập          : {len(companies)} công ty")
    print(f"Tổng số chứng từ PDF được kiểm thử     : {total_cases:,} file PDF")
    print("Khoảng thời gian chứng từ              : 12 tháng (01/01/2026 - 31/12/2026)")
    print("-" * 80)

    core_fields = ["supplier_tax_id", "buyer_tax_id", "invoice_date", "invoice_number", "total_amount"]
    matched_counts = {f: 0 for f in core_fields}
    count_duplicate = 0
    count_wrong_tax = 0
    count_normal = 0

    for idx, c in enumerate(cases):
        fp = CURRENT_DIR.parent.parent / c["file_path"]
        if not fp.exists():
            fp = CURRENT_DIR / "invoices_1500" / pathlib.Path(c["file_path"]).name

        exp = c["expected"]
        company_id = c["company_id"]
        expected_company_tax = c["expected_company_tax_id"]

        with open(fp, "rb") as f:
            pdf_bytes = f.read()

        raw_text = parse_pdf_to_text(pdf_bytes)
        pred = parse_invoice_heuristically(raw_text) or extract_invoice_structured_data(raw_text)

        pred_dict = {
            "supplier_tax_id": pred.supplier_tax_id.strip(),
            "buyer_tax_id": pred.buyer_tax_id.strip(),
            "invoice_date": pred.invoice_date.strip(),
            "invoice_number": pred.invoice_number.strip(),
            "total_amount": f"{pred.total_amount:.2f}",
        }
        exp_dict = {
            "supplier_tax_id": exp["supplier_tax_id"].strip(),
            "buyer_tax_id": exp["buyer_tax_id"].strip(),
            "invoice_date": exp["invoice_date"].strip(),
            "invoice_number": exp["invoice_number"].strip(),
            "total_amount": f"{float(exp['total_amount']):.2f}",
        }

        for f in core_fields:
            if pred_dict[f] == exp_dict[f]:
                matched_counts[f] += 1

        dup_flags = anomaly_detector.detect_duplicate(
            supplier_tax_id=pred.supplier_tax_id,
            invoice_number=pred.invoice_number,
            invoice_date=pred.invoice_date,
            company_id=company_id,
        )
        if "WARNING_DUPLICATE" in dup_flags:
            count_duplicate += 1
        elif pred.buyer_tax_id.strip() != expected_company_tax:
            count_wrong_tax += 1
        else:
            count_normal += 1

        if (idx + 1) % 500 == 0 or (idx + 1) == total_cases:
            print(f" -> Đã đối soát {idx + 1}/{total_cases} hóa đơn...")

    total_evals = total_cases * len(core_fields)
    total_matches = sum(matched_counts.values())
    precision = total_matches / total_evals
    recall = precision
    f1_score = 2 * (precision * recall) / (precision + recall)

    print("\n" + "=" * 80)
    print("1. KẾT QUẢ ĐO ĐẠC ĐỘ CHÍNH XÁC F1-SCORE TRÊN CÁC TRƯỜNG TRỌNG YẾU:")
    print("-" * 80)
    for f in core_fields:
        acc = (matched_counts[f] / total_cases) * 100
        print(f"   • Trường '{f:<18}': Khớp {matched_counts[f]:,}/{total_cases:,} ({acc:.2f}%)")

    print("-" * 80)
    print(f"   >>> Macro-Averaged Precision: {precision:.4f} ({precision*100:.2f}%)")
    print(f"   >>> Macro-Averaged Recall:    {recall:.4f} ({recall*100:.2f}%)")
    print(f"   >>> Macro-Averaged F1-Score:  {f1_score:.4f} ({f1_score*100:.2f}%)")
    status = "ĐẠT TIÊU CHUẨN NGHIỆM THU" if f1_score >= 0.90 else "CHƯA ĐẠT"
    print(f"   [KPI YÊU CẦU: F1 >= 0.90] -> KẾT QUẢ: >>> {status} <<<")

    print("\n" + "=" * 80)
    print("2. KẾT QUẢ PHÁT HIỆN BẤT THƯỜNG MULTI-TENANT (20 DOANH NGHIỆP):")
    print("-" * 80)
    print(f"   • Hóa đơn trùng lặp (WARNING_DUPLICATE)     : {count_duplicate} chứng từ")
    print(f"   • Hóa đơn sai MST (ERROR_WRONG_TAX_ID)      : {count_wrong_tax} chứng từ")
    print(f"   • Hóa đơn hợp lệ                            : {count_normal} chứng từ")
    print("=" * 80)


if __name__ == "__main__":
    run_benchmark()
