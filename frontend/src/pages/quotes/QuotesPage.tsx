// src/pages/quotes/QuotesPage.tsx
import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { Button, Modal, PageShell, Toast } from '../../components/common';
import {
  convertQuoteToContract,
  createQuote,
  getQuotes,
  sendQuoteEmail,
  type QuotationItem,
} from '../../services/quoteService';
import { getCustomers, type CustomerItem } from '../../services/customerService';
import { getCatalogServices, type CatalogServiceItem } from '../../services/serviceCatalogService';
import { formatVnDate } from '../../utils/dateVn';
import { formatVND } from '../../utils/format';

interface QuotesPageProps {
  onNavigate?: (tab: string) => void;
}

export const QuotesPage: React.FC<QuotesPageProps> = ({ onNavigate }) => {
  const [quotes, setQuotes] = useState<QuotationItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'DONE'>('ALL');
  const [toast, setToast] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [catalogServices, setCatalogServices] = useState<CatalogServiceItem[]>([]);
  const [quoteForm, setQuoteForm] = useState({
    customerId: '',
    serviceId: '',
    quantity: '1',
    validUntil: '',
    notes: '',
  });

  const loadQuotes = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await getQuotes({ search: search || undefined, limit: 50 });
      if (res.success && Array.isArray(res.data)) {
        setQuotes(res.data);
      }
    } finally {
      setIsLoading(false);
    }
  }, [search]);

  useEffect(() => {
    void loadQuotes();
  }, [loadQuotes]);

    useEffect(() => {
        if (!toast) return;
        const t = setTimeout(() => setToast(null), 3000);
        return () => clearTimeout(t);
    }, [toast]);

  useEffect(() => {
    void getCustomers({ limit: 50 }).then((r) => {
      if (r.success && r.data) setCustomers(r.data.items || []);
    });
    void getCatalogServices({ status: 'ACTIVE', limit: 50 }).then((r) => {
      if (r.success && r.data) setCatalogServices(r.data.items || []);
    });
  }, []);

  const handleCreateQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    const svc = catalogServices.find((s) => String(s.id) === quoteForm.serviceId);
    if (!quoteForm.customerId || !svc || !quoteForm.validUntil) return;

    setIsSubmitting(true);
    try {
      const res = await createQuote({
        customerId: Number(quoteForm.customerId),
        validUntil: quoteForm.validUntil,
        notes: quoteForm.notes.trim() || undefined,
        items: [
          {
            serviceId: svc.id,
            quantity: Number(quoteForm.quantity) || 1,
            unitPrice: Number(svc.unitPrice) || 0,
          },
        ],
      });

      if (res.success) {
        setToast('Đã tạo báo giá mới thành công!');
        setIsCreateOpen(false);
        setQuoteForm({ customerId: '', serviceId: '', quantity: '1', validUntil: '', notes: '' });
        await loadQuotes();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendEmail = async (q: QuotationItem) => {
    const res = await sendQuoteEmail(q.id);
    if (res.success) {
      setToast(`Đã gửi báo giá ${q.quotationCode} qua email!`);
      await loadQuotes();
    }
  };

  const handleConvertToContract = async (q: QuotationItem) => {
    if (!window.confirm(`Chuyển báo giá ${q.quotationCode} thành Hợp đồng mới?`)) return;
    const res = await convertQuoteToContract(q.id);
    if (res.success) {
      setToast(`Đã tạo hợp đồng mới từ báo giá ${q.quotationCode}!`);
      await loadQuotes();
      onNavigate?.('contracts');
    }
  };

  const filteredQuotes = quotes.filter((q) => {
    if (filter === 'PENDING') return q.status === 'DRAFT' || q.status === 'SENT';
    if (filter === 'DONE') return q.status === 'ACCEPTED' || q.status === 'CONVERTED';
    return true;
  });

  const sentCount = quotes.filter((q) => q.status === 'SENT').length;
  const convertedCount = quotes.filter(
    (q) => q.status === 'ACCEPTED' || q.status === 'CONVERTED'
  ).length;

  return (
    <>
    <Toast message={toast} type="success" />
      <PageShell
        groupLabel="KINH DOANH"
        title="Báo giá"
        subtitle="Lập báo giá, gửi email & chuyển thành hợp đồng"
        onBackToDashboard={() => onNavigate?.('dashboard')}
        primaryAction={
          <Button variant="primary" onClick={() => setIsCreateOpen(true)}>
            <Plus className="w-4 h-4 mr-1.5" />
            Tạo báo giá mới
          </Button>
        }
        kpis={[
          { label: 'Tổng báo giá', value: `${quotes.length} báo giá`, accent: 'blue' },
          { label: 'Chờ khách phản hồi', value: `${sentCount} đã gửi`, accent: 'amber' },
          { label: 'Đã chốt -> Hợp đồng', value: `${convertedCount} thành công`, accent: 'green' },
        ]}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm kiếm trong báo giá..."
        filters={[
          { key: 'ALL', label: 'Tất cả' },
          { key: 'PENDING', label: 'Cần xử lý' },
          { key: 'DONE', label: 'Hoàn tất' },
        ]}
        activeFilter={filter}
        onFilterChange={(k) => setFilter(k as 'ALL' | 'PENDING' | 'DONE')}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold">Mã BG</th>
                <th className="px-4 py-3 font-semibold">Khách hàng</th>
                <th className="px-4 py-3 font-semibold">Hạn hiệu lực</th>
                <th className="px-4 py-3 font-semibold">Tổng giá trị</th>
                <th className="px-4 py-3 font-semibold">Trạng thái</th>
                <th className="px-4 py-3 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Đang tải danh sách báo giá...
                  </td>
                </tr>
              ) : filteredQuotes.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Chưa có báo giá nào.
                  </td>
                </tr>
              ) : (
                filteredQuotes.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-800">{q.quotationCode}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {q.customer?.customerName || `Khách hàng #${q.customerId}`}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{formatVnDate(q.validUntil)}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {formatVND(Number(q.totalAmount))}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{q.status}</td>
                    <td className="px-4 py-3 text-right space-x-2">
                      {q.status === 'ACCEPTED' && (
                        <button
                          type="button"
                          onClick={() => handleConvertToContract(q)}
                          className="text-blue-600 hover:underline font-semibold cursor-pointer"
                        >
                          Chuyển thành HĐ
                        </button>
                      )}
                      {q.status === 'DRAFT' && (
                        <button
                          type="button"
                          onClick={() => handleSendEmail(q)}
                          className="text-blue-600 hover:underline font-semibold cursor-pointer"
                        >
                          Gửi email
                        </button>
                      )}
                      <span className="text-slate-300">|</span>
                      <button
                        type="button"
                        onClick={() => handleConvertToContract(q)}
                        className="text-slate-600 hover:text-blue-600 font-semibold cursor-pointer"
                      >
                        Chi tiết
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
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Tạo báo giá mới"
      >
        <form onSubmit={handleCreateQuote} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Khách hàng *</label>
            <select
              required
              value={quoteForm.customerId}
              onChange={(e) => setQuoteForm({ ...quoteForm, customerId: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            >
              <option value="">-- Chọn khách hàng --</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.customerName}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Dịch vụ *</label>
              <select
                required
                value={quoteForm.serviceId}
                onChange={(e) => setQuoteForm({ ...quoteForm, serviceId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              >
                <option value="">-- Chọn dịch vụ --</option>
                {catalogServices.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.serviceName} ({formatVND(Number(s.unitPrice))})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Số lượng</label>
              <input
                type="number"
                min={1}
                value={quoteForm.quantity}
                onChange={(e) => setQuoteForm({ ...quoteForm, quantity: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Hạn hiệu lực *
            </label>
            <input
              type="date"
              required
              value={quoteForm.validUntil}
              onChange={(e) => setQuoteForm({ ...quoteForm, validUntil: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Ghi chú</label>
            <textarea
              rows={2}
              value={quoteForm.notes}
              onChange={(e) => setQuoteForm({ ...quoteForm, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setIsCreateOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" disabled={isSubmitting}>
              {isSubmitting ? 'Đang lưu...' : 'Lưu báo giá'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
};