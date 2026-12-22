// src/components/web/acceptances/AcceptancesContent.tsx
import React from 'react';
import { Paperclip, Plus, Receipt, RefreshCw, Upload } from 'lucide-react';
import {
  Button,
  Modal,
  PageShell,
  SkeletonTableRows,
  type PageFilterOption,
} from '../../common';
import { AcceptanceResult, type AcceptanceResultType } from '../../../constants/status.constant';
import type { ContractItem } from '../../../services/contractService';
import type { AcceptanceRecordItem, QuotationItem } from '../../../services/quoteService';
import { formatVnDate } from '../../../utils/dateVn';
import { formatVND } from '../../../utils/format';
import { AcceptanceDocumentPreview } from './AcceptanceDocumentPreview';
import { getAcceptanceResultMeta } from './acceptanceDocumentHelpers';
import '../contracts/ContractsContent.css';
import './AcceptancesContent.css';

export interface AcceptanceFormState {
  contractId: string;
  acceptanceCode: string;
  acceptanceDate: string;
  content: string;
  result: AcceptanceResultType;
  issues: string;
  evidenceFile: File | null;
}

export interface InvoiceFromAcceptanceFormState {
  taxRateMode: 'AUTO' | 'CUSTOM';
  taxRate: string;
  dueDate: string;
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
  signedContracts: ContractItem[];
  isLoading: boolean;
  search: string;
  onChangeSearch: (v: string) => void;
  resultFilter: string;
  onChangeResultFilter: (v: string) => void;
  onRefresh?: () => void;
  onOpenCreate: () => void;
  onOpenEdit: (acceptance: AcceptanceRecordItem) => void;
  onOpenDetail: (acceptance: AcceptanceRecordItem) => void;
  onUploadEvidence: (acceptanceId: number, file: File) => void;
  onDownloadEvidence: (docId: number, docName: string) => void;
  onOpenInvoiceModal: (acceptance: AcceptanceRecordItem) => void;

  // Form lập mới / cập nhật
  isFormOpen: boolean;
  editingAcceptance: AcceptanceRecordItem | null;
  form: AcceptanceFormState;
  isSubmitting: boolean;
  onChangeForm: (next: AcceptanceFormState) => void;
  onCloseForm: () => void;
  onSubmitForm: (e: React.FormEvent) => void;

  // Modal xem chi tiết mẫu Phụ lục 03
  detailAcceptance: AcceptanceRecordItem | null;
  detailQuotation: QuotationItem | null;
  isLoadingDetail: boolean;
  onCloseDetail: () => void;

  // Modal xuất hóa đơn từ nghiệm thu
  invoiceTarget: AcceptanceRecordItem | null;
  invoiceForm: InvoiceFromAcceptanceFormState;
  isSubmittingInvoice: boolean;
  onChangeInvoiceForm: (next: InvoiceFromAcceptanceFormState) => void;
  onCloseInvoiceModal: () => void;
  onSubmitCreateInvoice: (e: React.FormEvent) => void;
}

export const AcceptancesContent: React.FC<AcceptancesContentProps> = ({
  acceptances,
  filteredAcceptances,
  signedContracts,
  isLoading,
  search,
  onChangeSearch,
  resultFilter,
  onChangeResultFilter,
  onRefresh,
  onOpenCreate,
  onOpenEdit,
  onOpenDetail,
  onUploadEvidence,
  onDownloadEvidence,
  onOpenInvoiceModal,
  isFormOpen,
  editingAcceptance,
  form,
  isSubmitting,
  onChangeForm,
  onCloseForm,
  onSubmitForm,
  detailAcceptance,
  detailQuotation,
  isLoadingDetail,
  onCloseDetail,
  invoiceTarget,
  invoiceForm,
  isSubmittingInvoice,
  onChangeInvoiceForm,
  onCloseInvoiceModal,
  onSubmitCreateInvoice,
}) => {
  const passedCount = acceptances.filter((a) => a.result === AcceptanceResult.PASSED).length;
  const invoicedCount = acceptances.filter((a) => (a.salesInvoices?.length ?? 0) > 0).length;
  const isEditing = !!editingAcceptance;

  // Tính xem trước khi xuất hóa đơn (tách ngược VAT từ giá trị HĐ đã gồm VAT)
  const targetContractTotal = Number(invoiceTarget?.contract?.contractValue ?? 0) || 0;
  const effectiveTaxRate =
    invoiceForm.taxRateMode === 'AUTO' ? 10 : Math.min(100, Math.max(0, Number(invoiceForm.taxRate) || 0));
  const previewSubtotal = Math.round((targetContractTotal / (1 + effectiveTaxRate / 100)) * 100) / 100;
  const previewTax = Math.round((targetContractTotal - previewSubtotal) * 100) / 100;

  return (
    <>
      <PageShell
        groupLabel="KINH DOANH"
        title="Nghiệm thu"
        primaryAction={
          <div className="flex items-center gap-2">
            {onRefresh && (
              <Button variant="secondary" onClick={onRefresh} disabled={isLoading}>
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                <span>Làm mới</span>
              </Button>
            )}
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
                <th className="ctr-th-right">THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <SkeletonTableRows rows={5} cols={7} />
              ) : filteredAcceptances.length === 0 ? (
                <tr>
                  <td colSpan={7} className="ctr-empty-cell">
                    Chưa có biên bản nghiệm thu nào phù hợp.
                  </td>
                </tr>
              ) : (
                filteredAcceptances.map((acc) => {
                  const meta = getAcceptanceResultMeta(acc.result);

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
                        <span className={meta.badgeClass}>{meta.label}</span>
                      </td>
                      <td className="ctr-td-center">
                        {acc.evidenceDocument ? (
                          <div className="acc-evidence-cell">
                            <button
                              type="button"
                              className="acc-file-btn"
                              title={`Tải về: ${acc.evidenceDocument.documentName}`}
                              onClick={() =>
                                onDownloadEvidence(
                                  acc.evidenceDocument!.id,
                                  acc.evidenceDocument!.documentName
                                )
                              }
                            >
                              <Paperclip className="w-3 h-3 shrink-0" />
                              <span className="truncate">{acc.evidenceDocument.documentName}</span>
                            </button>
                            <label
                              className="acc-change-file"
                              title="Thay tệp minh chứng (PDF, ảnh, Word)"
                            >
                              Đổi tệp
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
                          </div>
                        ) : (
                          <label
                            className="acc-upload-btn"
                            title="Chọn tệp minh chứng (PDF, ảnh, Word)"
                          >
                            <Upload className="w-3.5 h-3.5 shrink-0" />
                            <span>Chọn file PDF</span>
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
                          <button
                            type="button"
                            className="acc-invoice-btn"
                            onClick={() => onOpenInvoiceModal(acc)}
                          >
                            <Receipt className="w-3.5 h-3.5 shrink-0" />
                            <span>Xuất hóa đơn</span>
                          </button>
                        ) : (
                          <span
                            className="text-xs text-slate-400"
                            title="Chỉ xuất hóa đơn từ nghiệm thu khi kết quả là Đạt (PASSED)"
                          >
                            —
                          </span>
                        )}
                      </td>
                      <td className="ctr-td-right">
                        <div className="ctr-actions">
                          <button
                            type="button"
                            className="ctr-link ctr-link--muted"
                            onClick={() => onOpenDetail(acc)}
                          >
                            Chi tiết
                          </button>
                          <button
                            type="button"
                            className="ctr-link"
                            onClick={() => onOpenEdit(acc)}
                          >
                            Sửa
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </PageShell>

      {/* Modal lập mới / chỉnh sửa biên bản nghiệm thu */}
      <Modal
        isOpen={isFormOpen}
        onClose={onCloseForm}
        title={
          editingAcceptance
            ? `Cập nhật biên bản ${editingAcceptance.acceptanceCode}`
            : 'Lập biên bản nghiệm thu'
        }
        subtitle={
          editingAcceptance
            ? 'Cập nhật ngày, nội dung, kết quả nghiệm thu, ghi chú tồn đọng hoặc thay tệp minh chứng.'
            : 'Chỉ áp dụng cho hợp đồng đã hoàn tất ký kết (SIGNED).'
        }
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={onSubmitForm} className="ctr-form">
          {isEditing ? (
            <div className="ctr-grid-2">
              <div>
                <label className="ctr-label">Hợp đồng liên kết</label>
                <input
                  type="text"
                  disabled
                  value={
                    editingAcceptance?.contract
                      ? `${editingAcceptance.contract.contractCode} — ${
                          editingAcceptance.contract.customer?.customerName ||
                          editingAcceptance.contract.contractName ||
                          ''
                        }`
                      : `HĐ #${editingAcceptance?.contractId}`
                  }
                  className="ctr-input bg-slate-50 text-slate-600"
                />
              </div>
              <div>
                <label className="ctr-label">Mã biên bản</label>
                <input
                  type="text"
                  disabled
                  value={editingAcceptance?.acceptanceCode || ''}
                  className="ctr-input ctr-input--mono bg-slate-50 text-slate-600"
                />
              </div>
            </div>
          ) : (
            <>
              <div>
                <label className="ctr-label">
                  Hợp đồng đã ký <span className="ctr-req">*</span>
                </label>
                <select
                  required
                  value={form.contractId}
                  onChange={(e) => onChangeForm({ ...form, contractId: e.target.value })}
                  className="ctr-input"
                  disabled={signedContracts.length === 0}
                >
                  <option value="">
                    {signedContracts.length === 0
                      ? '-- Chưa có hợp đồng đã ký (SIGNED) --'
                      : '-- Chọn hợp đồng đã ký --'}
                  </option>
                  {signedContracts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.contractCode} — {c.customer?.customerName || c.contractName}
                    </option>
                  ))}
                </select>
                {signedContracts.length === 0 && (
                  <p className="ctr-hint text-amber-700">
                    Hệ thống chỉ cho phép lập biên bản nghiệm thu cho hợp đồng ở trạng thái{' '}
                    <strong>Đã ký (SIGNED)</strong>. Vui lòng hoàn tất ký hợp đồng trước.
                  </p>
                )}
              </div>

              <div className="ctr-grid-2">
                <div>
                  <label className="ctr-label">Mã biên bản (bỏ trống để tự sinh)</label>
                  <input
                    type="text"
                    value={form.acceptanceCode}
                    onChange={(e) => onChangeForm({ ...form, acceptanceCode: e.target.value })}
                    placeholder="NT-202612-0001"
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
            </>
          )}

          {isEditing && (
            <div>
              <label className="ctr-label">Ngày nghiệm thu</label>
              <input
                type="date"
                value={form.acceptanceDate}
                onChange={(e) => onChangeForm({ ...form, acceptanceDate: e.target.value })}
                className="ctr-input"
              />
            </div>
          )}

          <div>
            <label className="ctr-label">
              Nội dung nghiệm thu <span className="ctr-req">*</span>
            </label>
            <textarea
              rows={3}
              required
              minLength={5}
              value={form.content}
              onChange={(e) => onChangeForm({ ...form, content: e.target.value })}
              placeholder="Nghiệm thu hoàn thành và bàn giao hệ thống..."
              className="ctr-input ctr-textarea"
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
              <label className="ctr-label">
                {isEditing ? 'Thay tệp minh chứng (tùy chọn)' : 'Tệp minh chứng đính kèm'}
              </label>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                onChange={(e) =>
                  onChangeForm({ ...form, evidenceFile: e.target.files?.[0] || null })
                }
                className="ctr-input"
              />
              {isEditing && editingAcceptance?.evidenceDocument && !form.evidenceFile && (
                <p className="ctr-hint">
                  Hiện tại: <strong>{editingAcceptance.evidenceDocument.documentName}</strong>
                </p>
              )}
            </div>
          </div>

          <div>
            <label className="ctr-label">Ghi chú / Tồn đọng</label>
            <textarea
              rows={2}
              value={form.issues}
              onChange={(e) => onChangeForm({ ...form, issues: e.target.value })}
              placeholder="Ghi chú thêm các lỗi tồn đọng cần khắc phục (nếu có)..."
              className="ctr-input ctr-textarea"
            />
          </div>

          <div className="ctr-modal-footer">
            <Button type="button" variant="secondary" onClick={onCloseForm}>
              Hủy
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
              disabled={!isEditing && signedContracts.length === 0}
            >
              {isSubmitting ? 'Đang lưu...' : isEditing ? 'Lưu thay đổi' : 'Lưu biên bản'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal xem chi tiết mẫu Biên bản nghiệm thu (Phụ lục 03 - A4 không bo góc) */}
      <AcceptanceDocumentPreview
        acceptance={detailAcceptance}
        quotation={detailQuotation}
        isLoading={isLoadingDetail}
        onDownloadEvidence={onDownloadEvidence}
        onClose={onCloseDetail}
      />

      {/* Modal xuất hóa đơn bán ra từ biên bản nghiệm thu đạt */}
      <Modal
        isOpen={!!invoiceTarget}
        onClose={onCloseInvoiceModal}
        title={
          invoiceTarget
            ? `Xuất hóa đơn từ nghiệm thu ${invoiceTarget.acceptanceCode}`
            : 'Xuất hóa đơn bán ra'
        }
        subtitle="Hệ thống tách ngược VAT từ giá trị hợp đồng (đã gồm VAT) — không cộng chồng thuế."
        maxWidthClass="max-w-lg"
      >
        {invoiceTarget && (
          <form onSubmit={onSubmitCreateInvoice} className="ctr-form">
            <div className="ctr-grid-2">
              <div>
                <label className="ctr-label">Thuế suất VAT</label>
                <select
                  value={invoiceForm.taxRateMode === 'AUTO' ? 'AUTO' : invoiceForm.taxRate}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === 'AUTO') {
                      onChangeInvoiceForm({ ...invoiceForm, taxRateMode: 'AUTO', taxRate: '10' });
                    } else {
                      onChangeInvoiceForm({
                        ...invoiceForm,
                        taxRateMode: 'CUSTOM',
                        taxRate: val,
                      });
                    }
                  }}
                  className="ctr-input"
                >
                  <option value="AUTO">Tự động theo báo giá gốc (mặc định 10%)</option>
                  <option value="0">0% (Không chịu thuế)</option>
                  <option value="5">5%</option>
                  <option value="8">8%</option>
                  <option value="10">10%</option>
                </select>
              </div>
              <div>
                <label className="ctr-label">Hạn thanh toán</label>
                <input
                  type="date"
                  value={invoiceForm.dueDate}
                  onChange={(e) =>
                    onChangeInvoiceForm({ ...invoiceForm, dueDate: e.target.value })
                  }
                  className="ctr-input"
                />
              </div>
            </div>

            {targetContractTotal > 0 && (
              <div className="acc-invoice-summary">
                <div className="acc-invoice-row">
                  <span>Giá trị hợp đồng (đã gồm VAT):</span>
                  <strong>{formatVND(targetContractTotal)}</strong>
                </div>
                <div className="acc-invoice-row">
                  <span>
                    Tiền trước thuế ước tính (
                    {invoiceForm.taxRateMode === 'AUTO'
                      ? 'theo báo giá / 10%'
                      : `${effectiveTaxRate}%`}
                    ):
                  </span>
                  <strong>{formatVND(previewSubtotal)}</strong>
                </div>
                <div className="acc-invoice-row">
                  <span>Tiền thuế GTGT (VAT) ước tính:</span>
                  <strong>{formatVND(previewTax)}</strong>
                </div>
                <div className="acc-invoice-row acc-invoice-row--total">
                  <span>Tổng thanh toán hóa đơn:</span>
                  <span>{formatVND(targetContractTotal)}</span>
                </div>
              </div>
            )}

            <div className="ctr-modal-footer">
              <Button type="button" variant="secondary" onClick={onCloseInvoiceModal}>
                Hủy
              </Button>
              <Button type="submit" variant="primary" isLoading={isSubmittingInvoice}>
                {isSubmittingInvoice ? 'Đang xuất hóa đơn...' : 'Xác nhận xuất hóa đơn'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
};
