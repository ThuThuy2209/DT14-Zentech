// src/pages/quotes/QuotesPage.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  convertQuoteToContract,
  createQuote,
  getQuotes,
  sendQuoteEmail,
  type QuotationItem,
} from '../../services/quoteService';
import { getCustomers, type CustomerItem } from '../../services/customerService';
import { getCatalogServices, type CatalogServiceItem } from '../../services/serviceCatalogService';
import { useToast } from '../../hooks';
import { getTodayVnIso } from '../../utils/dateVn';
import { confirmAction } from '../../utils/notify';
import {
  QuotesContent,
  type QuoteFormValues,
} from '../../components/web/quotes/QuotesContent';

interface QuotesPageProps {
  onNavigate?: (tab: string) => void;
}

export const QuotesPage: React.FC<QuotesPageProps> = ({ onNavigate }) => {
  const [quotes, setQuotes] = useState<QuotationItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'DONE'>('ALL');
  const { toast, showToast } = useToast(3000);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [catalogServices, setCatalogServices] = useState<CatalogServiceItem[]>([]);
  const [quoteForm, setQuoteForm] = useState<QuoteFormValues>({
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
      if (res.success && res.data) {
        const list = Array.isArray(res.data) ? res.data : res.data.items || [];
        setQuotes(list);
      }
    } finally {
      setIsLoading(false);
    }
  }, [search]);

  useEffect(() => {
    void loadQuotes();
  }, [loadQuotes]);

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

    if (quoteForm.validUntil < getTodayVnIso()) {
      showToast('Ngày hết hạn báo giá phải bằng hoặc sau ngày hôm nay!', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createQuote({
        customerId: Number(quoteForm.customerId),
        validUntil: quoteForm.validUntil,
        note: quoteForm.notes.trim() || undefined,
        items: [
          {
            serviceId: svc.id,
            description: svc.serviceName,
            quantity: Number(quoteForm.quantity) || 1,
            unitPrice: Number(svc.unitPrice) || 0,
          },
        ],
      });

      if (res.success) {
        showToast('Đã tạo báo giá mới thành công!', 'success');
        setIsCreateOpen(false);
        setQuoteForm({ customerId: '', serviceId: '', quantity: '1', validUntil: '', notes: '' });
        await loadQuotes();
      } else {
        showToast(res.message || 'Không thể tạo báo giá mới!', 'error');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendEmail = async (q: QuotationItem) => {
    const res = await sendQuoteEmail(q.id);
    if (res.success) {
      showToast(`Đã gửi báo giá ${q.quotationCode} qua email!`, 'success');
      await loadQuotes();
    } else {
      showToast(res.message || 'Không thể gửi báo giá qua email!', 'error');
    }
  };

  const handleConvertToContract = async (q: QuotationItem) => {
    const ok = await confirmAction({
      title: 'Chuyển báo giá thành hợp đồng?',
      text: `Hệ thống sẽ tạo hợp đồng mới từ báo giá ${q.quotationCode}.`,
      confirmText: 'Chuyển đổi',
    });
    if (!ok) return;
    const res = await convertQuoteToContract(q.id);
    if (res.success) {
      showToast(`Đã tạo hợp đồng mới từ báo giá ${q.quotationCode}!`, 'success');
      await loadQuotes();
      onNavigate?.('contracts');
    } else {
      showToast(res.message || 'Không thể chuyển báo giá thành hợp đồng!', 'error');
    }
  };

  const filteredQuotes = quotes.filter((q) => {
    if (filter === 'PENDING') return q.status === 'DRAFT' || q.status === 'SENT';
    if (filter === 'DONE') return q.status === 'ACCEPTED' || q.status === 'CONVERTED';
    return true;
  });

  return (
    <QuotesContent
      quotes={quotes}
      filteredQuotes={filteredQuotes}
      isLoading={isLoading}
      search={search}
      onChangeSearch={setSearch}
      filter={filter}
      onChangeFilter={setFilter}
      toast={toast?.message || null}
      isCreateOpen={isCreateOpen}
      isSubmitting={isSubmitting}
      customers={customers}
      catalogServices={catalogServices}
      quoteForm={quoteForm}
      onChangeQuoteForm={setQuoteForm}
      onOpenCreate={() => setIsCreateOpen(true)}
      onCloseCreate={() => setIsCreateOpen(false)}
      onSubmitCreate={handleCreateQuote}
      onSendEmail={handleSendEmail}
      onConvertToContract={handleConvertToContract}
      onBackToDashboard={() => onNavigate?.('dashboard')}
    />
  );
};
