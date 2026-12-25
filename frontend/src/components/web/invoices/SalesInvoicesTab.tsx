// src/components/web/invoices/SalesInvoicesTab.tsx
import React from 'react';
import { Plus, Search } from 'lucide-react';
import type { SalesInvoiceItem } from '../../../services/invoiceService';
import type { CustomerItem } from '../../../services/customerService';
import type { ContractItem as ApiContractItem } from '../../../services/contractService';
import type { SalesInvoiceFormState } from '../../../pages/invoices/invoices.types';
import { SalesInvoiceStatus } from '../../../constants/status.constant';
import { formatVND } from '../../../utils/format';
import { formatVnDate } from '../../../utils/dateVn';
import { Button, LoadingState, Modal, SkeletonTableRows } from '../../common';
import './SalesInvoicesTab.css';

export interface SalesInvoicesTabProps {
  salesInvoices: SalesInvoiceItem[];
  totalSalesInvoices: number;
  page: number;
  totalPages: number;
  onChangePage: (page: number) => void;
  isLoading: boolean;
  search: string;
  onChangeSearch: (val: string) => void;
  statusFilter: string;
  onChangeStatusFilter: (val: string) => void;
  onOpenCreate: () => void;
  onOpenEdit?: (inv: SalesInvoiceItem) => void;
  onIssueInvoice: (inv: SalesInvoiceItem) => void;
  onCancelInvoice: (inv: SalesInvoiceItem) => void;
  isProcessing: boolean;

  isCreateOpen: boolean;
  editingInvoice?: SalesInvoiceItem | null;
  isLoadingDetail?: boolean;
  onCloseCreate: () => void;
  form: SalesInvoiceFormState;
  onChangeForm: (next: SalesInvoiceFormState) => void;
  onSubmitCreate: (e: React.FormEvent) => void;
  isSubmittingCreate: boolean;
  customers: CustomerItem[];
  contracts: ApiContractItem[];
}

const SALES_STATUS_LABELS: Record<string, string> = {
  [SalesInvoiceStatus.DRAFT]: 'Bản nháp',
  [SalesInvoiceStatus.ISSUED]: 'Đã phát hành',
  [SalesInvoiceStatus.PARTIALLY_PAID]: 'Thu một phần',
  [SalesInvoiceStatus.PAID]: 'Đã thu đủ',
  [SalesInvoiceStatus.CANCELLED]: 'Đã hủy',
};

export const SalesInvoicesTab: React.FC<SalesInvoicesTabProps> = ({
  salesInvoices,
  totalSalesInvoices,
  page,
  totalPages,
  onChangePage,
  isLoading,
  search,
  onChangeSearch,
  statusFilter,
  onChangeStatusFilter,
  onOpenCreate,
  onOpenEdit,
  onIssueInvoice,
  onCancelInvoice,
  isProcessing,
  isCreateOpen,
  editingInvoice = null,
  isLoadingDetail = false,
  onCloseCreate,
  form,
  onChangeForm,
  onSubmitCreate,
  isSubmittingCreate,
  customers,
  contracts,
}) => {
  const totalSalesAmount = salesInvoices
    .filter((i) => i.invoiceStatus !== SalesInvoiceStatus.CANCELLED)
    .reduce((sum, i) => sum + Number(i.totalAmount || 0), 0);
  const totalOutstanding = salesInvoices
    .filter((i) => i.invoiceStatus !== SalesInvoiceStatus.CANCELLED)
    .reduce((sum, i) => sum + Number(i.outstandingAmount || 0), 0);

  const subtotalNum = Number(form.subtotal) || 0;
  const taxRateNum = Number(form.taxRate) || 0;
  const computedTax = Math.round((subtotalNum * taxRateNum) / 100);
  const computedTotal = subtotalNum + computedTax;

  return (
    <div className="si-wrap">
      <div className="si-kpi-grid">
        <div className="si-kpi-card si-kpi-card--blue">
          <div className="si-kpi-label">Tổng hóa đơn bán ra</div>
          <div className="si-kpi-val">{totalSalesInvoices} hóa đơn</div>
        </div>
        <div className="si-kpi-card si-kpi-card--green">
          <div className="si-kpi-label">
            {totalPages > 1 ? 'Doanh thu xuất HĐ (trang này)' : 'Tổng doanh thu xuất hóa đơn'}
          </div>
          <div className="si-kpi-val">{formatVND(totalSalesAmount)}</div>
        </div>
        <div className="si-kpi-card si-kpi-card--amber">
          <div className="si-kpi-label">
            {totalPages > 1 ? 'Còn phải thu (trang này)' : 'Còn phải thu từ khách hàng'}
          </div>
          <div className="si-kpi-val">{formatVND(totalOutstanding)}</div>
        </div>
      </div>

      <div className="si-card">
        <div className="si-toolbar">
          <div className="si-toolbar-left">
            <div className="si-search-wrap">
              <Search className="si-search-icon" />
              <input
                type="text"
                value={search}
                onChange={(e) => onChangeSearch(e.target.value)}
                placeholder="Tìm số hóa đơn, tên khách hàng..."
                className="si-search-input"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => onChangeStatusFilter(e.target.value)}
              className="si-select"
            >
              <option value="">Tất cả trạng thái</option>
              <option value={SalesInvoiceStatus.DRAFT}>Bản nháp</option>
              <option value={SalesInvoiceStatus.ISSUED}>Đã phát hành</option>
              <option value={SalesInvoiceStatus.PARTIALLY_PAID}>Thu một phần</option>
              <option value={SalesInvoiceStatus.PAID}>Đã thu đủ</option>
              <option value={SalesInvoiceStatus.CANCELLED}>Đã hủy</option>
            </select>
          </div>

          <div className="si-toolbar-right">
            <Button variant="primary" onClick={onOpenCreate}>
              <Plus className="w-4 h-4" />
              <span>Lập hóa đơn bán ra</span>
            </Button>
          </div>
        </div>

        <div className="opc-table-wrap">
          <table className="opc-table min-w-[860px]">
            <thead>
              <tr>
                <th className="opc-th-center">STT</th>
                <th>Số hóa đơn</th>
                <th>Khách hàng &amp; Hợp đồng</th>
                <th>Ngày lập / Hạn TT</th>
                <th className="opc-th-right">Tổng thanh toán</th>
                <th className="opc-th-right">Còn phải thu</th>
                <th className="opc-th-center">Trạng thái</th>
                <th className="opc-th-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <SkeletonTableRows rows={5} cols={8} />
              ) : salesInvoices.length === 0 ? (
                <tr>
                  <td colSpan={8} className="si-empty">
                    Chưa có hóa đơn bán ra nào. Bấm &quot;Lập hóa đơn bán ra&quot; để tạo mới hoặc
                    xuất từ biên bản nghiệm thu đạt.
                  </td>
                </tr>
              ) : (
                salesInvoices.map((inv, idx) => {
                  const statusBadgeClass =
                    inv.invoiceStatus === SalesInvoiceStatus.PAID
                      ? 'si-badge--paid'
                      : inv.invoiceStatus === SalesInvoiceStatus.CANCELLED
                        ? 'si-badge--cancelled'
                        : inv.invoiceStatus === SalesInvoiceStatus.DRAFT
                          ? 'si-badge--draft'
                          : 'si-badge--issued';

                  return (
                    <tr key={inv.id}>
                      <td className="opc-stt" title={`ID hệ thống: #${inv.id}`}>
                        #{(page - 1) * 15 + idx + 1}
                      </td>
                      <td>
                        <div className="opc-code">{inv.invoiceNumber}</div>
                        {inv.acceptanceRecord && (
                          <div className="si-sub">NT: {inv.acceptanceRecord.acceptanceCode}</div>
                        )}
                      </td>
                      <td>
                        <div className="font-semibold text-slate-900">
                          {inv.customer?.customerName || 'Khách hàng chưa rõ'}
                        </div>
                        <div className="si-sub">
                          {inv.contract
                            ? `HĐ: ${inv.contract.contractCode}`
                            : inv.customer?.taxCode
                              ? `MST: ${inv.customer.taxCode}`
                              : 'Xuất trực tiếp'}
                        </div>
                      </td>
                      <td className="opc-nowrap">
                        <div>{formatVnDate(inv.invoiceDate)}</div>
                        <div className="si-sub">
                          Hạn: {inv.dueDate ? formatVnDate(inv.dueDate) : '—'}
                        </div>
                      </td>
                      <td className="opc-td-right font-bold text-slate-900 tabular-nums opc-nowrap">
                        {formatVND(Number(inv.totalAmount || 0))}
                        <div className="si-sub font-normal">
                          VAT: {formatVND(Number(inv.taxAmount || 0))}
                        </div>
                      </td>
                      <td className="opc-td-right font-bold text-rose-600 tabular-nums opc-nowrap">
                        {formatVND(Number(inv.outstandingAmount || 0))}
                      </td>
                      <td className="opc-td-center">
                        <span className={`si-badge ${statusBadgeClass}`}>
                          {SALES_STATUS_LABELS[inv.invoiceStatus] || inv.invoiceStatus}
                        </span>
                      </td>
                      <td className="opc-td-right">
                        <div className="opc-actions">
                          {inv.invoiceStatus === SalesInvoiceStatus.DRAFT && onOpenEdit && (
                            <button
                              type="button"
                              disabled={isProcessing}
                              onClick={() => onOpenEdit(inv)}
                              className="opc-link opc-link--muted"
                            >
                              Sửa
                            </button>
                          )}
                          {inv.invoiceStatus === SalesInvoiceStatus.DRAFT && (
                            <button
                              type="button"
                              disabled={isProcessing}
                              onClick={() => onIssueInvoice(inv)}
                              className="opc-link"
                            >
                              Phát hành
                            </button>
                          )}
                          {inv.invoiceStatus !== SalesInvoiceStatus.CANCELLED &&
                            inv.invoiceStatus !== SalesInvoiceStatus.PAID && (
                              <button
                                type="button"
                                disabled={isProcessing}
                                onClick={() => onCancelInvoice(inv)}
                                className="opc-link opc-link--danger"
                              >
                                Hủy
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="si-pagination">
          <span>
            Trang {page} / {totalPages} • Tổng {totalSalesInvoices} hóa đơn
          </span>
          <div className="si-page-btns">
            <button
              type="button"
              disabled={page <= 1 || isLoading}
              onClick={() => onChangePage(page - 1)}
              className="si-page-btn"
            >
              Trang trước
            </button>
            <button
              type="button"
              disabled={page >= totalPages || isLoading}
              onClick={() => onChangePage(page + 1)}
              className="si-page-btn"
            >
              Trang sau
            </button>
          </div>
        </div>
      </div>

      <Modal
        isOpen={isCreateOpen}
        onClose={onCloseCreate}
        title={
          editingInvoice
            ? `Cập nhật hóa đơn nháp ${editingInvoice.invoiceNumber}`
            : 'Lập hóa đơn bán ra mới'
        }
      >
        {isLoadingDetail ? (
          <LoadingState message="Đang tải chi tiết hóa đơn..." />
        ) : (
        <form onSubmit={onSubmitCreate} className="si-form">
          {!editingInvoice && (
            <>
              <div className="si-grid-2">
                <div>
                  <label className="si-label">
                    Khách hàng <span className="si-req">*</span>
                  </label>
                  <select
                    required
                    value={form.customerId}
                    onChange={(e) => onChangeForm({ ...form, customerId: e.target.value })}
                    className="si-input"
                  >
                    <option value="">-- Chọn khách hàng --</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.customerName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="si-label">Hợp đồng liên kết (tùy chọn)</label>
                  <select
                    value={form.contractId}
                    onChange={(e) => {
                      const nextContract = contracts.find((ct) => String(ct.id) === e.target.value);
                      onChangeForm({
                        ...form,
                        contractId: e.target.value,
                        customerId: nextContract?.customerId
                          ? String(nextContract.customerId)
                          : form.customerId,
                        subtotal:
                          nextContract && !form.subtotal
                            ? String(Number(nextContract.contractValue) || '')
                            : form.subtotal,
                      });
                    }}
                    className="si-input"
                  >
                    <option value="">-- Không gắn hợp đồng --</option>
                    {contracts.map((ct) => (
                      <option key={ct.id} value={ct.id}>
                        {ct.contractCode} • {ct.contractName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="si-grid-2">
                <div>
                  <label className="si-label">Số hóa đơn (để trống để tự sinh)</label>
                  <input
                    type="text"
                    placeholder="VD: HD-202612-0001"
                    value={form.invoiceNumber}
                    onChange={(e) => onChangeForm({ ...form, invoiceNumber: e.target.value })}
                    className="si-input"
                  />
                </div>

                <div>
                  <label className="si-label">Thuế suất GTGT (%)</label>
                  <select
                    value={form.taxRate}
                    onChange={(e) => onChangeForm({ ...form, taxRate: e.target.value })}
                    className="si-input"
                  >
                    <option value="10">10%</option>
                    <option value="8">8%</option>
                    <option value="0">0%</option>
                  </select>
                </div>
              </div>
            </>
          )}

          {editingInvoice && (
            <div>
              <label className="si-label">Thuế suất GTGT (%)</label>
              <select
                value={form.taxRate}
                onChange={(e) => onChangeForm({ ...form, taxRate: e.target.value })}
                className="si-input"
              >
                <option value="10">10%</option>
                <option value="8">8%</option>
                <option value="0">0%</option>
              </select>
            </div>
          )}

          <div className="si-grid-2">
            <div>
              <label className="si-label">Ngày lập hóa đơn</label>
              <input
                type="date"
                value={form.invoiceDate}
                onChange={(e) => onChangeForm({ ...form, invoiceDate: e.target.value })}
                className="si-input"
              />
            </div>

            <div>
              <label className="si-label">Hạn thanh toán</label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => onChangeForm({ ...form, dueDate: e.target.value })}
                className="si-input"
              />
            </div>
          </div>

          <div>
            <label className="si-label">
              Tiền trước thuế (VNĐ) <span className="si-req">*</span>
            </label>
            <input
              type="number"
              required
              min={1000}
              step={1000}
              placeholder="Ví dụ: 10000000"
              value={form.subtotal}
              onChange={(e) => onChangeForm({ ...form, subtotal: e.target.value })}
              className="si-input"
            />
          </div>

          <div className="si-total-preview">
            <span>
              VAT ({taxRateNum}%): <strong>{formatVND(computedTax)}</strong>
            </span>
            <span>
              Tổng thanh toán: <strong>{formatVND(computedTotal)}</strong>
            </span>
          </div>

          <div className="si-modal-footer">
            <Button variant="secondary" onClick={onCloseCreate}>
              Hủy bỏ
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmittingCreate}>
              {isSubmittingCreate
                ? 'Đang lưu...'
                : editingInvoice
                  ? 'Lưu thay đổi'
                  : 'Tạo hóa đơn nháp'}
            </Button>
          </div>
        </form>
        )}
      </Modal>
    </div>
  );
};
