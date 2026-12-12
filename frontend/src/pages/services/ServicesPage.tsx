// src/pages/services/ServicesPage.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  createCatalogService,
  deleteCatalogService,
  getCatalogServices,
  toggleCatalogServiceStatus,
  updateCatalogService,
  updateCatalogServicePrice,
  type CatalogServiceItem,
} from '../../services/serviceCatalogService';
import { useToast } from '../../hooks';
import { confirmAction, promptInput } from '../../utils/notify';
import {
  ServicesContent,
  type ServiceFormValues,
} from '../../components/web/services/ServicesContent';

interface ServicesPageProps {
  onNavigate?: (tab: string) => void;
}

export const ServicesPage: React.FC<ServicesPageProps> = ({ onNavigate }) => {
  const [services, setServices] = useState<CatalogServiceItem[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const { toast, showToast } = useToast(3000);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<CatalogServiceItem | null>(null);
  const [form, setForm] = useState<ServiceFormValues>({
    serviceName: '',
    unit: 'Gói',
    unitPrice: '',
    description: '',
  });

  const loadServices = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await getCatalogServices({
        search: search || undefined,
        status: filter === 'ALL' ? undefined : filter,
        limit: 50,
      });
      if (res.success && res.data) {
        setServices(res.data.items || []);
        setTotal(res.data.total || 0);
      }
    } finally {
      setIsLoading(false);
    }
  }, [search, filter]);

  useEffect(() => {
    void loadServices();
  }, [loadServices]);

  const openCreate = () => {
    setEditing(null);
    setForm({ serviceName: '', unit: 'Gói', unitPrice: '', description: '' });
    setIsModalOpen(true);
  };

  const openEdit = (item: CatalogServiceItem) => {
    setEditing(item);
    setForm({
      serviceName: item.serviceName,
      unit: item.unit || 'Gói',
      unitPrice: String(item.unitPrice || ''),
      description: item.description || '',
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      serviceName: form.serviceName.trim(),
      unit: form.unit.trim() || 'Gói',
      unitPrice: Number(form.unitPrice) || 0,
      description: form.description.trim() || undefined,
    };
    if (!payload.serviceName) return;

    const res = editing
      ? await updateCatalogService(editing.id, payload)
      : await createCatalogService(payload);

    if (res.success) {
      showToast(editing ? 'Đã cập nhật dịch vụ!' : 'Đã thêm dịch vụ mới!', 'success');
      setIsModalOpen(false);
      await loadServices();
    } else {
      showToast(res.message || 'Không thể lưu thông tin dịch vụ!', 'error');
    }
  };

  const handleQuickPrice = async (item: CatalogServiceItem) => {
    const val = await promptInput({
      title: 'Cập nhật nhanh đơn giá',
      inputLabel: `Nhập đơn giá mới cho "${item.serviceName}" (VNĐ)`,
      defaultValue: String(item.unitPrice),
      inputType: 'number',
      confirmText: 'Cập nhật',
    });
    if (val === null) return;
    const price = Number(val);
    if (Number.isNaN(price) || price < 0) {
      showToast('Đơn giá phải là số lớn hơn hoặc bằng 0!', 'error');
      return;
    }
    const res = await updateCatalogServicePrice(item.id, price);
    if (res.success) {
      showToast('Đã cập nhật đơn giá!', 'success');
      await loadServices();
    } else {
      showToast(res.message || 'Không thể cập nhật đơn giá!', 'error');
    }
  };

  const handleToggleStatus = async (item: CatalogServiceItem) => {
    const res = await toggleCatalogServiceStatus(item.id);
    if (res.success) {
      showToast('Đã đổi trạng thái dịch vụ!', 'success');
      await loadServices();
    } else {
      showToast(res.message || 'Không thể đổi trạng thái dịch vụ!', 'error');
    }
  };

  const handleDelete = async (item: CatalogServiceItem) => {
    const ok = await confirmAction({
      title: 'Xóa dịch vụ?',
      text: `Bạn có chắc chắn muốn xóa dịch vụ "${item.serviceName}"?`,
      confirmText: 'Xóa dịch vụ',
      isDanger: true,
    });
    if (!ok) return;
    const res = await deleteCatalogService(item.id);
    if (res.success) {
      showToast('Đã xóa dịch vụ!', 'success');
      await loadServices();
    } else {
      showToast(res.message || 'Không thể xóa dịch vụ!', 'error');
    }
  };

  return (
    <ServicesContent
      services={services}
      total={total}
      isLoading={isLoading}
      search={search}
      onChangeSearch={setSearch}
      filter={filter}
      onChangeFilter={setFilter}
      toast={toast?.message || null}
      isModalOpen={isModalOpen}
      editing={editing}
      form={form}
      onChangeForm={setForm}
      onOpenCreate={openCreate}
      onOpenEdit={openEdit}
      onCloseModal={() => setIsModalOpen(false)}
      onSave={handleSave}
      onQuickPrice={handleQuickPrice}
      onToggleStatus={handleToggleStatus}
      onDelete={handleDelete}
      onBackToDashboard={() => onNavigate?.('dashboard')}
    />
  );
};
