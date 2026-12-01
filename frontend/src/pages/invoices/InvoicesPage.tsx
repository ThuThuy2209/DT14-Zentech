// src/pages/invoices/InvoicesPage.tsx
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  getPurchaseInvoices,
  uploadPurchaseInvoice,
  syncDemoPurchaseInvoices,
  updatePurchaseInvoice,
  confirmPurchaseInvoice,
  rejectPurchaseInvoice,
  type PurchaseInvoiceItem,
  type UpdatePurchaseInvoicePayload,
} from '../../services/invoiceService';
import type { InvoiceApiNotice, InvoiceTabCounts, InvoiceTabKey } from './invoices.types';
import { InvoicesContent } from '../../components/web/invoices/InvoicesContent';

export const InvoicesPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<InvoiceTabKey>('NEEDS_REVIEW');
  const [invoicesList, setInvoicesList] = useState<PurchaseInvoiceItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [pageInput, setPageInput] = useState<string>('1');
  const [newlyUploadedId, setNewlyUploadedId] = useState<string | null>(null);
  const [newlyUploadedIndex, setNewlyUploadedIndex] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isProcessingAction, setIsProcessingAction] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [apiNotice, setApiNotice] = useState<InvoiceApiNotice | null>(null);

  const [tabCounts, setTabCounts] = useState<InvoiceTabCounts>({
    all: 25,
    needsReview: 2,
    valid: 23,
    rejected: 0,
  });

  const [editingInvoice, setEditingInvoice] = useState<PurchaseInvoiceItem | null>(null);
  const [editForm, setEditForm] = useState<UpdatePurchaseInvoicePayload>({
    supplierName: '',
    invoiceNumber: '',
    sellerTaxCode: '',
    buyerTaxCode: '',
    totalAmount: 0,
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setPageInput(String(currentIndex + 1));
  }, [currentIndex]);

  const fetchInvoices = useCallback(async (targetInvoiceId?: string, selectLast?: boolean) => {
    setIsLoading(true);
    try {
      const res = await getPurchaseInvoices({
        tab: activeTab,
        page: 1,
        limit: 50,
      });

      if (res.success && res.data) {
        const items = res.data.items || [];
        setInvoicesList(items);
        if (res.data.tabCounts) {
          setTabCounts(res.data.tabCounts);
        }

        if (targetInvoiceId) {
          const foundIdx = items.findIndex(
            (inv: PurchaseInvoiceItem) =>
              String(inv.id) === String(targetInvoiceId) || inv.invoiceNumber === String(targetInvoiceId)
          );
          if (foundIdx !== -1) {
            setCurrentIndex(foundIdx);
            setNewlyUploadedIndex(foundIdx);
          } else if (selectLast && items.length > 0) {
            const lastIdx = items.length - 1;
            setCurrentIndex(lastIdx);
            setNewlyUploadedIndex(lastIdx);
          }
        } else if (selectLast && items.length > 0) {
          const lastIdx = items.length - 1;
          setCurrentIndex(lastIdx);
          setNewlyUploadedIndex(lastIdx);
        } else {
          setCurrentIndex((prev) => (prev < items.length ? prev : 0));
        }
      } else {
        setApiNotice({
          type: 'error',
          message: res.message || 'Không thể tải danh sách hóa đơn từ máy chủ',
        });
      }
    } catch {
      setApiNotice({
        type: 'error',
        message: 'Lỗi kết nối Backend. Hãy đảm bảo Docker PostgreSQL và NestJS đang chạy!',
      });
    } finally {
      setIsLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  const currentInvoice = invoicesList[currentIndex] || null;
  const totalInvoices = invoicesList.length;

  const handlePageJump = () => {
    const pageNum = parseInt(pageInput, 10);
    if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= totalInvoices) {
      setCurrentIndex(pageNum - 1);
    } else {
      setPageInput(String(currentIndex + 1));
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const res = await uploadPurchaseInvoice(file);
      if (res.success) {
        const uploadedData = res.data;
        const uploadedId = uploadedData?.id || uploadedData?.invoiceNumber;
        if (uploadedId) {
          setNewlyUploadedId(uploadedId);
        }
        setActiveTab('ALL');
        await fetchInvoices(uploadedId, true);
        setApiNotice({
          type: 'success',
          message: `Tải lên hóa đơn "${file.name}" và bóc tách AI thành công! Hệ thống đã tự động chuyển đến hóa đơn mới vừa tải.`,
        });
      } else {
        alert(res.message || 'Tải file thất bại');
      }
    } catch {
      alert('Lỗi kết nối khi tải file hóa đơn!');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSyncDemo = async () => {
    setIsSyncing(true);
    try {
      const res = await syncDemoPurchaseInvoices();
      if (res.success) {
        setApiNotice({
          type: 'success',
          message: 'Đã đồng bộ thành công bộ 25 hóa đơn mẫu từ kịch bản kiểm thử!',
        });
        fetchInvoices();
      } else {
        alert(res.message || 'Đồng bộ thất bại');
      }
    } catch {
      alert('Lỗi kết nối khi đồng bộ hóa đơn mẫu!');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleAccept = async () => {
    if (!currentInvoice) return;
    setIsProcessingAction(true);
    try {
      const res = await confirmPurchaseInvoice(currentInvoice.id);
      if (res.success) {
        setApiNotice({
          type: 'success',
          message: `Đã phê duyệt và ghi sổ hóa đơn số ${currentInvoice.invoiceNumber}!`,
        });
        fetchInvoices();
      } else {
        alert(res.message || 'Phê duyệt thất bại');
      }
    } catch {
      alert('Lỗi kết nối khi phê duyệt hóa đơn!');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleReject = async () => {
    if (!currentInvoice) return;
    const reason = prompt('Nhập lý do từ chối hóa đơn:', 'Hóa đơn trùng lặp hoặc sai mã số thuế');
    if (reason === null) return;

    setIsProcessingAction(true);
    try {
      const res = await rejectPurchaseInvoice(currentInvoice.id, reason);
      if (res.success) {
        setApiNotice({
          type: 'success',
          message: `Đã từ chối hóa đơn số ${currentInvoice.invoiceNumber}!`,
        });
        fetchInvoices();
      } else {
        alert(res.message || 'Từ chối thất bại');
      }
    } catch {
      alert('Lỗi kết nối khi từ chối hóa đơn!');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleOpenEdit = () => {
    if (!currentInvoice) return;
    setEditingInvoice(currentInvoice);
    setEditForm({
      supplierName: currentInvoice.supplierName,
      invoiceNumber: currentInvoice.invoiceNumber,
      sellerTaxCode: currentInvoice.sellerTaxCode || '',
      buyerTaxCode: currentInvoice.buyerTaxCode || '',
      totalAmount: currentInvoice.totalAmount,
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInvoice) return;

    setIsProcessingAction(true);
    try {
      const res = await updatePurchaseInvoice(editingInvoice.id, {
        supplierName: editForm.supplierName,
        invoiceNumber: editForm.invoiceNumber,
        sellerTaxCode: editForm.sellerTaxCode,
        buyerTaxCode: editForm.buyerTaxCode,
        totalAmount: Number(editForm.totalAmount),
      });

      if (res.success) {
        setApiNotice({
          type: 'success',
          message: `Cập nhật thông tin hóa đơn #${editingInvoice.id} thành công!`,
        });
        setEditingInvoice(null);
        fetchInvoices();
      } else {
        alert(res.message || 'Cập nhật thất bại');
      }
    } catch {
      alert('Lỗi kết nối khi cập nhật hóa đơn!');
    } finally {
      setIsProcessingAction(false);
    }
  };

  return (
    <InvoicesContent
      fileInputRef={fileInputRef}
      onFileChange={handleFileChange}
      apiNotice={apiNotice}
      onDismissNotice={() => setApiNotice(null)}
      newlyUploadedId={newlyUploadedId}
      newlyUploadedIndex={newlyUploadedIndex}
      onJumpToNewlyUploaded={() => {
        if (newlyUploadedIndex !== null) setCurrentIndex(newlyUploadedIndex);
      }}
      isUploading={isUploading}
      isSyncing={isSyncing}
      onSyncDemo={handleSyncDemo}
      activeTab={activeTab}
      onChangeTab={(tab) => {
        setActiveTab(tab);
        setCurrentIndex(0);
      }}
      tabCounts={tabCounts}
      currentInvoice={currentInvoice}
      currentIndex={currentIndex}
      totalInvoices={totalInvoices}
      pageInput={pageInput}
      onChangePageInput={setPageInput}
      onPageJump={handlePageJump}
      onPrev={() => setCurrentIndex((i) => Math.max(0, i - 1))}
      onNext={() => setCurrentIndex((i) => Math.min(totalInvoices - 1, i + 1))}
      isLoading={isLoading}
      onRefresh={() => fetchInvoices()}
      onAccept={handleAccept}
      onReject={handleReject}
      onOpenEdit={handleOpenEdit}
      isProcessingAction={isProcessingAction}
      editingInvoice={editingInvoice}
      editForm={editForm}
      onChangeEditForm={setEditForm}
      onCloseEdit={() => setEditingInvoice(null)}
      onSaveEdit={handleSaveEdit}
    />
  );
};
