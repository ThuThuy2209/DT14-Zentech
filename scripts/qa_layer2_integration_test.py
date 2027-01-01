#!/usr/bin/env python3
r"""
Script kiểm thử tích hợp Tầng 2 v2 (API Contract, Multi-Tenant Security, RBAC, CRUD, Negative & Cross-Service)
Dự án DT14 - OPC SmartOffice (SV06 - Trà: QA / DevOps / Security)

Cách chạy (sau khi bật Local Docker hoặc Dev Mode):
  D:\DT_14\DT14-Zentech\ai_service\.venv\Scripts\python.exe scripts\qa_layer2_integration_test.py

Tùy chọn:
  --base-url http://localhost:8080/api/v1
  --ai-url http://localhost:5000
  --skip-rate-limit   (bỏ qua bài test brute-force 429 nếu chạy nhiều lần liên tiếp trong 15 phút)
"""

from __future__ import annotations

import argparse
import io
import json
import sys
import time
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

import httpx


# Đảm bảo xuất UTF-8 sạch trên terminal Windows PowerShell
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")


@dataclass
class TestRecord:
    code: str
    group: str
    title: str
    passed: bool
    duration_ms: float
    detail: str
    note: str = ""


class Layer2Runner:
    def __init__(
        self,
        base_url: str,
        ai_url: str,
        raw_logs_dir: Path,
        skip_rate_limit: bool = False,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        # Root server URL (bỏ /api/v1 để gọi /api/docs-json và /uploads/...)
        self.server_root = self.base_url[:-7] if self.base_url.endswith("/api/v1") else self.base_url
        self.ai_url = ai_url.rstrip("/")
        self.raw_logs_dir = raw_logs_dir
        self.skip_rate_limit = skip_rate_limit

        self.client = httpx.Client(timeout=30.0, follow_redirects=False)
        self.results: List[TestRecord] = []
        self.read_latencies: List[float] = []

        # Tokens & context
        self.token_t1: Optional[str] = None
        self.token_t2: Optional[str] = None
        self.token_admin: Optional[str] = None
        self.company_t1_id: Optional[int] = None
        self.company_t2_id: Optional[int] = None
        self.t1_sample_customer_id: Optional[int] = None
        self.t1_sample_purchase_id: Optional[int] = None
        self.t1_sample_sales_id: Optional[int] = None
        self.t1_sample_contract_id: Optional[int] = None
        self.t1_sample_expense_id: Optional[int] = None
        self.t1_sample_approval_id: Optional[int] = None

    def close(self) -> None:
        self.client.close()

    def auth_headers(self, token: Optional[str]) -> Dict[str, str]:
        return {"Authorization": f"Bearer {token}"} if token else {}

    def record(
        self,
        code: str,
        group: str,
        title: str,
        passed: bool,
        duration_ms: float,
        detail: str,
        note: str = "",
    ) -> None:
        rec = TestRecord(code, group, title, passed, duration_ms, detail, note)
        self.results.append(rec)
        status = "PASS" if passed else "FAIL"
        line = f"[{status}] {code} | {title} | {duration_ms:.1f}ms | {detail}"
        if note:
            line += f" | {note}"
        print(line)

    def req(
        self,
        method: str,
        path: str,
        *,
        token: Optional[str] = None,
        absolute_url: Optional[str] = None,
        **kwargs: Any,
    ) -> Tuple[httpx.Response, float]:
        url = absolute_url if absolute_url else f"{self.base_url}{path}"
        headers = dict(kwargs.pop("headers", {}) or {})
        if token:
            headers["Authorization"] = f"Bearer {token}"
        t0 = time.perf_counter()
        res = self.client.request(method, url, headers=headers, **kwargs)
        ms = (time.perf_counter() - t0) * 1000.0
        return res, ms

    @staticmethod
    def safe_json(res: httpx.Response) -> Any:
        try:
            return res.json()
        except Exception:
            return None

    @staticmethod
    def extract_data(res: httpx.Response) -> Any:
        body = Layer2Runner.safe_json(res)
        if isinstance(body, dict) and "data" in body:
            return body["data"]
        return body

    # =========================================================================
    # NHÓM 1: BẢO MẬT, XÁC THỰC & RANH GIỚI API (INT-SEC)
    # =========================================================================
    def run_group_security(self) -> None:
        print("\n=== NHÓM 1: BẢO MẬT, XÁC THỰC & RANH GIỚI API (INT-SEC) ===")

        # INT-SEC-01: Health checks (Backend + AI Service)
        r_be, ms_be = self.req("GET", "")
        ai_ok, ai_detail, ms_ai = False, "", 0.0
        try:
            r_ai, ms_ai = self.req("GET", "", absolute_url=f"{self.ai_url}/health")
            ai_ok = r_ai.status_code == 200
            ai_detail = f"AI={r_ai.status_code}"
        except Exception as exc:
            ai_detail = f"AI_ERR={type(exc).__name__}"
        self.record(
            "INT-SEC-01",
            "INT-SEC",
            "Health check Backend GET /api/v1 & AI GET /health",
            r_be.status_code == 200 and ai_ok,
            ms_be + ms_ai,
            f"BE={r_be.status_code} ({r_be.text.strip()[:30]}), {ai_detail}",
        )

        # INT-SEC-02: Swagger OpenAPI Spec
        r_doc, ms_doc = self.req("GET", "", absolute_url=f"{self.server_root}/api/docs-json")
        spec = self.safe_json(r_doc)
        paths = spec.get("paths", {}) if isinstance(spec, dict) else {}
        endpoints_lines: List[str] = []
        tags_set = set()
        for p, methods in sorted(paths.items()):
            if not isinstance(methods, dict):
                continue
            for m, meta in methods.items():
                if m.lower() in {"get", "post", "put", "patch", "delete"}:
                    t_list = meta.get("tags", []) if isinstance(meta, dict) else []
                    tags_set.update(t_list)
                    endpoints_lines.append(f"{m.upper():6s} {p}  [{', '.join(t_list)}]")
        if endpoints_lines:
            self.raw_logs_dir.mkdir(parents=True, exist_ok=True)
            (self.raw_logs_dir / "openapi_local_endpoints.txt").write_text(
                "\n".join(endpoints_lines) + "\n", encoding="utf-8"
            )
        self.record(
            "INT-SEC-02",
            "INT-SEC",
            "Swagger OpenAPI Spec GET /api/docs-json",
            r_doc.status_code == 200 and len(endpoints_lines) >= 120,
            ms_doc,
            f"HTTP {r_doc.status_code}, {len(endpoints_lines)} endpoints / {len(paths)} paths / {len(tags_set)} tags",
        )

        # INT-SEC-03: Global JwtAuthGuard blocks unauthenticated APIs
        protected_paths = [
            "/customers",
            "/purchase-invoices",
            "/sales-invoices",
            "/approvals",
            "/activity-logs",
            "/admin/companies",
        ]
        statuses = {}
        total_ms = 0.0
        for p in protected_paths:
            r, ms = self.req("GET", p)
            statuses[p] = r.status_code
            total_ms += ms
        self.record(
            "INT-SEC-03",
            "INT-SEC",
            "Global JwtAuthGuard chặn 6 API tài chính & quản trị khi không có JWT",
            all(s == 401 for s in statuses.values()),
            total_ms,
            str(statuses),
        )

        # INT-SEC-04: Invalid JWT rejected with 401
        r_bad_jwt, ms_bad_jwt = self.req("GET", "/customers", token="eyJhbGciOiJIUzI1NiJ9.invalid.sig")
        self.record(
            "INT-SEC-04",
            "INT-SEC",
            "JWT giả mạo / sai chữ ký bị từ chối 401",
            r_bad_jwt.status_code == 401,
            ms_bad_jwt,
            f"HTTP {r_bad_jwt.status_code}",
        )

        # INT-SEC-05: OWASP HTTP Security Headers & hide X-Powered-By (Retest BUG-INT-01)
        r_hdr, ms_hdr = self.req("GET", "")
        h = {k.lower(): v for k, v in r_hdr.headers.items()}
        x_powered = h.get("x-powered-by")
        nosniff = h.get("x-content-type-options", "").lower() == "nosniff"
        xfo = h.get("x-frame-options", "").upper()
        ref_pol = h.get("referrer-policy")
        cache_ctrl = h.get("cache-control", "").lower()
        hdr_ok = (x_powered is None) and nosniff and (xfo == "DENY") and bool(ref_pol) and ("no-store" in cache_ctrl)
        self.record(
            "INT-SEC-05",
            "INT-SEC",
            "OWASP HTTP Security Headers & ẩn X-Powered-By (Tái kiểm BUG-INT-01)",
            hdr_ok,
            ms_hdr,
            f"x-powered-by={x_powered}, nosniff={nosniff}, xfo={xfo}, referrer={ref_pol}, cache-control={cache_ctrl}",
            "BUG-INT-01 CLOSED" if hdr_ok else "BUG-INT-01 STILL OPEN",
        )

        # INT-SEC-06: Direct /uploads/ static path blocked without JWT
        r_up, ms_up = self.req("GET", "", absolute_url=f"{self.server_root}/uploads/mock_invoices/HD_000001.pdf")
        self.record(
            "INT-SEC-06",
            "INT-SEC",
            "Chặn truy cập thẳng thư mục tĩnh /uploads/ không có JWT (BR-51)",
            r_up.status_code in {401, 403, 404},
            ms_up,
            f"HTTP {r_up.status_code} (bytes={len(r_up.content)})",
        )

        # INT-SEC-07: Wrong password returns 401
        r_wrong, ms_wrong = self.req(
            "POST",
            "/auth/login",
            json={"taxCode": "0319002001", "password": "WrongPassword!999"},
        )
        self.record(
            "INT-SEC-07",
            "INT-SEC",
            "Đăng nhập sai mật khẩu bị từ chối 401",
            r_wrong.status_code == 401,
            ms_wrong,
            f"HTTP {r_wrong.status_code}",
        )

        # INT-SEC-08: Valid login for Tenant 1, Tenant 2, and Super Admin
        r_t1, ms_t1 = self.req("POST", "/auth/login", json={"taxCode": "0319002001", "password": "Minh@2026"})
        r_t2, ms_t2 = self.req("POST", "/auth/login", json={"taxCode": "0319002002", "password": "Lan@2026"})
        r_ad, ms_ad = self.req("POST", "/admin/auth/login", json={"username": "admin", "password": "Admin@123"})

        d_t1 = self.extract_data(r_t1) or {}
        d_t2 = self.extract_data(r_t2) or {}
        d_ad = self.extract_data(r_ad) or {}

        self.token_t1 = d_t1.get("accessToken") or d_t1.get("access_token")
        self.token_t2 = d_t2.get("accessToken") or d_t2.get("access_token")
        self.token_admin = d_ad.get("accessToken") or d_ad.get("access_token")
        self.company_t1_id = (d_t1.get("company") or {}).get("id") or (d_t1.get("user") or {}).get("companyId")
        self.company_t2_id = (d_t2.get("company") or {}).get("id") or (d_t2.get("user") or {}).get("companyId")

        login_ok = all([r_t1.status_code == 200, r_t2.status_code == 200, r_ad.status_code == 200, self.token_t1, self.token_t2, self.token_admin])
        self.record(
            "INT-SEC-08",
            "INT-SEC",
            "Đăng nhập thành công 3 vai trò (Tenant 1 Minh, Tenant 2 Lan, Super Admin)",
            login_ok,
            ms_t1 + ms_t2 + ms_ad,
            f"T1={r_t1.status_code}(companyId={self.company_t1_id}), T2={r_t2.status_code}(companyId={self.company_t2_id}), Admin={r_ad.status_code}",
        )

        # INT-SEC-09: Brute-force LoginRateLimitGuard -> 429
        if self.skip_rate_limit:
            self.record(
                "INT-SEC-09",
                "INT-SEC",
                "LoginRateLimitGuard chặn Brute-force bằng HTTP 429 (Bỏ qua theo cờ --skip-rate-limit)",
                True,
                0.0,
                "SKIPPED",
            )
        else:
            probe_user = f"qa_bf_{int(time.time())}"
            codes: List[int] = []
            bf_ms = 0.0
            for _ in range(12):
                r_bf, ms_bf = self.req(
                    "POST",
                    "/auth/login",
                    json={"usernameOrEmail": probe_user, "password": "BadPassword!123"},
                )
                codes.append(r_bf.status_code)
                bf_ms += ms_bf
                if r_bf.status_code == 429:
                    break
            self.record(
                "INT-SEC-09",
                "INT-SEC",
                "LoginRateLimitGuard chặn Brute-force vượt ngưỡng bằng HTTP 429",
                429 in codes,
                bf_ms,
                f"attempts={len(codes)}, statuses={codes}",
            )

    # =========================================================================
    # NHÓM 2: CÔ LẬP MULTI-TENANT & PHÂN QUYỀN RBAC (INT-MT)
    # =========================================================================
    def run_group_multitenant(self) -> None:
        print("\n=== NHÓM 2: CÔ LẬP MULTI-TENANT & PHÂN QUYỀN RBAC (INT-MT) ===")
        if not (self.token_t1 and self.token_t2 and self.token_admin):
            print("[WARN] Thiếu token đăng nhập, bỏ qua nhóm INT-MT.")
            return

        # INT-MT-01: COMPANY_ADMIN bị chặn truy cập /admin/* (403)
        r1, m1 = self.req("GET", "/admin/companies", token=self.token_t1)
        r2, m2 = self.req("GET", "/admin/overview", token=self.token_t1)
        self.record(
            "INT-MT-01",
            "INT-MT",
            "RBAC (BR-43/AC-59): COMPANY_ADMIN gọi /admin/* bị chặn 403 Forbidden",
            r1.status_code == 403 and r2.status_code == 403,
            m1 + m2,
            f"/admin/companies={r1.status_code}, /admin/overview={r2.status_code}",
        )

        # INT-MT-02: SUPER_ADMIN xem đủ >=20 công ty và bị chặn khỏi API nghiệp vụ doanh nghiệp
        r_comp, m_comp = self.req("GET", "/admin/companies?limit=50", token=self.token_admin)
        r_ov, m_ov = self.req("GET", "/admin/overview", token=self.token_admin)
        r_blk1, m_b1 = self.req("GET", "/customers", token=self.token_admin)
        r_blk2, m_b2 = self.req("GET", "/sales-invoices", token=self.token_admin)
        r_blk3, m_b3 = self.req("GET", "/approvals", token=self.token_admin)

        comp_data = self.extract_data(r_comp)
        if isinstance(comp_data, dict):
            total_companies = comp_data.get("total") or len(comp_data.get("items", []))
        elif isinstance(comp_data, list):
            total_companies = len(comp_data)
        else:
            total_companies = 0

        mt02_ok = (
            r_comp.status_code == 200
            and r_ov.status_code == 200
            and total_companies >= 20
            and r_blk1.status_code == 403
            and r_blk2.status_code == 403
            and r_blk3.status_code == 403
        )
        self.record(
            "INT-MT-02",
            "INT-MT",
            "RBAC (BR-43/AC-59): SUPER_ADMIN xem >=20 DN và bị chặn 403 khỏi API nghiệp vụ",
            mt02_ok,
            m_comp + m_ov + m_b1 + m_b2 + m_b3,
            f"companies={total_companies}(HTTP {r_comp.status_code}), overview={r_ov.status_code}, blocked=/customers:{r_blk1.status_code},/sales-invoices:{r_blk2.status_code},/approvals:{r_blk3.status_code}",
        )

        # INT-MT-03: Chống IDOR Khách hàng & Dịch vụ (Tenant 1 tạo -> Tenant 2 không thể GET/PATCH/DELETE)
        ts = int(time.time()) % 100000
        mst_tmp = f"03999{ts:05d}"
        rc_c, mc_c = self.req(
            "POST",
            "/customers",
            token=self.token_t1,
            json={"customerName": f"Cong Ty IDOR Test {ts}", "taxCode": mst_tmp},
        )
        rs_c, ms_c = self.req(
            "POST",
            "/services",
            token=self.token_t1,
            json={"serviceName": f"Dich Vu IDOR Test {ts}", "unitPrice": 1500000},
        )
        cid = (self.extract_data(rc_c) or {}).get("id")
        sid = (self.extract_data(rs_c) or {}).get("id")

        idor_codes: Dict[str, int] = {}
        idor_ms = mc_c + ms_c
        try:
            if cid:
                for m_name, meth, payload in [
                    ("cust_get", "GET", None),
                    ("cust_patch", "PATCH", {"customerName": "Bi Sua Cheo Tenant"}),
                    ("cust_del", "DELETE", None),
                ]:
                    r, ms = self.req(meth, f"/customers/{cid}", token=self.token_t2, json=payload)
                    idor_codes[m_name] = r.status_code
                    idor_ms += ms
            if sid:
                for m_name, meth, payload in [
                    ("svc_get", "GET", None),
                    ("svc_patch", "PATCH", {"serviceName": "Bi Sua Cheo Tenant"}),
                    ("svc_del", "DELETE", None),
                ]:
                    r, ms = self.req(meth, f"/services/{sid}", token=self.token_t2, json=payload)
                    idor_codes[m_name] = r.status_code
                    idor_ms += ms
        finally:
            if cid:
                self.req("DELETE", f"/customers/{cid}", token=self.token_t1)
            if sid:
                self.req("DELETE", f"/services/{sid}", token=self.token_t1)

        mt03_ok = bool(cid and sid) and all(code in {403, 404} for code in idor_codes.values())
        self.record(
            "INT-MT-03",
            "INT-MT",
            "Chống IDOR (BR-42/AC-58): Tenant 2 bị chặn 403/404 khi đọc/sửa/xóa KH & DV của Tenant 1",
            mt03_ok,
            idor_ms,
            f"cid={cid}, sid={sid}, T2_results={idor_codes}",
        )

        # INT-MT-04: Chống IDOR Tài liệu & Download chứng từ
        pdf_bytes = b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"
        r_up, m_up = self.req(
            "POST",
            "/documents/upload",
            token=self.token_t1,
            files={"file": (f"idor_test_{ts}.pdf", pdf_bytes, "application/pdf")},
            data={"documentType": "OTHER"},
        )
        doc_id = (self.extract_data(r_up) or {}).get("id")
        doc_idor: Dict[str, int] = {}
        doc_ms = m_up
        try:
            if doc_id:
                for name, meth, p in [
                    ("get", "GET", f"/documents/{doc_id}"),
                    ("download", "GET", f"/documents/{doc_id}/download"),
                    ("delete", "DELETE", f"/documents/{doc_id}"),
                ]:
                    r, ms = self.req(meth, p, token=self.token_t2)
                    doc_idor[name] = r.status_code
                    doc_ms += ms
        finally:
            if doc_id:
                self.req("DELETE", f"/documents/{doc_id}", token=self.token_t1)

        mt04_ok = bool(doc_id) and all(code in {403, 404} for code in doc_idor.values())
        self.record(
            "INT-MT-04",
            "INT-MT",
            "Chống IDOR Tài liệu (BR-42/AC-58): Tenant 2 không thể xem/tải/xóa file của Tenant 1",
            mt04_ok,
            doc_ms,
            f"docId={doc_id}, T2_results={doc_idor}",
        )

        # INT-MT-05: Chống IDOR dữ liệu seed có sẵn (HĐ mua, HĐ bán, Hợp đồng, Chi phí, Phê duyệt)
        sample_checks = [
            ("purchase_invoice", "/purchase-invoices"),
            ("sales_invoice", "/sales-invoices"),
            ("contract", "/contracts"),
            ("expense", "/expenses"),
            ("approval", "/approvals"),
        ]
        cross_results: Dict[str, Any] = {}
        cross_ms = 0.0
        for label, ep in sample_checks:
            r_list, ms_l = self.req("GET", ep, token=self.token_t1)
            cross_ms += ms_l
            data = self.extract_data(r_list)
            items = data.get("items", []) if isinstance(data, dict) else (data if isinstance(data, list) else [])
            if items and isinstance(items[0], dict) and items[0].get("id"):
                item_id = items[0]["id"]
                if label == "purchase_invoice":
                    self.t1_sample_purchase_id = item_id
                elif label == "sales_invoice":
                    self.t1_sample_sales_id = item_id
                elif label == "contract":
                    self.t1_sample_contract_id = item_id
                elif label == "expense":
                    self.t1_sample_expense_id = item_id
                elif label == "approval":
                    self.t1_sample_approval_id = item_id
                r_x, ms_x = self.req("GET", f"{ep}/{item_id}", token=self.token_t2)
                cross_ms += ms_x
                cross_results[f"{label}#{item_id}"] = r_x.status_code
        mt05_ok = len(cross_results) > 0 and all(code in {403, 404} for code in cross_results.values())
        self.record(
            "INT-MT-05",
            "INT-MT",
            "Chống IDOR chứng từ seed (HĐ mua/bán, Hợp đồng, Chi phí, Phê duyệt) giữa Tenant 1 & 2",
            mt05_ok,
            cross_ms,
            str(cross_results),
        )

        # INT-MT-06: Cô lập danh sách & Activity Logs giữa 2 Tenant
        r_log1, m_l1 = self.req("GET", "/activity-logs?limit=20", token=self.token_t1)
        r_log2, m_l2 = self.req("GET", "/activity-logs?limit=20", token=self.token_t2)
        items_l2 = (self.extract_data(r_log2) or {}).get("items", [])
        leaked_logs = [
            it.get("id")
            for it in items_l2
            if isinstance(it, dict) and it.get("companyId") not in (None, self.company_t2_id)
        ]
        self.record(
            "INT-MT-06",
            "INT-MT",
            "Cô lập danh sách Activity Logs theo companyId (Tenant 2 không thấy log của Tenant 1)",
            r_log1.status_code == 200 and r_log2.status_code == 200 and len(leaked_logs) == 0,
            m_l1 + m_l2,
            f"T2_logs={len(items_l2)}, leaked_from_other_tenant={len(leaked_logs)}",
        )

        # INT-MT-07: Unique scope theo company_id (BR-45): trùng trong cùng công ty -> 409, khác công ty -> 201
        shared_mst = f"03888{ts:05d}"
        shared_svc = f"Dich Vu Chung Scope {ts}"
        c1_id = c2_id = s1_id = s2_id = None
        mt07_ms = 0.0
        try:
            r_c1, m = self.req("POST", "/customers", token=self.token_t1, json={"customerName": "KH Scope T1", "taxCode": shared_mst})
            mt07_ms += m
            c1_id = (self.extract_data(r_c1) or {}).get("id")

            r_c1_dup, m = self.req("POST", "/customers", token=self.token_t1, json={"customerName": "KH Scope T1 Dup", "taxCode": shared_mst})
            mt07_ms += m

            r_c2, m = self.req("POST", "/customers", token=self.token_t2, json={"customerName": "KH Scope T2", "taxCode": shared_mst})
            mt07_ms += m
            c2_id = (self.extract_data(r_c2) or {}).get("id")

            r_s1, m = self.req("POST", "/services", token=self.token_t1, json={"serviceName": shared_svc, "unitPrice": 1000000})
            mt07_ms += m
            s1_id = (self.extract_data(r_s1) or {}).get("id")

            r_s2, m = self.req("POST", "/services", token=self.token_t2, json={"serviceName": shared_svc, "unitPrice": 2000000})
            mt07_ms += m
            s2_id = (self.extract_data(r_s2) or {}).get("id")

            mt07_ok = (
                r_c1.status_code == 201
                and r_c1_dup.status_code == 409
                and r_c2.status_code == 201
                and r_s1.status_code == 201
                and r_s2.status_code == 201
            )
            detail_mt07 = f"cust(T1={r_c1.status_code}, T1_dup={r_c1_dup.status_code}, T2={r_c2.status_code}), svc(T1={r_s1.status_code}, T2={r_s2.status_code})"
        finally:
            if c1_id:
                self.req("DELETE", f"/customers/{c1_id}", token=self.token_t1)
            if c2_id:
                self.req("DELETE", f"/customers/{c2_id}", token=self.token_t2)
            if s1_id:
                self.req("DELETE", f"/services/{s1_id}", token=self.token_t1)
            if s2_id:
                self.req("DELETE", f"/services/{s2_id}", token=self.token_t2)

        self.record(
            "INT-MT-07",
            "INT-MT",
            "Unique Scope (BR-45): trùng MST/tên DV cùng tenant -> 409, khác tenant -> 201",
            mt07_ok,
            mt07_ms,
            detail_mt07,
        )

        # INT-MT-08: Chống giả mạo companyId trong body (BR-42)
        r_spoof, m_sp = self.req(
            "POST",
            "/customers",
            token=self.token_t2,
            json={
                "customerName": f"KH Spoof Tenant {ts}",
                "taxCode": f"03777{ts:05d}",
                "companyId": self.company_t1_id or 1,
            },
        )
        sp_data = self.extract_data(r_spoof) or {}
        sp_id = sp_data.get("id")
        try:
            # Nếu ValidationPipe bật forbidNonWhitelisted -> 400 (tốt); nếu strip -> 201 nhưng phải gán đúng company_t2_id
            if r_spoof.status_code == 400:
                sp_ok = True
                sp_detail = "HTTP 400 (ValidationPipe chặn trường companyId lạ)"
            else:
                sp_ok = r_spoof.status_code == 201 and sp_data.get("companyId") == self.company_t2_id
                sp_detail = f"HTTP {r_spoof.status_code}, assigned companyId={sp_data.get('companyId')} (expected T2={self.company_t2_id})"
        finally:
            if sp_id:
                self.req("DELETE", f"/customers/{sp_id}", token=self.token_t2)

        self.record(
            "INT-MT-08",
            "INT-MT",
            "Chống giả mạo companyId từ client body (BR-42: chỉ tin companyId từ JWT)",
            sp_ok,
            m_sp,
            sp_detail,
        )

    # =========================================================================
    # NHÓM 3: HỢP ĐỒNG ĐỌC 25 PHÂN HỆ & HIỆU NĂNG NFR-PER-01 (INT-MOD)
    # =========================================================================
    def run_group_modules(self) -> None:
        print("\n=== NHÓM 3: HỢP ĐỒNG ĐỌC 25 PHÂN HỆ & HIỆU NĂNG (INT-MOD) ===")
        if not self.token_t1:
            return

        tenant_read_endpoints = [
            "/auth/me",
            "/auth/company",
            "/auth/system-config",
            "/customers",
            "/services",
            "/quotes",
            "/quotes/services",
            "/contracts",
            "/contracts/templates",
            "/acceptances",
            "/purchase-invoices",
            "/sales-invoices",
            "/receivables",
            "/receivables/summary",
            "/expenses",
            "/expenses/statistics",
            "/bank-accounts",
            "/bank-statements",
            "/bank-transactions",
            "/bank-reconciliations",
            "/legal-obligations",
            "/legal-obligations/types",
            "/legal-obligations/periods",
            "/approvals",
            "/approvals/email-logs",
            "/tax-declarations",
            "/dashboard-reports/overview",
            "/dashboard-reports/invoices",
            "/dashboard-reports/receivables",
            "/dashboard-reports/contracts",
            "/dashboard-reports/legal-obligations",
            "/documents",
            "/emails/accounts",
            "/emails/messages",
            "/ai-assistant/interactions",
            "/notifications",
            "/activity-logs",
        ]

        idx = 1
        for ep in tenant_read_endpoints:
            r, ms = self.req("GET", ep, token=self.token_t1)
            self.read_latencies.append(ms)
            body = self.safe_json(r)
            data = self.extract_data(r)
            if ep == "/customers" and isinstance(data, dict) and data.get("items"):
                self.t1_sample_customer_id = data["items"][0].get("id")
            if isinstance(data, dict) and "items" in data:
                summary = f"items={len(data['items'])}, total={data.get('total')}"
            elif isinstance(data, list):
                summary = f"list_len={len(data)}"
            elif isinstance(data, dict):
                summary = f"keys={list(data.keys())[:6]}"
            else:
                summary = type(data).__name__

            ok = r.status_code == 200 and isinstance(body, dict) and body.get("success") is True and ms <= 3000.0
            self.record(
                f"INT-MOD-{idx:02d}",
                "INT-MOD",
                f"GET /api/v1{ep}",
                ok,
                ms,
                f"HTTP {r.status_code} ({summary})",
                "" if ms <= 3000.0 else "SLOW > 3000ms (NFR-PER-01)",
            )
            idx += 1

        # Thêm 2 endpoint đọc của Super Admin
        if self.token_admin:
            for ep in ["/admin/companies", "/admin/overview"]:
                r, ms = self.req("GET", ep, token=self.token_admin)
                self.read_latencies.append(ms)
                body = self.safe_json(r)
                ok = r.status_code == 200 and isinstance(body, dict) and body.get("success") is True and ms <= 3000.0
                self.record(
                    f"INT-MOD-{idx:02d}",
                    "INT-MOD",
                    f"GET /api/v1{ep} (Super Admin)",
                    ok,
                    ms,
                    f"HTTP {r.status_code}",
                )
                idx += 1

    # =========================================================================
    # NHÓM 4: VÒNG ĐỜI CRUD, FILE, THUẾ 01/GTGT & XUẤT EXCEL (INT-CRUD)
    # =========================================================================
    def run_group_crud(self) -> None:
        print("\n=== NHÓM 4: VÒNG ĐỜI CRUD, FILE, THUẾ & BÁO CÁO (INT-CRUD) ===")
        if not self.token_t1:
            return
        ts = int(time.time()) % 100000

        # INT-CRUD-01: Customers Lifecycle
        mst = f"03666{ts:05d}"
        ms_tot = 0.0
        cid = None
        deleted_ok = False
        try:
            r1, m = self.req("POST", "/customers", token=self.token_t1, json={"customerName": f"Cong Ty CRUD {ts}", "taxCode": mst, "email": f"qa{ts}@example.com"})
            ms_tot += m
            cid = (self.extract_data(r1) or {}).get("id")
            r2, m = self.req("POST", "/customers", token=self.token_t1, json={"customerName": f"Cong Ty CRUD Dup {ts}", "taxCode": mst})
            ms_tot += m
            r3, m = self.req("PATCH", f"/customers/{cid}", token=self.token_t1, json={"customerName": f"Cong Ty CRUD Updated {ts}"})
            ms_tot += m
            r4, m = self.req("DELETE", f"/customers/{cid}", token=self.token_t1)
            ms_tot += m
            deleted_ok = r4.status_code == 200
            r5, m = self.req("GET", f"/customers/{cid}", token=self.token_t1)
            ms_tot += m
            ok = (r1.status_code == 201 and r2.status_code == 409 and r3.status_code == 200 and r4.status_code == 200 and r5.status_code == 404)
            detail = f"create={r1.status_code}(id={cid}), dup={r2.status_code}, patch={r3.status_code}, del={r4.status_code}, afterDel={r5.status_code}"
        finally:
            if cid and not deleted_ok:
                self.req("DELETE", f"/customers/{cid}", token=self.token_t1)
        self.record("INT-CRUD-01", "INT-CRUD", "Customers lifecycle (Create -> Dup 409 -> Patch -> Delete -> 404)", ok, ms_tot, detail)

        # INT-CRUD-02: Services Lifecycle
        ms_tot = 0.0
        sid = None
        deleted_ok = False
        svc_name = f"Dich Vu CRUD {ts}"
        try:
            r1, m = self.req("POST", "/services", token=self.token_t1, json={"serviceName": svc_name, "unitPrice": 5000000})
            ms_tot += m
            sid = (self.extract_data(r1) or {}).get("id")
            r2, m = self.req("POST", "/services", token=self.token_t1, json={"serviceName": svc_name.lower(), "unitPrice": 5000000})
            ms_tot += m
            r3, m = self.req("PATCH", f"/services/{sid}/price", token=self.token_t1, json={"unitPrice": 6000000})
            ms_tot += m
            r4, m = self.req("PATCH", f"/services/{sid}/status", token=self.token_t1, json={"status": "INACTIVE"})
            ms_tot += m
            r5, m = self.req("DELETE", f"/services/{sid}", token=self.token_t1)
            ms_tot += m
            deleted_ok = r5.status_code == 200
            ok = (r1.status_code == 201 and r2.status_code == 409 and r3.status_code == 200 and r4.status_code == 200 and r5.status_code == 200)
            detail = f"create={r1.status_code}(id={sid}), dup={r2.status_code}, price={r3.status_code}, status={r4.status_code}, del={r5.status_code}"
        finally:
            if sid and not deleted_ok:
                self.req("DELETE", f"/services/{sid}", token=self.token_t1)
        self.record("INT-CRUD-02", "INT-CRUD", "Services lifecycle (Create -> Dup 409 -> Price -> Status -> Delete)", ok, ms_tot, detail)

        # INT-CRUD-03: Documents Upload -> JWT Download -> No-JWT 401 -> Delete
        pdf_bytes = b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"
        ms_tot = 0.0
        did = None
        deleted_ok = False
        try:
            r1, m = self.req(
                "POST",
                "/documents/upload",
                token=self.token_t1,
                files={"file": (f"crud_test_{ts}.pdf", pdf_bytes, "application/pdf")},
                data={"documentType": "OTHER"},
            )
            ms_tot += m
            did = (self.extract_data(r1) or {}).get("id")
            r2, m = self.req("GET", f"/documents/{did}/download", token=self.token_t1)
            ms_tot += m
            r3, m = self.req("GET", f"/documents/{did}/download")
            ms_tot += m
            r4, m = self.req("DELETE", f"/documents/{did}", token=self.token_t1)
            ms_tot += m
            deleted_ok = r4.status_code == 200
            is_pdf = r2.content.startswith(b"%PDF")
            ok = (r1.status_code == 201 and r2.status_code == 200 and is_pdf and r3.status_code == 401 and r4.status_code == 200)
            detail = f"up={r1.status_code}(id={did}), dl_jwt={r2.status_code}(pdf={is_pdf}), dl_nojwt={r3.status_code}, del={r4.status_code}"
        finally:
            if did and not deleted_ok:
                self.req("DELETE", f"/documents/{did}", token=self.token_t1)
        self.record("INT-CRUD-03", "INT-CRUD", "Documents Upload -> JWT Download (%PDF) -> No-JWT (401) -> Delete", ok, ms_tot, detail)

        # INT-CRUD-04: Tax 01/GTGT Preview Q4/2026 + Chỉ tiêu [22] (FR-137, BR-48)
        r_tax, ms_tax = self.req(
            "POST",
            "/tax-declarations/preview",
            token=self.token_t1,
            json={
                "periodType": "QUARTER",
                "periodValue": 4,
                "year": 2026,
                "item22PreviousDeduction": 1000000,
            },
        )
        tax_data = self.extract_data(r_tax) or {}
        ind = tax_data.get("indicators", {}) if isinstance(tax_data, dict) else {}
        tax_ok = r_tax.status_code in {200, 201} and ind.get("item22_previousVatDeduction") == 1000000 and "item25_deductibleInputTax" in ind
        self.record(
            "INT-CRUD-04",
            "INT-CRUD",
            "Tax 01/GTGT Preview Q4/2026 kèm chỉ tiêu [22]=1.000.000 (FR-137/BR-48)",
            tax_ok,
            ms_tax,
            f"HTTP {r_tax.status_code}, [22]={ind.get('item22_previousVatDeduction')}, [23]={ind.get('item23_inputPreTaxAmount')}, [25]={ind.get('item25_deductibleInputTax')}, [40]={ind.get('item40_taxPayable')}, [43]={ind.get('item43_taxCarriedForward')}",
        )

        # INT-CRUD-05: Dashboard Excel Export (.xlsx)
        r_xl, ms_xl = self.req("GET", "/dashboard-reports/export?reportType=OVERVIEW", token=self.token_t1)
        is_zip = r_xl.content[:2] == b"PK"
        ct = r_xl.headers.get("content-type", "")
        xl_ok = r_xl.status_code == 200 and is_zip and len(r_xl.content) > 5000
        self.record(
            "INT-CRUD-05",
            "INT-CRUD",
            "Dashboard Excel Export OVERVIEW (.xlsx binary hợp lệ)",
            xl_ok,
            ms_xl,
            f"HTTP {r_xl.status_code}, bytes={len(r_xl.content)}, magic_PK={is_zip}, ct={ct}",
        )

        # INT-CRUD-06: Kiểm tra Contract BUG-INT-03 (/approvals.createdAt) & BUG-INT-04 (/expenses/statistics)
        r_ap, m_ap = self.req("GET", "/approvals", token=self.token_t1)
        r_ex, m_ex = self.req("GET", "/expenses/statistics", token=self.token_t1)
        ap_items = (self.extract_data(r_ap) or {}).get("items", [])
        ap_has_created_at = bool(ap_items) and ("createdAt" in ap_items[0])
        ex_keys = list((self.extract_data(r_ex) or {}).keys()) if isinstance(self.extract_data(r_ex), dict) else []
        ex_has_total_amount = "totalAmount" in ex_keys
        ex_has_total_spent = "totalSpent" in ex_keys
        self.record(
            "INT-CRUD-06",
            "INT-CRUD",
            "Kiểm tra Contract FE<->BE (Tái kiểm BUG-INT-03 /approvals & BUG-INT-04 /expenses/statistics)",
            ap_has_created_at and (ex_has_total_amount or ex_has_total_spent),
            m_ap + m_ex,
            f"approvals.createdAt={ap_has_created_at}, expenses_keys={ex_keys}",
            f"BUG-INT-03={'CLOSED' if ap_has_created_at else 'OPEN'}; BUG-INT-04(FE doc totalAmount vs BE totalSpent)={'CHECK_FE' if not ex_has_total_amount else 'ALIGNED'}",
        )

    # =========================================================================
    # NHÓM 5: NEGATIVE / BOUNDARY & REGRESSION BUGS (INT-NEG)
    # =========================================================================
    def run_group_negative(self) -> None:
        print("\n=== NHÓM 5: NEGATIVE / BOUNDARY & REGRESSION BUGS (INT-NEG) ===")
        if not self.token_t1:
            return
        cid = self.t1_sample_customer_id or 1

        # INT-NEG-01: Customer invalid inputs (#46, #47)
        r, ms = self.req(
            "POST",
            "/customers",
            token=self.token_t1,
            json={"customerName": "Cong ty @#$%", "taxCode": "12345", "phone": "090abc1234", "email": "not-email"},
        )
        self.record("INT-NEG-01", "INT-NEG", "Customer sai tên/MST/SĐT/email bị chặn 400 (#46, #47)", r.status_code == 400, ms, f"HTTP {r.status_code}")

        # INT-NEG-02: Service negative unitPrice
        r, ms = self.req("POST", "/services", token=self.token_t1, json={"serviceName": "Dich vu gia am", "unitPrice": -100000})
        self.record("INT-NEG-02", "INT-NEG", "Service đơn giá âm (-100.000) bị chặn 400", r.status_code == 400, ms, f"HTTP {r.status_code}")

        # INT-NEG-03: Quote discount > subtotal (#57)
        r, ms = self.req(
            "POST",
            "/quotes",
            token=self.token_t1,
            json={
                "customerId": cid,
                "createdDate": "2026-12-10",
                "validUntil": "2026-12-30",
                "items": [
                    {
                        "description": "Dich vu tu van phan mem",
                        "quantity": 1,
                        "unitPrice": 1000000,
                        "discountAmount": 5000000,
                        "taxRate": 10,
                    }
                ],
            },
        )
        self.record("INT-NEG-03", "INT-NEG", "Quote chiết khấu > thành tiền bị chặn 400 (#57)", r.status_code == 400, ms, f"HTTP {r.status_code}")

        # INT-NEG-04: Quote validUntil < createdDate (#63)
        r, ms = self.req(
            "POST",
            "/quotes",
            token=self.token_t1,
            json={
                "customerId": cid,
                "createdDate": "2026-12-15",
                "validUntil": "2026-12-01",
                "items": [
                    {
                        "description": "Dich vu tu van phan mem",
                        "quantity": 1,
                        "unitPrice": 1000000,
                        "discountAmount": 0,
                        "taxRate": 10,
                    }
                ],
            },
        )
        self.record("INT-NEG-04", "INT-NEG", "Quote validUntil < createdDate bị chặn 400 (#63)", r.status_code == 400, ms, f"HTTP {r.status_code}")

        # INT-NEG-05: Sales Invoice subtotal + tax != total (#62)
        r, ms = self.req(
            "POST",
            "/sales-invoices",
            token=self.token_t1,
            json={
                "customerId": cid,
                "invoiceDate": "2026-12-10",
                "dueDate": "2026-12-25",
                "subtotal": 10000000,
                "taxAmount": 1000000,
                "totalAmount": 99999999,
            },
        )
        self.record("INT-NEG-05", "INT-NEG", "Sales Invoice subtotal + tax != total bị chặn 400 (#62)", r.status_code == 400, ms, f"HTTP {r.status_code}")

        # INT-NEG-06: Sales Invoice dueDate < invoiceDate (#66)
        r, ms = self.req(
            "POST",
            "/sales-invoices",
            token=self.token_t1,
            json={
                "customerId": cid,
                "invoiceDate": "2026-12-20",
                "dueDate": "2026-12-01",
                "subtotal": 10000000,
                "taxAmount": 1000000,
                "totalAmount": 11000000,
            },
        )
        self.record("INT-NEG-06", "INT-NEG", "Sales Invoice dueDate < invoiceDate bị chặn 400 (#66)", r.status_code == 400, ms, f"HTTP {r.status_code}")

        # INT-NEG-07: Purchase Invoice upload .txt & spoofed MIME .pdf (#55, BR-51)
        r_txt, m1 = self.req(
            "POST",
            "/purchase-invoices/upload",
            token=self.token_t1,
            files={"file": ("malware.txt", b"plain text", "text/plain")},
        )
        r_spf, m2 = self.req(
            "POST",
            "/purchase-invoices/upload",
            token=self.token_t1,
            files={"file": ("spoof.pdf", b"plain text", "text/plain")},
        )
        self.record(
            "INT-NEG-07",
            "INT-NEG",
            "Purchase Invoice upload chặn .txt & giả mạo MIME .pdf (#55/BR-51)",
            r_txt.status_code == 400 and r_spf.status_code == 400,
            m1 + m2,
            f"txt={r_txt.status_code}, spoof_pdf={r_spf.status_code}",
        )

        # INT-NEG-08: Bank Statement upload invalid .txt
        r_bs, ms_bs = self.req(
            "POST",
            "/bank-statements/upload",
            token=self.token_t1,
            files={"file": ("fake.txt", b"not a csv", "text/plain")},
            data={"bankAccountId": "1"},
        )
        self.record("INT-NEG-08", "INT-NEG", "Bank Statement upload chặn file .txt sai định dạng (BR-31)", r_bs.status_code == 400, ms_bs, f"HTTP {r_bs.status_code}")

        # INT-NEG-09: Non-existent IDs return 404
        r_a, m1 = self.req("GET", "/customers/999999", token=self.token_t1)
        r_b, m2 = self.req("GET", "/sales-invoices/999999", token=self.token_t1)
        r_c, m3 = self.req("GET", "/approvals/999999", token=self.token_t1)
        self.record(
            "INT-NEG-09",
            "INT-NEG",
            "Truy vấn ID không tồn tại (999999) trả về 404",
            r_a.status_code == 404 and r_b.status_code == 404 and r_c.status_code == 404,
            m1 + m2 + m3,
            f"cust={r_a.status_code}, salesInv={r_b.status_code}, appr={r_c.status_code}",
        )

        # INT-NEG-10: Activity Logs immutability
        r_d, m1 = self.req("DELETE", "/activity-logs/1", token=self.token_t1)
        r_p, m2 = self.req("PATCH", "/activity-logs/1", token=self.token_t1, json={"action": "TAMPERED"})
        self.record(
            "INT-NEG-10",
            "INT-NEG",
            "Bất biến Nhật ký hoạt động (DELETE & PATCH /activity-logs/1 bị chặn 404/405)",
            r_d.status_code in {404, 405} and r_p.status_code in {404, 405},
            m1 + m2,
            f"DELETE={r_d.status_code}, PATCH={r_p.status_code}",
        )

    # =========================================================================
    # NHÓM 6: LIÊN THÔNG ĐA DỊCH VỤ (BE <-> DB <-> AI) & AUDIT TRAIL (INT-XSVC)
    # =========================================================================
    def run_group_cross_service(self) -> None:
        print("\n=== NHÓM 6: LIÊN THÔNG ĐA DỊCH VỤ & AUDIT TRAIL (INT-XSVC) ===")
        if not self.token_t1:
            return

        # INT-XSVC-01: Approval Gate (không gửi được email khi chưa APPROVED)
        r_ap, m_ap = self.req("GET", "/approvals", token=self.token_t1)
        items = (self.extract_data(r_ap) or {}).get("items", [])
        pending_or_rej = [i for i in items if isinstance(i, dict) and i.get("status") in {"PENDING", "REJECTED"}]
        if pending_or_rej:
            target_id = pending_or_rej[0]["id"]
            r_send, m_send = self.req("POST", f"/approvals/{target_id}/send-email", token=self.token_t1)
            ok = r_send.status_code in {400, 403}
            detail = f"Tested unapproved id={target_id} (status={pending_or_rej[0]['status']}) -> HTTP {r_send.status_code}"
            ms_tot = m_ap + m_send
        else:
            ok = r_ap.status_code == 200
            detail = f"approvals_total={len(items)} (không có bản ghi PENDING/REJECTED sẵn để kích hoạt gửi)"
            ms_tot = m_ap
        self.record("INT-XSVC-01", "INT-XSVC", "Approval Gate: kiểm tra chặn gửi email khi chưa APPROVED (BR-21/AC-37)", ok, ms_tot, detail)

        # INT-XSVC-02: Weekly Financial Summary (BE <-> AI Service, AC-64)
        r_wk, ms_wk = self.req("GET", "/dashboard-reports/weekly-summary", token=self.token_t1)
        wk_data = self.extract_data(r_wk) or {}
        wk_ok = r_wk.status_code == 200 and isinstance(wk_data, dict) and "executiveSummary" in wk_data
        self.record(
            "INT-XSVC-02",
            "INT-XSVC",
            "Backend <-> AI Service: Tóm tắt tài chính tuần (GET /dashboard-reports/weekly-summary, AC-64)",
            wk_ok,
            ms_wk,
            f"HTTP {r_wk.status_code}, source={wk_data.get('source')}, keys={list(wk_data.keys())[:6]}",
        )

        # INT-XSVC-03: AI Assistant Live Chat + FR-107 Disclaimer
        r_chat, ms_chat = self.req(
            "POST",
            "/ai-assistant/chat",
            token=self.token_t1,
            json={"message": "Hạn nộp tờ khai thuế GTGT theo quý là ngày nào?", "contextType": "LEGAL_TAX"},
        )
        chat_data = self.extract_data(r_chat) or {}
        has_disc = bool(chat_data.get("disclaimer")) and (
            "FR-107" in str(chat_data.get("disclaimer")) or "tham khảo" in str(chat_data.get("disclaimer")).lower()
        )
        self.record(
            "INT-XSVC-03",
            "INT-XSVC",
            "Backend <-> AI Service: Chat pháp lý kèm cảnh báo FR-107 (POST /ai-assistant/chat)",
            r_chat.status_code == 200 and bool(chat_data.get("reply")) and has_disc,
            ms_chat,
            f"HTTP {r_chat.status_code}, source={chat_data.get('source')}, has_FR107={has_disc}",
        )

        # INT-XSVC-04: Audit Trail coverage + không lộ mật khẩu (Tái kiểm BUG-INT-02 & NFR-SEC-09)
        r_log, ms_log = self.req("GET", "/activity-logs?limit=50", token=self.token_t1)
        log_items = (self.extract_data(r_log) or {}).get("items", [])
        actions = {it.get("action") for it in log_items if isinstance(it, dict)}
        raw_text = json.dumps(log_items, ensure_ascii=False)
        leaked_secret = ("Minh@2026" in raw_text) or ("WrongPassword!999" in raw_text)
        has_login_logs = ("LOGIN_SUCCESS" in actions) and ("LOGIN_FAILED" in actions)
        self.record(
            "INT-XSVC-04",
            "INT-XSVC",
            "Audit Trail (Tái kiểm BUG-INT-02 & NFR-SEC-09): có LOGIN_SUCCESS/LOGIN_FAILED và không lộ MK",
            r_log.status_code == 200 and has_login_logs and not leaked_secret,
            ms_log,
            f"actions_found={sorted(a for a in actions if a)}, leaked_secret={leaked_secret}",
            "BUG-INT-02 CLOSED" if has_login_logs else "BUG-INT-02 STILL OPEN",
        )

    # =========================================================================
    # TỔNG HỢP & XUẤT RAW LOG
    # =========================================================================
    def run_all(self) -> int:
        print(f"=== DT14 LAYER 2 INTEGRATION TEST v2 (MULTI-TENANT LOCAL) ===")
        print(f"Timestamp : {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
        print(f"Backend   : {self.base_url}")
        print(f"AI Service: {self.ai_url}")

        self.run_group_security()
        self.run_group_multitenant()
        self.run_group_modules()
        self.run_group_crud()
        self.run_group_negative()
        self.run_group_cross_service()

        total = len(self.results)
        passed = sum(1 for r in self.results if r.passed)
        failed = total - passed
        pct = (passed / total * 100.0) if total else 0.0

        print("\n=== TỔNG HỢP THEO NHÓM ===")
        for grp in ["INT-SEC", "INT-MT", "INT-MOD", "INT-CRUD", "INT-NEG", "INT-XSVC"]:
            g_items = [r for r in self.results if r.group == grp]
            g_pass = sum(1 for r in g_items if r.passed)
            print(f"  {grp:8s}: {g_pass}/{len(g_items)} PASS")

        if self.read_latencies:
            avg_ms = sum(self.read_latencies) / len(self.read_latencies)
            print(
                f"\nHiệu năng đọc NFR-PER-01 ({len(self.read_latencies)} GET APIs): "
                f"min={min(self.read_latencies):.1f}ms | avg={avg_ms:.1f}ms | max={max(self.read_latencies):.1f}ms (ngưỡng <= 3000ms)"
            )

        failed_codes = [r.code for r in self.results if not r.passed]
        print(f"\n=== FINAL LAYER 2 v2 SUMMARY: {passed}/{total} PASS ({pct:.1f}%), {failed} FAIL {failed_codes} ===")

        # Lưu raw log
        self.raw_logs_dir.mkdir(parents=True, exist_ok=True)
        out_path = self.raw_logs_dir / "local_api_integration_v2_output.txt"
        lines = [
            f"DT14 LAYER 2 INTEGRATION TEST v2 (MULTI-TENANT LOCAL)",
            f"Timestamp : {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}",
            f"Backend   : {self.base_url}",
            f"AI Service: {self.ai_url}",
            "",
        ]
        for r in self.results:
            st = "PASS" if r.passed else "FAIL"
            row = f"[{st}] {r.code} | {r.title} | {r.duration_ms:.1f}ms | {r.detail}"
            if r.note:
                row += f" | {r.note}"
            lines.append(row)
        lines.append("")
        if self.read_latencies:
            avg_ms = sum(self.read_latencies) / len(self.read_latencies)
            lines.append(
                f"NFR-PER-01 Read Latency ({len(self.read_latencies)} GET APIs): "
                f"min={min(self.read_latencies):.1f}ms, avg={avg_ms:.1f}ms, max={max(self.read_latencies):.1f}ms"
            )
        lines.append(f"=== FINAL LAYER 2 v2 SUMMARY: {passed}/{total} PASS ({pct:.1f}%), {failed} FAIL {failed_codes} ===")
        out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
        print(f"\nĐã lưu bằng chứng log tại: {out_path}")
        return 0 if failed == 0 else 1


def main() -> int:
    parser = argparse.ArgumentParser(description="Chạy bộ kiểm thử tích hợp Tầng 2 v2 (Multi-tenant) cho DT14.")
    parser.add_argument("--base-url", default="http://localhost:8080/api/v1", help="URL Backend API (mặc định: http://localhost:8080/api/v1)")
    parser.add_argument("--ai-url", default="http://localhost:5000", help="URL AI Service (mặc định: http://localhost:5000)")
    parser.add_argument("--skip-rate-limit", action="store_true", help="Bỏ qua case Brute-force 429")
    args = parser.parse_args()

    repo_root = Path(__file__).resolve().parent.parent
    raw_logs_dir = repo_root / "Documents" / "QA" / "Tang_02_Integration_Testing" / "raw_logs"

    runner = Layer2Runner(
        base_url=args.base_url,
        ai_url=args.ai_url,
        raw_logs_dir=raw_logs_dir,
        skip_rate_limit=args.skip_rate_limit,
    )
    try:
        return runner.run_all()
    except httpx.ConnectError as exc:
        print(f"\n[ERROR] Không kết nối được tới server ({args.base_url}). Hãy bật Docker hoặc Backend/AI trước!\nChi tiết: {exc}")
        return 2
    finally:
        runner.close()


if __name__ == "__main__":
    raise SystemExit(main())
