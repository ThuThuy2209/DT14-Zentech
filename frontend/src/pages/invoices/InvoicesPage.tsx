// src/pages/invoices/InvoicesPage.tsx
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  getPurchaseInvoices,
  uploadPurchaseInvoice,
  syncDemoPurchaseInvoices,
  updatePurchaseInvoice,
  confirmPurchaseInvoice,
  rejectPurchaseInvoice,
  getSalesInvoices,
  getSalesInvoiceById,
  createSalesInvoice,
  updateSalesInvoice,
  issueSalesInvoice,
  cancelSalesInvoice,
  type PurchaseInvoiceItem,
  type SalesInvoiceItem,
  type UpdatePurchaseInvoicePayload,
} from '../../services/invoiceService';
import { getCustomers, type CustomerItem } from '../../services/customerService';
import { getContracts, type ContractItem as ApiContractItem } from '../../services/contractService';
import { getTodayVnIso } from '../../utils/dateVn';
import { confirmAction, notifyError, notifySuccess, promptInput } from '../../utils/notify';
import { refreshSidebarBadges } from '../../utils/sidebarEvents';
import type {
  InvoiceApiNotice,
  InvoiceTabCounts,
  InvoiceTabKey,
  InvoiceViewMode,
  SalesInvoiceFormState,
} from './invoices.types';
import { InvoicesContent } from '../../components/web/invoices/InvoicesContent';

const PURCHASE_PAGE_LIMIT = 20;
const SALES_PAGE_LIMIT = 15;

const INITIAL_SALES_FORM: SalesInvoiceFormState = {
  customerId: '',
  contractId: '',
  invoiceNumber: '',
  invoiceDate: getTodayVnIso(),
  dueDate: '',
  subtotal: '',
  taxRate: '10',
};

export const InvoicesPage: React.FC = () => {
  const [viewMode, setViewMode] = useState<InvoiceViewMode>('purchase');
  const [activeTab, setActiveTab] = useState<InvoiceTabKey>('NEEDS_REVIEW');
  const [invoicesList, setInvoicesList] = useState<PurchaseInvoiceItem[]>([]);
  const [purchasePage, setPurchasePage] = useState<number>(1);
  const [purchaseTotal, setPurchaseTotal] = useState<number>(0);
  const [purchaseTotalPages, setPurchaseTotalPages] = useState<number>(1);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [pageInput, setPageInput] = useState<string>('1');
  const [newlyUploadedId, setNewlyUploadedId] = useState<string | null>(null);
  const [newlyUploadedIndex, setNewlyUploadedIndex] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isProcessingAction, setIsProcessingAction] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [apiNotice, setApiNotice] = useState<InvoiceApiNotice | null>(null);

  useEffect(() => {
    if (!apiNotice) return;
    if (apiNotice.type === 'error') {
      void notifyError(apiNotice.message);
    } else {
      void notifySuccess(apiNotice.message);
    }
  }, [apiNotice]);

  const [tabCounts, setTabCounts] = useState<InvoiceTabCounts>({
    all: 0,
    needsReview: 0,
    valid: 0,
    rejected: 0,
  });

  const [editingInvoice, setEditingInvoice] = useState<PurchaseInvoiceItem | null>(null);
  const [editForm, setEditForm] = useState<UpdatePurchaseInvoicePayload>({
    supplierName: '',
    invoiceNumber: '',
    sellerTaxCode: '',
    buyerTaxCode: '',
    invoiceDate: '',
    dueDate: '',
    subtotal: undefined,
    taxAmount: undefined,
    totalAmount: 0,
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingFocusInvoiceIdRef = useRef<string | null>(null);

  // ================= State Hóa đơn bán ra (Sales Invoices) =================
  const [salesInvoices, setSalesInvoices] = useState<SalesInvoiceItem[]>([]);
  const [totalSalesInvoices, setTotalSalesInvoices] = useState<number>(0);
  const [salesPage, setSalesPage] = useState<number>(1);
  const [salesTotalPages, setSalesTotalPages] = useState<number>(1);
  const [isLoadingSales, setIsLoadingSales] = useState<boolean>(false);
  const [salesSearch, setSalesSearch] = useState<string>('');
  const [salesStatusFilter, setSalesStatusFilter] = useState<string>('');
  const [isSalesCreateOpen, setIsSalesCreateOpen] = useState<boolean>(false);
  const [editingSalesInvoice, setEditingSalesInvoice] = useState<SalesInvoiceItem | null>(null);
  const [isLoadingSalesDetail, setIsLoadingSalesDetail] = useState<boolean>(false);
  const [isSubmittingSalesCreate, setIsSubmittingSalesCreate] = useState<boolean>(false);
  const [isProcessingSalesAction, setIsProcessingSalesAction] = useState<boolean>(false);
  const [salesForm, setSalesForm] = useState<SalesInvoiceFormState>(INITIAL_SALES_FORM);
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [contracts, setContracts] = useState<ApiContractItem[]>([]);

  const currentPosition = (purchasePage - 1) * PURCHASE_PAGE_LIMIT + currentIndex;

  useEffect(() => {
    setPageInput(String(currentPosition + 1));
  }, [currentPosition]);

  useEffect(() => {
    const openUpload = () => {
      setViewMode('purchase');
      fileInputRef.current?.click();
    };
    window.addEventListener('opc-open-invoice-upload', openUpload);
    return () => window.removeEventListener('opc-open-invoice-upload', openUpload);
  }, []);

  const fetchSalesInvoices = useCallback(async () => {
    setIsLoadingSales(true);
    try {
      const res = await getSalesInvoices({
        page: salesPage,
        limit: SALES_PAGE_LIMIT,
        search: salesSearch.trim() || undefined,
        invoiceStatus: salesStatusFilter || undefined,
      });
      if (res.success && res.data) {
        setSalesInvoices(res.data.items || []);
        setTotalSalesInvoices(res.data.total ?? res.data.items?.length ?? 0);
        setSalesTotalPages(Math.max(1, res.data.totalPages || 1));
      }
    } finally {
      setIsLoadingSales(false);
    }
  }, [salesPage, salesSearch, salesStatusFilter]);

  useEffect(() => {
    void fetchSalesInvoices();
  }, [fetchSalesInvoices]);

  useEffect(() => {
    if (viewMode !== 'sales') return;
    void getCustomers({ limit: 50 }).then((r) => {
      if (r.success && r.data) setCustomers(r.data.items || []);
    });
    void getContracts({ page: 1, limit: 50 }).then((r) => {
      if (r.success && r.data) setContracts(r.data.items || []);
    });
  }, [viewMode]);

  const handleOpenCreateSales = () => {
    setEditingSalesInvoice(null);
    setSalesForm({ ...INITIAL_SALES_FORM, invoiceDate: getTodayVnIso() });
    setIsSalesCreateOpen(true);
  };

  const handleOpenEditSales = async (inv: SalesInvoiceItem) => {
    const toDateInput = (iso?: string | null) => (iso ? iso.slice(0, 10) : '');
    const calcRate = (sub: number, tax: number) =>
      sub > 0 ? String(Math.round((tax / sub) * 100)) : '10';

    setEditingSalesInvoice(inv);
    setSalesForm({
      customerId: String(inv.customerId),
      contractId: inv.contractId ? String(inv.contractId) : '',
      invoiceNumber: inv.invoiceNumber || '',
      invoiceDate: toDateInput(inv.invoiceDate),
      dueDate: toDateInput(inv.dueDate),
      subtotal: String(Number(inv.subtotal) || ''),
      taxRate: calcRate(Number(inv.subtotal) || 0, Number(inv.taxAmount) || 0),
    });
    setIsSalesCreateOpen(true);
    setIsLoadingSalesDetail(true);

    try {
      const res = await getSalesInvoiceById(inv.id);
      if (res.success && res.data) {
        const fresh = res.data;
        setEditingSalesInvoice(fresh);
        setSalesForm({
          customerId: String(fresh.customerId),
          contractId: fresh.contractId ? String(fresh.contractId) : '',
          invoiceNumber: fresh.invoiceNumber || '',
          invoiceDate: toDateInput(fresh.invoiceDate),
          dueDate: toDateInput(fresh.dueDate),
          subtotal: String(Number(fresh.subtotal) || ''),
          taxRate: calcRate(Number(fresh.subtotal) || 0, Number(fresh.taxAmount) || 0),
        });
      }
    } finally {
      setIsLoadingSalesDetail(false);
    }
  };

  const handleCreateSalesSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!editingSalesInvoice && !salesForm.customerId) || !salesForm.subtotal) return;

    const subtotal = Number(salesForm.subtotal);
    const taxRate = Number(salesForm.taxRate) || 0;
    const taxAmount = Math.round((subtotal * taxRate) / 100);
    const totalAmount = subtotal + taxAmount;

    setIsSubmittingSalesCreate(true);
    try {
      const res = editingSalesInvoice
        ? await updateSalesInvoice(editingSalesInvoice.id, {
            invoiceDate: salesForm.invoiceDate || undefined,
            dueDate: salesForm.dueDate || undefined,
            subtotal,
            taxAmount,
            totalAmount,
          })
        : await createSalesInvoice({
            customerId: Number(salesForm.customerId),
            contractId: salesForm.contractId ? Number(salesForm.contractId) : undefined,
            invoiceNumber: salesForm.invoiceNumber.trim() || undefined,
            invoiceDate: salesForm.invoiceDate || undefined,
            dueDate: salesForm.dueDate || undefined,
            subtotal,
            taxAmount,
            totalAmount,
          });

      if (res.success) {
        setApiNotice({
          type: 'success',
          message: editingSalesInvoice
            ? `Đã cập nhật hóa đơn ${editingSalesInvoice.invoiceNumber} thành công!`
            : `Đã lập hóa đơn bán ra ${res.data?.invoiceNumber || ''} thành công!`,
        });
        setIsSalesCreateOpen(false);
        setEditingSalesInvoice(null);
        setSalesForm({ ...INITIAL_SALES_FORM, invoiceDate: getTodayVnIso() });
        void fetchSalesInvoices();
      } else {
        setApiNotice({
          type: 'error',
          message: res.message || 'Không thể lưu hóa đơn bán ra',
        });
      }
    } catch {
      setApiNotice({ type: 'error', message: 'Lỗi kết nối khi lưu hóa đơn bán ra!' });
    } finally {
      setIsSubmittingSalesCreate(false);
    }
  };

  const handleIssueSalesInvoice = async (inv: SalesInvoiceItem) => {
    const ok = await confirmAction({
      title: 'Phát hành hóa đơn?',
      text: `Xác nhận phát hành chính thức hóa đơn ${inv.invoiceNumber}?`,
      confirmText: 'Phát hành',
    });
    if (!ok) return;
    setIsProcessingSalesAction(true);
    try {
      const res = await issueSalesInvoice(inv.id);
      if (res.success) {
        setApiNotice({
          type: 'success',
          message: `Đã phát hành hóa đơn ${inv.invoiceNumber}!`,
        });
        refreshSidebarBadges();
        void fetchSalesInvoices();
      } else {
        setApiNotice({ type: 'error', message: res.message || 'Phát hành thất bại' });
      }
    } finally {
      setIsProcessingSalesAction(false);
    }
  };

  const handleCancelSalesInvoice = async (inv: SalesInvoiceItem) => {
    const reason = await promptInput({
      title: `Hủy hóa đơn ${inv.invoiceNumber}`,
      inputLabel: 'Nhập lý do hủy hóa đơn',
      defaultValue: 'Sai thông tin hóa đơn',
      confirmText: 'Xác nhận hủy',
    });
    if (reason === null) return;
    setIsProcessingSalesAction(true);
    try {
      const res = await cancelSalesInvoice(inv.id, reason.trim() || 'Hủy hóa đơn');
      if (res.success) {
        setApiNotice({
          type: 'success',
          message: `Đã hủy hóa đơn ${inv.invoiceNumber}!`,
        });
        refreshSidebarBadges();
        void fetchSalesInvoices();
      } else {
        setApiNotice({ type: 'error', message: res.message || 'Hủy hóa đơn thất bại' });
      }
    } finally {
      setIsProcessingSalesAction(false);
    }
  };

  const fetchInvoices = useCallback(
    async (options?: {
      page?: number;
      selectIndex?: number;
      selectLast?: boolean;
      selectLastPage?: boolean;
      targetInvoiceId?: string;
      overrideTab?: InvoiceTabKey;
    }) => {
      const tabToFetch = options?.overrideTab ?? activeTab;
      const requestedPage = options?.page ?? purchasePage;

      setIsLoading(true);
      try {
        let res = await getPurchaseInvoices({
          tab: tabToFetch,
          page: requestedPage,
          limit: PURCHASE_PAGE_LIMIT,
        });

        if (res.success && res.data) {
          let resolvedPage = requestedPage;
          const totalPages = Math.max(1, res.data.totalPages || 1);

          if (options?.selectLastPage && totalPages > requestedPage) {
            resolvedPage = totalPages;
            res = await getPurchaseInvoices({
              tab: tabToFetch,
              page: resolvedPage,
              limit: PURCHASE_PAGE_LIMIT,
            });
          } else if (requestedPage > totalPages && totalPages >= 1) {
            resolvedPage = totalPages;
            res = await getPurchaseInvoices({
              tab: tabToFetch,
              page: resolvedPage,
              limit: PURCHASE_PAGE_LIMIT,
            });
          }

          if (!res.success || !res.data) return;

          const items = res.data.items || [];
          setInvoicesList(items);
          setPurchasePage(resolvedPage);
          setPurchaseTotal(res.data.total ?? items.length);
          setPurchaseTotalPages(Math.max(1, res.data.totalPages || 1));
          if (res.data.tabCounts) {
            setTabCounts(res.data.tabCounts);
          }

          if (options?.targetInvoiceId) {
            const targetKey = String(options.targetInvoiceId);
            const findInList = (list: PurchaseInvoiceItem[]) =>
              list.findIndex(
                (inv: PurchaseInvoiceItem) =>
                  String(inv.id) === targetKey || inv.invoiceNumber === targetKey
              );

            const foundIdx = findInList(items);
            if (foundIdx === -1 && resolvedPage < totalPages) {
              const lastRes = await getPurchaseInvoices({
                tab: tabToFetch,
                page: totalPages,
                limit: PURCHASE_PAGE_LIMIT,
              });
              if (lastRes.success && lastRes.data) {
                const lastItems = lastRes.data.items || [];
                const foundOnLast = findInList(lastItems);
                if (foundOnLast !== -1) {
                  setInvoicesList(lastItems);
                  setPurchasePage(totalPages);
                  setPurchaseTotal(lastRes.data.total ?? lastItems.length);
                  setPurchaseTotalPages(Math.max(1, lastRes.data.totalPages || 1));
                  if (lastRes.data.tabCounts) {
                    setTabCounts(lastRes.data.tabCounts);
                  }
                  setCurrentIndex(foundOnLast);
                  setNewlyUploadedIndex((totalPages - 1) * PURCHASE_PAGE_LIMIT + foundOnLast);
                  return;
                }
              }
            }
            if (foundIdx !== -1) {
              setCurrentIndex(foundIdx);
              setNewlyUploadedIndex((resolvedPage - 1) * PURCHASE_PAGE_LIMIT + foundIdx);
              return;
            }
          }

          if (options?.selectLast && items.length > 0) {
            const lastIdx = items.length - 1;
            setCurrentIndex(lastIdx);
            if (options.targetInvoiceId) {
              setNewlyUploadedIndex((resolvedPage - 1) * PURCHASE_PAGE_LIMIT + lastIdx);
            }
          } else if (options?.selectIndex !== undefined) {
            setCurrentIndex(Math.min(Math.max(0, options.selectIndex), Math.max(0, items.length - 1)));
          } else {
            setCurrentIndex((prev) => (prev < items.length ? prev : Math.max(0, items.length - 1)));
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
          message: 'Không thể kết nối tới máy chủ. Vui lòng thử lại sau.',
        });
      } finally {
        setIsLoading(false);
      }
    },
    [activeTab, purchasePage]
  );

  useEffect(() => {
    const targetId = pendingFocusInvoiceIdRef.current;
    pendingFocusInvoiceIdRef.current = null;
    void fetchInvoices({
      page: targetId ? 1 : purchasePage,
      targetInvoiceId: targetId ?? undefined,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const currentInvoice = invoicesList[currentIndex] || null;
  const totalInvoices = purchaseTotal;
  const isFirstItem = purchasePage <= 1 && currentIndex <= 0;
  const isLastItem =
    purchasePage >= purchaseTotalPages && currentIndex >= Math.max(0, invoicesList.length - 1);

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((i) => i - 1);
    } else if (purchasePage > 1) {
      void fetchInvoices({ page: purchasePage - 1, selectLast: true });
    }
  };

  const handleNext = () => {
    if (currentIndex < invoicesList.length - 1) {
      setCurrentIndex((i) => i + 1);
    } else if (purchasePage < purchaseTotalPages) {
      void fetchInvoices({ page: purchasePage + 1, selectIndex: 0 });
    }
  };

  const handlePageJump = () => {
    const pageNum = parseInt(pageInput, 10);
    if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= totalInvoices) {
      const targetPage = Math.ceil(pageNum / PURCHASE_PAGE_LIMIT);
      const targetIdx = (pageNum - 1) % PURCHASE_PAGE_LIMIT;
      if (targetPage === purchasePage) {
        setCurrentIndex(targetIdx);
      } else {
        void fetchInvoices({ page: targetPage, selectIndex: targetIdx });
      }
    } else {
      setPageInput(String(currentPosition + 1));
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files ?? []);
    if (selectedFiles.length === 0) return;

    const MAX_BATCH = 10;
    if (selectedFiles.length > MAX_BATCH) {
      void notifyError(`Vui lòng chọn tối đa ${MAX_BATCH} tệp mỗi lượt để tránh quá tải.`);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setIsUploading(true);
    let successCount = 0;
    let lastUploadedId: string | undefined;
    let lastAlerts:
      | { isDuplicate?: boolean; isTaxMismatched?: boolean; isOcrFailed?: boolean }
      | undefined;
    const failedMessages: string[] = [];

    try {
      // Gửi tuần tự từng file để AI Service & Backend giữ đỉnh RAM ở mức 1 file
      for (const file of selectedFiles) {
        try {
          const res = await uploadPurchaseInvoice(file);
          if (res.success) {
            successCount += 1;
            const uploadedData = res.data;
            const uploadedInvoice = uploadedData?.invoice ?? uploadedData;
            const uploadedId = uploadedInvoice?.id || uploadedInvoice?.invoiceNumber;
            if (uploadedId) {
              lastUploadedId = String(uploadedId);
            }
            lastAlerts = uploadedData?.alerts;
          } else {
            failedMessages.push(`${file.name}: ${res.message || 'Tải file thất bại'}`);
          }
        } catch {
          failedMessages.push(`${file.name}: Lỗi kết nối`);
        }
      }

      if (successCount > 0) {
        if (lastUploadedId) {
          setNewlyUploadedId(lastUploadedId);
        }
        const targetTab: InvoiceTabKey =
          lastAlerts?.isDuplicate || lastAlerts?.isTaxMismatched ? 'NEEDS_REVIEW' : 'ALL';
        setActiveTab(targetTab);
        await fetchInvoices({
          page: 1,
          overrideTab: targetTab,
          selectLastPage: true,
          selectLast: true,
          targetInvoiceId: lastUploadedId,
        });
        refreshSidebarBadges();

        if (selectedFiles.length === 1) {
          const warningNotes: string[] = [];
          if (lastAlerts?.isDuplicate) warningNotes.push('cảnh báo trùng hóa đơn');
          if (lastAlerts?.isTaxMismatched) warningNotes.push('cảnh báo sai MST người mua');
          if (lastAlerts?.isOcrFailed) warningNotes.push('OCR chưa đọc đủ thông tin');
          setApiNotice({
            type: 'success',
            message:
              warningNotes.length > 0
                ? `Đã tải "${selectedFiles[0].name}" (${warningNotes.join(', ')}). Vui lòng kiểm tra thông tin đối chiếu bên dưới.`
                : `Tải lên hóa đơn "${selectedFiles[0].name}" và bóc tách AI thành công!`,
          });
        } else {
          setApiNotice({
            type: 'success',
            message: `Đã bóc tách thành công ${successCount}/${selectedFiles.length} hóa đơn${failedMessages.length > 0 ? ` (${failedMessages.length} tệp lỗi)` : ''}.`,
          });
        }
      }

      if (failedMessages.length > 0) {
        void notifyError(failedMessages.slice(0, 3).join(' | '));
      }
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSyncDemo = async () => {
    const ok = await confirmAction({
      title: 'Khôi phục bộ 25 hóa đơn mẫu?',
      text: 'Lưu ý: Thao tác này sẽ xóa các hóa đơn bạn đã tải lên thủ công và khôi phục lại bộ 25 hóa đơn mẫu ban đầu.',
      confirmText: 'Khôi phục dữ liệu mẫu',
      cancelText: 'Hủy bỏ',
      isDanger: true,
    });
    if (!ok) return;

    setIsSyncing(true);
    try {
      const res = await syncDemoPurchaseInvoices();
      if (res.success) {
        setNewlyUploadedId(null);
        setNewlyUploadedIndex(null);
        setApiNotice({
          type: 'success',
          message: 'Đã khôi phục bộ 25 hóa đơn mẫu ban đầu thành công!',
        });
        void fetchInvoices({ page: 1, selectIndex: 0 });
        refreshSidebarBadges();
      } else {
        void notifyError(res.message || 'Khôi phục dữ liệu mẫu thất bại.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi khôi phục dữ liệu mẫu.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleAccept = async () => {
    if (!currentInvoice) return;
    const wasRejected = currentInvoice.paymentStatus === 'REJECTED';
    const targetId = String(currentInvoice.id || currentInvoice.invoiceNumber);
    setIsProcessingAction(true);
    try {
      const res = await confirmPurchaseInvoice(currentInvoice.id);
      if (res.success) {
        setApiNotice({
          type: 'success',
          message: wasRejected
            ? `Đã khôi phục và chuyển hóa đơn số ${currentInvoice.invoiceNumber} sang mục Hợp lệ!`
            : `Đã xác nhận hợp lệ hóa đơn số ${currentInvoice.invoiceNumber}!`,
        });
        if (activeTab !== 'VALID') {
          pendingFocusInvoiceIdRef.current = targetId;
          setPurchasePage(1);
          setActiveTab('VALID');
        } else {
          void fetchInvoices({ page: purchasePage, targetInvoiceId: targetId });
        }
        refreshSidebarBadges();
      } else {
        void notifyError(res.message || 'Phê duyệt thất bại');
      }
    } catch {
      void notifyError('Lỗi kết nối khi phê duyệt hóa đơn!');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleReject = async () => {
    if (!currentInvoice) return;
    const reason = await promptInput({
      title: `Từ chối hóa đơn ${currentInvoice.invoiceNumber}`,
      inputLabel: 'Nhập lý do từ chối hóa đơn',
      defaultValue: 'Hóa đơn trùng lặp hoặc sai mã số thuế',
      confirmText: 'Từ chối',
    });
    if (reason === null) return;

    setIsProcessingAction(true);
    try {
      const res = await rejectPurchaseInvoice(currentInvoice.id, reason);
      if (res.success) {
        setApiNotice({
          type: 'success',
          message: `Đã từ chối hóa đơn số ${currentInvoice.invoiceNumber}!`,
        });
        void fetchInvoices({ page: purchasePage });
        refreshSidebarBadges();
      } else {
        void notifyError(res.message || 'Từ chối thất bại');
      }
    } catch {
      void notifyError('Lỗi kết nối khi từ chối hóa đơn!');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleOpenEdit = () => {
    if (!currentInvoice) return;
    const toDateInput = (iso?: string | null) => (iso ? iso.slice(0, 10) : '');
    setEditingInvoice(currentInvoice);
    setEditForm({
      supplierName: currentInvoice.supplierName,
      invoiceNumber: currentInvoice.invoiceNumber,
      sellerTaxCode: currentInvoice.sellerTaxCode || '',
      buyerTaxCode: currentInvoice.buyerTaxCode || '',
      invoiceDate: toDateInput(currentInvoice.invoiceDate),
      dueDate: toDateInput(currentInvoice.dueDate),
      subtotal: currentInvoice.subtotal != null ? Number(currentInvoice.subtotal) : undefined,
      taxAmount: currentInvoice.taxAmount != null ? Number(currentInvoice.taxAmount) : undefined,
      totalAmount: Number(currentInvoice.totalAmount) || 0,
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
        invoiceDate: editForm.invoiceDate || undefined,
        dueDate: editForm.dueDate || undefined,
        subtotal: editForm.subtotal !== undefined ? Number(editForm.subtotal) : undefined,
        taxAmount: editForm.taxAmount !== undefined ? Number(editForm.taxAmount) : undefined,
        totalAmount: Number(editForm.totalAmount),
      });

      if (res.success) {
        setApiNotice({
          type: 'success',
          message: `Cập nhật thông tin hóa đơn ${editForm.invoiceNumber || editingInvoice.invoiceNumber || ''} thành công!`,
        });
        setEditingInvoice(null);
        void fetchInvoices({ page: purchasePage });
        refreshSidebarBadges();
      } else {
        void notifyError(res.message || 'Cập nhật thất bại');
      }
    } catch {
      void notifyError('Lỗi kết nối khi cập nhật hóa đơn!');
    } finally {
      setIsProcessingAction(false);
    }
  };

  return (
    <InvoicesContent
      viewMode={viewMode}
      onChangeViewMode={setViewMode}
      fileInputRef={fileInputRef}
      onFileChange={handleFileChange}
      newlyUploadedId={newlyUploadedId}
      newlyUploadedIndex={newlyUploadedIndex}
      isUploading={isUploading}
      isSyncing={isSyncing}
      onSyncDemo={handleSyncDemo}
      activeTab={activeTab}
      onChangeTab={(tab) => {
        setActiveTab(tab);
        setPurchasePage(1);
        setCurrentIndex(0);
      }}
      tabCounts={tabCounts}
      currentInvoice={currentInvoice}
      currentPosition={currentPosition}
      totalInvoices={totalInvoices}
      isFirstItem={isFirstItem}
      isLastItem={isLastItem}
      pageInput={pageInput}
      onChangePageInput={setPageInput}
      onPageJump={handlePageJump}
      onPrev={handlePrev}
      onNext={handleNext}
      isLoading={isLoading}
      onRefresh={() => void fetchInvoices({ page: purchasePage })}
      onAccept={handleAccept}
      onReject={handleReject}
      onOpenEdit={handleOpenEdit}
      isProcessingAction={isProcessingAction}
      editingInvoice={editingInvoice}
      editForm={editForm}
      onChangeEditForm={setEditForm}
      onCloseEdit={() => setEditingInvoice(null)}
      onSaveEdit={handleSaveEdit}
      salesTabProps={{
        salesInvoices,
        totalSalesInvoices,
        page: salesPage,
        totalPages: salesTotalPages,
        onChangePage: setSalesPage,
        isLoading: isLoadingSales,
        search: salesSearch,
        onChangeSearch: (v) => {
          setSalesSearch(v);
          setSalesPage(1);
        },
        statusFilter: salesStatusFilter,
        onChangeStatusFilter: (v) => {
          setSalesStatusFilter(v);
          setSalesPage(1);
        },
        onOpenCreate: handleOpenCreateSales,
        onOpenEdit: (inv) => void handleOpenEditSales(inv),
        onIssueInvoice: (inv) => void handleIssueSalesInvoice(inv),
        onCancelInvoice: (inv) => void handleCancelSalesInvoice(inv),
        isProcessing: isProcessingSalesAction,
        isCreateOpen: isSalesCreateOpen,
        editingInvoice: editingSalesInvoice,
        isLoadingDetail: isLoadingSalesDetail,
        onCloseCreate: () => {
          setIsSalesCreateOpen(false);
          setEditingSalesInvoice(null);
        },
        form: salesForm,
        onChangeForm: setSalesForm,
        onSubmitCreate: (e) => void handleCreateSalesSubmit(e),
        isSubmittingCreate: isSubmittingSalesCreate,
        customers,
        contracts,
      }}
    />
  );
};
