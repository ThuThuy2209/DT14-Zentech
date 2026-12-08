// src/pages/services/ServicesPage.tsx
import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { Button, Modal, PageShell, Toast } from '../../components/common';
import {
  createCatalogService,
  deleteCatalogService,
  getCatalogServices,
  toggleCatalogServiceStatus,
  updateCatalogService,
  updateCatalogServicePrice,
  type CatalogServiceItem,
} from '../../services/serviceCatalogService';
import { formatVND } from '../../utils/format';

interface ServicesPageProps {
  onNavigate?: (tab: string) => void;
}

export const ServicesPage: React.FC<ServicesPageProps> = ({ onNavigate }) => {
  const [services, setServices] = useState<CatalogServiceItem[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [toast, setToast] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<CatalogServiceItem | null>(null);
  const [form, setForm] = useState({ serviceName: '', unit: 'Gói', unitPrice: '', description: '' });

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
      setToast(editing ? 'Đã cập nhật dịch vụ!' : 'Đã thêm dịch vụ mới!');
      setIsModalOpen(false);
      await loadServices();
    }
  };

  const handleQuickPrice = async (item: CatalogServiceItem) => {
    const val = window.prompt(`Nhập đơn giá mới cho "${item.serviceName}" (VNĐ):`, String(item.unitPrice));
    if (val === null) return;
    const price = Number(val);
    if (Number.isNaN(price) || price < 0) return;
    const res = await updateCatalogServicePrice(item.id, price);
    if (res.success) {
      setToast('Đã cập nhật đơn giá!');
      await loadServices();
    }
  };

  const handleToggleStatus = async (item: CatalogServiceItem) => {
    const res = await toggleCatalogServiceStatus(item.id);
    if (res.success) {
      setToast('Đã đổi trạng thái dịch vụ!');
      await loadServices();
    }
  };

  const handleDelete = async (item: CatalogServiceItem) => {
    if (!window.confirm(`Xóa dịch vụ "${item.serviceName}"?`)) return;
    const res = await deleteCatalogService(item.id);
    if (res.success) {
      setToast('Đã xóa dịch vụ!');
      await loadServices();
    }
  };

  const activeCount = services.filter((s) => s.status === 'ACTIVE').length;
  const usedInQuotes = services.reduce((acc, s) => acc + (s._count?.quotationItems || 0), 0);

  return (
    <>
      <Toast message={toast} type="success" />
      <PageShell
        groupLabel="KINH DOANH"
        title="Dịch vụ & Đơn giá"
        subtitle="Bảng giá dịch vụ chuẩn dùng cho báo giá & hợp đồng"
        onBackToDashboard={() => onNavigate?.('dashboard')}
        primaryAction={
          <Button variant="primary" onClick={openCreate}>
            <Plus className="w-4 h-4 mr-1.5" />
            Thêm dịch vụ mới
          </Button>
        }
        kpis={[
          { label: 'Tổng dịch vụ niêm yết', value: `${total} gói dịch vụ`, accent: 'blue' },
          { label: 'Đang kinh doanh', value: `${activeCount} dịch vụ`, accent: 'green' },
          { label: 'Đã dùng trong báo giá', value: `${usedInQuotes} lượt`, accent: 'amber' },
        ]}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm kiếm trong dịch vụ & đơn giá..."
        filters={[
          { key: 'ALL', label: 'Tất cả' },
          { key: 'ACTIVE', label: 'Đang KD' },
          { key: 'INACTIVE', label: 'Ngừng KD' },
        ]}
        activeFilter={filter}
        onFilterChange={(k) => setFilter(k as 'ALL' | 'ACTIVE' | 'INACTIVE')}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold">Mã DV</th>
                <th className="px-4 py-3 font-semibold">Tên dịch vụ &amp; Mô tả</th>
                <th className="px-4 py-3 font-semibold">Đơn vị tính</th>
                <th className="px-4 py-3 font-semibold">Đơn giá chuẩn</th>
                <th className="px-4 py-3 font-semibold">Trạng thái</th>
                <th className="px-4 py-3 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Đang tải danh mục dịch vụ...
                  </td>
                </tr>
              ) : services.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Chưa có dịch vụ nào.
                  </td>
                </tr>
              ) : (
                services.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-800">#{s.id}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{s.serviceName}</p>
                      {s.description && (
                        <p className="text-[11px] text-slate-400 truncate max-w-xs">{s.description}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{s.unit || 'Gói'}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {formatVND(Number(s.unitPrice))}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(s)}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                          s.status === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {s.status === 'ACTIVE' ? 'Đang KD' : 'Ngừng KD'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => handleQuickPrice(s)}
                        className="text-blue-600 hover:underline font-semibold cursor-pointer"
                      >
                        Sửa giá
                      </button>
                      <span className="text-slate-300">|</span>
                      <button
                        type="button"
                        onClick={() => openEdit(s)}
                        className="text-blue-600 hover:underline font-semibold cursor-pointer"
                      >
                        Sửa
                      </button>
                      <span className="text-slate-300">|</span>
                      <button
                        type="button"
                        onClick={() => handleDelete(s)}
                        className="text-rose-600 hover:underline font-semibold cursor-pointer"
                      >
                        Xóa
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </PageShell>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editing ? 'Chỉnh sửa dịch vụ' : 'Thêm dịch vụ mới'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tên dịch vụ *</label>
            <input
              required
              value={form.serviceName}
              onChange={(e) => setForm({ ...form, serviceName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Đơn vị tính</label>
              <input
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Đơn giá (VNĐ)</label>
              <input
                type="number"
                required
                value={form.unitPrice}
                onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Mô tả</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary">
              Lưu dịch vụ
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
};