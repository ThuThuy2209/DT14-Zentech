// src/components/web/customers/ContractsTab.tsx
import React from 'react';
import {
  FileText,
  CheckCircle2,
  Search,
  Calendar,
  ShieldCheck,
  Sparkles,
  FileSignature,
  Edit,
  ClipboardCheck,
  Upload,
  Receipt,
} from 'lucide-react';
import type { ContractItem } from '../../../pages/customers/customers.types';
import type { AcceptanceRecordItem } from '../../../services/quoteService';
import { AcceptanceResult } from '../../../constants/status.constant';
import { formatVND } from '../../../utils/format';
import { formatVnDate } from '../../../utils/dateVn';
import './ContractsTab.css';

interface ContractsTabProps {
  contracts: ContractItem[];
  filteredContracts: ContractItem[];
  acceptances: AcceptanceRecordItem[];
  isLoadingAcceptances: boolean;
  activeTab: string;
  onChangeTab: (tab: string) => void;
  searchTerm: string;
  onChangeSearchTerm: (value: string) => void;
  onSelectForSign: (contract: ContractItem) => void;
  onOpenEdit: (contract: ContractItem) => void;
  onOpenAcceptanceModal: (contract: ContractItem) => void;
  onUploadAcceptanceEvidence: (acceptanceId: number, file: File) => void;
  onCreateInvoiceFromAcceptance: (acceptance: AcceptanceRecordItem) => void;
}

export const ContractsTab: React.FC<ContractsTabProps> = ({
  contracts,
  filteredContracts,
  acceptances,
  isLoadingAcceptances,
  activeTab,
  onChangeTab,
  searchTerm,
  onChangeSearchTerm,
  onSelectForSign,
  onOpenEdit,
  onOpenAcceptanceModal,
  onUploadAcceptanceEvidence,
  onCreateInvoiceFromAcceptance,
}) => {
  const statusTabs = [
    { key: 'tat_ca', label: 'Tất cả trạng thái', count: contracts.length },
    { key: 'cho_duyet', label: 'Chờ duyệt', count: contracts.filter((c) => c.status === 'cho_duyet').length, alert: true },
    { key: 'dang_thuc_hien', label: 'Đang thực hiện', count: contracts.filter((c) => c.status === 'dang_thuc_hien').length },
    { key: 'hoan_tat', label: 'Đã hoàn tất', count: contracts.filter((c) => c.status === 'hoan_tat').length },
    { key: 'cho_nghiem_thu', label: 'Chờ nghiệm thu', count: contracts.filter((c) => c.status === 'cho_nghiem_thu').length },
  ];

  return (
    <div className="ct-wrap">
      <div className="ct-pending-box">
        <div className="ct-pending-head">
          <div className="ct-pending-head-left">
            <div className="ct-amber-icon">
              <FileSignature className="w-5 h-5" />
            </div>
            <div>
              <div className="ct-pending-title-row">
                <h2 className="ct-pending-title">Hợp đồng chờ Anh Minh phê duyệt &amp; Ký số</h2>
                <span className="ct-pending-count">
                  {contracts.filter((c) => c.status === 'cho_duyet').length} cần xử lý
                </span>
              </div>
              <p className="ct-pending-sub">
                Tích hợp thẩm định điều khoản tự động bởi AI Copilot &amp; Chứng thư số VNPT-CA Sandbox
              </p>
            </div>
          </div>
          <button type="button" className="ct-btn ct-btn--primary">
            <span>⚡ Ký duyệt hàng loạt</span>
          </button>
        </div>

        <div className="ct-pending-list">
          {contracts[0] && (
            <div className="ct-pending-item">
              <div className="ct-pending-item-left">
                <div className="ct-doc-icon ct-doc-icon--blue">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <div className="ct-item-meta">
                    <span className="ct-code">{contracts[0].code}</span>
                    <span className="ct-company">• {contracts[0].customerName}</span>
                    <span className="ct-pill ct-pill--amber">{contracts[0].statusText}</span>
                  </div>
                  <p className="ct-item-desc">
                    Dịch vụ: {contracts[0].service} • Giá trị:{' '}
                    <strong className="text-slate-900">{formatVND(contracts[0].value)}</strong> • Ngày tạo:{' '}
                    {contracts[0].createdAt}
                  </p>
                  <div className="ct-note-box ct-note-box--emerald">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>
                      AI Copilot soát xét: {contracts[0].aiInsight || 'Điều khoản hợp chuẩn, chưa phát hiện rủi ro pháp lý.'}
                    </span>
                  </div>
                </div>
              </div>
              <div className="ct-item-actions">
                <button type="button" onClick={() => onSelectForSign(contracts[0]!)} className="ct-btn ct-btn--primary">
                  <span>⚡ Duyệt &amp; Ký số VNPT-CA</span>
                </button>
                <button type="button" onClick={() => onOpenEdit(contracts[0]!)} className="ct-btn ct-btn--secondary">
                  <Edit className="w-3.5 h-3.5 text-slate-500" />
                  <span>Yêu cầu sửa đổi</span>
                </button>
              </div>
            </div>
          )}

          {contracts[1] && (
            <div className="ct-pending-item">
              <div className="ct-pending-item-left">
                <div className="ct-doc-icon ct-doc-icon--purple">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <div className="ct-item-meta">
                    <span className="ct-code">{contracts[1].code}</span>
                    <span className="ct-company">• {contracts[1].customerName}</span>
                    <span className="ct-pill ct-pill--blue">{contracts[1].statusText}</span>
                  </div>
                  <p className="ct-item-desc">
                    Dịch vụ: {contracts[1].service} • Giá trị:{' '}
                    <strong className="text-slate-900">{formatVND(contracts[1].value)}</strong> • Ngày tạo:{' '}
                    {contracts[1].createdAt}
                  </p>
                  <div className="ct-note-box ct-note-box--slate">
                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>
                      Hồ sơ kèm theo: {contracts[1].attachment || 'Biên bản bàn giao kỹ thuật sẵn sàng ký đối soát.'}
                    </span>
                  </div>
                </div>
              </div>
              <div className="ct-item-actions">
                <button type="button" onClick={() => onSelectForSign(contracts[1]!)} className="ct-btn ct-btn--primary">
                  <span>⚡ Duyệt &amp; Ký số VNPT-CA</span>
                </button>
                <button type="button" onClick={() => onOpenEdit(contracts[1]!)} className="ct-btn ct-btn--secondary">
                  <Edit className="w-3.5 h-3.5 text-slate-500" />
                  <span>Xem chi tiết</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="ct-toolbar">
        <div className="ct-tabs-bar">
          {statusTabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => onChangeTab(tab.key)}
                className={`ct-tab-btn ${isActive ? 'ct-tab-btn--active' : ''}`}
              >
                <span>{tab.label}</span>
                <span
                  className={`ct-tab-count ${
                    isActive ? 'ct-tab-count--active' : tab.alert ? 'ct-tab-count--amber' : ''
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="ct-tools-right">
          <div className="ct-search-wrap">
            <Search className="ct-search-icon" />
            <input
              type="text"
              placeholder="Tìm theo tên KH, mã HĐ..."
              value={searchTerm}
              onChange={(e) => onChangeSearchTerm(e.target.value)}
              className="ct-search-input"
            />
          </div>
          <button type="button" className="ct-btn ct-btn--secondary ct-btn--sm">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span>Thời gian</span>
          </button>
          <span className="ct-sandbox-badge">
            <ShieldCheck className="w-3.5 h-3.5" />
            Ký số Sandbox
          </span>
        </div>
      </div>

      <div className="ct-table-card">
        <div className="ct-table-scroll">
          <table className="ct-table">
            <thead>
              <tr>
                <th>MÃ HĐ</th>
                <th>KHÁCH HÀNG &amp; DỊCH VỤ</th>
                <th className="ct-th-right">GIÁ TRỊ (VNĐ)</th>
                <th>MỐC NGHIỆM THU</th>
                <th className="ct-th-center">THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {filteredContracts.map((c) => (
                <tr key={c.id}>
                  <td className="ct-code-cell">
                    <div className="ct-code-flex">
                      <FileText className="w-4 h-4 text-slate-400" />
                      <div>
                        <span>{c.code}</span>
                        <p className="ct-created-date">Lập: {c.createdAt}</p>
                      </div>
                    </div>
                  </td>
                  <td>
                    <p className="ct-company">{c.customerName}</p>
                    <p className="ct-created-date">
                      MST: {c.taxId} • {c.service}
                    </p>
                  </td>
                  <td className="ct-td-right">
                    <span className="ct-amount-main">{formatVND(c.value)}</span>
                    <div className="ct-amount-sub">
                      {c.debt > 0 ? (
                        <span className="ct-debt">Còn nợ: {formatVND(c.debt)} ⚠</span>
                      ) : (
                        <span className="ct-paid">Đã thu: 100% ✓</span>
                      )}
                    </div>
                  </td>
                  <td className="ct-milestone-cell">
                    <div className="ct-milestone-head">
                      <span className="font-semibold text-slate-800">{c.milestone.name}</span>
                      <span className="font-bold text-blue-600">{c.milestone.percent}%</span>
                    </div>
                    <div className="ct-progress-track">
                      <div
                        className={`ct-progress-fill ${
                          c.milestone.percent === 100 ? 'ct-progress-fill--done' : 'ct-progress-fill--active'
                        }`}
                        style={{ width: `${c.milestone.percent}%` }}
                      />
                    </div>
                    <p className="ct-milestone-sub">{c.milestone.subtext}</p>
                  </td>
                  <td className="ct-td-center">
                    <div className="ct-row-actions">
                      <button type="button" onClick={() => onOpenEdit(c)} className="ct-btn ct-btn--secondary ct-btn--sm">
                        <Edit className="w-3 h-3 text-slate-400" />
                        <span>Sửa</span>
                      </button>
                      {c.status === 'cho_duyet' ? (
                        <button
                          type="button"
                          onClick={() => onSelectForSign(c)}
                          className="ct-btn ct-btn--primary ct-btn--sm"
                        >
                          Ký số
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenAcceptanceModal(c)}
                          className="ct-btn ct-btn--secondary ct-btn--sm"
                        >
                          <ClipboardCheck className="w-3 h-3 text-emerald-600" />
                          <span>Nghiệm thu</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="ct-pagination">
          <span>
            Hiển thị 1 - {filteredContracts.length} trên {contracts.length} hợp đồng kinh tế
          </span>
          <div className="ct-page-btns">
            <button type="button" className="ct-page-btn">
              Trước
            </button>
            <button type="button" className="ct-page-btn ct-page-btn--active">
              1
            </button>
            <button type="button" className="ct-page-btn">
              Tiếp
            </button>
          </div>
        </div>
      </div>

      {/* Danh sách Hồ sơ Nghiệm thu từ Backend */}
      <div className="ct-acc-card">
        <div className="ct-acc-head">
          <div>
            <h3 className="ct-acc-title">Hồ sơ Nghiệm thu &amp; Bàn giao</h3>
            <p className="ct-acc-sub">
              Tổng {acceptances.length} biên bản nghiệm thu
            </p>
          </div>
          {contracts[0] && (
            <button
              type="button"
              onClick={() => onOpenAcceptanceModal(contracts[0]!)}
              className="ct-btn ct-btn--primary ct-btn--sm"
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>Lập biên bản nghiệm thu</span>
            </button>
          )}
        </div>

        <div className="ct-table-scroll">
          <table className="ct-table">
            <thead>
              <tr>
                <th>MÃ NGHIỆM THU</th>
                <th>HỢP ĐỒNG &amp; NỘI DUNG</th>
                <th>NGÀY NGHIỆM THU</th>
                <th>KẾT QUẢ</th>
                <th className="ct-th-center">MINH CHỨNG ĐÍNH KÈM</th>
                <th className="ct-th-center">HÓA ĐƠN BÁN RA</th>
              </tr>
            </thead>
            <tbody>
              {isLoadingAcceptances ? (
                <tr>
                  <td colSpan={6} className="ct-td-center">
                    Đang tải hồ sơ nghiệm thu...
                  </td>
                </tr>
              ) : acceptances.length === 0 ? (
                <tr>
                  <td colSpan={6} className="ct-td-center">
                    Chưa có biên bản nghiệm thu nào trong hệ thống. Bấm &quot;Nghiệm thu&quot; trên
                    một hợp đồng để tạo mới.
                  </td>
                </tr>
              ) : (
                acceptances.map((acc) => {
                  const badgeClass =
                    acc.result === AcceptanceResult.PASSED
                      ? 'ct-acc-badge--passed'
                      : acc.result === AcceptanceResult.NEED_FIX
                        ? 'ct-acc-badge--fix'
                        : 'ct-acc-badge--failed';
                  const badgeText =
                    acc.result === AcceptanceResult.PASSED
                      ? 'Đạt (PASSED)'
                      : acc.result === AcceptanceResult.NEED_FIX
                        ? 'Cần sửa (NEED_FIX)'
                        : 'Không đạt (FAILED)';

                  return (
                    <tr key={acc.id}>
                      <td className="ct-code-cell">{acc.acceptanceCode}</td>
                      <td>
                        <p className="ct-company">
                          {acc.contract?.contractCode || `HĐ #${acc.contractId}`}
                          {acc.contract?.customer?.customerName
                            ? ` • ${acc.contract.customer.customerName}`
                            : ''}
                        </p>
                        <p className="ct-created-date">{acc.content}</p>
                      </td>
                      <td>{formatVnDate(acc.acceptanceDate || acc.createdAt)}</td>
                      <td>
                        <span className={`ct-acc-badge ${badgeClass}`}>{badgeText}</span>
                      </td>
                      <td className="ct-td-center">
                        {acc.evidenceDocument ? (
                          <span className="ct-acc-badge ct-acc-badge--passed">
                            {acc.evidenceDocument.documentName}
                          </span>
                        ) : (
                          <label className="ct-upload-label">
                            <Upload className="w-3 h-3" />
                            <span>Tải file minh chứng</span>
                            <input
                              type="file"
                              className="hidden"
                              accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) onUploadAcceptanceEvidence(acc.id, file);
                              }}
                            />
                          </label>
                        )}
                      </td>
                      <td className="ct-td-center">
                        {acc.salesInvoices && acc.salesInvoices.length > 0 ? (
                          <span className="ct-acc-badge ct-acc-badge--passed">
                            {acc.salesInvoices[0]!.invoiceNumber}
                          </span>
                        ) : acc.result === AcceptanceResult.PASSED ? (
                          <button
                            type="button"
                            onClick={() => onCreateInvoiceFromAcceptance(acc)}
                            className="ct-btn ct-btn--primary ct-btn--sm"
                          >
                            <Receipt className="w-3 h-3" />
                            <span>Xuất hóa đơn</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">Chưa đạt</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
