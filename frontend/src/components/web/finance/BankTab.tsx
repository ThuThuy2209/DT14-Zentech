// src/components/web/finance/BankTab.tsx
import React from 'react';
import { FileSpreadsheet, Trash2, X, Power, RefreshCw, Pencil, Plus } from 'lucide-react';
import type {
  BankAccountItem,
  BankStatementItem,
  BankTransactionItem,
  CreateBankAccountPayload,
} from '../../../services/financeService';
import {
  getBankStatementStatusLabel,
  resolveStatementAccountLabel,
} from '../../../services/financeService';
import { formatVnDate, formatVnDateTime } from '../../../utils/dateVn';
import {
  Button,
  LoadingState,
  Modal,
  SkeletonCardList,
  SkeletonTableRows,
} from '../../common';
import './BankTab.css';

interface BankTabProps {
  bankAccounts: BankAccountItem[];
  transactions: BankTransactionItem[];
  bankStatements: BankStatementItem[];
  isLoading: boolean;
  showUploadModal: boolean;
  onOpenUploadModal: () => void;
  onCloseUploadModal: () => void;
  uploadAccountId: string;
  onChangeUploadAccountId: (id: string) => void;
  uploadFile: File | null;
  onChangeUploadFile: (file: File | null) => void;
  isUploadingStatement: boolean;
  onSubmitUpload: (e: React.FormEvent) => void;
  onDeleteStatement: (id: number) => void;
  isAccountModalOpen?: boolean;
  editingAccount?: BankAccountItem | null;
  isLoadingAccountDetail?: boolean;
  isSubmittingAccount?: boolean;
  accountForm?: CreateBankAccountPayload;
  onChangeAccountForm?: (form: CreateBankAccountPayload) => void;
  onOpenCreateAccount?: () => void;
  onOpenEditAccount?: (account: BankAccountItem) => void;
  onCloseAccountModal?: () => void;
  onSubmitAccount?: (e: React.FormEvent) => void;
  onToggleAccountStatus?: (account: BankAccountItem) => void;
  onDeleteAccount?: (account: BankAccountItem) => void;
  formatVND: (num: number) => string;
}

export const BankTab: React.FC<BankTabProps> = ({
  bankAccounts,
  transactions,
  bankStatements,
  isLoading,
  showUploadModal,
  onOpenUploadModal,
  onCloseUploadModal,
  uploadAccountId,
  onChangeUploadAccountId,
  uploadFile,
  onChangeUploadFile,
  isUploadingStatement,
  onSubmitUpload,
  onDeleteStatement,
  isAccountModalOpen = false,
  editingAccount = null,
  isLoadingAccountDetail = false,
  isSubmittingAccount = false,
  accountForm,
  onChangeAccountForm,
  onOpenCreateAccount,
  onOpenEditAccount,
  onCloseAccountModal,
  onSubmitAccount,
  onToggleAccountStatus,
  onDeleteAccount,
  formatVND,
}) => {
  return (
    <>
      <div className="space-y-4">
        {/* Danh sách tài khoản ngân hàng */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {isLoading ? (
            <div className="col-span-1 lg:col-span-2">
              <SkeletonCardList count={2} cols={2} />
            </div>
          ) : bankAccounts.length === 0 ? (
            <div className="p-6 bg-white rounded-lg border border-slate-200 col-span-1 lg:col-span-2 text-center space-y-3">
              <p className="text-slate-500 text-xs">
                Chưa có tài khoản ngân hàng nào trong hệ thống.
              </p>
              {onOpenCreateAccount && (
                <Button variant="primary" onClick={onOpenCreateAccount}>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm tài khoản ngân hàng đầu tiên</span>
                </Button>
              )}
            </div>
          ) : (
            bankAccounts.map((acc) => {
              const isActive = acc.status === 'ACTIVE';
              return (
                <div
                  key={acc.id}
                  className="bank-account-card bg-white p-5 rounded-lg border border-slate-200 shadow-sm flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center flex-wrap gap-2">
                      <span className="text-xs font-bold text-[#145a32]">{acc.bankName}</span>
                      <span
                        className={`inline-flex items-center whitespace-nowrap text-[10px] px-2 py-0.5 rounded font-semibold ${
                          isActive
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}
                      >
                        {isActive ? 'Đang hoạt động' : 'Ngừng sử dụng'}
                      </span>
                    </div>
                    <p className="text-lg font-mono font-extrabold text-slate-900 mt-1">
                      {acc.accountNumber}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {acc.accountHolder} • {acc.currency || 'VND'}
                      {acc.branch ? ` • ${acc.branch}` : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0 flex flex-col items-end gap-2">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-semibold">
                        Số dư hiện tại
                      </span>
                      <p className="text-base font-extrabold text-emerald-600 mt-0.5 whitespace-nowrap">
                        {formatVND(acc.currentBalance)}
                      </p>
                    </div>
                    {(onOpenEditAccount || onToggleAccountStatus || onDeleteAccount) && (
                      <div className="flex items-center gap-1.5">
                        {onOpenEditAccount && (
                          <button
                            type="button"
                            onClick={() => onOpenEditAccount(acc)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                            title="Cập nhật thông tin tài khoản"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Sửa</span>
                          </button>
                        )}
                        {onToggleAccountStatus && (
                          <button
                            type="button"
                            onClick={() => onToggleAccountStatus(acc)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                            title={isActive ? 'Ngừng sử dụng tài khoản' : 'Kích hoạt lại tài khoản'}
                          >
                            <Power className="w-3 h-3" />
                            <span>{isActive ? 'Tạm ngừng' : 'Kích hoạt'}</span>
                          </button>
                        )}
                        {onDeleteAccount && (
                          <button
                            type="button"
                            onClick={() => onDeleteAccount(acc)}
                            className="p-1.5 rounded border border-slate-200 text-slate-400 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 cursor-pointer"
                            title="Xóa tài khoản ngân hàng"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Bảng giao dịch ngân hàng */}
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Giao dịch ngân hàng & Đối soát tự động</h3>
              <p className="text-xs text-slate-500">Đối chiếu sao kê với hóa đơn bán ra / mua vào</p>
            </div>
            <button
              onClick={onOpenUploadModal}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#197a42] text-white rounded-md text-xs font-semibold hover:bg-[#145a32] transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Tải lên sao kê</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 border-b border-slate-100 text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">NGÀY GD</th>
                  <th className="py-3 px-4">NỘI DUNG CHUYỂN KHOẢN</th>
                  <th className="py-3 px-4 text-right">SỐ TIỀN</th>
                  <th className="py-3 px-4 text-center">LOẠI GD</th>
                  <th className="py-3 px-4 text-center">ĐỐI SOÁT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {isLoading ? (
                  <SkeletonTableRows rows={5} cols={5} />
                ) : transactions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400 text-xs">
                      Chưa có giao dịch sao kê nào. Tải lên sao kê để hệ thống tự động đối chiếu.
                    </td>
                  </tr>
                ) : (
                  transactions.map((tx) => {
                    const credit = Number(tx.creditAmount ?? 0);
                    const debit = Number(tx.debitAmount ?? 0);
                    const hasSplit = credit > 0 || debit > 0;
                    const isCredit = hasSplit
                      ? credit >= debit
                      : String(tx.type || '').toUpperCase() === 'CREDIT';
                    const txAmount = hasSplit
                      ? isCredit
                        ? credit
                        : debit
                      : Math.abs(Number(tx.amount ?? 0));

                    return (
                      <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-4 font-mono text-slate-500 whitespace-nowrap">
                          {formatVnDate(tx.transactionDate)}
                        </td>
                        <td className="py-3.5 px-4 font-medium text-slate-900">{tx.description}</td>
                        <td
                          className={`py-3.5 px-4 text-right font-extrabold whitespace-nowrap ${
                            isCredit ? 'text-emerald-600' : 'text-slate-900'
                          }`}
                        >
                          {isCredit ? `+${formatVND(txAmount)}` : `-${formatVND(txAmount)}`}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span
                            className={`inline-flex items-center justify-center whitespace-nowrap px-2 py-0.5 rounded text-[10px] font-bold ${
                              isCredit ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {isCredit ? 'Tiền vào' : 'Tiền ra'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span className="inline-flex items-center justify-center whitespace-nowrap px-2 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                            {tx.reconciliationStatus === 'RECONCILED' ? '✓ Đã gạch nợ' : 'Chờ đối soát'}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Danh sách đợt sao kê đã tải lên */}
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Lịch sử tệp sao kê đã tải lên</h3>
              <p className="text-xs text-slate-500">Quản lý các đợt import file Excel/CSV ngân hàng</p>
            </div>
            <span className="text-xs font-bold text-slate-500">{bankStatements.length} đợt</span>
          </div>
          <div className="divide-y divide-slate-100">
            {isLoading && bankStatements.length === 0 ? (
              <div className="p-4">
                <SkeletonCardList count={2} />
              </div>
            ) : bankStatements.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                Chưa có tệp sao kê nào được tải lên.
              </div>
            ) : (
              bankStatements.map((stmt) => (
                <div key={stmt.id} className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50/70 text-xs">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-md bg-emerald-50 text-emerald-600 flex items-center justify-center">
                      <FileSpreadsheet className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-800">{stmt.fileName}</p>
                      <p className="text-[11px] text-slate-500">
                        {resolveStatementAccountLabel(stmt, bankAccounts)} •{' '}
                        {stmt._count?.transactions ?? stmt.totalTransactions ?? 0} giao dịch •{' '}
                        {formatVnDateTime(stmt.importedAt || stmt.uploadedAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="inline-flex items-center justify-center whitespace-nowrap px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                      {getBankStatementStatusLabel(stmt.status)}
                    </span>
                    <button
                      onClick={() => onDeleteStatement(stmt.id)}
                      className="p-1.5 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded transition-colors"
                      title="Xóa đợt sao kê"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Modal upload file sao kê */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-md bg-[#e8f5ee] text-[#197a42] flex items-center justify-center">
                  <FileSpreadsheet className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">Tải lên File Sao kê Ngân hàng</h3>
                  <p className="text-xs text-slate-400">Hỗ trợ định dạng .xlsx, .xls, .csv</p>
                </div>
              </div>
              <button onClick={onCloseUploadModal} className="text-slate-400 hover:text-slate-600 p-1 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={onSubmitUpload} className="pt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Chọn Tài khoản Ngân hàng <span className="text-rose-500">*</span>
                </label>
                <select
                  value={uploadAccountId}
                  onChange={(e) => onChangeUploadAccountId(e.target.value)}
                  required
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-[#197a42]/20 focus:border-[#197a42]"
                >
                  {bankAccounts.length === 0 ? (
                    <option value="1">Tài khoản mặc định (#1)</option>
                  ) : (
                    bankAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.bankName} - {acc.accountNumber} ({acc.accountHolder})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tệp sao kê (.xlsx, .xls, .csv) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  required
                  onChange={(e) => onChangeUploadFile(e.target.files?.[0] || null)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-[#e8f5ee] file:text-[#145a32] hover:file:bg-[#d1ecdc]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onCloseUploadModal}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-md"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isUploadingStatement || !uploadFile}
                  className="px-5 py-2 bg-[#197a42] hover:bg-[#145a32] disabled:opacity-50 text-white text-xs font-bold rounded-md shadow-sm flex items-center gap-1.5"
                >
                  {isUploadingStatement && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isUploadingStatement ? 'Đang tải lên...' : 'Tải lên & Bóc tách'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal thêm / cập nhật tài khoản ngân hàng */}
      {accountForm && onChangeAccountForm && onCloseAccountModal && onSubmitAccount && (
        <Modal
          isOpen={isAccountModalOpen}
          onClose={onCloseAccountModal}
          title={editingAccount ? 'Cập nhật tài khoản ngân hàng' : 'Thêm tài khoản ngân hàng mới'}
        >
          {isLoadingAccountDetail ? (
            <LoadingState message="Đang tải thông tin tài khoản..." />
          ) : (
            <form onSubmit={onSubmitAccount} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tên ngân hàng <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={150}
                  value={accountForm.bankName}
                  onChange={(e) =>
                    onChangeAccountForm({ ...accountForm, bankName: e.target.value })
                  }
                  placeholder="VD: Vietcombank CN TP.HCM"
                  className="w-full px-3 py-2 border border-slate-200 rounded-md text-xs text-slate-900 focus:outline-none focus:border-[#197a42]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Số tài khoản (6–20 số) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    pattern="\d{6,20}"
                    value={accountForm.accountNumber}
                    onChange={(e) =>
                      onChangeAccountForm({ ...accountForm, accountNumber: e.target.value })
                    }
                    placeholder="VD: 102099000001"
                    className="w-full px-3 py-2 border border-slate-200 rounded-md text-xs font-mono text-slate-900 focus:outline-none focus:border-[#197a42]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Loại tiền tệ
                  </label>
                  <select
                    value={accountForm.currency || 'VND'}
                    onChange={(e) =>
                      onChangeAccountForm({ ...accountForm, currency: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-md text-xs text-slate-900 focus:outline-none focus:border-[#197a42]"
                  >
                    <option value="VND">VND (Việt Nam Đồng)</option>
                    <option value="USD">USD (Đô la Mỹ)</option>
                    <option value="EUR">EUR (Euro)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tên chủ tài khoản <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={150}
                  value={accountForm.accountHolder}
                  onChange={(e) =>
                    onChangeAccountForm({ ...accountForm, accountHolder: e.target.value })
                  }
                  placeholder="VD: CONG TY TNHH MTV ABC"
                  className="w-full px-3 py-2 border border-slate-200 rounded-md text-xs text-slate-900 focus:outline-none focus:border-[#197a42]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Trạng thái
                </label>
                <select
                  value={accountForm.status || 'ACTIVE'}
                  onChange={(e) =>
                    onChangeAccountForm({
                      ...accountForm,
                      status: e.target.value as 'ACTIVE' | 'INACTIVE',
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-200 rounded-md text-xs text-slate-900 focus:outline-none focus:border-[#197a42]"
                >
                  <option value="ACTIVE">Đang hoạt động</option>
                  <option value="INACTIVE">Ngừng sử dụng</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <Button variant="secondary" onClick={onCloseAccountModal}>
                  Hủy
                </Button>
                <Button type="submit" variant="primary" isLoading={isSubmittingAccount}>
                  {isSubmittingAccount
                    ? 'Đang lưu...'
                    : editingAccount
                      ? 'Cập nhật tài khoản'
                      : 'Thêm tài khoản'}
                </Button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </>
  );
};
