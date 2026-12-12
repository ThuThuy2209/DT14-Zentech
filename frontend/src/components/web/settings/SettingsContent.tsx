// src/components/web/settings/SettingsContent.tsx
import React from 'react';
import type { CatalogServiceItem } from '../../../services/serviceCatalogService';
import { ActivityLogsTab, type ActivityLogsTabProps } from './ActivityLogsTab';
import type {
  ServiceFormState,
  ServiceStatusFilter,
  SettingsTab,
} from '../../../pages/settings/settings.types';
import { Toast } from '../../common/Toast/Toast';
import { ServicesManagerTab } from './ServicesManagerTab';
import './SettingsContent.css';

interface SettingsServicesTabProps {
  services: CatalogServiceItem[];
  isLoading: boolean;
  errorMessage: string | null;
  search: string;
  onChangeSearch: (v: string) => void;
  statusFilter: ServiceStatusFilter;
  onChangeStatusFilter: (v: ServiceStatusFilter) => void;
  unitFilter: string;
  onChangeUnitFilter: (v: string) => void;
  availableUnits: string[];
  page: number;
  total: number;
  totalPages: number;
  onChangePage: (p: number) => void;
  onRefresh: () => void;
  isFormOpen: boolean;
  editingService: CatalogServiceItem | null;
  serviceForm: ServiceFormState;
  onChangeServiceForm: (next: ServiceFormState) => void;
  onOpenCreate: () => void;
  onOpenEdit: (item: CatalogServiceItem) => void;
  onCloseForm: () => void;
  onSubmitForm: (e: React.FormEvent) => void;
  isSubmittingForm: boolean;
  priceEditTarget: CatalogServiceItem | null;
  quickPriceValue: string;
  onChangeQuickPriceValue: (v: string) => void;
  onOpenQuickPrice: (item: CatalogServiceItem) => void;
  onCloseQuickPrice: () => void;
  onSubmitQuickPrice: (e: React.FormEvent) => void;
  isSubmittingPrice: boolean;
  onToggleStatus: (item: CatalogServiceItem) => void;
  deleteTarget: CatalogServiceItem | null;
  onOpenDelete: (item: CatalogServiceItem) => void;
  onCloseDelete: () => void;
  onConfirmDelete: () => void;
  isDeleting: boolean;
}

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
  toastMessage: string | null;
  onShowToast: (msg: string) => void;
  onCopyToClipboard: (text: string) => void;
  servicesTabProps: SettingsServicesTabProps;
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
  toastMessage,
  onShowToast,
  onCopyToClipboard,
  servicesTabProps,
  logsTabProps,
}) => {
  const taxCode = '0319002001';

  return (
    <div className="st-page">
      <Toast message={toastMessage} />

      {/* 1. Header Trang & Nút Hành Động */}
      <div className="st-header">
        <div>
          <div className="st-title-row">
            <div className="st-title-icon">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4"
                />
              </svg>
            </div>
            <h1 className="st-title">Cài đặt &amp; Cấu hình Doanh nghiệp</h1>
          </div>
          <p className="st-subtitle">
            Quản lý thông tin pháp lý doanh nghiệp một người, thiết lập quy tắc trợ lý AI và tích hợp
            cổng dịch vụ số.
          </p>
        </div>

        <div className="st-header-actions">
          <button
            type="button"
            onClick={() => onShowToast('Đã tạo bản sao lưu dữ liệu hệ thống')}
            className="st-btn st-btn--outline"
          >
            <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
              />
            </svg>
            <span>Sao lưu dữ liệu</span>
          </button>
          <button
            type="button"
            onClick={() => onShowToast('Đã lưu tất cả các thay đổi cấu hình')}
            className="st-btn st-btn--primary"
          >
            <span>✔</span>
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
          <span>📜</span>
          <span>Nhật ký hoạt động</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('rules')}
          className={`st-tab-btn ${activeTab === 'rules' ? 'st-tab-btn--active' : ''}`}
        >
          <span>✨</span>
          <span>Quy tắc Trợ lý AI &amp; Tự động hóa</span>
          <span className="st-tab-new-badge">Mới</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('services')}
          className={`st-tab-btn ${activeTab === 'services' ? 'st-tab-btn--active' : ''}`}
        >
          <span>💼</span>
          <span>Quản lý Dịch vụ &amp; Đơn giá</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('sandbox')}
          className={`st-tab-btn ${activeTab === 'sandbox' ? 'st-tab-btn--active' : ''}`}
        >
          <span>🔌</span>
          <span>Kết nối Cổng Sandbox</span>
          <span className="st-tab-dot" />
        </button>
      </div>

      {/* TAB 1: HỒ SƠ DOANH NGHIỆP */}
      {activeTab === 'profile' && (
        <div className="st-panel">
          <div className="st-panel-header">
            <div className="st-panel-header-left">
              <div className="st-panel-icon st-panel-icon--blue">🏛️</div>
              <div>
                <h3 className="st-panel-title">Thông tin Pháp lý &amp; Tổ chức</h3>
                <p className="st-panel-subtitle">
                  Thông tin dùng để in lên biên bản bàn giao, hóa đơn và khai thuế định kỳ
                </p>
              </div>
            </div>
            <span className="st-panel-chip">● Doanh nghiệp độc lập (OPC)</span>
          </div>

          <div className="st-form-stack">
            <div>
              <label className="st-label">
                Tên công ty đăng ký kinh doanh <span className="st-req">*</span>
              </label>
              <div className="st-input-wrap">
                <span className="st-input-prefix">🏢</span>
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
                  <span className="st-verified-note">✔ Đã xác thực Tổng cục Thuế</span>
                </div>
                <div className="st-input-wrap">
                  <span className="st-input-prefix st-input-prefix--mono">123</span>
                  <input
                    type="text"
                    readOnly
                    value={taxCode}
                    className="st-input st-input--pl10 st-input--readonly"
                  />
                </div>
                <p className="st-field-note">
                  ℹ Mã số thuế dùng để AI đối chiếu hóa đơn mua vào hợp lệ &amp; hợp pháp.
                </p>
              </div>

              <div>
                <label className="st-label">
                  Người đại diện pháp luật <span className="st-req">*</span>
                </label>
                <div className="st-input-wrap">
                  <span className="st-input-prefix">👤</span>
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
                  <span className="st-input-prefix">💼</span>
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
                  <span className="st-input-prefix">📞</span>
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
                <span className="st-input-prefix">📍</span>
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
                  <span className="st-input-prefix st-input-prefix--vcb">VCB</span>
                  <input
                    type="text"
                    value={bankAccount}
                    onChange={(e) => setBankAccount(e.target.value)}
                    className="st-input st-input--pl12"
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
              <span>✔</span>
              <span>{isSavingCompany ? 'Đang lưu...' : 'Lưu thay đổi hồ sơ'}</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: QUY TẮC TRỢ LÝ AI */}
      {activeTab === 'rules' && (
        <div className="st-panel">
          <div className="st-panel-header">
            <div className="st-panel-header-left">
              <div className="st-panel-icon st-panel-icon--violet">🔮</div>
              <div>
                <div className="st-title-row">
                  <h3 className="st-panel-title">
                    Cấu hình an toàn &amp; Cơ chế phê duyệt của AI OPC SmartOffice
                  </h3>
                  <span className="st-shield-badge">🛡️ Bảo vệ tài chính</span>
                </div>
                <p className="st-panel-subtitle">
                  Thiết lập ranh giới vận hành để AI luôn đóng vai trò người đồng hành cẩn trọng
                </p>
              </div>
            </div>
          </div>

          <div className="st-hitl-box">
            <div className="st-hitl-left">
              <div className="st-hitl-icon">🛡️</div>
              <div>
                <div className="st-hitl-title-row">
                  <h4 className="st-hitl-title">
                    Kiểm soát con người nghiêm ngặt (Human-in-the-loop)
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
                  Bắt buộc người dùng (Anh Minh) phê duyệt thủ công trước khi gửi email nhắc nợ hoặc
                  chính thức ghi sổ kế toán vào hệ thống. AI không bao giờ tự ý phát hành chứng từ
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
                  <span>📅</span>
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
                Kích hoạt AI tự động soạn thảo email nhắc nợ đối tác lịch sự khi hóa đơn trễ hạn.
              </p>
            </div>

            <div className="st-rule-card">
              <div>
                <div className="st-rule-label">
                  <span>%</span>
                  <span>% Thuế suất GTGT mặc định</span>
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
                Áp dụng tính trước cho các dự án tư vấn công nghệ và phát triển phần mềm mới.
              </p>
            </div>

            <div className="st-rule-card">
              <div>
                <div className="st-rule-label">
                  <span>🕒</span>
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
                Tự động kiểm tra tính hợp pháp trên hệ thống Cục Thuế và cập nhật số dư.
              </p>
            </div>
          </div>

          <div className="st-panel-footer">
            <button
              type="button"
              onClick={() => onShowToast('Đã cập nhật quy tắc an toàn cho Trợ lý AI!')}
              className="st-btn st-btn--ai"
            >
              <span>✨</span>
              <span>Cập nhật quy tắc AI</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: QUẢN LÝ DỊCH VỤ & ĐƠN GIÁ */}
      {activeTab === 'services' && <ServicesManagerTab {...servicesTabProps} />}

      {/* TAB 4: KẾT NỐI CỔNG SANDBOX */}
      {activeTab === 'sandbox' && (
        <div className="st-sandbox-stack">
          <div className="st-sandbox-banner">
            <div className="st-sandbox-banner-left">
              <div className="st-panel-icon st-panel-icon--slate">🕸️</div>
              <div>
                <div className="st-title-row">
                  <h3 className="st-panel-title">
                    Trạng thái tích hợp Cổng dịch vụ công &amp; Ký số (Môi trường Sandbox)
                  </h3>
                  <span className="st-version-chip">Phiên bản 2.4.0</span>
                </div>
                <p className="st-panel-subtitle">
                  Không gian kiểm thử trước khi kích hoạt giao dịch chính thức với cơ quan Thuế
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onShowToast('Đang kết nối lại các cổng Sandbox: TẤT CẢ SẴN SÀNG ✔')}
              className="st-btn st-btn--soft-gray"
            >
              <span>🔄</span>
              <span>Kiểm tra lại kết nối Sandbox</span>
            </button>
          </div>

          <div className="st-grid-3">
            {/* Card 1: VNPT-CA */}
            <div className="st-sandbox-card">
              <div className="st-sandbox-card-head">
                <div className="st-sandbox-card-title-row">
                  <span className="st-provider-badge st-provider-badge--blue">VNPT</span>
                  <span className="st-sandbox-card-name">Cổng ký số Sandbox</span>
                </div>
                <span className="st-status-pill">● Đã kết nối sẵn sàng</span>
              </div>
              <div className="st-kv-list">
                <div className="st-kv-row">
                  <span>Nhà cung cấp:</span>
                  <span className="st-kv-val">VNPT-CA Cloud</span>
                </div>
                <div className="st-kv-row">
                  <span>Mã thiết bị:</span>
                  <span className="st-kv-val--mono">TOKEN-MINH-2026</span>
                </div>
                <div className="st-kv-row">
                  <span>Hiệu lực đến:</span>
                  <span className="st-kv-val">15/09/2028</span>
                </div>
              </div>
              <div className="st-sandbox-foot">
                <span>✔</span>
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
                <span className="st-status-pill">● Đã kết nối Cục Thuế</span>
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
                <span>✔</span>
                <span>Đồng bộ mã cơ quan thuế tức thì</span>
              </div>
            </div>

            {/* Card 3: Hộp thư chứng từ AI */}
            <div className="st-sandbox-card st-sandbox-card--ai">
              <div className="st-sandbox-card-head">
                <div className="st-sandbox-card-title-row">
                  <span className="text-violet-600">✉️</span>
                  <span className="st-sandbox-card-name st-sandbox-card-name--violet">
                    Hộp thư chứng từ AI
                  </span>
                </div>
                <span className="st-auto-pill">Tự động nhận</span>
              </div>
              <div className="st-ai-sub">Địa chỉ chuyên dụng cho đối tác gửi vào:</div>
              <div className="st-inbox-box">
                <span className="st-inbox-addr">inbox-ai@minhsoftware.solotech...</span>
                <button
                  type="button"
                  onClick={() => onCopyToClipboard('inbox-ai@minhsoftware.solotech.vn')}
                  className="st-copy-btn"
                  title="Sao chép email"
                >
                  📋
                </button>
              </div>
              <p className="st-ai-note">
                Chuyển tiếp hóa đơn PDF hoặc XML vào email này để AI tự động trích xuất và đưa vào
                danh sách chờ duyệt.
              </p>
            </div>
          </div>

          {/* Card Webhook & Token thanh toán */}
          <div className="st-token-card">
            <div className="st-token-left">
              <div className="st-token-icon">{'</>'}</div>
              <div>
                <h4 className="st-token-title">Mã kết nối thanh toán (Webhook)</h4>
                <p className="st-token-desc">
                  Mã bảo mật dùng để tự động đồng bộ giao dịch thanh toán từ tài khoản ngân hàng hoặc
                  cổng Stripe/PayOS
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
