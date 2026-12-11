// src/components/mobile/MobileBottomNav/MobileBottomNav.tsx
import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  CalendarDays,
  Camera,
  CheckSquare,
  Clock,
  FileCheck2,
  FileSignature,
  FileSpreadsheet,
  FolderOpen,
  History,
  Landmark,
  LayoutGrid,
  Menu,
  Receipt,
  RefreshCw,
  Settings,
  Sparkles,
  Tag,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { Toast } from '../../common';
import { uploadPurchaseInvoice } from '../../../services/invoiceService';
import './MobileBottomNav.css';

interface MobileBottomNavProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  badgeCounts?: Record<string, number>;
}

interface NavDrawerGroup {
  title: string;
  items: {
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

const DRAWER_GROUPS: NavDrawerGroup[] = [
  {
    title: 'Tổng quan & Báo cáo',
    items: [
      { id: 'dashboard', label: 'Tổng quan', icon: LayoutGrid },
      { id: 'reports', label: 'Báo cáo & Thống kê', icon: BarChart3 },
    ],
  },
  {
    title: 'Kinh doanh',
    items: [
      { id: 'customers', label: 'Khách hàng', icon: Users },
      { id: 'services', label: 'Dịch vụ & Đơn giá', icon: Tag },
      { id: 'quotes', label: 'Báo giá', icon: FileSpreadsheet },
      { id: 'contracts', label: 'Hợp đồng', icon: FileSignature },
    ],
  },
  {
    title: 'Tài chính & Kế toán',
    items: [
      { id: 'bank-accounts', label: 'Tài khoản NH', icon: Landmark },
      { id: 'bank-reconcile', label: 'Đối chiếu sao kê', icon: ArrowLeftRight },
      { id: 'debt-reminders', label: 'Công nợ & Nhắc nợ', icon: Clock },
      { id: 'invoices', label: 'Hóa đơn', icon: Receipt },
      { id: 'expenses', label: 'Quản lý Chi phí', icon: Wallet },
      { id: 'tax-declarations', label: 'Tờ khai thuế', icon: FileCheck2 },
      { id: 'documents', label: 'Kho tài liệu', icon: FolderOpen },
    ],
  },
  {
    title: 'Pháp lý & Hệ thống',
    items: [
      { id: 'tax-calendar', label: 'Lịch pháp lý', icon: CalendarDays },
      { id: 'copilot', label: 'Trợ lý AI', icon: Sparkles },
      { id: 'approvals', label: 'Phê duyệt & Email', icon: CheckSquare },
      { id: 'settings', label: 'Cài đặt', icon: Settings },
      { id: 'audit-logs', label: 'Nhật ký HĐ', icon: History },
      { id: 'profile', label: 'Hồ sơ cá nhân', icon: User },
    ],
  },
];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  setActiveTab,
  badgeCounts,
}) => {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleCameraCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsScanning(true);
    try {
      const res = await uploadPurchaseInvoice(file);
      if (res.success) {
        setToast({
          message: `Đã tải lên và bắt đầu trích xuất hóa đơn: ${file.name}`,
          type: 'success',
        });
        setActiveTab('invoices');
      } else {
        setToast({ message: res.message || 'Lỗi khi tải ảnh hóa đơn', type: 'error' });
      }
    } catch {
      setToast({ message: 'Lỗi kết nối khi gửi ảnh hóa đơn.', type: 'error' });
    } finally {
      setIsScanning(false);
      if (cameraInputRef.current) cameraInputRef.current.value = '';
    }
  };

  const isFinanceTab = [
    'finance',
    'debt-reminders',
    'bank-accounts',
    'bank-reconcile',
    'expenses',
  ].includes(activeTab);

  return (
    <>
      {toast && <Toast message={toast.message} type={toast.type} />}

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*,application/pdf"
        capture="environment"
        className="hidden"
        onChange={handleCameraCapture}
      />

      <nav className="mbn-nav">
        <div className="mbn-inner">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className={`mbn-tab ${activeTab === 'dashboard' ? 'mbn-tab--active' : ''}`}
          >
            <LayoutGrid className="w-5 h-5" />
            <span className="mbn-tab-label">Tổng quan</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('debt-reminders')}
            className={`mbn-tab ${isFinanceTab ? 'mbn-tab--active' : ''}`}
          >
            <Wallet className="w-5 h-5" />
            <span className="mbn-tab-label">Tài chính</span>
          </button>

          <div className="mbn-fab-wrap">
            <button
              type="button"
              disabled={isScanning}
              onClick={() => cameraInputRef.current?.click()}
              className="mbn-fab"
              title="Chụp ảnh hóa đơn hoặc tải tệp"
            >
              {isScanning ? (
                <RefreshCw className="w-6 h-6 animate-spin" />
              ) : (
                <Camera className="w-6 h-6" />
              )}
            </button>
            <span className="mbn-fab-label">{isScanning ? 'Đang xử lý' : 'Quét HĐ'}</span>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('invoices')}
            className={`mbn-tab ${activeTab === 'invoices' ? 'mbn-tab--active' : ''}`}
          >
            <Receipt className="w-5 h-5" />
            <span className="mbn-tab-label">Hóa đơn</span>
          </button>

          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            className={`mbn-tab ${isDrawerOpen ? 'mbn-tab--active' : ''}`}
          >
            <Menu className="w-5 h-5" />
            <span className="mbn-tab-label">Thêm</span>
          </button>
        </div>
      </nav>

      {isDrawerOpen && (
        <div className="mbn-sheet-overlay" onClick={() => setIsDrawerOpen(false)}>
          <div className="mbn-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mbn-sheet-head">
              <h3 className="mbn-sheet-title">Tất cả chức năng</h3>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                className="mbn-sheet-close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {DRAWER_GROUPS.map((group) => (
              <div key={group.title}>
                <p className="mbn-group-title">{group.title}</p>
                <div className="mbn-sheet-grid">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const badge = badgeCounts?.[item.id];
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setIsDrawerOpen(false);
                          setActiveTab(item.id);
                        }}
                        className={`mbn-sheet-item ${
                          activeTab === item.id ? 'mbn-sheet-item--active' : ''
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                        {typeof badge === 'number' && badge > 0 && (
                          <span className="mbn-sheet-badge">{badge}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
};
