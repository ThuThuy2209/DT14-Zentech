// src/components/mobile/MobileDashboardView/MobileDashboardView.tsx
import React, { useRef } from 'react';
import {
  BarChart3,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  FileText,
  Hourglass,
  Landmark,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import type { ApprovalRequestItem } from '../../../services/approvalService';
import type { ExpenseStatistics } from '../../../services/financeService';
import type { PurchaseInvoiceItem } from '../../../services/invoiceService';
import type { LegalObligationPeriodData } from '../../../services/legalService';
import { formatVND } from '../../../utils/format';
import { formatVnDate } from '../../../utils/dateVn';
import { Skeleton } from '../../common';
import './MobileDashboardView.css';

interface MobileDashboardViewProps {
  onNavigate?: (tab: string) => void;
  representativeName?: string;
  isLoading?: boolean;
  onRefresh?: () => void;
  onUploadInvoiceFile?: (file: File) => void | Promise<void>;
  isUploadingInvoice?: boolean;
  totalRevenue?: number;
  totalContractsCount?: number;
  totalBankBalance?: number;
  bankAccountsCount?: number;
  totalOverdueDebt?: number;
  overdueDebtCount?: number;
  needsReviewInvoices?: PurchaseInvoiceItem[];
  pendingApprovals?: ApprovalRequestItem[];
  pendingApprovalsCount?: number;
  totalCustomersCount?: number;
  expenseStats?: ExpenseStatistics | null;
  legalPeriods?: LegalObligationPeriodData[];
}

export const MobileDashboardView: React.FC<MobileDashboardViewProps> = ({
  onNavigate,
  representativeName = 'Chủ doanh nghiệp',
  isLoading = false,
  onRefresh,
  onUploadInvoiceFile,
  isUploadingInvoice = false,
  totalRevenue = 0,
  totalContractsCount = 0,
  totalBankBalance = 0,
  bankAccountsCount = 0,
  totalOverdueDebt = 0,
  overdueDebtCount = 0,
  needsReviewInvoices = [],
  pendingApprovals = [],
  pendingApprovalsCount = 0,
  totalCustomersCount = 0,
  expenseStats = null,
  legalPeriods = [],
}) => {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      await onUploadInvoiceFile?.(file);
    } finally {
      if (cameraInputRef.current) cameraInputRef.current.value = '';
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const upcomingLegal = legalPeriods.filter((p) => p.computedStatus !== 'COMPLETED');
  const nearestLegal = upcomingLegal[0];
  const pendingTotal =
    needsReviewInvoices.length + (pendingApprovalsCount || pendingApprovals.length);
  const totalExpenses = expenseStats?.totalAmount || 0;

  return (
    <div className="mdv-wrap">

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileUpload}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.webp,.xml"
        className="hidden"
        onChange={handleFileUpload}
      />

      <div className="mdv-header">
        <div>
          <span className="mdv-eyebrow">Trung tâm điều hành OPC</span>
          <h1 className="mdv-title">Xin chào, {representativeName}</h1>
        </div>
        <div className="mdv-header-actions">
          {onRefresh && (
            <button
              type="button"
              disabled={isLoading}
              onClick={onRefresh}
              className="mdv-icon-btn"
              title="Làm mới số liệu"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          )}
        </div>
      </div>

      <div className="mdv-kpi-section">
        <div className="mdv-section-head">
          <span className="mdv-section-label">Chỉ số tài chính &amp; Vận hành</span>
          <span className="mdv-scroll-hint">Trượt để xem →</span>
        </div>

        <div className="mobile-dashboard-scroll no-scrollbar">
          <div onClick={() => onNavigate?.('contracts')} className="mdv-kpi-card">
            <div className="mdv-kpi-top">
              <span className="mdv-kpi-name">DOANH THU HỢP ĐỒNG</span>
              <span className="mdv-kpi-pill mdv-kpi-pill--blue">{totalContractsCount} HĐ</span>
            </div>
            <div className="mdv-kpi-val">
              {isLoading && totalRevenue === 0 ? <Skeleton width="72%" height={22} /> : formatVND(totalRevenue)}
            </div>
            <div className="mdv-kpi-sub">
              <TrendingUp className="w-3 h-3 inline mr-1 text-emerald-600" />
              {totalCustomersCount} khách hàng đang quản lý
            </div>
          </div>

          <div onClick={() => onNavigate?.('bank-accounts')} className="mdv-kpi-card">
            <div className="mdv-kpi-top">
              <span className="mdv-kpi-name">SỐ DƯ NGÂN HÀNG</span>
              <span className="mdv-kpi-pill mdv-kpi-pill--emerald">Khả dụng</span>
            </div>
            <div className="mdv-kpi-val">
              {isLoading && totalBankBalance === 0 ? <Skeleton width="72%" height={22} /> : formatVND(totalBankBalance)}
            </div>
            <div className="mdv-kpi-sub">
              <Landmark className="w-3 h-3 inline mr-1 text-[#197a42]" />
              {bankAccountsCount} tài khoản ngân hàng
            </div>
          </div>

          <div onClick={() => onNavigate?.('debt-reminders')} className="mdv-kpi-card">
            <div className="mdv-kpi-top">
              <span className="mdv-kpi-name">CÔNG NỢ PHẢI THU</span>
              <span className="mdv-kpi-pill mdv-kpi-pill--rose">
                {overdueDebtCount > 0 ? `${overdueDebtCount} quá hạn` : 'Ổn định'}
              </span>
            </div>
            <div className="mdv-kpi-val mdv-kpi-val--rose">
              {isLoading && totalOverdueDebt === 0 ? <Skeleton width="68%" height={22} /> : formatVND(totalOverdueDebt)}
            </div>
            <div className="mdv-kpi-sub">
              <Hourglass className="w-3 h-3 inline mr-1 text-rose-500" />
              Chạm để xem &amp; nhắc nợ
            </div>
          </div>

          <div onClick={() => onNavigate?.('tax-calendar')} className="mdv-kpi-card">
            <div className="mdv-kpi-top">
              <span className="mdv-kpi-name">HẠN PHÁP LÝ GẦN NHẤT</span>
              <span className="mdv-kpi-pill mdv-kpi-pill--amber">
                {nearestLegal?.computedStatus === 'OVERDUE' ? 'Quá hạn' : 'Sắp tới'}
              </span>
            </div>
            <div className="mdv-kpi-val">
              {isLoading && !nearestLegal ? (
                <Skeleton width="64%" height={22} />
              ) : nearestLegal ? (
                formatVnDate(nearestLegal.dueDate)
              ) : (
                'Chưa có hạn mới'
              )}
            </div>
            <div className="mdv-kpi-sub">
              <ShieldCheck className="w-3 h-3 inline mr-1 text-amber-600" />
              {nearestLegal
                ? nearestLegal.obligation?.obligationName || nearestLegal.periodName
                : 'Đã hoàn thành các kỳ gần đây'}
            </div>
          </div>
        </div>
      </div>

      <div className="mdv-card">
        <div className="mdv-card-head">
          <div className="mdv-card-title-row">
            <div className="mdv-card-icon">
              <FileText className="w-4 h-4" />
            </div>
            <h2 className="mdv-card-title">Nhận diện hóa đơn tức thì</h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate?.('reports')}
            className="mdv-link-btn"
          >
            <BarChart3 className="w-3.5 h-3.5 mr-0.5" />
            <span>Báo cáo</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => cameraInputRef.current?.click()}
          disabled={isUploadingInvoice}
          className="mdv-btn-primary"
        >
          {isUploadingInvoice ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <Camera className="w-4 h-4" />
          )}
          <span>{isUploadingInvoice ? 'Đang trích xuất chứng từ...' : 'Chụp hóa đơn từ Camera'}</span>
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploadingInvoice}
          className="mdv-btn-secondary"
        >
          <FileText className="w-3.5 h-3.5 text-slate-500" />
          <span>Hoặc tải lên tập tin PDF / Ảnh chứng từ</span>
        </button>

        <p className="mdv-note">
          <CheckCircle2 className="w-3 h-3 text-emerald-500" />
          <span>Tự động đối chiếu mã số thuế &amp; phát hiện trùng hóa đơn</span>
        </p>
      </div>

      <div className="mdv-card">
        <div className="mdv-card-head">
          <div className="mdv-card-title-row">
            <h2 className="mdv-card-title">Việc cần phê duyệt &amp; Kiểm tra</h2>
            <span className="mdv-kpi-pill mdv-kpi-pill--rose">{pendingTotal} chờ xử lý</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate?.('approvals')}
            className="mdv-link-btn"
          >
            <span>Trung tâm duyệt</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {pendingTotal === 0 ? (
          <div className="mdv-empty-box">
            Không có hóa đơn bất thường hay yêu cầu phê duyệt đang chờ.
          </div>
        ) : (
          <>
            {needsReviewInvoices.slice(0, 2).map((inv) => (
              <div key={`m-inv-${inv.id}`} className="mdv-hitl-item">
                <div className="mdv-hitl-top">
                  <h3 className="mdv-hitl-title">
                    Hóa đơn #{inv.invoiceNumber || inv.id} • {inv.supplierName}
                  </h3>
                  <span className="mdv-kpi-pill mdv-kpi-pill--rose">
                    {inv.duplicateStatus === 'DUPLICATE' ? 'Trùng lặp' : 'Cần duyệt'}
                  </span>
                </div>
                <p className="mdv-hitl-sub">
                  Tổng tiền: <strong>{formatVND(Number(inv.totalAmount) || 0)}</strong> • Ngày HĐ:{' '}
                  {formatVnDate(inv.invoiceDate)}
                </p>
                <div className="mdv-hitl-actions">
                  <button
                    type="button"
                    onClick={() => onNavigate?.('invoices')}
                    className="mdv-xs-btn mdv-xs-btn--primary"
                  >
                    Kiểm tra hóa đơn
                  </button>
                </div>
              </div>
            ))}

            {pendingApprovals.slice(0, 2).map((apr) => (
              <div key={`m-apr-${apr.id}`} className="mdv-hitl-item">
                <div className="mdv-hitl-top">
                  <h3 className="mdv-hitl-title">{apr.title}</h3>
                  <span className="mdv-kpi-pill mdv-kpi-pill--amber">Chờ duyệt</span>
                </div>
                {apr.content && <p className="mdv-hitl-sub">{apr.content}</p>}
                <div className="mdv-hitl-actions">
                  <button
                    type="button"
                    onClick={() => onNavigate?.('approvals')}
                    className="mdv-xs-btn mdv-xs-btn--primary"
                  >
                    Xem &amp; Duyệt
                  </button>
                </div>
              </div>
            ))}
          </>
        )}
      </div>

      <div className="mdv-card">
        <div className="mdv-card-head">
          <h2 className="mdv-card-title">Tổng hợp nhanh doanh nghiệp</h2>
          <button
            type="button"
            onClick={() => onNavigate?.('documents')}
            className="mdv-link-btn"
          >
            <span>Kho tài liệu</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="mdv-quick-grid">
          <button
            type="button"
            onClick={() => onNavigate?.('customers')}
            className="mdv-quick-card"
          >
            <span className="mdv-quick-val">{totalCustomersCount}</span>
            <span className="mdv-quick-label">Khách hàng đối tác</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate?.('contracts')}
            className="mdv-quick-card"
          >
            <span className="mdv-quick-val">{totalContractsCount}</span>
            <span className="mdv-quick-label">Hợp đồng kinh tế</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate?.('expenses')}
            className="mdv-quick-card"
          >
            <span className="mdv-quick-val">{formatVND(totalExpenses)}</span>
            <span className="mdv-quick-label">Tổng chi phí ghi nhận</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate?.('tax-calendar')}
            className="mdv-quick-card"
          >
            <span className="mdv-quick-val">{upcomingLegal.length}</span>
            <span className="mdv-quick-label">Nghĩa vụ pháp lý sắp tới</span>
          </button>
        </div>
      </div>

      <div className="mdv-card">
        <div className="mdv-card-head">
          <span className="mdv-opc-label">CHỈ SỐ NĂNG SUẤT OPC</span>
          <span className="mdv-kpi-pill mdv-kpi-pill--emerald">Hiệu quả vận hành</span>
        </div>
        <div>
          <p className="mdv-opc-sub">Thời gian tiết kiệm nhờ tự động hóa</p>
          <div className="mdv-opc-number-row">
            <span className="mdv-opc-big">2.8</span>
            <span className="mdv-opc-unit">Ngày</span>
            <span className="mdv-opc-sub">tiết kiệm / tháng</span>
          </div>
        </div>
        <div>
          <div className="mdv-opc-progress-row">
            <span>Làm thủ tục hành chính</span>
            <span className="text-[#197a42]">Giảm 88%</span>
          </div>
          <div className="mdv-opc-progress-track">
            <div className="mdv-opc-progress-fill" />
          </div>
          <div className="mdv-opc-progress-meta">
            <span>Trước đây: 3.5 ngày</span>
            <span>Hiện tại: 4.5 giờ / tháng</span>
          </div>
        </div>
        <div className="mdv-opc-foot">
          <Check className="w-3.5 h-3.5" />
          <span>Đạt chuẩn quy trình vận hành OPC SmartOffice</span>
        </div>
      </div>
    </div>
  );
};
