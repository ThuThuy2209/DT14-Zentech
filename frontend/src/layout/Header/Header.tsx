// src/layout/Header/Header.tsx
import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  Bell,
  Plus,
  Cpu,
  FileText,
  Mail,
  AlertTriangle,
  RefreshCw,
  Trash2,
  X,
  ArrowRight,
  ShieldCheck,
  Users,
  Landmark,
  Zap,
  Sparkles,
  Command,
} from 'lucide-react';
import type { NotificationItemData } from '../../services/notificationService';
import { formatVnDateTime } from '../../utils/dateVn';
import './Header.css';

interface SearchItem {
  id: string;
  category: 'action' | 'invoice' | 'customer' | 'contract' | 'finance';
  categoryLabel: string;
  title: string;
  subtitle: string;
  targetTab: string;
  isAction?: boolean;
}

interface HeaderProps {
  onUploadInvoiceClick: () => void;
  onNavigate?: (tab: string) => void;
  onReloadPage?: () => void;
  isPageReloading?: boolean;
  notifications: NotificationItemData[];
  unreadCount: number;
  notifLoading: boolean;
  notifSyncing: boolean;
  onSyncNotifications: () => void;
  onMarkAllNotificationsRead: () => void;
  onMarkNotificationRead: (item: NotificationItemData) => void;
  onDeleteNotification: (id: number) => void;
}

export const Header: React.FC<HeaderProps> = ({
  onUploadInvoiceClick,
  onNavigate,
  onReloadPage,
  isPageReloading = false,
  notifications,
  unreadCount,
  notifLoading,
  notifSyncing,
  onSyncNotifications,
  onMarkAllNotificationsRead,
  onMarkNotificationRead,
  onDeleteNotification,
}) => {
  const [isNotificationOpen, setIsNotificationOpen] = useState<boolean>(false);
  const notificationRef = useRef<HTMLDivElement | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const searchRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const searchDatabase: SearchItem[] = [
    {
      id: 'act-upload',
      category: 'action',
      categoryLabel: 'Thao tác nhanh',
      title: 'Tải lên hóa đơn / chứng từ mới',
      subtitle: 'Tải tệp PDF/ảnh để AI trích xuất OCR tự động',
      targetTab: 'invoices',
      isAction: true,
    },
    {
      id: 'act-smartca',
      category: 'action',
      categoryLabel: 'Thao tác nhanh',
      title: 'Ký số hợp đồng qua VNPT SmartCA Sandbox',
      subtitle: 'Xác thực chữ ký số từ xa không cần USB Token',
      targetTab: 'customers',
    },
    {
      id: 'act-debt-email',
      category: 'action',
      categoryLabel: 'Thao tác nhanh',
      title: 'Soạn email tự động nhắc nợ quá hạn',
      subtitle: 'HITL AI: Sinh thư nhắc nợ cần người duyệt trước khi gửi',
      targetTab: 'finance',
    },
    {
      id: 'act-bank-match',
      category: 'action',
      categoryLabel: 'Thao tác nhanh',
      title: 'Đối soát sao kê ngân hàng tự động',
      subtitle: 'Quét tự động và đề xuất khớp nối giao dịch ngân hàng',
      targetTab: 'finance',
    },
    {
      id: 'inv-000024',
      category: 'invoice',
      categoryLabel: 'Chứng từ & Hóa đơn',
      title: 'Hóa đơn #000024 - Cty TM Hoàng Gia',
      subtitle: '8.800.000 đ • Trùng lặp số hóa đơn (Cần duyệt)',
      targetTab: 'invoices',
    },
    {
      id: 'inv-000025',
      category: 'invoice',
      categoryLabel: 'Chứng từ & Hóa đơn',
      title: 'Hóa đơn #000025 - Sai mã số thuế người mua',
      subtitle: '12.500.000 đ • MST không khớp danh mục (Cần kiểm tra)',
      targetTab: 'invoices',
    },
    {
      id: 'inv-000001',
      category: 'invoice',
      categoryLabel: 'Chứng từ & Hóa đơn',
      title: 'Hóa đơn #000001 - Mua bản quyền phần mềm',
      subtitle: '15.000.000 đ • Đã thanh toán và ghi nhận chi phí',
      targetTab: 'invoices',
    },
    {
      id: 'cust-zen',
      category: 'customer',
      categoryLabel: 'Khách hàng',
      title: 'Công ty Cổ phần Giải pháp Công nghệ ZEN',
      subtitle: 'MST: 0316889988 • Khách hàng VIP • Đã xác minh',
      targetTab: 'customers',
    },
    {
      id: 'cust-hoang-gia',
      category: 'customer',
      categoryLabel: 'Khách hàng',
      title: 'Công ty TNHH Thương mại Hoàng Gia',
      subtitle: 'MST: 0317654321 • Nhà cung cấp thiết bị văn phòng',
      targetTab: 'customers',
    },
    {
      id: 'cust-xanh',
      category: 'customer',
      categoryLabel: 'Khách hàng',
      title: 'Công ty TNHH Giải pháp Đổi mới Xanh',
      subtitle: 'MST: 0315897645 • Đối tác tiềm năng dịch vụ phần mềm',
      targetTab: 'customers',
    },
    {
      id: 'ctr-22',
      category: 'contract',
      categoryLabel: 'Hợp đồng & Báo giá',
      title: 'Hợp đồng HĐ-22/2026 - Triển khai phần mềm OPC',
      subtitle: '55.000.000 đ • Trạng thái: Chờ ký số VNPT SmartCA',
      targetTab: 'customers',
    },
    {
      id: 'quote-01',
      category: 'contract',
      categoryLabel: 'Hợp đồng & Báo giá',
      title: 'Báo giá BG-2026/01 - Dịch vụ bảo trì hệ thống',
      subtitle: '18.000.000 đ • Đã gửi email cho khách hàng',
      targetTab: 'customers',
    },
    {
      id: 'fin-vcb',
      category: 'finance',
      categoryLabel: 'Tài chính & Ngân hàng',
      title: 'Tài khoản Vietcombank (0071001234567)',
      subtitle: 'Số dư khả dụng: 142.000.000 đ • Tài khoản chính',
      targetTab: 'finance',
    },
    {
      id: 'fin-expense-server',
      category: 'finance',
      categoryLabel: 'Tài chính & Ngân hàng',
      title: 'Chi phí hạ tầng máy chủ Cloud & AI',
      subtitle: '4.500.000 đ/tháng • Chi phí định kỳ hàng tháng',
      targetTab: 'finance',
    },
  ];

  const filteredResults = searchQuery.trim() === ''
    ? searchDatabase.slice(0, 5)
    : searchDatabase.filter((item) =>
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.subtitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.categoryLabel.toLowerCase().includes(searchQuery.toLowerCase())
      );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(true);
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setIsSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setIsSearchOpen(false);
      }
    };
    if (isSearchOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isSearchOpen]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setIsNotificationOpen(false);
      }
    };
    if (isNotificationOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isNotificationOpen]);

  const handleSelectSearchItem = (item: SearchItem) => {
    setIsSearchOpen(false);
    setSearchQuery('');
    if (item.isAction && item.id === 'act-upload') {
      onUploadInvoiceClick();
    } else if (onNavigate) {
      onNavigate(item.targetTab);
    }
  };

  return (
    <header className="layout-header">
      <div className="header-search-wrap" ref={searchRef}>
        <div className="header-search-input-box">
          <Search className="header-icon-16 header-search-icon" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => setIsSearchOpen(true)}
            placeholder="Tìm kiếm hóa đơn, hợp đồng, khách hàng... (Ctrl+K)"
            className="header-search-input"
          />
          <div className="header-search-right">
            {searchQuery ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                className="header-search-clear"
              >
                <X className="header-icon-14" />
              </button>
            ) : (
              <kbd className="header-search-kbd">
                <Command className="header-icon-10" /> K
              </kbd>
            )}
          </div>
        </div>

        {isSearchOpen && (
          <div className="header-search-dropdown">
            <div className="header-search-head">
              <span className="header-search-head-title">
                <Sparkles className="header-icon-14 header-search-head-icon" />
                {searchQuery.trim() === '' ? 'Gợi ý truy cập nhanh' : `Kết quả tìm kiếm (${filteredResults.length})`}
              </span>
              <span className="header-search-esc">Nhấn Esc để đóng</span>
            </div>

            <div className="header-search-list">
              {filteredResults.length > 0 ? (
                filteredResults.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => handleSelectSearchItem(item)}
                    className="header-search-item"
                  >
                    <div className="header-search-item-left">
                      <div className={`header-search-cat-icon header-search-cat-icon--${item.category}`}>
                        {item.category === 'action' ? (
                          <Zap className="header-icon-16" />
                        ) : item.category === 'invoice' ? (
                          <FileText className="header-icon-16" />
                        ) : item.category === 'customer' ? (
                          <Users className="header-icon-16" />
                        ) : item.category === 'contract' ? (
                          <ShieldCheck className="header-icon-16" />
                        ) : (
                          <Landmark className="header-icon-16" />
                        )}
                      </div>
                      <div className="header-search-item-body">
                        <div className="header-search-item-top">
                          <p className="header-search-item-title">{item.title}</p>
                          <span className="header-search-item-badge">{item.categoryLabel}</span>
                        </div>
                        <p className="header-search-item-sub">{item.subtitle}</p>
                      </div>
                    </div>
                    <ArrowRight className="header-icon-14 header-search-arrow" />
                  </div>
                ))
              ) : (
                <div className="header-search-empty">
                  <div className="header-search-empty-icon">
                    <Search className="header-icon-20" />
                  </div>
                  <p className="header-search-empty-title">Không tìm thấy kết quả nào</p>
                  <p className="header-search-empty-sub">
                    Thử tìm theo mã hóa đơn (#000024), tên khách hàng (ZEN, Hoàng Gia) hoặc hợp đồng.
                  </p>
                </div>
              )}
            </div>

            <div className="header-search-footer">
              <div className="header-search-hints">
                <span><kbd className="header-search-kbd-text">Enter</kbd> Chọn</span>
                <span><kbd className="header-search-kbd-text">Esc</kbd> Đóng</span>
              </div>
              <span className="header-search-esc">OPC Universal Search</span>
            </div>
          </div>
        )}
      </div>

      <div className="header-actions">
        <div className="header-ai-status">
          <span className="header-ai-dot" />
          <Cpu className="header-icon-14 header-ai-icon" />
          <span>AI Copilot: <strong>Sẵn sàng</strong></span>
        </div>

        {onReloadPage && (
          <button
            type="button"
            onClick={onReloadPage}
            className="header-reload-btn"
            title="Tải lại trang & cuộn lên đầu trang"
          >
            <RefreshCw className={`header-icon-14 ${isPageReloading ? 'header-spin' : ''}`} />
            <span className="header-reload-text">Tải lại</span>
          </button>
        )}

        <div className="header-notif-wrap" ref={notificationRef}>
          <button
            type="button"
            onClick={() => setIsNotificationOpen(!isNotificationOpen)}
            className={`header-bell-btn ${isNotificationOpen ? 'header-bell-btn--open' : ''}`}
            title="Xem danh sách thông báo & cảnh báo"
          >
            <Bell className="header-icon-20" />
            {unreadCount > 0 && <span className="header-bell-badge">{unreadCount}</span>}
          </button>

          {isNotificationOpen && (
            <div className="header-notif-dropdown">
              <div className="header-notif-head">
                <div className="header-notif-title-group">
                  <h3 className="header-notif-heading">Thông báo &amp; Cảnh báo</h3>
                  <span
                    className={`header-notif-count ${
                      unreadCount > 0 ? 'header-notif-count--unread' : 'header-notif-count--done'
                    }`}
                  >
                    {unreadCount > 0 ? `${unreadCount} mới` : 'Đã đọc hết'}
                  </span>
                </div>

                <div className="header-notif-head-actions">
                  <button
                    type="button"
                    disabled={notifSyncing}
                    onClick={onSyncNotifications}
                    className="header-notif-action-btn"
                    title="Quét và đồng bộ cảnh báo mới"
                  >
                    <RefreshCw className={`header-icon-12 ${notifSyncing ? 'header-spin' : ''}`} />
                    <span>Đồng bộ</span>
                  </button>

                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={onMarkAllNotificationsRead}
                      className="header-notif-action-btn"
                    >
                      Đọc hết
                    </button>
                  )}
                </div>
              </div>

              <div className="header-notif-list">
                {notifLoading ? (
                  <div className="header-notif-empty">Đang tải thông báo...</div>
                ) : notifications.length === 0 ? (
                  <div className="header-notif-empty">
                    Chưa có thông báo nào. Nhấn <strong>Đồng bộ</strong> để quét cảnh báo hạn thuế &amp; công nợ.
                  </div>
                ) : (
                  notifications.map((notif) => {
                    const iconVariant =
                      notif.notificationType === 'INVOICE_WARNING'
                        ? 'header-notif-icon--rose'
                        : notif.notificationType === 'OVERDUE_RECEIVABLE'
                          ? 'header-notif-icon--amber'
                          : 'header-notif-icon--blue';

                    return (
                      <div
                        key={notif.id}
                        onClick={() => {
                          setIsNotificationOpen(false);
                          onMarkNotificationRead(notif);
                        }}
                        className={`header-notif-item ${!notif.isRead ? 'header-notif-item--unread' : ''}`}
                      >
                        <div className={`header-notif-icon ${iconVariant}`}>
                          {notif.notificationType === 'INVOICE_WARNING' ? (
                            <AlertTriangle className="header-icon-16" />
                          ) : notif.notificationType === 'OVERDUE_RECEIVABLE' ? (
                            <Mail className="header-icon-16" />
                          ) : (
                            <ShieldCheck className="header-icon-16" />
                          )}
                        </div>

                        <div className="header-notif-body">
                          <div className="header-notif-row">
                            <p
                              className={`header-notif-item-title ${
                                !notif.isRead ? 'header-notif-item-title--unread' : ''
                              }`}
                            >
                              {notif.title}
                            </p>
                            {!notif.isRead && <span className="header-notif-dot" />}
                          </div>

                          {notif.content && <p className="header-notif-desc">{notif.content}</p>}

                          <div className="header-notif-meta">
                            <span>{formatVnDateTime(notif.createdAt)}</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteNotification(notif.id);
                              }}
                              className="header-notif-del-btn"
                              title="Xóa thông báo"
                            >
                              <Trash2 className="header-icon-12" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="header-notif-footer">
                <button
                  type="button"
                  onClick={() => {
                    setIsNotificationOpen(false);
                    if (onNavigate) onNavigate('dashboard');
                  }}
                  className="header-notif-action-btn"
                >
                  <span>Xem tất cả cảnh báo trên Tổng quan</span>
                  <ArrowRight className="header-icon-12" />
                </button>
              </div>
            </div>
          )}
        </div>

        <button type="button" onClick={onUploadInvoiceClick} className="header-upload-btn">
          <Plus className="header-icon-16" />
          <span>Tải lên hóa đơn</span>
        </button>
      </div>
    </header>
  );
};