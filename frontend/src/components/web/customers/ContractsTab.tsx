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
} from 'lucide-react';
import type { ContractItem } from '../../../pages/customers/customers.types';
import { formatVND } from '../../../utils/format';
import './ContractsTab.css';

interface ContractsTabProps {
  contracts: ContractItem[];
  filteredContracts: ContractItem[];
  activeTab: string;
  onChangeTab: (tab: string) => void;
  searchTerm: string;
  onChangeSearchTerm: (value: string) => void;
  onSelectForSign: (contract: ContractItem) => void;
  onOpenEdit: (contract: ContractItem) => void;
}

export const ContractsTab: React.FC<ContractsTabProps> = ({
  contracts,
  filteredContracts,
  activeTab,
  onChangeTab,
  searchTerm,
  onChangeSearchTerm,
  onSelectForSign,
  onOpenEdit,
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
                        <button type="button" className="ct-btn ct-btn--secondary ct-btn--sm">
                          Chi tiết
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
    </div>
  );
};
