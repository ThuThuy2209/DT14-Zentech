import React from 'react';
import {
  CheckCircle2,
  Mail,
  PlugZap,
  RefreshCw,
  Settings2,
  Trash2,
  Unplug,
  AlertCircle,
} from 'lucide-react';
import type { EmailAccountItem } from '../../../services/emailService';
import { formatVnDateTime } from '../../../utils/dateVn';
import { Button, SkeletonCardList } from '../../common';

interface EmailAccountsSectionProps {
  accounts: EmailAccountItem[];
  isLoading: boolean;
  testingAccountId: number | null;
  syncingAccountId: number | null;
  disconnectingAccountId: number | null;
  deletingAccountId: number | null;
  onOpenConnectNew: () => void;
  onOpenEditAccount: (acc: EmailAccountItem) => void;
  onTestConnection: (acc: EmailAccountItem) => void;
  onOpenSyncModal: (acc: EmailAccountItem) => void;
  onDisconnect: (acc: EmailAccountItem) => void;
  onDelete: (acc: EmailAccountItem) => void;
}

const getConnectionMeta = (status: string) => {
  switch (status) {
    case 'CONNECTED':
      return {
        label: 'Đã kết nối',
        badgeClass: 'eml-badge eml-badge--green',
        icon: CheckCircle2,
      };
    case 'ERROR':
      return {
        label: 'Lỗi kết nối',
        badgeClass: 'eml-badge eml-badge--rose',
        icon: AlertCircle,
      };
    default:
      return {
        label: 'Đã ngắt kết nối',
        badgeClass: 'eml-badge eml-badge--slate',
        icon: Unplug,
      };
  }
};

export const EmailAccountsSection: React.FC<EmailAccountsSectionProps> = ({
  accounts,
  isLoading,
  testingAccountId,
  syncingAccountId,
  disconnectingAccountId,
  deletingAccountId,
  onOpenConnectNew,
  onOpenEditAccount,
  onTestConnection,
  onOpenSyncModal,
  onDisconnect,
  onDelete,
}) => {
  return (
    <section className="eml-panel">
      <div className="eml-panel-head">
        <div>
          <h2 className="eml-panel-title">Tài khoản Email doanh nghiệp (Nhận & Gửi)</h2>
          <p className="eml-panel-sub">
            Kết nối Gmail, Outlook hoặc máy chủ riêng để nhận thư (IMAP), phân loại chứng từ, đẩy OCR và gửi email báo giá (SMTP)
          </p>
        </div>
        <Button variant="primary" onClick={onOpenConnectNew}>
          <PlugZap className="w-3.5 h-3.5" />
          <span>Kết nối tài khoản email</span>
        </Button>
      </div>

      {isLoading && accounts.length === 0 ? (
        <div className="p-4">
          <SkeletonCardList count={2} cols={2} />
        </div>
      ) : accounts.length === 0 ? (
        <div className="eml-empty-strip">
          <div className="eml-empty-strip-info">
            <Mail className="w-5 h-5 text-[#145a32] shrink-0" />
            <div>
              <div className="font-semibold text-slate-800 text-[13px]">
                Chưa có tài khoản email doanh nghiệp nào được kết nối
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Bấm “Kết nối tài khoản email” để nhập tài khoản dùng chung cho nhận (IMAP) & gửi (SMTP), hoặc dùng nhanh cấu hình mặc định.
              </div>
            </div>
          </div>
          <Button variant="primary" onClick={onOpenConnectNew}>
            <PlugZap className="w-3.5 h-3.5" />
            <span>Thiết lập ngay</span>
          </Button>
        </div>
      ) : (
        <div className="eml-accounts-grid">
          {accounts.map((acc) => {
            const conn = getConnectionMeta(acc.connectionStatus);
            const ConnIcon = conn.icon;
            const msgCount = acc._count?.messages ?? 0;
            const isTesting = testingAccountId === acc.id;
            const isSyncing = syncingAccountId === acc.id;
            const isDisconnecting = disconnectingAccountId === acc.id;
            const isDeleting = deletingAccountId === acc.id;

            return (
              <div key={acc.id} className="eml-account-card">
                <div className="eml-account-top">
                  <div className="eml-account-id">
                    <div className="eml-account-avatar">
                      <Mail className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="eml-account-email" title={acc.emailAddress}>
                        {acc.emailAddress}
                      </div>
                      <div className="eml-account-meta">
                        <span>{acc.provider}</span>
                        <span>•</span>
                        <span>{msgCount} thư đã lưu</span>
                        <span>•</span>
                        <span>
                          Đồng bộ: {acc.lastSyncAt ? formatVnDateTime(acc.lastSyncAt) : 'Chưa đồng bộ'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <span className={conn.badgeClass}>
                    <ConnIcon className="w-3 h-3" />
                    <span>{conn.label}</span>
                  </span>
                </div>

                <div className="eml-account-actions">
                  <button
                    type="button"
                    onClick={() => onOpenSyncModal(acc)}
                    disabled={isSyncing || !acc.hasCredentials}
                    className="eml-action-btn eml-action-btn--primary"
                    title={
                      acc.hasCredentials
                        ? 'Kéo email mới từ hộp thư IMAP'
                        : 'Cần cập nhật mật khẩu ứng dụng để đồng bộ'
                    }
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                    <span>{isSyncing ? 'Đang đồng bộ...' : 'Đồng bộ IMAP'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onTestConnection(acc)}
                    disabled={isTesting || !acc.hasCredentials}
                    className="eml-action-btn"
                  >
                    <PlugZap className="w-3.5 h-3.5" />
                    <span>{isTesting ? 'Đang kiểm tra...' : 'Kiểm tra'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenEditAccount(acc)}
                    className="eml-action-btn"
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                    <span>Cấu hình</span>
                  </button>

                  {(acc.connectionStatus !== 'DISCONNECTED' || acc.hasCredentials) && (
                    <button
                      type="button"
                      onClick={() => onDisconnect(acc)}
                      disabled={isDisconnecting}
                      className="eml-action-btn eml-action-btn--amber"
                    >
                      <Unplug className="w-3.5 h-3.5" />
                      <span>{isDisconnecting ? 'Đang ngắt...' : 'Ngắt kết nối'}</span>
                    </button>
                  )}

                  {msgCount === 0 && (
                    <button
                      type="button"
                      onClick={() => onDelete(acc)}
                      disabled={isDeleting}
                      className="eml-action-btn eml-action-btn--danger"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isDeleting ? 'Đang xóa...' : 'Xóa'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
