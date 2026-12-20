"""Bộ phát hiện bất thường cho quá trình bóc tách hóa đơn.

Cung cấp cơ chế kiểm tra trùng lặp hóa đơn gọn nhẹ trên bộ nhớ RAM thông qua
tập ``_seen_invoices`` lưu khóa định danh duy nhất gồm
``(supplier_tax_id, invoice_number, invoice_date)``.

Trả về danh sách cờ cảnh báo (hiện tại gồm ``"WARNING_DUPLICATE"``) để ghép
vào trường ``flags`` của kết quả bóc tách.
"""

from __future__ import annotations

from typing import List, Optional, Set, Tuple

# Lưu tạm danh sách định danh hóa đơn đã xử lý trong phiên chạy (chỉ lưu trên RAM), tách theo từng company_id
_seen_invoices: Set[Tuple[str, str, str, str]] = set()


def _make_key(
    supplier_tax_id: str,
    invoice_number: str,
    invoice_date: str,
    company_id: Optional[str] = None,
) -> Tuple[str, str, str, str]:
    """Tạo khóa định danh duy nhất cho hóa đơn theo từng doanh nghiệp (loại bỏ khoảng trắng thừa)."""
    return (
        (company_id or "default").strip(),
        supplier_tax_id.strip(),
        invoice_number.strip(),
        invoice_date.strip(),
    )


def detect_duplicate(
    supplier_tax_id: str,
    invoice_number: str,
    invoice_date: str,
    company_id: Optional[str] = None,
) -> List[str]:
    """Kiểm tra hóa đơn đã từng được xử lý trước đó trong cùng doanh nghiệp hay chưa.

    Cập nhật tập ``_seen_invoices`` và trả về danh sách cờ cảnh báo
    (hiện tại trả về ``["WARNING_DUPLICATE"]`` nếu phát hiện trùng lặp).
    """
    flags: List[str] = []
    key = _make_key(supplier_tax_id, invoice_number, invoice_date, company_id=company_id)
    if key in _seen_invoices:
        flags.append("WARNING_DUPLICATE")
    else:
        _seen_invoices.add(key)
    return flags


__all__ = ["detect_duplicate"]