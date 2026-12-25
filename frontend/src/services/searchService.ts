// src/services/searchService.ts
import { getApprovals } from './approvalService';
import { getContracts } from './contractService';
import { getCustomers } from './customerService';
import { getDocuments } from './documentService';
import { getPurchaseInvoices, getSalesInvoices } from './invoiceService';
import { getQuotes } from './quoteService';
import { formatVND } from '../utils/format';

export type SearchCategory =
  | 'action'
  | 'invoice'
  | 'customer'
  | 'contract'
  | 'document'
  | 'approval'
  | 'finance';

export interface GlobalSearchItem {
  id: string;
  category: SearchCategory;
  categoryLabel: string;
  title: string;
  subtitle: string;
  targetTab: string;
  isAction?: boolean;
}

export const QUICK_SEARCH_SUGGESTIONS: GlobalSearchItem[] = [
  {
    id: 'act-upload',
    category: 'action',
    categoryLabel: 'Thao tác nhanh',
    title: 'Tải lên hóa đơn / chứng từ mới',
    subtitle: 'Tải tệp PDF hoặc ảnh chứng từ để trích xuất dữ liệu tự động',
    targetTab: 'invoices',
    isAction: true,
  },
  {
    id: 'act-reports',
    category: 'finance',
    categoryLabel: 'Tổng quan & Báo cáo',
    title: 'Tổng quan & Báo cáo điều hành',
    subtitle: 'Xem biểu đồ, chỉ số doanh thu, chi phí, công nợ và xuất file Excel',
    targetTab: 'dashboard',
  },
  {
    id: 'act-contracts',
    category: 'contract',
    categoryLabel: 'Hợp đồng & Nghiệm thu',
    title: 'Quản lý Hợp đồng & Ký số SmartCA',
    subtitle: 'Khởi tạo hợp đồng từ mẫu, ký số và lập biên bản nghiệm thu',
    targetTab: 'contracts',
  },
  {
    id: 'act-quotes',
    category: 'contract',
    categoryLabel: 'Kinh doanh',
    title: 'Báo giá khách hàng',
    subtitle: 'Tạo báo giá dịch vụ, gửi email và chuyển thành hợp đồng',
    targetTab: 'quotes',
  },
  {
    id: 'act-documents',
    category: 'document',
    categoryLabel: 'Lưu trữ hồ sơ',
    title: 'Kho tài liệu doanh nghiệp',
    subtitle: 'Tra cứu, tải lên và tải xuống hồ sơ hợp đồng, chứng từ thuế',
    targetTab: 'documents',
  },
  {
    id: 'act-emails',
    category: 'document',
    categoryLabel: 'Hộp thư chứng từ',
    title: 'Hộp thư Email doanh nghiệp (IMAP)',
    subtitle: 'Kết nối Gmail/Outlook, đồng bộ thư đến và đẩy hóa đơn sang OCR',
    targetTab: 'emails',
  },
  {
    id: 'act-approvals',
    category: 'approval',
    categoryLabel: 'Phê duyệt tập trung',
    title: 'Trung tâm Phê duyệt & Nhật ký Email',
    subtitle: 'Duyệt yêu cầu nhắc nợ, hóa đơn và xem lịch sử gửi email',
    targetTab: 'approvals',
  },
  {
    id: 'act-reconcile',
    category: 'finance',
    categoryLabel: 'Tài chính & Ngân hàng',
    title: 'Đối chiếu sao kê & Công nợ',
    subtitle: 'Khớp giao dịch sao kê ngân hàng với hóa đơn và theo dõi công nợ',
    targetTab: 'bank-reconcile',
  },
];

export async function searchWorkspace(keyword: string): Promise<GlobalSearchItem[]> {
  const q = keyword.trim();
  if (!q) return QUICK_SEARCH_SUGGESTIONS.slice(0, 6);

  const lower = q.toLowerCase();
  const matchedActions = QUICK_SEARCH_SUGGESTIONS.filter(
    (item) =>
      item.title.toLowerCase().includes(lower) ||
      item.subtitle.toLowerCase().includes(lower) ||
      item.categoryLabel.toLowerCase().includes(lower)
  );

  const [
    purchaseRes,
    salesRes,
    customerRes,
    contractRes,
    quoteRes,
    documentRes,
    approvalRes,
  ] = await Promise.allSettled([
    getPurchaseInvoices({ search: q, page: 1, limit: 3 }),
    getSalesInvoices({ search: q, page: 1, limit: 3 }),
    getCustomers({ search: q, page: 1, limit: 3 }),
    getContracts({ search: q, page: 1, limit: 3 }),
    getQuotes({ search: q, page: 1, limit: 3 }),
    getDocuments({ search: q, page: 1, limit: 3 }),
    getApprovals({ search: q, page: 1, limit: 3 }),
  ]);

  const results: GlobalSearchItem[] = [...matchedActions.slice(0, 2)];

  if (purchaseRes.status === 'fulfilled' && purchaseRes.value.success && purchaseRes.value.data) {
    for (const inv of purchaseRes.value.data.items || []) {
      results.push({
        id: `pinv-${inv.id}`,
        category: 'invoice',
        categoryLabel: 'Hóa đơn mua vào',
        title: `HĐ #${inv.invoiceNumber || inv.id} - ${inv.supplierName}`,
        subtitle: `${formatVND(Number(inv.totalAmount) || 0)} • ${inv.paymentStatus}`,
        targetTab: 'invoices',
      });
    }
  }

  if (salesRes.status === 'fulfilled' && salesRes.value.success && salesRes.value.data) {
    for (const sinv of salesRes.value.data.items || []) {
      results.push({
        id: `sinv-${sinv.id}`,
        category: 'invoice',
        categoryLabel: 'Hóa đơn bán ra',
        title: `HĐ bán ${sinv.invoiceNumber} - ${sinv.customer?.customerName || `KH #${sinv.customerId}`}`,
        subtitle: `${formatVND(Number(sinv.totalAmount) || 0)} • ${sinv.invoiceStatus}`,
        targetTab: 'invoices',
      });
    }
  }

  if (customerRes.status === 'fulfilled' && customerRes.value.success && customerRes.value.data) {
    for (const cust of customerRes.value.data.items || []) {
      results.push({
        id: `cust-${cust.id}`,
        category: 'customer',
        categoryLabel: 'Khách hàng',
        title: cust.customerName,
        subtitle: `${cust.taxCode ? `MST: ${cust.taxCode}` : 'Chưa có MST'} • ${cust.phone || cust.email || 'Đối tác'}`,
        targetTab: 'customers',
      });
    }
  }

  if (contractRes.status === 'fulfilled' && contractRes.value.success && contractRes.value.data) {
    for (const ctr of contractRes.value.data.items || []) {
      results.push({
        id: `ctr-${ctr.id}`,
        category: 'contract',
        categoryLabel: 'Hợp đồng',
        title: `${ctr.contractCode} - ${ctr.contractName}`,
        subtitle: `${formatVND(Number(ctr.contractValue) || 0)} • ${ctr.customer?.customerName || ctr.status}`,
        targetTab: 'contracts',
      });
    }
  }

  if (quoteRes.status === 'fulfilled' && quoteRes.value.success && quoteRes.value.data) {
    const quoteItems = Array.isArray(quoteRes.value.data)
      ? quoteRes.value.data
      : quoteRes.value.data.items || [];
    for (const qt of quoteItems) {
      results.push({
        id: `qt-${qt.id}`,
        category: 'contract',
        categoryLabel: 'Báo giá',
        title: `${qt.quotationCode} - ${qt.customer?.customerName || `KH #${qt.customerId}`}`,
        subtitle: `${formatVND(Number(qt.totalAmount) || 0)} • ${qt.status}`,
        targetTab: 'quotes',
      });
    }
  }

  if (documentRes.status === 'fulfilled' && documentRes.value.success && documentRes.value.data) {
    for (const doc of documentRes.value.data.items || []) {
      results.push({
        id: `doc-${doc.id}`,
        category: 'document',
        categoryLabel: 'Kho tài liệu',
        title: doc.documentName,
        subtitle: `${doc.documentType || 'Hồ sơ'} • ${doc.fileType || 'Tệp lưu trữ'}`,
        targetTab: 'documents',
      });
    }
  }

  if (approvalRes.status === 'fulfilled' && approvalRes.value.success && approvalRes.value.data) {
    for (const apr of approvalRes.value.data.items || []) {
      results.push({
        id: `apr-${apr.id}`,
        category: 'approval',
        categoryLabel: 'Phê duyệt',
        title: apr.title,
        subtitle: `${apr.approvalType} • Trạng thái: ${apr.status}`,
        targetTab: 'approvals',
      });
    }
  }

  return results;
}
