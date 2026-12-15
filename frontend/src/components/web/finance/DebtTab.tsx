// src/components/web/finance/DebtTab.tsx
import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Mail,
  Sparkles,
  ShieldCheck,
  X,
  Edit3,
  Send,
  RefreshCw,
  DollarSign,
} from 'lucide-react';
import type {
  DebtDraftFormState,
  DebtPaymentFormState,
  DebtRecord,
  DebtTabType,
} from '../../../pages/finance/finance.types';
import type { ReceivableSummary } from '../../../services/receivableService';
import { SkeletonTableRows } from '../../common';
import './DebtTab.css';

interface DebtTabProps {
  debts: DebtRecord[];
  allCount: number;
  overdueCount: number;
  inTermCount: number;
  isLoading: boolean;
  summary: ReceivableSummary | null;
  debtTab: DebtTabType;
  onChangeDebtTab: (tab: DebtTabType) => void;
  onRefresh: () => void;
  selectedDebt: DebtRecord | null;
  showEmailModal: boolean;
  isCreatingDraft: boolean;
  isSendingEmail: boolean;
  emailDraft: DebtDraftFormState;
  onChangeEmailDraft: (draft: DebtDraftFormState) => void;
  onOpenEmailModal: (debt: DebtRecord) => void;
  onCloseEmailModal: () => void;
  onSendEmail: () => void;
  showPaymentModal: boolean;
  isSubmittingPayment: boolean;
  paymentForm: DebtPaymentFormState;
  onChangePaymentForm: (form: DebtPaymentFormState) => void;
  onOpenPaymentModal: (debt: DebtRecord) => void;
  onClosePaymentModal: () => void;
  onSubmitPayment: (e: React.FormEvent) => void;
  formatVND: (num: number) => string;
}

export const DebtTab: React.FC<DebtTabProps> = ({
  debts,
  allCount,
  overdueCount,
  inTermCount,
  isLoading,
  summary,
  debtTab,
  onChangeDebtTab,
  onRefresh,
  selectedDebt,
  showEmailModal,
  isCreatingDraft,
  isSendingEmail,
  emailDraft,
  onChangeEmailDraft,
  onOpenEmailModal,
  onCloseEmailModal,
  onSendEmail,
  showPaymentModal,
  isSubmittingPayment,
  paymentForm,
  onChangePaymentForm,
  onOpenPaymentModal,
  onClosePaymentModal,
  onSubmitPayment,
  formatVND,
}) => {
  const [isEditingDraft, setIsEditingDraft] = useState(false);

  return (
    <>
      <div className="debt-card">
        <div className="debt-card-header">
          <div className="debt-card-title-row">
            <h2 className="debt-card-title">Danh sách theo dõi công nợ khách hàng</h2>
            <span className="debt-count-chip">{allCount} khoản</span>
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="p-1.5 text-slate-400 hover:text-[#197a42] rounded-md transition-colors cursor-pointer"
              title="Làm mới danh sách công nợ"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="debt-filter-group">
            <button
              type="button"
              onClick={() => onChangeDebtTab('all')}
              className={`debt-filter-btn ${debtTab === 'all' ? 'debt-filter-btn--active' : ''}`}
            >
              Tất cả ({allCount})
            </button>
            <button
              type="button"
              onClick={() => onChangeDebtTab('overdue')}
              className={`debt-filter-btn ${debtTab === 'overdue' ? 'debt-filter-btn--overdue' : ''}`}
            >
              Quá hạn ({overdueCount})
            </button>
            <button
              type="button"
              onClick={() => onChangeDebtTab('in_term')}
              className={`debt-filter-btn ${debtTab === 'in_term' ? 'debt-filter-btn--interm' : ''}`}
            >
              Trong hạn ({inTermCount})
            </button>
          </div>
        </div>

        {summary && (
          <div className="debt-summary-strip">
            <div className="debt-summary-box">
              <div className="debt-summary-label">Tổng đã xuất hóa đơn</div>
              <div className="debt-summary-val">{formatVND(Number(summary.totalInvoiced || 0))}</div>
            </div>
            <div className="debt-summary-box">
              <div className="debt-summary-label">Đã thu về</div>
              <div className="debt-summary-val debt-summary-val--success">
                {formatVND(Number(summary.totalCollected || 0))}
              </div>
            </div>
            <div className="debt-summary-box">
              <div className="debt-summary-label">Còn phải thu / Quá hạn</div>
              <div className="debt-summary-val debt-summary-val--danger">
                {formatVND(Number(summary.totalOutstanding || 0))}
              </div>
            </div>
          </div>
        )}

        <div className="debt-table-wrap">
          <table className="debt-table">
            <thead className="debt-thead">
              <tr>
                <th>KHÁCH HÀNG & DOANH NGHIỆP</th>
                <th>HỢP ĐỒNG / HÓA ĐƠN</th>
                <th className="text-right">GIÁ TRỊ</th>
                <th className="text-right">ĐÃ THANH TOÁN</th>
                <th className="text-right">CÒN NỢ LẠI</th>
                <th className="text-center">TRẠNG THÁI HẠN NỢ</th>
              </tr>
            </thead>
            <tbody className="debt-tbody">
              {isLoading ? (
                <SkeletonTableRows rows={5} cols={6} />
              ) : debts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center text-slate-400 py-8">
                    Không có khoản công nợ nào phù hợp với bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                debts.map((item) => (
                  <tr key={item.id} className={item.isOverdue ? 'debt-row-overdue' : ''}>
                    <td>
                      <div className="flex items-center gap-3">
                        <div className={`debt-avatar ${item.avatarBg}`}>{item.avatarText}</div>
                        <div>
                          <p className="font-bold text-slate-900">{item.companyName}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            MST: {item.taxId} • {item.city}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="font-bold text-[#197a42]">{item.contractCode}</span>
                      <p className="text-[11px] text-slate-500 mt-0.5">{item.contractName}</p>
                    </td>
                    <td className="text-right font-semibold text-slate-800">
                      {formatVND(item.totalValue)}
                    </td>
                    <td className="text-right font-medium text-slate-600">
                      {formatVND(item.paidValue)}
                    </td>
                    <td className="text-right">
                      <span
                        className={`font-extrabold text-sm ${
                          item.isOverdue ? 'text-rose-600' : 'text-slate-900'
                        }`}
                      >
                        {formatVND(item.remainingDebt)}
                      </span>
                    </td>
                    <td className="text-center">
                      {item.isOverdue ? (
                        <div className="flex flex-col items-center">
                          <span className="debt-status-badge debt-status-badge--overdue">
                            <AlertTriangle className="w-3 h-3" />
                            {item.dueDateText}
                          </span>
                          <div className="debt-actions-col">
                            <button
                              type="button"
                              onClick={() => {
                                setIsEditingDraft(false);
                                onOpenEmailModal(item);
                              }}
                              className="debt-action-btn debt-action-btn--remind"
                            >
                              <Mail className="w-3 h-3" />
                              <span>Duyệt Email Nhắc Nợ</span>
                            </button>
                            {item.remainingDebt > 0 && item.salesInvoiceId && (
                              <button
                                type="button"
                                onClick={() => onOpenPaymentModal(item)}
                                className="debt-action-btn debt-action-btn--pay"
                              >
                                <DollarSign className="w-3 h-3" />
                                <span>Thu tiền</span>
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center">
                          <span className="debt-status-badge debt-status-badge--ok">
                            <CheckCircle2 className="w-3 h-3" />
                            {item.dueDateText}
                          </span>
                          {item.remainingDebt > 0 && item.salesInvoiceId && (
                            <div className="debt-actions-col">
                              <button
                                type="button"
                                onClick={() => onOpenPaymentModal(item)}
                                className="debt-action-btn debt-action-btn--pay"
                              >
                                <DollarSign className="w-3 h-3" />
                                <span>Ghi nhận thu tiền</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Duyệt Email Nhắc Nợ AI */}
      {showEmailModal && selectedDebt && (
        <div className="debt-modal-backdrop">
          <div className="debt-modal-box">
            <div className="flex items-start justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-md bg-[#e8f5ee] text-[#197a42] flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-base text-slate-900">Duyệt Email Nhắc Nợ</h3>
                    <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
                      Soạn bởi Trợ lý AI OPC SmartOffice
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {emailDraft.approvalId
                      ? `Bản nháp #${emailDraft.approvalId} • Chờ bạn phê duyệt`
                      : 'Tối ưu hóa văn phong trang trọng, giữ vững quan hệ đối tác B2B'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseEmailModal}
                className="text-slate-400 hover:text-slate-600 p-1 rounded cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isCreatingDraft ? (
              <div className="py-10 text-center text-xs text-slate-500">
                <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-[#197a42]" />
                AI đang tổng hợp công nợ & soạn bản nháp email nhắc nợ...
              </div>
            ) : (
              <div className="py-4 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-md border border-slate-100 text-xs">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase">
                      NGƯỜI NHẬN CHÍNH (TO):
                    </span>
                    {isEditingDraft ? (
                      <input
                        type="email"
                        value={emailDraft.recipient}
                        onChange={(e) =>
                          onChangeEmailDraft({ ...emailDraft, recipient: e.target.value })
                        }
                        className="debt-input mt-1"
                      />
                    ) : (
                      <>
                        <p className="font-bold text-slate-900 mt-0.5">{emailDraft.recipient}</p>
                        <p className="text-[11px] text-slate-500">{selectedDebt.companyName}</p>
                      </>
                    )}
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase">
                      CÔNG NỢ CÒN LẠI:
                    </span>
                    <p className="font-bold text-rose-600 mt-0.5">
                      {formatVND(selectedDebt.remainingDebt)}
                    </p>
                    <p className="text-[11px] text-slate-500">{selectedDebt.contractCode}</p>
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">TIÊU ĐỀ THƯ:</span>
                  {isEditingDraft ? (
                    <input
                      type="text"
                      value={emailDraft.subject}
                      onChange={(e) =>
                        onChangeEmailDraft({ ...emailDraft, subject: e.target.value })
                      }
                      className="debt-input mt-1"
                    />
                  ) : (
                    <div className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200 rounded-md mt-1">
                      <span className="text-xs font-bold text-slate-900">{emailDraft.subject}</span>
                    </div>
                  )}
                </div>

                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">
                    NỘI DUNG THƯ ĐIỆN TỬ:
                  </span>
                  {isEditingDraft ? (
                    <textarea
                      value={emailDraft.content}
                      onChange={(e) =>
                        onChangeEmailDraft({ ...emailDraft, content: e.target.value })
                      }
                      className="debt-textarea mt-1"
                    />
                  ) : (
                    <div className="debt-email-preview mt-1">{emailDraft.content}</div>
                  )}
                </div>

                <div className="flex items-start gap-2.5 p-3 rounded-md bg-[#e8f5ee]/70 border border-[#bce3cc] text-xs text-[#104929]">
                  <ShieldCheck className="w-4 h-4 text-[#197a42] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-[#104929]">Quy trình kiểm soát &amp; phê duyệt bắt buộc</p>
                    <p className="text-[11px] text-[#145a32] mt-0.5">
                      Email chỉ được gửi đi qua cổng SMTP khi có sự phê duyệt trực tiếp của bạn.
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsEditingDraft((prev) => !prev)}
                className="flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-md transition-colors cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{isEditingDraft ? 'Xem trước văn bản' : 'Sửa lời văn'}</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onCloseEmailModal}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-md transition-colors cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  onClick={onSendEmail}
                  disabled={isCreatingDraft || isSendingEmail}
                  className="flex items-center gap-1.5 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-md shadow-sm transition-all disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {isSendingEmail ? 'Đang gửi email...' : 'Phê duyệt & Gửi thư ngay'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Ghi nhận thu tiền công nợ */}
      {showPaymentModal && selectedDebt && (
        <div className="debt-modal-backdrop">
          <form onSubmit={onSubmitPayment} className="debt-modal-box debt-modal-box--sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-sm text-slate-900">Ghi nhận thanh toán công nợ</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {selectedDebt.companyName} • Còn nợ {formatVND(selectedDebt.remainingDebt)}
                </p>
              </div>
              <button
                type="button"
                onClick={onClosePaymentModal}
                className="text-slate-400 hover:text-slate-600 p-1 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Số tiền thu (VNĐ)</label>
                <input
                  type="number"
                  min={1000}
                  max={selectedDebt.remainingDebt}
                  required
                  value={paymentForm.amount}
                  onChange={(e) => onChangePaymentForm({ ...paymentForm, amount: e.target.value })}
                  className="debt-input"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Phương thức</label>
                <select
                  value={paymentForm.paymentMethod}
                  onChange={(e) =>
                    onChangePaymentForm({
                      ...paymentForm,
                      paymentMethod: e.target.value as DebtPaymentFormState['paymentMethod'],
                    })
                  }
                  className="debt-input"
                >
                  <option value="BANK_TRANSFER">Chuyển khoản ngân hàng</option>
                  <option value="CASH">Tiền mặt</option>
                  <option value="CREDIT_CARD">Thẻ tín dụng</option>
                  <option value="OTHER">Khác</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Mã giao dịch / Tham chiếu
                </label>
                <input
                  type="text"
                  placeholder="VD: FT26120912345"
                  value={paymentForm.transactionReference}
                  onChange={(e) =>
                    onChangePaymentForm({ ...paymentForm, transactionReference: e.target.value })
                  }
                  className="debt-input"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Ghi chú</label>
                <input
                  type="text"
                  placeholder="Thanh toán đợt..."
                  value={paymentForm.note}
                  onChange={(e) => onChangePaymentForm({ ...paymentForm, note: e.target.value })}
                  className="debt-input"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={onClosePaymentModal}
                className="px-4 py-2 border border-slate-200 rounded-md text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={isSubmittingPayment}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {isSubmittingPayment ? 'Đang lưu...' : 'Xác nhận đã thu'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
};
