// src/pages/services/ServicesPage.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  createCatalogService,
  deleteCatalogService,
  getCatalogServices,
  toggleCatalogServiceStatus,
  updateCatalogService,
  type CatalogServiceItem,
} from '../../services/serviceCatalogService';
import { confirmAction, notifyError, notifyInfo, notifySuccess } from '../../utils/notify';
import {
  ServicesContent,
  type ServiceFormValues,
} from '../../components/web/services/ServicesContent';
import type { PageFilterOption } from '../../components/common';

interface ServicesPageProps {
  onNavigate?: (tab: string) => void;
  pageTitle?: string;
  headerTabs?: PageFilterOption[];
  activeHeaderTab?: string;
  onHeaderTabChange?: (key: string) => void;
}

const INITIAL_SERVICE_FORM: ServiceFormValues = {
  serviceName: '',
  unit: '',
  unitPrice: '',
  description: '',
};

export const ServicesPage: React.FC<ServicesPageProps> = ({
  pageTitle,
  headerTabs,
  activeHeaderTab,
  onHeaderTabChange,
}) => {
  const [services, setServices] = useState<CatalogServiceItem[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<CatalogServiceItem | null>(null);
  const [form, setForm] = useState<ServiceFormValues>(INITIAL_SERVICE_FORM);

  const loadServices = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await getCatalogServices({
        search: search.trim() || undefined,
        status: filter === 'ALL' ? undefined : filter,
        limit: 50,
      });
      if (res.success && res.data) {
        setServices(res.data.items || []);
        setTotal(res.data.total || 0);
      } else {
        void notifyError(res.message || 'Không thể tải danh mục dịch vụ.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi tải danh mục dịch vụ.');
    } finally {
      setIsLoading(false);
    }
  }, [search, filter]);

  useEffect(() => {
    void loadServices();
  }, [loadServices]);

  const openCreate = () => {
    setEditing(null);
    setForm(INITIAL_SERVICE_FORM);
    setIsModalOpen(true);
  };

  const openEdit = (item: CatalogServiceItem) => {
    setEditing(item);
    setForm({
      serviceName: item.serviceName,
      unit: item.unit || '',
      unitPrice: String(item.unitPrice || ''),
      description: item.description || '',
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUnit = form.unit.trim();
    if (!trimmedUnit) {
      void notifyError('Vui lòng chọn đơn vị tính.');
      return;
    }
    const payload = {
      serviceName: form.serviceName.trim(),
      unit: trimmedUnit,
      unitPrice: Number(form.unitPrice) || 0,
      description: form.description.trim() || undefined,
    };
    if (!payload.serviceName) return;

    setIsSubmitting(true);
    try {
      const res = editing
        ? await updateCatalogService(editing.id, payload)
        : await createCatalogService(payload);

      if (res.success) {
        void notifySuccess(editing ? 'Đã cập nhật dịch vụ!' : 'Đã thêm dịch vụ mới!');
        setIsModalOpen(false);
        await loadServices();
      } else {
        void notifyError(res.message || 'Không thể lưu thông tin dịch vụ.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi lưu dịch vụ.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (item: CatalogServiceItem) => {
    try {
      const res = await toggleCatalogServiceStatus(item.id);
      if (res.success) {
        void notifySuccess('Đã đổi trạng thái dịch vụ!');
        await loadServices();
      } else {
        void notifyError(res.message || 'Không thể đổi trạng thái dịch vụ.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi đổi trạng thái dịch vụ.');
    }
  };

  const handleDelete = async (item: CatalogServiceItem) => {
    const ok = await confirmAction({
      title: 'Xóa dịch vụ?',
      text:
        item._count?.quotationItems && item._count.quotationItems > 0
          ? `Dịch vụ "${item.serviceName}" đã được dùng trong báo giá nên hệ thống sẽ chuyển sang Ngừng kinh doanh để bảo toàn dữ liệu.`
          : `Bạn có chắc chắn muốn xóa dịch vụ "${item.serviceName}"?`,
      confirmText:
        item._count?.quotationItems && item._count.quotationItems > 0
          ? 'Chuyển Ngừng KD'
          : 'Xóa dịch vụ',
      isDanger: true,
    });
    if (!ok) return;

    try {
      const res = await deleteCatalogService(item.id);
      if (res.success) {
        const msg = res.data?.message || res.message;
        if (res.data?.isSoftDeleted) {
          void notifyInfo(
            msg ||
              `Dịch vụ "${item.serviceName}" đã được dùng trong Báo giá, hệ thống đã chuyển sang Ngừng kinh doanh để bảo toàn dữ liệu.`
          );
        } else {
          void notifySuccess(msg || 'Đã xóa dịch vụ!');
        }
        await loadServices();
      } else {
        void notifyError(res.message || 'Không thể xóa dịch vụ.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi xóa dịch vụ.');
    }
  };

  return (
    <ServicesContent
      services={services}
      total={total}
      isLoading={isLoading}
      isSubmitting={isSubmitting}
      search={search}
      onChangeSearch={setSearch}
      filter={filter}
      onChangeFilter={setFilter}
      isModalOpen={isModalOpen}
      editing={editing}
      form={form}
      onChangeForm={setForm}
      onOpenCreate={openCreate}
      onOpenEdit={openEdit}
      onCloseModal={() => setIsModalOpen(false)}
      onSave={handleSave}
      onToggleStatus={handleToggleStatus}
      onDelete={handleDelete}
      pageTitle={pageTitle}
      headerTabs={headerTabs}
      activeHeaderTab={activeHeaderTab}
      onHeaderTabChange={onHeaderTabChange}
    />
  );
};
