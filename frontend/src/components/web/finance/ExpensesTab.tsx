// src/components/finance/ExpensesTab.tsx
import React from 'react';
import { Paperclip, RefreshCw, Receipt, X } from 'lucide-react';
import type { CreateExpensePayload, ExpenseItem } from '../../../services/financeService';
import { formatVnDate } from '../../../utils/dateVn';
import { SkeletonTableRows } from '../../common';
import './ExpensesTab.css';

interface ExpensesTabProps {
  expenses: ExpenseItem[];
  isLoading: boolean;
  onRefresh?: () => void;
  onViewExpense: (id: number) => void;
  onDeleteExpense: (id: number) => void;
  isModalOpen: boolean;
  onCloseModal: () => void;
  expenseForm: CreateExpensePayload;
  onChangeExpenseForm: (form: CreateExpensePayload) => void;
  selectedFile: File | null;
  onChangeSelectedFile: (file: File | null) => void;
  onSubmitExpense: (e: React.FormEvent) => void;
  isSubmitting: boolean;
  formatVND: (num: number) => string;
}

export const ExpensesTab: React.FC<ExpensesTabProps> = ({
  expenses,
  isLoading,
  onViewExpense,
  onDeleteExpense,
  isModalOpen,
  onCloseModal,
  expenseForm,
  onChangeExpenseForm,
  selectedFile,
  onChangeSelectedFile,
  onSubmitExpense,
  isSubmitting,
  formatVND,
}) => {
  return (
    <>
      <div className="space-y-4">
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Sổ theo dõi khoản chi phí phát sinh</h3>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 border-b border-slate-100 text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">STT</th>
                  <th className="py-3 px-4">DANH MỤC CHI PHÍ</th>
                  <th className="py-3 px-4">DIỄN GIẢI NỘI DUNG</th>
                  <th className="py-3 px-4 text-right">SỐ TIỀN</th>
                  <th className="py-3 px-4 text-center">NGÀY PHÁT SINH</th>
                  <th className="py-3 px-4 text-center">TRẠNG THÁI</th>
                  <th className="py-3 px-4 text-center">THAO TÁC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {isLoading ? (
                  <SkeletonTableRows rows={5} cols={7} />
                ) : expenses.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      <Receipt className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <p className="text-sm font-semibold text-slate-600">Chưa có bản ghi chi phí nào</p>
                      <p className="text-xs text-slate-400 mt-1">Bấm &quot;Tạo phiếu chi mới&quot; ở góc trên để ghi nhận</p>
                    </td>
                  </tr>
                ) : (
                  expenses.map((exp, idx) => {
                    const matchedSum = (exp.bankReconciliations || []).reduce(
                      (sum, r) => sum + Number(r.matchedAmount || 0),
                      0
                    );
                    const hasConfirmedMatch =
                      matchedSum > 0 || (exp._count?.bankReconciliations ?? 0) > 0;
                    const isPartialMatch =
                      matchedSum > 0 && matchedSum < Number(exp.amount || 0) - 0.005;
                    return (
                    <tr key={exp.id} className="expenses-table-row transition-colors">
                      <td
                        className="py-3.5 px-4 font-mono font-bold text-slate-400"
                        title={`ID hệ thống: #${exp.id}`}
                      >
                        {idx + 1}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900">{exp.category}</td>
                      <td className="py-3.5 px-4 text-slate-600">{exp.description || '—'}</td>
                      <td className="py-3.5 px-4 text-right font-extrabold text-[#145a32] text-sm whitespace-nowrap">
                        <div>{formatVND(exp.amount)}</div>
                        {isPartialMatch && (
                          <div className="text-[10.5px] font-semibold text-sky-700 mt-0.5">
                            Đã khớp: {formatVND(matchedSum)}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center font-mono text-slate-500 whitespace-nowrap">
                        {formatVnDate(exp.expenseDate)}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {isPartialMatch ? (
                          <span className="inline-flex items-center justify-center whitespace-nowrap px-2.5 py-1 rounded-md text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                            Đối chiếu 1 phần
                          </span>
                        ) : exp.status === 'PAID' ? (
                          <span className="inline-flex items-center justify-center whitespace-nowrap px-2.5 py-1 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Đã chi
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center whitespace-nowrap px-2.5 py-1 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            Chưa chi
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="opc-actions opc-actions--center">
                          <button
                            type="button"
                            onClick={() => onViewExpense(exp.id)}
                            className="opc-link opc-link--muted"
                          >
                            Chi tiết
                          </button>
                          {!hasConfirmedMatch && (
                            <button
                              type="button"
                              onClick={() => onDeleteExpense(exp.id)}
                              className="opc-link opc-link--danger"
                            >
                              Xóa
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
        </div>
      </div>

      {/* Modal tạo phiếu chi mới */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-lg w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-md bg-[#e8f5ee] text-[#197a42] flex items-center justify-center">
                  <Receipt className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">Ghi nhận khoản chi phí mới</h3>
                  <p className="text-xs text-slate-400">Đồng bộ vào Sổ chi phí & Báo cáo thuế</p>
                </div>
              </div>
              <button onClick={onCloseModal} className="text-slate-400 hover:text-slate-600 p-1 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={onSubmitExpense} className="pt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Danh mục chi phí <span className="text-rose-500">*</span>
                </label>
                <select
                  value={expenseForm.category}
                  onChange={(e) => onChangeExpenseForm({ ...expenseForm, category: e.target.value })}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-[#197a42]/20 focus:border-[#197a42]"
                >
                  <option value="Chi phí dịch vụ mua ngoài (TK 6427)">Chi phí dịch vụ mua ngoài (TK 6427)</option>
                  <option value="Chi phí công cụ dụng cụ (TK 6423)">Chi phí công cụ dụng cụ (TK 6423)</option>
                  <option value="Chi phí máy chủ & Hạ tầng Internet (TK 6427)">Chi phí máy chủ & Hạ tầng Internet (TK 6427)</option>
                  <option value="Chi phí bản quyền phần mềm (TK 6428)">Chi phí bản quyền phần mềm (TK 6428)</option>
                  <option value="Chi phí tiếp khách & Văn phòng (TK 6428)">Chi phí tiếp khách & Văn phòng (TK 6428)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Diễn giải nội dung</label>
                <input
                  type="text"
                  placeholder="Ví dụ: Thanh toán chi phí máy chủ AWS tháng 11/2026"
                  value={expenseForm.description}
                  onChange={(e) => onChangeExpenseForm({ ...expenseForm, description: e.target.value })}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#197a42]/20 focus:border-[#197a42]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Số tiền chi (VNĐ) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    placeholder="0"
                    value={expenseForm.amount || ''}
                    onChange={(e) => onChangeExpenseForm({ ...expenseForm, amount: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-[#197a42]/20 focus:border-[#197a42]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Ngày phát sinh</label>
                  <input
                    type="date"
                    required
                    value={expenseForm.expenseDate}
                    onChange={(e) => onChangeExpenseForm({ ...expenseForm, expenseDate: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#197a42]/20 focus:border-[#197a42]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Trạng thái thanh toán</label>
                <select
                  value={expenseForm.status}
                  onChange={(e) => onChangeExpenseForm({ ...expenseForm, status: e.target.value as 'PAID' | 'UNPAID' })}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-[#197a42]/20 focus:border-[#197a42]"
                >
                  <option value="PAID">Đã thanh toán (PAID)</option>
                  <option value="UNPAID">Chưa thanh toán (UNPAID)</option>
                </select>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                  <Paperclip className="w-3.5 h-3.5 text-slate-500" />
                  <span>Tài liệu đính kèm</span>
                  <span className="text-[11px] font-normal text-slate-400">(không bắt buộc)</span>
                </label>
                {selectedFile ? (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 bg-emerald-50/60 border border-emerald-200 rounded-md text-xs">
                    <span className="truncate font-medium text-emerald-900">
                      {selectedFile.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => onChangeSelectedFile(null)}
                      className="text-slate-400 hover:text-rose-600 p-0.5 rounded cursor-pointer shrink-0"
                      title="Gỡ tệp"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,.csv,.txt"
                    onChange={(e) => onChangeSelectedFile(e.target.files?.[0] || null)}
                    className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-slate-200 file:text-xs file:font-semibold file:bg-slate-50 file:text-slate-700 hover:file:bg-slate-100 cursor-pointer"
                  />
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onCloseModal}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-md transition-colors"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-[#197a42] hover:bg-[#145a32] text-white text-xs font-bold rounded-md shadow-sm shadow-[#197a42]/20 transition-all flex items-center gap-1.5"
                >
                  {isSubmitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSubmitting ? 'Đang lưu...' : 'Ghi nhận chi phí'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
