// src/pages/settings/SettingsPage.tsx
import React, { useState, useEffect, useCallback } from 'react';
import {
  getCatalogServices,
  createCatalogService,
  updateCatalogService,
  updateCatalogServicePrice,
  toggleCatalogServiceStatus,
  deleteCatalogService,
  type CatalogServiceItem,
} from '../../services/serviceCatalogService';
import {
  getActivityLogById,
  getActivityLogs,
  type ActivityLogItem,
} from '../../services/activityLogService';
import type {
  ServiceFormState,
  ServiceStatusFilter,
  SettingsTab,
} from './settings.types';
import { SettingsContent } from '../../components/web/settings/SettingsContent';

const INITIAL_SERVICE_FORM: ServiceFormState = {
  serviceName: '',
  unit: 'Gói',
  unitPrice: '',
  description: '',
  status: 'ACTIVE',
};

interface SettingsPageProps {
  initialTab?: SettingsTab;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ initialTab = 'rules' }) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const [hitlEnabled, setHitlEnabled] = useState(true);
  const [debtThreshold, setDebtThreshold] = useState(30);
  const [vatRate, setVatRate] = useState('10% (Dịch vụ & Sản phẩm CNTT)');
  const [reconcileFrequency, setReconcileFrequency] = useState('Hàng ngày lúc 08:00 sáng');
  const [companyName, setCompanyName] = useState('Công ty TNHH Một thành viên Minh Software');
  const [representative, setRepresentative] = useState('Nguyễn Văn Minh');
  const [position, setPosition] = useState('Giám đốc');
  const [phone, setPhone] = useState('028 3512 2001');
  const [address, setAddress] = useState('Số 2 Võ Oanh, P. Thạnh Mỹ Tây, TP.HCM');
  const [email, setEmail] = useState('ketoan@minhsoftware.example');
  const [bankAccount, setBankAccount] = useState('102099000001 - Vietcombank CN TP.HCM');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // State Quản lý Dịch vụ & Đơn giá
  const [services, setServices] = useState<CatalogServiceItem[]>([]);
  const [isLoadingServices, setIsLoadingServices] = useState(false);
  const [servicesError, setServicesError] = useState<string | null>(null);
  const [serviceSearch, setServiceSearch] = useState('');
  const [serviceStatusFilter, setServiceStatusFilter] = useState<ServiceStatusFilter>('ALL');
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [servicePage, setServicePage] = useState(1);
  const [totalServices, setTotalServices] = useState(0);
  const [totalServicePages, setTotalServicePages] = useState(1);

  const [isServiceFormOpen, setIsServiceFormOpen] = useState(false);
  const [editingService, setEditingService] = useState<CatalogServiceItem | null>(null);
  const [serviceForm, setServiceForm] = useState<ServiceFormState>(INITIAL_SERVICE_FORM);
  const [isSubmittingService, setIsSubmittingService] = useState(false);

  const [priceEditTarget, setPriceEditTarget] = useState<CatalogServiceItem | null>(null);
  const [quickPriceValue, setQuickPriceValue] = useState('');
  const [isSubmittingPrice, setIsSubmittingPrice] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<CatalogServiceItem | null>(null);
  const [isDeletingService, setIsDeletingService] = useState(false);

  const [logs, setLogs] = useState<ActivityLogItem[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [logsError, setLogsError] = useState<string | null>(null);
  const [logSearch, setLogSearch] = useState('');
  const [logEntityType, setLogEntityType] = useState('');
  const [logFromDate, setLogFromDate] = useState('');
  const [logToDate, setLogToDate] = useState('');
  const [logPage, setLogPage] = useState(1);
  const [totalLogs, setTotalLogs] = useState(0);
  const [totalLogPages, setTotalLogPages] = useState(1);
  const [selectedLog, setSelectedLog] = useState<ActivityLogItem | null>(null);

  const fetchActivityLogs = useCallback(async () => {
    setIsLoadingLogs(true);
    setLogsError(null);

    try {
      const res = await getActivityLogs({
        search: logSearch.trim() || undefined,
        entityType: logEntityType || undefined,
        fromDate: logFromDate || undefined,
        toDate: logToDate || undefined,
        page: logPage,
        limit: 15,
      });

      if (res.success && res.data) {
        setLogs(res.data.items || []);
        setTotalLogs(res.data.total || 0);
        setTotalLogPages(res.data.totalPages || 1);
      } else {
        setLogsError(res.message || 'Không thể tải nhật ký hoạt động');
      }
    } catch {
      setLogsError('Lỗi kết nối máy chủ khi tải nhật ký hoạt động.');
    } finally {
      setIsLoadingLogs(false);
    }
  }, [logSearch, logEntityType, logFromDate, logToDate, logPage]);

  useEffect(() => {
    if (activeTab === 'logs') {
      void fetchActivityLogs();
    }
  }, [activeTab, fetchActivityLogs]);

  const handleSelectLog = async (id: number) => {
    try {
      const res = await getActivityLogById(id);

      if (res.success && res.data) {
        setSelectedLog(res.data);
      } else {
        showToast(res.message || 'Không thể tải chi tiết nhật ký.');
      }
    } catch {
      showToast('Lỗi kết nối máy chủ khi tải chi tiết nhật ký.');
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    showToast(`Đã sao chép: ${text}`);
  };

  const fetchServices = useCallback(async () => {
    setIsLoadingServices(true);
    setServicesError(null);
    try {
      const res = await getCatalogServices({
        search: serviceSearch.trim() || undefined,
        status: serviceStatusFilter === 'ALL' ? undefined : serviceStatusFilter,
        page: servicePage,
        limit: 20,
      });

      if (res.success && res.data) {
        setServices(res.data.items || []);
        setTotalServices(res.data.total || 0);
        setTotalServicePages(res.data.totalPages || 1);
      } else {
        setServicesError(res.message || 'Không thể tải danh mục dịch vụ từ máy chủ');
      }
    } catch {
      setServicesError('Lỗi kết nối máy chủ khi tải danh mục dịch vụ.');
    } finally {
      setIsLoadingServices(false);
    }
  }, [serviceSearch, serviceStatusFilter, servicePage]);

  useEffect(() => {
    if (activeTab === 'services') {
      fetchServices();
    }
  }, [activeTab, fetchServices]);

  const availableUnits = Array.from(
    new Set(services.map((s) => (s.unit || 'Gói').trim()).filter(Boolean))
  );

  const displayedServices =
    unitFilter === 'ALL'
      ? services
      : services.filter((s) => (s.unit || 'Gói').trim() === unitFilter);

  const handleOpenCreateService = () => {
    setEditingService(null);
    setServiceForm(INITIAL_SERVICE_FORM);
    setIsServiceFormOpen(true);
  };

  const handleOpenEditService = (item: CatalogServiceItem) => {
    setEditingService(item);
    setServiceForm({
      serviceName: item.serviceName,
      unit: item.unit || 'Gói',
      unitPrice: String(Number(item.unitPrice) || 0),
      description: item.description || '',
      status: item.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
    });
    setIsServiceFormOpen(true);
  };

  const handleSubmitServiceForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = serviceForm.serviceName.trim();
    const numericPrice = Number(serviceForm.unitPrice);

    if (trimmedName.length < 3) {
      alert('Tên dịch vụ phải có ít nhất 3 ký tự');
      return;
    }
    if (Number.isNaN(numericPrice) || numericPrice < 0) {
      alert('Đơn giá phải là số không âm');
      return;
    }

    setIsSubmittingService(true);
    try {
      const payload = {
        serviceName: trimmedName,
        unit: serviceForm.unit.trim() || 'Gói',
        unitPrice: numericPrice,
        description: serviceForm.description.trim() || undefined,
        status: serviceForm.status,
      };

      const res = editingService
        ? await updateCatalogService(editingService.id, payload)
        : await createCatalogService(payload);

      if (res.success) {
        setIsServiceFormOpen(false);
        setEditingService(null);
        showToast(
          res.message ||
            (editingService ? 'Cập nhật dịch vụ thành công!' : 'Thêm dịch vụ mới thành công!')
        );
        fetchServices();
      } else {
        alert(res.message || 'Thao tác lưu dịch vụ thất bại');
      }
    } catch {
      alert('Lỗi kết nối khi lưu dịch vụ!');
    } finally {
      setIsSubmittingService(false);
    }
  };

  const handleOpenQuickPrice = (item: CatalogServiceItem) => {
    setPriceEditTarget(item);
    setQuickPriceValue(String(Number(item.unitPrice) || 0));
  };

  const handleSubmitQuickPrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!priceEditTarget) return;
    const numericPrice = Number(quickPriceValue);
    if (Number.isNaN(numericPrice) || numericPrice < 0) {
      alert('Đơn giá mới phải là số không âm');
      return;
    }

    setIsSubmittingPrice(true);
    try {
      const res = await updateCatalogServicePrice(priceEditTarget.id, numericPrice);
      if (res.success) {
        setPriceEditTarget(null);
        showToast(res.message || 'Cập nhật đơn giá thành công!');
        fetchServices();
      } else {
        alert(res.message || 'Cập nhật đơn giá thất bại');
      }
    } catch {
      alert('Lỗi kết nối khi cập nhật đơn giá!');
    } finally {
      setIsSubmittingPrice(false);
    }
  };

  const handleToggleServiceStatus = async (item: CatalogServiceItem) => {
    const nextStatus = item.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      const res = await toggleCatalogServiceStatus(item.id, nextStatus);
      if (res.success) {
        showToast(res.message || 'Đã cập nhật trạng thái dịch vụ!');
        fetchServices();
      } else {
        alert(res.message || 'Đổi trạng thái thất bại');
      }
    } catch {
      alert('Lỗi kết nối khi đổi trạng thái dịch vụ!');
    }
  };

  const handleConfirmDeleteService = async () => {
    if (!deleteTarget) return;
    setIsDeletingService(true);
    try {
      const res = await deleteCatalogService(deleteTarget.id);
      if (res.success) {
        setDeleteTarget(null);
        showToast(res.message || 'Đã xóa dịch vụ thành công!');
        fetchServices();
      } else {
        alert(res.message || 'Xóa dịch vụ thất bại');
      }
    } catch {
      alert('Lỗi kết nối khi xóa dịch vụ!');
    } finally {
      setIsDeletingService(false);
    }
  };

  return (
    <SettingsContent
      activeTab={activeTab}
      setActiveTab={setActiveTab}
      hitlEnabled={hitlEnabled}
      setHitlEnabled={setHitlEnabled}
      debtThreshold={debtThreshold}
      setDebtThreshold={setDebtThreshold}
      vatRate={vatRate}
      setVatRate={setVatRate}
      reconcileFrequency={reconcileFrequency}
      setReconcileFrequency={setReconcileFrequency}
      companyName={companyName}
      setCompanyName={setCompanyName}
      representative={representative}
      setRepresentative={setRepresentative}
      position={position}
      setPosition={setPosition}
      phone={phone}
      setPhone={setPhone}
      address={address}
      setAddress={setAddress}
      email={email}
      setEmail={setEmail}
      bankAccount={bankAccount}
      setBankAccount={setBankAccount}
      toastMessage={toastMessage}
      onShowToast={showToast}
      onCopyToClipboard={copyToClipboard}
      servicesTabProps={{
        services: displayedServices,
        isLoading: isLoadingServices,
        errorMessage: servicesError,
        search: serviceSearch,
        onChangeSearch: (v) => {
          setServiceSearch(v);
          setServicePage(1);
        },
        statusFilter: serviceStatusFilter,
        onChangeStatusFilter: (v) => {
          setServiceStatusFilter(v);
          setServicePage(1);
        },
        unitFilter,
        onChangeUnitFilter: setUnitFilter,
        availableUnits,
        page: servicePage,
        total: totalServices,
        totalPages: totalServicePages,
        onChangePage: setServicePage,
        onRefresh: fetchServices,
        isFormOpen: isServiceFormOpen,
        editingService,
        serviceForm,
        onChangeServiceForm: setServiceForm,
        onOpenCreate: handleOpenCreateService,
        onOpenEdit: handleOpenEditService,
        onCloseForm: () => {
          setIsServiceFormOpen(false);
          setEditingService(null);
        },
        onSubmitForm: handleSubmitServiceForm,
        isSubmittingForm: isSubmittingService,
        priceEditTarget,
        quickPriceValue,
        onChangeQuickPriceValue: setQuickPriceValue,
        onOpenQuickPrice: handleOpenQuickPrice,
        onCloseQuickPrice: () => setPriceEditTarget(null),
        onSubmitQuickPrice: handleSubmitQuickPrice,
        isSubmittingPrice: isSubmittingPrice,
        onToggleStatus: handleToggleServiceStatus,
        deleteTarget,
        onOpenDelete: setDeleteTarget,
        onCloseDelete: () => setDeleteTarget(null),
        onConfirmDelete: handleConfirmDeleteService,
        isDeleting: isDeletingService,
      }}
      logsTabProps={{
        logs,
        isLoading: isLoadingLogs,
        errorMessage: logsError,
        search: logSearch,
        onChangeSearch: (v) => {
          setLogSearch(v);
          setLogPage(1);
        },
        entityType: logEntityType,
        onChangeEntityType: (v) => {
          setLogEntityType(v);
          setLogPage(1);
        },
        fromDate: logFromDate,
        onChangeFromDate: (v) => {
          setLogFromDate(v);
          setLogPage(1);
        },
        toDate: logToDate,
        onChangeToDate: (v) => {
          setLogToDate(v);
          setLogPage(1);
        },
        page: logPage,
        total: totalLogs,
        totalPages: totalLogPages,
        onChangePage: setLogPage,
        onRefresh: fetchActivityLogs,
        selectedLog,
        onSelectLog: handleSelectLog,
        onCloseDetail: () => setSelectedLog(null),
      }}
    />
  );
};