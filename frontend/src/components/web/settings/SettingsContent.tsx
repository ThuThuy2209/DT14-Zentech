// src/components/web/settings/SettingsContent.tsx
import React from 'react';
import {
  Briefcase,
  Building2,
  Calendar,
  Check,
  Clock,
  Code2,
  Copy,
  Download,
  History,
  Landmark,
  Mail,
  MapPin,
  Percent,
  Phone,
  Plug,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  User,
} from 'lucide-react';
import { SkeletonCardList } from '../../common';
import type { SystemConfigData } from '../../../services/authService';
import { ActivityLogsTab, type ActivityLogsTabProps } from './ActivityLogsTab';
import type { SettingsTab } from '../../../pages/settings/settings.types';
import { ServicesManagerTab, type ServicesManagerTabProps } from './ServicesManagerTab';
import './SettingsContent.css';

const MODULE_LABELS: Record<string, string> = {
  customers: 'Khách hàng',
  quotes: 'Báo giá',
  contracts: 'Hợp đồng',
  salesInvoices: 'Hóa đơn bán ra',
  receivables: 'Công nợ phải thu',
  digitalSigningSandbox: 'Ký số Sandbox',
};

interface SettingsContentProps {
  activeTab: SettingsTab;
  setActiveTab: (v: SettingsTab) => void;
  hitlEnabled: boolean;
  setHitlEnabled: (v: boolean) => void;
  debtThreshold: number;
  setDebtThreshold: (v: number) => void;
  vatRate: string;
  setVatRate: (v: string) => void;
  reconcileFrequency: string;
  setReconcileFrequency: (v: string) => void;
  companyName: string;
  setCompanyName: (v: string) => void;
  taxCode: string;
  representative: string;
  setRepresentative: (v: string) => void;
  position: string;
  setPosition: (v: string) => void;
  phone: string;
  setPhone: (v: string) => void;
  address: string;
  setAddress: (v: string) => void;
  email: string;
  setEmail: (v: string) => void;
  bankAccount: string;
  setBankAccount: (v: string) => void;
  isSavingCompany?: boolean;
  onSaveCompany?: () => void;
  systemConfig: SystemConfigData | null;
  isLoadingSystemConfig: boolean;
  onReloadSystemConfig: () => void;
  onShowToast: (msg: string) => void;
  onCopyToClipboard: (text: string) => void;
  servicesTabProps: ServicesManagerTabProps;
  logsTabProps: ActivityLogsTabProps;
}

export const SettingsContent: React.FC<SettingsContentProps> = ({
  activeTab,
  setActiveTab,
  hitlEnabled,
  setHitlEnabled,
  debtThreshold,
  setDebtThreshold,
  vatRate,
  setVatRate,
  reconcileFrequency,
  setReconcileFrequency,
  companyName,
  setCompanyName,
  taxCode,
  representative,
  setRepresentative,
  position,
  setPosition,
  phone,
  setPhone,
  address,
  setAddress,
  email,
  setEmail,
  bankAccount,
  setBankAccount,
  isSavingCompany = false,
  onSaveCompany,
  systemConfig,
  isLoadingSystemConfig,
  onReloadSystemConfig,
  onShowToast,
  onCopyToClipboard,
  servicesTabProps,
  logsTabProps,
}) => {
  const systemModules = systemConfig?.modules ? Object.entries(systemConfig.modules) : [];

  return (
    <div className="st-page">
      {/* 1. Header Trang & Nút Hành Động */}
      <div className="st-header">
        <div>
          <div className="st-title-row">
            <div className="st-title-icon">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <h1 className="st-title">Cài đặt &amp; Cấu hình Doanh nghiệp</h1>
          </div>
          <p className="st-subtitle">
            Quản lý thông tin pháp lý doanh nghiệp một thành viên, quy tắc phê duyệt và tích hợp
            cổng dịch vụ số.
          </p>
        </div>

        <div className="st-header-actions">
          <button
            type="button"
            onClick={() => onShowToast('Đã tạo bản sao lưu dữ liệu hệ thống!')}
            className="st-btn st-btn--outline"
          >
            <Download className="w-4 h-4 text-slate-500" />
            <span>Sao lưu dữ liệu</span>
          </button>
          <button
            type="button"
            onClick={() =>
              activeTab === 'profile' && onSaveCompany
                ? onSaveCompany()
                : onShowToast('Đã lưu tất cả các thay đổi cấu hình!')
            }
            className="st-btn st-btn--primary"
          >
            <Check className="w-4 h-4" />
            <span>Lưu tất cả thay đổi</span>
          </button>
        </div>
      </div>

      {/* 2. Thanh Tabs Điều Hướng */}
      <div className="st-tabs">
        <button
          type="button"
          onClick={() => setActiveTab('logs')}
          className={`st-tab-btn ${activeTab === 'logs' ? 'st-tab-btn--active' : ''}`}
        >
          <History className="w-3.5 h-3.5" />
          <span>Nhật ký hoạt động</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('rules')}
          className={`st-tab-btn ${activeTab === 'rules' ? 'st-tab-btn--active' : ''}`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Quy tắc phê duyệt &amp; Tự động hóa</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('services')}
          className={`st-tab-btn ${activeTab === 'services' ? 'st-tab-btn--active' : ''}`}
        >
          <Briefcase className="w-3.5 h-3.5" />
          <span>Quản lý Dịch vụ &amp; Đơn giá</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('sandbox')}
          className={`st-tab-btn ${activeTab === 'sandbox' ? 'st-tab-btn--active' : ''}`}
        >
          <Plug className="w-3.5 h-3.5" />
          <span>Cấu hình hệ thống &amp; Sandbox</span>
          <span className="st-tab-dot" />
        </button>
      </div>

      {/* TAB 1: HỒ SƠ DOANH NGHIỆP */}
      {activeTab === 'profile' && (
        <div className="st-panel">
          <div className="st-panel-header">
            <div className="st-panel-header-left">
              <div className="st-panel-icon st-panel-icon--blue">
                <Landmark className="w-5 h-5" />
              </div>
              <div>
                <h3 className="st-panel-title">Thông tin Pháp lý &amp; Tổ chức</h3>
                <p className="st-panel-subtitle">
                  Thông tin dùng để in lên biên bản bàn giao, hóa đơn và khai thuế định kỳ
                </p>
              </div>
            </div>
            <span className="st-panel-chip">Doanh nghiệp một thành viên (OPC)</span>
          </div>

          <div className="st-form-stack">
            <div>
              <label className="st-label">
                Tên công ty đăng ký kinh doanh <span className="st-req">*</span>
              </label>
              <div className="st-input-wrap">
                <span className="st-input-prefix">
                  <Building2 className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="st-input"
                />
              </div>
            </div>

            <div className="st-grid-2">
              <div>
                <div className="st-label-row">
                  <label className="st-label st-label--inline">
                    Mã số thuế (MST) <span className="st-req">*</span>
                  </label>
                  <span className="st-verified-note">Đã xác thực Tổng cục Thuế</span>
                </div>
                <div className="st-input-wrap">
                  <span className="st-input-prefix st-input-prefix--mono">MST</span>
                  <input
                    type="text"
                    readOnly
                    value={taxCode || '0319002001'}
                    className="st-input st-input--pl12 st-input--readonly"
                  />
                </div>
                <p className="st-field-note">
                  Mã số thuế dùng để hệ thống đối chiếu hóa đơn mua vào hợp lệ &amp; hợp pháp.
                </p>
              </div>

              <div>
                <label className="st-label">
                  Người đại diện pháp luật <span className="st-req">*</span>
                </label>
                <div className="st-input-wrap">
                  <span className="st-input-prefix">
                    <User className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    value={representative}
                    onChange={(e) => setRepresentative(e.target.value)}
                    className="st-input"
                  />
                </div>
                <p className="st-field-note">Đồng thời là người nắm giữ chữ ký số doanh nghiệp</p>
              </div>
            </div>

            <div className="st-grid-2">
              <div>
                <label className="st-label">Chức vụ đại diện</label>
                <div className="st-input-wrap">
                  <span className="st-input-prefix">
                    <Briefcase className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    className="st-input"
                  />
                </div>
              </div>
              <div>
                <label className="st-label">Điện thoại liên hệ giao dịch</label>
                <div className="st-input-wrap">
                  <span className="st-input-prefix">
                    <Phone className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="st-input"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="st-label">
                Địa chỉ trụ sở chính (theo GPKD) <span className="st-req">*</span>
              </label>
              <div className="st-input-wrap">
                <span className="st-input-prefix">
                  <MapPin className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="st-input"
                />
              </div>
            </div>

            <div className="st-grid-2">
              <div>
                <div className="st-label-row">
                  <label className="st-label st-label--inline">
                    Email nhận hóa đơn &amp; thuế <span className="st-req">*</span>
                  </label>
                  <span className="st-alert-badge">Email nhận cảnh báo thuế</span>
                </div>
                <div className="st-input-wrap">
                  <span className="st-input-prefix">@</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="st-input"
                  />
                </div>
              </div>
              <div>
                <label className="st-label">Tài khoản ngân hàng thanh toán chính</label>
                <div className="st-input-wrap">
                  <span className="st-input-prefix st-input-prefix--vcb">NH</span>
                  <input
                    type="text"
                    value={bankAccount}
                    onChange={(e) => setBankAccount(e.target.value)}
                    className="st-input st-input--pl10"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="st-panel-footer">
            <button
              type="button"
              disabled={isSavingCompany}
              onClick={() => (onSaveCompany ? onSaveCompany() : onShowToast('Đã lưu thay đổi hồ sơ doanh nghiệp!'))}
              className="st-btn st-btn--primary st-btn--primary-lg"
            >
              <Check className="w-4 h-4" />
              <span>{isSavingCompany ? 'Đang lưu...' : 'Lưu thay đổi hồ sơ'}</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: QUY TẮC PHÊ DUYỆT & TỰ ĐỘNG HÓA */}
      {activeTab === 'rules' && (
        <div className="st-panel">
          <div className="st-panel-header">
            <div className="st-panel-header-left">
              <div className="st-panel-icon st-panel-icon--blue">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <div className="st-title-row">
                  <h3 className="st-panel-title">
                    Cấu hình an toàn &amp; Quy trình phê duyệt OPC SmartOffice
                  </h3>
                  <span className="st-shield-badge">Bảo vệ tài chính</span>
                </div>
                <p className="st-panel-subtitle">
                  Thiết lập ranh giới vận hành để đảm bảo mọi chứng từ &amp; giao dịch đều được kiểm soát chặt chẽ
                </p>
              </div>
            </div>
          </div>

          <div className="st-hitl-box">
            <div className="st-hitl-left">
              <div className="st-hitl-icon">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <div className="st-hitl-title-row">
                  <h4 className="st-hitl-title">
                    Quy trình kiểm soát &amp; phê duyệt bắt buộc
                  </h4>
                  <span
                    className={`st-hitl-badge ${
                      hitlEnabled ? 'st-hitl-badge--on' : 'st-hitl-badge--off'
                    }`}
                  >
                    {hitlEnabled ? 'Đang Bật' : 'Đang Tắt'}
                  </span>
                </div>
                <p className="st-hitl-desc">
                  Bắt buộc chủ doanh nghiệp ({representative || 'Nguyễn Văn Minh'}) phê duyệt thủ công trước
                  khi gửi email nhắc nợ hoặc chốt tờ khai thuế. Hệ thống không tự ý phát hành chứng từ
                  ra bên ngoài.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setHitlEnabled(!hitlEnabled)}
              className={`st-switch ${hitlEnabled ? 'st-switch--on' : 'st-switch--off'}`}
            >
              <span
                className={`st-switch-knob ${
                  hitlEnabled ? 'st-switch-knob--on' : 'st-switch-knob--off'
                }`}
              />
            </button>
          </div>

          <div className="st-grid-3">
            <div className="st-rule-card">
              <div>
                <div className="st-rule-label">
                  <Calendar className="w-3.5 h-3.5 text-[#197a42]" />
                  <span>Ngưỡng cảnh báo công nợ</span>
                </div>
                <div className="st-rule-number-box">
                  <input
                    type="number"
                    value={debtThreshold}
                    onChange={(e) => setDebtThreshold(Number(e.target.value))}
                    className="st-rule-number-input"
                  />
                  <span className="st-rule-unit">ngày quá hạn</span>
                </div>
              </div>
              <p className="st-rule-desc">
                Tự động soạn thảo bản nháp email nhắc nợ đối tác khi hóa đơn trễ hạn theo ngưỡng cài đặt.
              </p>
            </div>

            <div className="st-rule-card">
              <div>
                <div className="st-rule-label">
                  <Percent className="w-3.5 h-3.5 text-[#197a42]" />
                  <span>Thuế suất GTGT mặc định</span>
                </div>
                <select
                  value={vatRate}
                  onChange={(e) => setVatRate(e.target.value)}
                  className="st-rule-select"
                >
                  <option>10% (Dịch vụ &amp; Sản phẩm CNTT)</option>
                  <option>8% (Thuế suất ưu đãi theo NQ)</option>
                  <option>0% (Dịch vụ phần mềm xuất khẩu)</option>
                  <option>Không chịu thuế</option>
                </select>
              </div>
              <p className="st-rule-desc">
                Áp dụng tính trước cho các báo giá và hợp đồng dịch vụ mới tạo.
              </p>
            </div>

            <div className="st-rule-card">
              <div>
                <div className="st-rule-label">
                  <Clock className="w-3.5 h-3.5 text-[#197a42]" />
                  <span>Tần suất đối soát hóa đơn</span>
                </div>
                <select
                  value={reconcileFrequency}
                  onChange={(e) => setReconcileFrequency(e.target.value)}
                  className="st-rule-select"
                >
                  <option>Hàng ngày lúc 08:00 sáng</option>
                  <option>Mỗi 6 tiếng một lần</option>
                  <option>Mỗi tuần một lần (Thứ Hai)</option>
                  <option>Chỉ đối soát thủ công</option>
                </select>
              </div>
              <p className="st-rule-desc">
                Tự động kiểm tra tính hợp lệ hóa đơn mua vào và đối chiếu biến động số dư.
              </p>
            </div>
          </div>

          <div className="st-panel-footer">
            <button
              type="button"
              onClick={() => onShowToast('Đã cập nhật quy tắc kiểm soát & tự động hóa!')}
              className="st-btn st-btn--primary"
            >
              <Check className="w-4 h-4" />
              <span>Cập nhật quy tắc</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: QUẢN LÝ DỊCH VỤ & ĐƠN GIÁ */}
      {activeTab === 'services' && <ServicesManagerTab {...servicesTabProps} />}

      {/* TAB 4: CẤU HÌNH HỆ THỐNG & KẾT NỐI SANDBOX */}
      {activeTab === 'sandbox' && (
        <div className="st-sandbox-stack">
          <div className="st-sandbox-banner">
            <div className="st-sandbox-banner-left">
              <div className="st-panel-icon st-panel-icon--blue">
                <Plug className="w-5 h-5" />
              </div>
              <div>
                <div className="st-title-row">
                  <h3 className="st-panel-title">
                    {systemConfig?.systemName || 'OPC SmartOffice'} — Cấu hình hệ thống &amp; Cổng Sandbox
                  </h3>
                  <span className="st-version-chip">
                    Phiên bản {systemConfig?.version || '1.0.0'}
                  </span>
                  {systemConfig && (
                    <span className="st-status-pill">
                      Năm tài chính {systemConfig.fiscalYear} • {systemConfig.currency}
                    </span>
                  )}
                </div>
                <p className="st-panel-subtitle">
                  {systemConfig?.description ||
                    'Không gian kiểm thử và theo dõi trạng thái các phân hệ vận hành doanh nghiệp'}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={isLoadingSystemConfig}
              onClick={onReloadSystemConfig}
              className="st-btn st-btn--soft-gray"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingSystemConfig ? 'animate-spin' : ''}`} />
              <span>{isLoadingSystemConfig ? 'Đang kiểm tra...' : 'Kiểm tra kết nối'}</span>
            </button>
          </div>

          {isLoadingSystemConfig && systemModules.length === 0 ? (
            <div className="st-sandbox-card">
              <SkeletonCardList count={4} cols={2} />
            </div>
          ) : systemModules.length > 0 ? (
            <div className="st-sandbox-card">
              <div className="st-sandbox-card-head">
                <span className="st-sandbox-card-name">Trạng thái phân hệ đang kích hoạt</span>
                <span className="st-status-pill">{systemModules.length} phân hệ sẵn sàng</span>
              </div>
              <div className="st-sys-grid">
                {systemModules.map(([key, status]) => (
                  <div key={key} className="st-sys-pill">
                    <span className="st-sys-name">{MODULE_LABELS[key] || key}</span>
                    <span className="st-status-pill">
                      {status === 'ENABLED' ? 'Đang bật' : 'Hoạt động'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="st-grid-3">
            {/* Card 1: VNPT-CA */}
            <div className="st-sandbox-card">
              <div className="st-sandbox-card-head">
                <div className="st-sandbox-card-title-row">
                  <span className="st-provider-badge st-provider-badge--blue">VNPT</span>
                  <span className="st-sandbox-card-name">Cổng ký số Sandbox</span>
                </div>
                <span className="st-status-pill">Đã kết nối</span>
              </div>
              <div className="st-kv-list">
                <div className="st-kv-row">
                  <span>Nhà cung cấp:</span>
                  <span className="st-kv-val">VNPT-CA Cloud</span>
                </div>
                <div className="st-kv-row">
                  <span>Mã thiết bị:</span>
                  <span className="st-kv-val--mono">TOKEN-OPC-2026</span>
                </div>
                <div className="st-kv-row">
                  <span>Hiệu lực đến:</span>
                  <span className="st-kv-val">15/09/2028</span>
                </div>
              </div>
              <div className="st-sandbox-foot">
                <Check className="w-3.5 h-3.5" />
                <span>Chứng thư hợp chuẩn Bộ TT&amp;TT</span>
              </div>
            </div>

            {/* Card 2: Hóa đơn điện tử */}
            <div className="st-sandbox-card">
              <div className="st-sandbox-card-head">
                <div className="st-sandbox-card-title-row">
                  <span className="st-provider-badge st-provider-badge--emerald">TCT</span>
                  <span className="st-sandbox-card-name">Hóa đơn điện tử</span>
                </div>
                <span className="st-status-pill">Đã kết nối</span>
              </div>
              <div className="st-kv-list">
                <div className="st-kv-row">
                  <span>Tiêu chuẩn:</span>
                  <span className="st-kv-val">NĐ 123/2020/NĐ-CP</span>
                </div>
                <div className="st-kv-row">
                  <span>Mẫu số ký hiệu:</span>
                  <span className="st-kv-val--mono">1C26TMM</span>
                </div>
                <div className="st-kv-row">
                  <span>Truyền nhận dữ liệu:</span>
                  <span className="st-kv-val">Trực tiếp T-VAN</span>
                </div>
              </div>
              <div className="st-sandbox-foot">
                <Check className="w-3.5 h-3.5" />
                <span>Đồng bộ mã cơ quan thuế tức thì</span>
              </div>
            </div>

            {/* Card 3: Hộp thư chứng từ tự động */}
            <div className="st-sandbox-card st-sandbox-card--ai">
              <div className="st-sandbox-card-head">
                <div className="st-sandbox-card-title-row">
                  <Mail className="w-4 h-4 text-[#197a42]" />
                  <span className="st-sandbox-card-name st-sandbox-card-name--violet">
                    Hộp thư nhận chứng từ
                  </span>
                </div>
                <span className="st-auto-pill">Tự động nhận</span>
              </div>
              <div className="st-ai-sub">Địa chỉ nhận hóa đơn điện tử từ đối tác:</div>
              <div className="st-inbox-box">
                <span className="st-inbox-addr">{email || 'ketoan@minhsoftware.vn'}</span>
                <button
                  type="button"
                  onClick={() => onCopyToClipboard(email || 'ketoan@minhsoftware.vn')}
                  className="st-copy-btn"
                  title="Sao chép email"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="st-ai-note">
                Chuyển tiếp hóa đơn PDF hoặc XML vào email này để hệ thống tự động trích xuất và đưa
                vào danh sách chờ kiểm tra.
              </p>
            </div>
          </div>

          {/* Card Webhook & Token thanh toán */}
          <div className="st-token-card">
            <div className="st-token-left">
              <div className="st-token-icon">
                <Code2 className="w-4 h-4" />
              </div>
              <div>
                <h4 className="st-token-title">Mã kết nối thanh toán (Webhook)</h4>
                <p className="st-token-desc">
                  Mã bảo mật dùng để tự động đồng bộ giao dịch thanh toán từ tài khoản ngân hàng hoặc
                  cổng thanh toán
                </p>
              </div>
            </div>
            <div className="st-token-right">
              <span className="st-token-mask">••••••••••••••••••••••••••••••••</span>
              <button
                type="button"
                onClick={() => onShowToast('Đã cấp mới mã xác thực bí mật thành công!')}
                className="st-token-btn"
              >
                Tạo mới
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: NHẬT KÝ HOẠT ĐỘNG */}
      {activeTab === 'logs' && <ActivityLogsTab {...logsTabProps} />}
    </div>
  );
};
