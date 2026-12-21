// src/components/web/acceptances/AcceptancesContent.tsx
import React from 'react';
import { Plus, Receipt, RefreshCw, Upload } from 'lucide-react';
import {
  Button,
  Modal,
  PageShell,
  SkeletonTableRows,
  type PageFilterOption,
} from '../../common';
import { AcceptanceResult, type AcceptanceResultType } from '../../../constants/status.constant';
import type { ContractItem } from '../../../services/contractService';
import type { AcceptanceRecordItem } from '../../../services/quoteService';
import { formatVnDate } from '../../../utils/dateVn';
import '../contracts/ContractsContent.css';

export interface AcceptanceCreateFormState {
  contractId: string;
  acceptanceCode: string;
  acceptanceDate: string;
  content: string;
  result: AcceptanceResultType;
  issues: string;
  evidenceFile: File | null;
}

const RESULT_FILTERS: PageFilterOption[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: AcceptanceResult.PASSED, label: 'Đạt' },
  { key: AcceptanceResult.NEED_FIX, label: 'Cần sửa' },
  { key: AcceptanceResult.FAILED, label: 'Không đạt' },
];

interface AcceptancesContentProps {
  acceptances: AcceptanceRecordItem[];
  filteredAcceptances: AcceptanceRecordItem[];
  contracts: ContractItem[];
  isLoading: boolean;
  search: string;
  onChangeSearch: (v: string) => void;
  resultFilter: string;
  onChangeResultFilter: (v: string) => void;
  onRefresh: () => void;
  onOpenCreate: () => void;
  onUploadEvidence: (acceptanceId: number, file: File) => void;
  onCreateInvoice: (acceptance: AcceptanceRecordItem) => void;

  isCreateOpen: boolean;
  form: AcceptanceCreateFormState;
  isSubmitting: boolean;
  onChangeForm: (next: AcceptanceCreateFormState) => void;
  onCloseCreate: () => void;
  onSubmitCreate: (e: React.FormEvent) => void;
}

export const AcceptancesContent: React.FC<AcceptancesContentProps> = ({
  acceptances,
  filteredAcceptances,
  contracts,
  isLoading,
  search,
  onChangeSearch,
  resultFilter,
  onChangeResultFilter,
  onRefresh,
  onOpenCreate,
  onUploadEvidence,
  onCreateInvoice,
  isCreateOpen,
  form,
  isSubmitting,
  onChangeForm,
  onCloseCreate,
  onSubmitCreate,
}) => {
  const passedCount = acceptances.filter((a) => a.result === AcceptanceResult.PASSED).length;
  const invoicedCount = acceptances.filter((a) => (a.salesInvoices?.length ?? 0) > 0).length;

  return (
    <>
      <PageShell
        groupLabel="KINH DOANH"
        title="Nghiệm thu"
        primaryAction={
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={onRefresh} disabled={isLoading}>
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Làm mới</span>
            </Button>
            <Button variant="primary" onClick={onOpenCreate}>
              <Plus className="w-4 h-4" />
              <span>Lập biên bản</span>
            </Button>
          </div>
        }
        kpis={[
          { label: 'Tổng biên bản', value: `${acceptances.length} biên bản`, accent: 'blue' },
          { label: 'Đã đạt (PASSED)', value: `${passedCount} biên bản`, accent: 'green' },
          { label: 'Đã xuất hóa đơn', value: `${invoicedCount} biên bản`, accent: 'amber' },
        ]}
        isLoadingKpis={isLoading && acceptances.length === 0}
        searchValue={search}
        onSearchChange={onChangeSearch}
        searchPlaceholder="Tìm theo mã biên bản, hợp đồng, nội dung..."
        filters={RESULT_FILTERS}
        activeFilter={resultFilter}
        onFilterChange={onChangeResultFilter}
      >
        <div className="ctr-table-wrap">
          <table className="ctr-table">
            <thead>
              <tr>
                <th>MÃ BIÊN BẢN</th>
                <th>HỢP ĐỒNG &amp; NỘI DUNG</th>
                <th>NGÀY NGHIỆM THU</th>
                <th className="ctr-th-center">KẾT QUẢ</th>
                <th className="ctr-th-center">MINH CHỨNG</th>
                <th className="ctr-th-center">HÓA ĐƠN BÁN RA</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <SkeletonTableRows rows={5} cols={6} />
              ) : filteredAcceptances.length === 0 ? (
                <tr>
                  <td colSpan={6} className="ctr-empty-cell">
                    Chưa có biên bản nghiệm thu nào phù hợp.
                  </td>
                </tr>
              ) : (
                filteredAcceptances.map((acc) => {
                  const badgeClass =
                    acc.result === AcceptanceResult.PASSED
                      ? 'ctr-badge ctr-badge--green'
                      : acc.result === AcceptanceResult.NEED_FIX
                        ? 'ctr-badge ctr-badge--amber'
                        : 'ctr-badge ctr-badge--rose';
                  const badgeText =
                    acc.result === AcceptanceResult.PASSED
                      ? 'Đạt'
                      : acc.result === AcceptanceResult.NEED_FIX
                        ? 'Cần sửa'
                        : 'Không đạt';

                  return (
                    <tr key={acc.id}>
                      <td className="ctr-code">{acc.acceptanceCode}</td>
                      <td>
                        <div className="ctr-title-cell">
                          {acc.contract?.contractCode || `HĐ #${acc.contractId}`}
                          {acc.contract?.customer?.customerName
                            ? ` • ${acc.contract.customer.customerName}`
                            : ''}
                        </div>
                        <div className="ctr-sub">{acc.content}</div>
                      </td>
                      <td className="ctr-nowrap">
                        {formatVnDate(acc.acceptanceDate || acc.createdAt)}
                      </td>
                      <td className="ctr-td-center">
                        <span className={badgeClass}>{badgeText}</span>
                      </td>
                      <td className="ctr-td-center">
                        {acc.evidenceDocument ? (
                          <span className="ctr-badge ctr-badge--green">
                            {acc.evidenceDocument.documentName}
                          </span>
                        ) : (
                          <label className="inline-flex items-center gap-1 text-xs font-semibold text-[#197a42] hover:underline cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            <span>Tải minh chứng</span>
                            <input
                              type="file"
                              className="hidden"
                              accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) onUploadEvidence(acc.id, file);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        )}
                      </td>
                      <td className="ctr-td-center">
                        {acc.salesInvoices && acc.salesInvoices.length > 0 ? (
                          <span className="ctr-badge ctr-badge--green">
                            {acc.salesInvoices[0]!.invoiceNumber}
                          </span>
                        ) : acc.result === AcceptanceResult.PASSED ? (
                          <Button
                            type="button"
                            variant="primary"
                            onClick={() => onCreateInvoice(acc)}
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            <span>Xuất hóa đơn</span>
                          </Button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </PageShell>

      <Modal
        isOpen={isCreateOpen}
        onClose={onCloseCreate}
        title="Lập biên bản nghiệm thu"
        subtitle="Chọn hợp đồng đã hoàn tất ký để lập hồ sơ nghiệm thu & đính kèm minh chứng."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={onSubmitCreate} className="ctr-form">
          <div>
            <label className="ctr-label">
              Hợp đồng <span className="ctr-req">*</span>
            </label>
            <select
              required
              value={form.contractId}
              onChange={(e) => onChangeForm({ ...form, contractId: e.target.value })}
              className="ctr-input"
            >
              <option value="">-- Chọn hợp đồng --</option>
              {contracts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.contractCode} — {c.customer?.customerName || c.contractName} ({c.status})
                </option>
              ))}
            </select>
          </div>

          <div className="ctr-grid-2">
            <div>
              <label className="ctr-label">Mã biên bản (tùy chọn)</label>
              <input
                type="text"
                value={form.acceptanceCode}
                onChange={(e) => onChangeForm({ ...form, acceptanceCode: e.target.value })}
                placeholder="BB-NT-2026-01"
                className="ctr-input ctr-input--mono"
              />
            </div>
            <div>
              <label className="ctr-label">Ngày nghiệm thu</label>
              <input
                type="date"
                value={form.acceptanceDate}
                onChange={(e) => onChangeForm({ ...form, acceptanceDate: e.target.value })}
                className="ctr-input"
              />
            </div>
          </div>

          <div>
            <label className="ctr-label">
              Nội dung nghiệm thu <span className="ctr-req">*</span>
            </label>
            <input
              type="text"
              required
              minLength={5}
              value={form.content}
              onChange={(e) => onChangeForm({ ...form, content: e.target.value })}
              placeholder="Nghiệm thu hoàn thành và bàn giao hệ thống..."
              className="ctr-input"
            />
          </div>

          <div className="ctr-grid-2">
            <div>
              <label className="ctr-label">Kết quả nghiệm thu</label>
              <select
                value={form.result}
                onChange={(e) =>
                  onChangeForm({ ...form, result: e.target.value as AcceptanceResultType })
                }
                className="ctr-input"
              >
                <option value={AcceptanceResult.PASSED}>Đạt yêu cầu (PASSED)</option>
                <option value={AcceptanceResult.NEED_FIX}>Cần chỉnh sửa (NEED_FIX)</option>
                <option value={AcceptanceResult.FAILED}>Không đạt (FAILED)</option>
              </select>
            </div>
            <div>
              <label className="ctr-label">Tệp minh chứng đính kèm</label>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                onChange={(e) =>
                  onChangeForm({ ...form, evidenceFile: e.target.files?.[0] || null })
                }
                className="ctr-input"
              />
            </div>
          </div>

          <div>
            <label className="ctr-label">Ghi chú / Tồn đọng</label>
            <input
              type="text"
              value={form.issues}
              onChange={(e) => onChangeForm({ ...form, issues: e.target.value })}
              placeholder="Ghi chú thêm (nếu có)..."
              className="ctr-input"
            />
          </div>

          <div className="ctr-modal-footer">
            <Button type="button" variant="secondary" onClick={onCloseCreate}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {isSubmitting ? 'Đang lưu...' : 'Lưu biên bản'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
};
