import React, { useState } from 'react';
import { Button, Modal } from '../../common';
import type {
  AdminCompanyItem,
  AdminManagedUser,
  CreateCompanyAccountPayload,
  UpdateAdminCompanyPayload,
} from '../../../services/adminService';

const INPUT_CLASS =
  'w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700';

const LABEL_CLASS = 'block text-xs font-medium text-slate-700 mb-1';

const optionalValue = (value: string): string | undefined => {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
};

interface CreateCompanyModalProps {
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateCompanyAccountPayload) => Promise<void>;
}

const INITIAL_CREATE_FORM = {
  companyName: '',
  taxCode: '',
  email: '',
  phone: '',
  representative: '',
  address: '',
  username: '',
  password: '',
  initDefaultData: true,
};

export const CreateCompanyModal: React.FC<CreateCompanyModalProps> = ({
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const [form, setForm] = useState(INITIAL_CREATE_FORM);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit({
      companyName: form.companyName.trim(),
      taxCode: form.taxCode.trim(),
      email: optionalValue(form.email),
      phone: optionalValue(form.phone),
      representative: optionalValue(form.representative),
      address: optionalValue(form.address),
      username: form.username.trim(),
      password: form.password,
      userEmail: optionalValue(form.email),
      initDefaultData: form.initDefaultData,
    });
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Tạo doanh nghiệp & cấp tài khoản"
      subtitle="Hệ thống tạo công ty mới kèm 1 tài khoản chủ doanh nghiệp (role USER)"
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className={LABEL_CLASS}>Tên doanh nghiệp *</label>
            <input
              required
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              placeholder="Công ty TNHH MTV Minh Phát"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Mã số thuế *</label>
            <input
              required
              value={form.taxCode}
              onChange={(e) => setForm({ ...form, taxCode: e.target.value })}
              placeholder="0319002099"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Email công ty / đăng nhập *</label>
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="owner@company.example"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Người đại diện</label>
            <input
              value={form.representative}
              onChange={(e) => setForm({ ...form, representative: e.target.value })}
              placeholder="Nguyễn Văn A"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Số điện thoại</label>
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="0909123456"
              className={INPUT_CLASS}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={LABEL_CLASS}>Địa chỉ</label>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="10 Nguyễn Huệ, Quận 1, TP.HCM"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLASS}>Tên đăng nhập (USER) *</label>
            <input
              required
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              placeholder="minhphat.owner"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Mật khẩu khởi tạo *</label>
            <input
              required
              type="password"
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Tối thiểu 6 ký tự"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-700 pt-1">
          <input
            type="checkbox"
            checked={form.initDefaultData}
            onChange={(e) => setForm({ ...form, initDefaultData: e.target.checked })}
          />
          Tự động khởi tạo 3 nghĩa vụ pháp lý mặc định (GTGT, TNDN, BCTC)
        </label>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Hủy
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            Tạo doanh nghiệp
          </Button>
        </div>
      </form>
    </Modal>
  );
};

interface EditCompanyModalProps {
  company: AdminCompanyItem;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (id: number, payload: UpdateAdminCompanyPayload) => Promise<void>;
}

export const EditCompanyModal: React.FC<EditCompanyModalProps> = ({
  company,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const [form, setForm] = useState({
    companyName: company.companyName,
    taxCode: company.taxCode,
    email: company.email || '',
    phone: company.phone || '',
    representative: company.representative || '',
    address: company.address || '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit(company.id, {
      companyName: optionalValue(form.companyName),
      taxCode: optionalValue(form.taxCode),
      email: optionalValue(form.email),
      phone: optionalValue(form.phone),
      representative: optionalValue(form.representative),
      address: optionalValue(form.address),
    });
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Cập nhật doanh nghiệp"
      subtitle={`MST hiện tại: ${company.taxCode}`}
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className={LABEL_CLASS}>Tên doanh nghiệp</label>
          <input
            required
            value={form.companyName}
            onChange={(e) => setForm({ ...form, companyName: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLASS}>Mã số thuế</label>
            <input
              required
              value={form.taxCode}
              onChange={(e) => setForm({ ...form, taxCode: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Người đại diện</label>
            <input
              value={form.representative}
              onChange={(e) => setForm({ ...form, representative: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Số điện thoại</label>
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
        </div>
        <div>
          <label className={LABEL_CLASS}>Địa chỉ</label>
          <input
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Hủy
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            Lưu thay đổi
          </Button>
        </div>
      </form>
    </Modal>
  );
};

interface ResetPasswordModalProps {
  user: AdminManagedUser;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (userId: number, newPassword: string) => Promise<void>;
}

export const ResetPasswordModal: React.FC<ResetPasswordModalProps> = ({
  user,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const [newPassword, setNewPassword] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit(user.id, newPassword);
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Đặt lại mật khẩu"
      subtitle={`Tài khoản: ${user.username} (${user.email})`}
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={LABEL_CLASS}>Mật khẩu mới *</label>
          <input
            required
            type="password"
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Tối thiểu 6 ký tự"
            className={INPUT_CLASS}
          />
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Hủy
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            Cập nhật mật khẩu
          </Button>
        </div>
      </form>
    </Modal>
  );
};
