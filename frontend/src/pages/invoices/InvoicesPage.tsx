// src/pages/invoices/InvoicesPage.tsx
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  getPurchaseInvoices,
  uploadPurchaseInvoice,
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
import { getPendingInvoiceAttachments, importAttachmentAsInvoice } from '../../services/emailService';
import { getCustomers, type CustomerItem } from '../../services/customerService';
import { getContracts, type ContractItem as ApiContractItem } from '../../services/contractService';
import { getTodayVnIso } from '../../utils/dateVn';
import { confirmAction, notifyError, notifySuccess, promptInput } from '../../utils/notify';
import { refreshSidebarBadges } from '../../utils/sidebarEvents';
import type {
  BatchOcrItem,
  BatchOcrState,
  InvoiceApiNotice,
  InvoiceTabCounts,
  InvoiceTabKey,
  InvoiceViewMode,
  PendingEmailAttachment,
  PurchaseDisplayMode,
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
  const [purchaseDisplayMode, setPurchaseDisplayMode] = useState<PurchaseDisplayMode>('list');
  const [activeTab, setActiveTab] = useState<InvoiceTabKey>('ALL');
  const [purchaseSearch, setPurchaseSearch] = useState<string>('');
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
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [batchState, setBatchState] = useState<BatchOcrState | null>(null);
  const [pendingEmailAttachments, setPendingEmailAttachments] = useState<PendingEmailAttachment[]>([]);
  const [apiNotice, setApiNotice] = useState<InvoiceApiNotice | null>(null);

  const batchAbortRef = useRef<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingFocusInvoiceIdRef = useRef<string | null>(null);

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

  const fetchPendingEmailAttachments = useCallback(async () => {
    try {
      const res = await getPendingInvoiceAttachments();
      if (res.success && res.data?.items) {
        setPendingEmailAttachments(
          res.data.items.map((att) => ({
            id: att.id,
            emailId: att.emailId,
            fileName: att.fileName,
            fileSize: att.fileSize ?? null,
          }))
        );
      }
    } catch {
      // Giữ nguyên danh sách tạm thời nếu chưa kết nối được Email API
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchPendingEmailAttachments();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchPendingEmailAttachments]);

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
    const timer = window.setTimeout(() => {
      void fetchSalesInvoices();
    }, 0);
    return () => window.clearTimeout(timer);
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
      overrideSearch?: string;
      silent?: boolean;
    }) => {
      const tabToFetch = options?.overrideTab ?? activeTab;
      const requestedPage = options?.page ?? purchasePage;
      const searchQuery = (options?.overrideSearch ?? purchaseSearch).trim();

      if (!options?.silent) setIsLoading(true);
      try {
        let res = await getPurchaseInvoices({
          tab: tabToFetch,
          page: requestedPage,
          limit: PURCHASE_PAGE_LIMIT,
          search: searchQuery || undefined,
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
              search: searchQuery || undefined,
            });
          } else if (requestedPage > totalPages && totalPages >= 1) {
            resolvedPage = totalPages;
            res = await getPurchaseInvoices({
              tab: tabToFetch,
              page: resolvedPage,
              limit: PURCHASE_PAGE_LIMIT,
              search: searchQuery || undefined,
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
                search: searchQuery || undefined,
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
        } else if (!options?.silent) {
          setApiNotice({
            type: 'error',
            message: res.message || 'Không thể tải danh sách hóa đơn từ máy chủ',
          });
        }
      } catch {
        if (!options?.silent) {
          setApiNotice({
            type: 'error',
            message: 'Không thể kết nối tới máy chủ. Vui lòng thử lại sau.',
          });
        }
      } finally {
        if (!options?.silent) setIsLoading(false);
      }
    },
    [activeTab, purchasePage, purchaseSearch]
  );

  useEffect(() => {
    const targetId = pendingFocusInvoiceIdRef.current;
    pendingFocusInvoiceIdRef.current = null;
    const timer = window.setTimeout(() => {
      void fetchInvoices({
        page: targetId ? 1 : purchasePage,
        targetInvoiceId: targetId ?? undefined,
      });
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const isFirstSearchEffectRef = useRef<boolean>(true);
  useEffect(() => {
    if (isFirstSearchEffectRef.current) {
      isFirstSearchEffectRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      void fetchInvoices({ page: 1, overrideSearch: purchaseSearch });
    }, 250);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [purchaseSearch]);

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

  const runSequentialBatch = async (
    source: 'upload' | 'email',
    items: BatchOcrItem[],
    processor: (index: number) => Promise<{
      ok: boolean;
      errorMessage?: string;
      invoiceId?: string;
      warningNote?: string;
      needsReview?: boolean;
    }>
  ) => {
    batchAbortRef.current = false;
    setIsUploading(true);
    setBatchState({
      source,
      isRunning: true,
      isStopped: false,
      currentIndex: 0,
      items,
    });

    let successCount = 0;
    let errorCount = 0;
    let stopped = false;
    let lastInvoiceId: string | undefined;
    let lastWarningNote: string | undefined;
    let lastNeedsReview = false;

    // Gửi tuần tự từng file để AI Service & Backend giữ đỉnh RAM ở mức 1 file
    for (let i = 0; i < items.length; i += 1) {
      if (batchAbortRef.current) {
        stopped = true;
        setBatchState((prev) =>
          prev
            ? {
                ...prev,
                isRunning: false,
                isStopped: true,
                items: prev.items.map((it, idx) =>
                  idx >= i && it.status === 'PENDING' ? { ...it, status: 'STOPPED' } : it
                ),
              }
            : null
        );
        break;
      }

      setBatchState((prev) =>
        prev
          ? {
              ...prev,
              currentIndex: i,
              items: prev.items.map((it, idx) =>
                idx === i ? { ...it, status: 'PROCESSING' } : it
              ),
            }
          : null
      );

      let result: {
        ok: boolean;
        errorMessage?: string;
        invoiceId?: string;
        warningNote?: string;
        needsReview?: boolean;
      };
      try {
        result = await processor(i);
      } catch {
        result = { ok: false, errorMessage: 'Lỗi kết nối máy chủ khi bóc tách tệp.' };
      }

      if (result.ok) {
        successCount += 1;
        lastInvoiceId = result.invoiceId;
        lastWarningNote = result.warningNote;
        lastNeedsReview = Boolean(result.needsReview);
        setBatchState((prev) =>
          prev
            ? {
                ...prev,
                items: prev.items.map((it, idx) =>
                  idx === i ? { ...it, status: 'DONE' } : it
                ),
              }
            : null
        );
        void fetchInvoices({ page: 1, overrideTab: 'ALL', silent: true });
      } else {
        errorCount += 1;
        setBatchState((prev) =>
          prev
            ? {
                ...prev,
                items: prev.items.map((it, idx) =>
                  idx === i
                    ? { ...it, status: 'ERROR', errorMessage: result.errorMessage }
                    : it
                ),
              }
            : null
        );
      }
    }

    if (!stopped) {
      setBatchState((prev) => (prev ? { ...prev, isRunning: false } : null));
    }

    setIsUploading(false);
    refreshSidebarBadges();
    if (source === 'email') {
      void fetchPendingEmailAttachments();
    }

    if (items.length === 1 && successCount === 1 && lastInvoiceId) {
      const targetTab: InvoiceTabKey = lastNeedsReview ? 'NEEDS_REVIEW' : 'ALL';
      setNewlyUploadedId(lastInvoiceId);
      setPurchaseDisplayMode('split');
      pendingFocusInvoiceIdRef.current = lastInvoiceId;
      setPurchasePage(1);
      if (activeTab !== targetTab) {
        setActiveTab(targetTab);
      } else {
        pendingFocusInvoiceIdRef.current = null;
        await fetchInvoices({
          page: 1,
          overrideTab: targetTab,
          selectLastPage: true,
          targetInvoiceId: lastInvoiceId,
        });
      }
      setApiNotice({
        type: 'success',
        message: lastWarningNote
          ? `Đã tải "${items[0].fileName}" (${lastWarningNote}). Vui lòng kiểm tra đối chiếu.`
          : `Bóc tách và lưu "${items[0].fileName}" thành công!`,
      });
    } else if (stopped) {
      void notifySuccess(`Đã dừng sau khi lưu ${successCount}/${items.length} tệp.`);
    } else if (errorCount > 0) {
      setApiNotice({
        type: successCount > 0 ? 'success' : 'error',
        message: `Hoàn tất: ${successCount}/${items.length} tệp đã lưu DB (${errorCount} tệp lỗi).`,
      });
    } else {
      setApiNotice({
        type: 'success',
        message: `Đã bóc tách tuần tự và lưu ${successCount}/${items.length} hóa đơn vào DB!`,
      });
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (files.length === 0) return;

    const batchItems: BatchOcrItem[] = files.map((file, idx) => ({
      key: `upload-${Date.now()}-${idx}`,
      fileName: file.name,
      fileSize: file.size,
      status: 'PENDING',
    }));

    if (files.length > 1) {
      setPurchaseDisplayMode('list');
      setActiveTab('ALL');
    }

    await runSequentialBatch('upload', batchItems, async (idx) => {
      const res = await uploadPurchaseInvoice(files[idx]);
      if (!res.success) {
        return { ok: false, errorMessage: res.message || 'Tải tệp thất bại.' };
      }
      const uploadedData = res.data;
      const uploadedInvoice = uploadedData?.invoice ?? uploadedData;
      const invoiceId = uploadedInvoice?.id
        ? String(uploadedInvoice.id)
        : uploadedInvoice?.invoiceNumber
          ? String(uploadedInvoice.invoiceNumber)
          : undefined;
      const alerts = uploadedData?.alerts;
      const notes: string[] = [];
      if (alerts?.isDuplicate) notes.push('trùng số HĐ');
      if (alerts?.isTaxMismatched) notes.push('sai MST mua');
      if (alerts?.isOcrFailed) notes.push('OCR chưa đọc đủ');
      return {
        ok: true,
        invoiceId,
        warningNote: notes.join(', ') || undefined,
        needsReview: Boolean(alerts?.isDuplicate || alerts?.isTaxMismatched || alerts?.isOcrFailed),
      };
    });
  };

  const handleImportFromEmail = async () => {
    if (pendingEmailAttachments.length === 0 || isUploading) return;
    const queue = [...pendingEmailAttachments];
    const batchItems: BatchOcrItem[] = queue.map((att) => ({
      key: `email-${att.id}`,
      fileName: att.fileName,
      fileSize: att.fileSize ?? null,
      status: 'PENDING',
    }));

    if (queue.length > 1) {
      setPurchaseDisplayMode('list');
      setActiveTab('ALL');
    }

    await runSequentialBatch('email', batchItems, async (idx) => {
      const res = await importAttachmentAsInvoice(queue[idx].id);
      if (!res.success) {
        return { ok: false, errorMessage: res.message || 'Không thể nhập hóa đơn từ email.' };
      }
      const inv = res.data?.invoice;
      return {
        ok: true,
        invoiceId: inv?.id ? String(inv.id) : undefined,
      };
    });
  };

  const handleStopBatch = () => {
    batchAbortRef.current = true;
  };

  const handleCloseBatch = () => {
    if (batchState?.isRunning) return;
    setBatchState(null);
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
      purchaseDisplayMode={purchaseDisplayMode}
      onChangePurchaseDisplayMode={setPurchaseDisplayMode}
      onOpenSplitAt={(idx) => {
        setCurrentIndex(idx);
        setPurchaseDisplayMode('split');
      }}
      fileInputRef={fileInputRef}
      onFileChange={handleFileChange}
      pendingEmailCount={pendingEmailAttachments.length}
      onImportFromEmail={() => void handleImportFromEmail()}
      batchState={batchState}
      onStopBatch={handleStopBatch}
      onCloseBatch={handleCloseBatch}
      newlyUploadedId={newlyUploadedId}
      newlyUploadedIndex={newlyUploadedIndex}
      isUploading={isUploading}
      activeTab={activeTab}
      onChangeTab={(tab) => {
        setActiveTab(tab);
        setPurchasePage(1);
        setCurrentIndex(0);
      }}
      purchaseSearch={purchaseSearch}
      onChangePurchaseSearch={(val) => {
        setPurchaseSearch(val);
        setPurchasePage(1);
        setCurrentIndex(0);
      }}
      tabCounts={tabCounts}
      invoicesList={invoicesList}
      purchasePage={purchasePage}
      purchaseTotalPages={purchaseTotalPages}
      purchasePageLimit={PURCHASE_PAGE_LIMIT}
      onChangePurchasePage={(nextPage) => {
        void fetchInvoices({ page: nextPage, selectIndex: 0 });
      }}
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
