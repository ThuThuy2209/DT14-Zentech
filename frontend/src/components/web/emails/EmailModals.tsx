import React from 'react';
import { Button, Modal } from '../../common';
import type { EmailAccountItem, EmailProviderType } from '../../../services/emailService';
import type {
  EmailAccountFormState,
  EmailSyncFormState,
} from '../../../pages/emails/emails.types';

interface EmailModalsProps {
  isAccountModalOpen: boolean;
  editingAccount: EmailAccountItem | null;
  accountForm: EmailAccountFormState;
  isSavingAccount: boolean;
  onCloseAccountModal: () => void;
  onChangeAccountForm: (next: EmailAccountFormState) => void;
  onSubmitAccount: (e: React.FormEvent) => void;

  syncTargetAccount: EmailAccountItem | null;
  syncForm: EmailSyncFormState;
  isSyncing: boolean;
  onCloseSyncModal: () => void;
  onChangeSyncForm: (next: EmailSyncFormState) => void;
  onSubmitSync: (e: React.FormEvent) => void;
}

const PROVIDER_HINTS: Record<EmailProviderType, { host: string; port: string }> = {
  GMAIL: { host: 'imap.gmail.com', port: '993' },
  OUTLOOK: { host: 'outlook.office365.com', port: '993' },
  CUSTOM: { host: '', port: '993' },
};

export const EmailModals: React.FC<EmailModalsProps> = ({
  isAccountModalOpen,
  editingAccount,
  accountForm,
  isSavingAccount,
  onCloseAccountModal,
  onChangeAccountForm,
  onSubmitAccount,
  syncTargetAccount,
  syncForm,
  isSyncing,
  onCloseSyncModal,
  onChangeSyncForm,
  onSubmitSync,
}) => {
  const handleProviderChange = (provider: EmailProviderType) => {
    const preset = PROVIDER_HINTS[provider];
    onChangeAccountForm({
      ...accountForm,
      provider,
      imapHost: provider === 'CUSTOM' ? accountForm.imapHost : preset.host,
      imapPort: preset.port,
      imapSecure: true,
    });
  };

  return (
    <>
      <Modal
        isOpen={isAccountModalOpen}
        onClose={onCloseAccountModal}
        title={
          editingAccount
            ? `Cập nhật hộp thư ${editingAccount.emailAddress}`
            : 'Kết nối hộp thư doanh nghiệp (IMAP)'
        }
        subtitle="Bỏ trống Email/Mật khẩu để dùng cấu hình mặc định của máy chủ, hoặc bỏ trống mật khẩu khi cập nhật để giữ mật khẩu cũ."
      >
        <form onSubmit={onSubmitAccount} className="eml-modal-form">
          <div className="eml-form-group">
            <label className="eml-field-label">Nhà cung cấp hộp thư</label>
            <select
              value={accountForm.provider}
              onChange={(e) => handleProviderChange(e.target.value as EmailProviderType)}
              className="eml-field-input"
            >
              <option value="GMAIL">Gmail (imap.gmail.com:993)</option>
              <option value="OUTLOOK">Outlook / Microsoft 365 (outlook.office365.com:993)</option>
              <option value="CUSTOM">Máy chủ IMAP riêng (Custom)</option>
            </select>
          </div>

          <div className="eml-form-group">
            <label className="eml-field-label">Địa chỉ Email</label>
            <input
              type="email"
              value={accountForm.emailAddress}
              onChange={(e) =>
                onChangeAccountForm({ ...accountForm, emailAddress: e.target.value })
              }
              placeholder="Ví dụ: ketoan@congty.vn (hoặc bỏ trống nếu dùng mặc định .env)"
              className="eml-field-input"
            />
          </div>

          <div className="eml-form-group">
            <label className="eml-field-label">Mật khẩu ứng dụng (App Password)</label>
            <input
              type="password"
              value={accountForm.password}
              onChange={(e) =>
                onChangeAccountForm({ ...accountForm, password: e.target.value })
              }
              placeholder={
                editingAccount
                  ? 'Để trống để giữ lại mật khẩu cũ đã mã hóa'
                  : 'Nhập App Password hoặc bỏ trống nếu dùng mặc định .env'
              }
              className="eml-field-input"
            />
          </div>

          {accountForm.provider === 'CUSTOM' && (
            <div className="eml-form-row">
              <div className="eml-form-group flex-1">
                <label className="eml-field-label">Máy chủ IMAP (Host) *</label>
                <input
                  type="text"
                  value={accountForm.imapHost}
                  onChange={(e) =>
                    onChangeAccountForm({ ...accountForm, imapHost: e.target.value })
                  }
                  placeholder="imap.domain.vn"
                  className="eml-field-input"
                />
              </div>

              <div className="eml-form-group w-28">
                <label className="eml-field-label">Cổng</label>
                <input
                  type="number"
                  min={1}
                  max={65535}
                  value={accountForm.imapPort}
                  onChange={(e) =>
                    onChangeAccountForm({ ...accountForm, imapPort: e.target.value })
                  }
                  className="eml-field-input"
                />
              </div>
            </div>
          )}

          {accountForm.provider === 'CUSTOM' && (
            <label className="eml-checkbox-row">
              <input
                type="checkbox"
                checked={accountForm.imapSecure}
                onChange={(e) =>
                  onChangeAccountForm({ ...accountForm, imapSecure: e.target.checked })
                }
              />
              <span>Bật kết nối bảo mật SSL/TLS trực tiếp (khuyến nghị cổng 993)</span>
            </label>
          )}

          <div className="eml-modal-foot">
            <Button variant="secondary" onClick={onCloseAccountModal} disabled={isSavingAccount}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" isLoading={isSavingAccount}>
              {editingAccount ? 'Lưu & Kiểm tra IMAP' : 'Kết nối ngay'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={!!syncTargetAccount}
        onClose={onCloseSyncModal}
        title={`Đồng bộ hộp thư ${syncTargetAccount?.emailAddress || ''}`}
        subtitle="Hệ thống tự động kéo thư mới, lưu tệp đính kèm và phân loại hóa đơn / khách hàng / hợp đồng."
      >
        <form onSubmit={onSubmitSync} className="eml-modal-form">
          <div className="eml-form-row">
            <div className="eml-form-group flex-1">
              <label className="eml-field-label">Thư mục hộp thư (Mailbox)</label>
              <input
                type="text"
                value={syncForm.mailbox}
                onChange={(e) => onChangeSyncForm({ ...syncForm, mailbox: e.target.value })}
                placeholder="INBOX"
                className="eml-field-input"
              />
            </div>

            <div className="eml-form-group w-36">
              <label className="eml-field-label">Số thư tối đa (1-50)</label>
              <input
                type="number"
                min={1}
                max={50}
                value={syncForm.limit}
                onChange={(e) => onChangeSyncForm({ ...syncForm, limit: e.target.value })}
                className="eml-field-input"
              />
            </div>
          </div>

          <div className="eml-form-group">
            <label className="eml-field-label">Chỉ đồng bộ từ ngày (tùy chọn)</label>
            <input
              type="date"
              value={syncForm.sinceDate}
              onChange={(e) => onChangeSyncForm({ ...syncForm, sinceDate: e.target.value })}
              className="eml-field-input"
            />
          </div>

          <div className="eml-modal-foot">
            <Button variant="secondary" onClick={onCloseSyncModal} disabled={isSyncing}>
              Đóng
            </Button>
            <Button type="submit" variant="primary" isLoading={isSyncing}>
              Bắt đầu đồng bộ
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
};
