// src/screens/business/BusinessHubScreen.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useNavigation } from '@react-navigation/native';
import {
  AppButton,
  AppCard,
  AppModal,
  EmptyState,
  ScreenHeader,
  SkeletonBox,
  StatusBadge,
  type BadgeTone,
} from '../../components/common';
import {
  addContractSigner,
  convertQuoteToContract,
  createAcceptance,
  createCatalogService,
  createContract,
  createCustomer,
  createQuote,
  deleteCatalogService,
  deleteContract,
  deleteCustomer,
  deleteQuote,
  getAcceptances,
  getCatalogServices,
  getContractById,
  getContracts,
  getContractSigners,
  getContractSigningStatus,
  getContractTemplates,
  getCustomers,
  getQuoteById,
  getQuoteHistory,
  getQuotes,
  sendQuoteEmail,
  signContractSandbox,
  toggleCatalogServiceStatus,
  updateAcceptance,
  updateCatalogService,
  updateContract,
  updateCustomer,
  updateQuoteStatus,
  uploadAcceptanceEvidence,
  type AcceptanceRecordItem,
  type AcceptanceResultType,
  type CatalogServiceItem,
  type ContractItem,
  type ContractSigner,
  type ContractTemplateItem,
  type CustomerItem,
  type QuotationItem,
  type QuoteHistoryEntry,
  type SigningStatusResponse,
} from '../../services/businessService';
import { createSalesInvoiceFromAcceptance } from '../../services/invoiceService';
import { COLORS } from '../../theme/colors';
import { FONT_SIZE, RADIUS, SPACING } from '../../theme/tokens';
import { formatVnDate, getTodayIso } from '../../utils/dateVn';
import { formatVND } from '../../utils/format';
import {
  buildDefaultPaymentTerms,
  fromApiPaymentTerms,
  normalizePaymentTermsPayload,
  sumPaymentTermPercentages,
  type ApiPaymentTerm,
} from '../../utils/paymentSchedule';
import {
  AcceptanceFormModal,
  BusinessCustomerModal,
  ContractDetailModal,
  ContractFormModal,
  ConvertQuoteModal,
  QuoteCreateModal,
  QuoteDetailModal,
} from './BusinessModals';

type BusinessTab = 'customers' | 'services' | 'quotes' | 'contracts' | 'acceptances';
const UNIT_PRESETS = ['Gói', 'Tháng', 'Dự án', 'Giờ', 'Năm'];

const getFutureIso = (daysAhead: number): string => {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return getTodayIso(d);
};

const getQuoteBadge = (status: string): { label: string; tone: BadgeTone } => {
  switch (status) {
    case 'ACCEPTED':
      return { label: 'Đã chấp nhận', tone: 'success' };
    case 'CONVERTED':
      return { label: 'Đã lên HĐ', tone: 'primary' };
    case 'SENT':
      return { label: 'Đã gửi', tone: 'info' };
    case 'REJECTED':
    case 'EXPIRED':
      return { label: status === 'REJECTED' ? 'Từ chối' : 'Hết hạn', tone: 'danger' };
    default:
      return { label: 'Bản nháp', tone: 'neutral' };
  }
};

const getContractBadge = (status: string): { label: string; tone: BadgeTone } => {
  switch (status) {
    case 'SIGNED':
      return { label: 'Đã ký số', tone: 'success' };
    case 'PENDING_SIGN':
    case 'SIGNING':
      return { label: 'Chờ ký', tone: 'warning' };
    case 'REJECTED':
    case 'TERMINATED':
      return { label: status === 'REJECTED' ? 'Từ chối' : 'Đã hủy', tone: 'danger' };
    default:
      return { label: 'Bản nháp', tone: 'neutral' };
  }
};

const getAcceptanceBadge = (result: string): { label: string; tone: BadgeTone } => {
  switch (result) {
    case 'PASSED':
      return { label: 'Đạt nghiệm thu', tone: 'success' };
    case 'FAILED':
      return { label: 'Không đạt', tone: 'danger' };
    default:
      return { label: 'Cần sửa', tone: 'warning' };
  }
};

export const BusinessHubScreen: React.FC = () => {
  const navigation = useNavigation();
  const [activeTab, setActiveTab] = useState<BusinessTab>('customers');
  const [search, setSearch] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [processingId, setProcessingId] = useState<number | null>(null);

  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [services, setServices] = useState<CatalogServiceItem[]>([]);
  const [quotes, setQuotes] = useState<QuotationItem[]>([]);
  const [contracts, setContracts] = useState<ContractItem[]>([]);
  const [acceptances, setAcceptances] = useState<AcceptanceRecordItem[]>([]);
  const [templates, setTemplates] = useState<ContractTemplateItem[]>([]);

  // Customer modal
  const [showCustomerModal, setShowCustomerModal] = useState<boolean>(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerItem | null>(null);
  const [custName, setCustName] = useState<string>('');
  const [custTax, setCustTax] = useState<string>('');
  const [custContact, setCustContact] = useState<string>('');
  const [custPhone, setCustPhone] = useState<string>('');
  const [custEmail, setCustEmail] = useState<string>('');
  const [custAddress, setCustAddress] = useState<string>('');
  const [isSavingCustomer, setIsSavingCustomer] = useState<boolean>(false);

  // Service modal
  const [showServiceModal, setShowServiceModal] = useState<boolean>(false);
  const [editingService, setEditingService] = useState<CatalogServiceItem | null>(null);
  const [svcName, setSvcName] = useState<string>('');
  const [svcUnit, setSvcUnit] = useState<string>('Gói');
  const [svcPrice, setSvcPrice] = useState<string>('');
  const [svcDesc, setSvcDesc] = useState<string>('');
  const [isSavingService, setIsSavingService] = useState<boolean>(false);

  // Quote modals
  const [showQuoteModal, setShowQuoteModal] = useState<boolean>(false);
  const [qCustomerId, setQCustomerId] = useState<number | null>(null);
  const [qServiceId, setQServiceId] = useState<number | null>(null);
  const [qQuantity, setQQuantity] = useState<string>('1');
  const [qValidUntil, setQValidUntil] = useState<string>(getFutureIso(14));
  const [qNote, setQNote] = useState<string>('');
  const [qPaymentTerms, setQPaymentTerms] = useState<ApiPaymentTerm[]>(() =>
    buildDefaultPaymentTerms(1)
  );
  const [convertTarget, setConvertTarget] = useState<QuotationItem | null>(null);
  const [convertStartDate, setConvertStartDate] = useState<string>(getTodayIso());
  const [isConvertingQuote, setIsConvertingQuote] = useState<boolean>(false);
  const [isSavingQuote, setIsSavingQuote] = useState<boolean>(false);
  const [detailQuote, setDetailQuote] = useState<QuotationItem | null>(null);
  const [quoteHistory, setQuoteHistory] = useState<QuoteHistoryEntry[]>([]);
  const [isLoadingQuoteDetail, setIsLoadingQuoteDetail] = useState<boolean>(false);

  // Contract modals
  const [showContractModal, setShowContractModal] = useState<boolean>(false);
  const [editingContract, setEditingContract] = useState<ContractItem | null>(null);
  const [ctrCustomerId, setCtrCustomerId] = useState<number | null>(null);
  const [ctrTemplateVerId, setCtrTemplateVerId] = useState<number | null>(null);
  const [ctrName, setCtrName] = useState<string>('');
  const [ctrCode, setCtrCode] = useState<string>('');
  const [ctrValue, setCtrValue] = useState<string>('');
  const [ctrStartDate, setCtrStartDate] = useState<string>(getTodayIso());
  const [ctrEndDate, setCtrEndDate] = useState<string>(getFutureIso(90));
  const [ctrContent, setCtrContent] = useState<string>('');
  const [ctrPaymentTerms, setCtrPaymentTerms] = useState<ApiPaymentTerm[]>(() =>
    buildDefaultPaymentTerms(1)
  );
  const [isSavingContract, setIsSavingContract] = useState<boolean>(false);

  const [detailContract, setDetailContract] = useState<ContractItem | null>(null);
  const [contractSigners, setContractSigners] = useState<ContractSigner[]>([]);
  const [signingStatus, setSigningStatus] = useState<SigningStatusResponse | null>(null);
  const [isLoadingContractDetail, setIsLoadingContractDetail] = useState<boolean>(false);
  const [isAddingSigner, setIsAddingSigner] = useState<boolean>(false);

  // Acceptance modal
  const [showAcceptanceModal, setShowAcceptanceModal] = useState<boolean>(false);
  const [editingAcceptance, setEditingAcceptance] = useState<AcceptanceRecordItem | null>(null);
  const [accContractId, setAccContractId] = useState<number | null>(null);
  const [accDate, setAccDate] = useState<string>(getTodayIso());
  const [accContent, setAccContent] = useState<string>('');
  const [accResult, setAccResult] = useState<AcceptanceResultType>('PASSED');
  const [accIssues, setAccIssues] = useState<string>('');
  const [isSavingAcceptance, setIsSavingAcceptance] = useState<boolean>(false);

  const loadData = useCallback(
    async (isPull = false) => {
      if (!isPull) setIsLoading(true);
      try {
        const keyword = search.trim() || undefined;
        if (activeTab === 'customers') {
          const res = await getCustomers({ search: keyword, page: 1, limit: 50 });
          if (res.success && res.data) setCustomers(res.data.items || []);
        } else if (activeTab === 'services') {
          const res = await getCatalogServices({ search: keyword, page: 1, limit: 50 });
          if (res.success && res.data) setServices(res.data.items || []);
        } else if (activeTab === 'quotes') {
          const res = await getQuotes({ search: keyword, page: 1, limit: 50 });
          if (res.success && res.data) setQuotes(res.data.items || []);
        } else if (activeTab === 'contracts') {
          const res = await getContracts({ search: keyword, page: 1, limit: 50 });
          if (res.success && res.data) setContracts(res.data.items || []);
        } else {
          const res = await getAcceptances({ search: keyword, page: 1, limit: 50 });
          if (res.success && res.data) setAcceptances(res.data.items || []);
        }
      } finally {
        setIsLoading(false);
        setRefreshing(false);
      }
    },
    [activeTab, search]
  );

  useEffect(() => {
    const timer = setTimeout(() => void loadData(), 250);
    return () => clearTimeout(timer);
  }, [loadData]);

  const ensurePickerRefs = async (): Promise<{
    custs: CustomerItem[];
    svcs: CatalogServiceItem[];
    ctrs: ContractItem[];
  }> => {
    const [custRes, svcRes, ctrRes, tplRes] = await Promise.all([
      customers.length ? Promise.resolve({ success: true, data: { items: customers } }) : getCustomers({ limit: 50 }),
      services.length ? Promise.resolve({ success: true, data: { items: services } }) : getCatalogServices({ limit: 50 }),
      contracts.length ? Promise.resolve({ success: true, data: { items: contracts } }) : getContracts({ limit: 50 }),
      templates.length ? Promise.resolve({ success: true, data: templates }) : getContractTemplates(),
    ]);
    const nextCusts = custRes.success && custRes.data?.items ? custRes.data.items : customers;
    const nextSvcs = svcRes.success && svcRes.data?.items ? svcRes.data.items : services;
    const nextCtrs = ctrRes.success && ctrRes.data?.items ? ctrRes.data.items : contracts;
    if (!customers.length && nextCusts.length) setCustomers(nextCusts);
    if (!services.length && nextSvcs.length) setServices(nextSvcs);
    if (!contracts.length && nextCtrs.length) setContracts(nextCtrs);
    if (!templates.length && tplRes.success && Array.isArray(tplRes.data)) {
      setTemplates(tplRes.data);
    }
    return { custs: nextCusts, svcs: nextSvcs, ctrs: nextCtrs };
  };

  // Customers CRUD
  const openCreateCustomer = () => {
    setEditingCustomer(null);
    setCustName('');
    setCustTax('');
    setCustContact('');
    setCustPhone('');
    setCustEmail('');
    setCustAddress('');
    setShowCustomerModal(true);
  };

  const openEditCustomer = (c: CustomerItem) => {
    setEditingCustomer(c);
    setCustName(c.customerName);
    setCustTax(c.taxCode || '');
    setCustContact(c.contactPerson || '');
    setCustPhone(c.phone || '');
    setCustEmail(c.email || '');
    setCustAddress(c.address || '');
    setShowCustomerModal(true);
  };

  const handleSaveCustomer = async () => {
    if (!custName.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tên khách hàng.');
      return;
    }
    setIsSavingCustomer(true);
    try {
      const payload = {
        customerName: custName.trim(),
        taxCode: custTax.trim() || undefined,
        contactPerson: custContact.trim() || undefined,
        phone: custPhone.trim() || undefined,
        email: custEmail.trim() || undefined,
        address: custAddress.trim() || undefined,
        status: (editingCustomer?.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE') as 'ACTIVE' | 'INACTIVE',
      };
      const res = editingCustomer
        ? await updateCustomer(editingCustomer.id, payload)
        : await createCustomer(payload);

      if (res.success) {
        setShowCustomerModal(false);
        Alert.alert(
          'Thành công',
          editingCustomer ? 'Đã cập nhật khách hàng!' : 'Đã thêm khách hàng mới!'
        );
        await loadData(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể lưu khách hàng.');
      }
    } finally {
      setIsSavingCustomer(false);
    }
  };

  const handleDeleteCustomer = (item: CustomerItem) => {
    Alert.alert('Ngừng / Xóa khách hàng?', item.customerName, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xác nhận',
        style: 'destructive',
        onPress: async () => {
          setProcessingId(item.id);
          try {
            const res = await deleteCustomer(item.id);
            if (res.success) {
              Alert.alert('Hoàn tất', 'Đã cập nhật / xóa khách hàng.');
              await loadData(true);
            } else {
              Alert.alert('Lỗi', res.message || 'Không thể xóa khách hàng.');
            }
          } finally {
            setProcessingId(null);
          }
        },
      },
    ]);
  };

  // Services CRUD
  const openCreateService = () => {
    setEditingService(null);
    setSvcName('');
    setSvcUnit('Gói');
    setSvcPrice('');
    setSvcDesc('');
    setShowServiceModal(true);
  };

  const openEditService = (item: CatalogServiceItem) => {
    setEditingService(item);
    setSvcName(item.serviceName);
    setSvcUnit(item.unit || 'Gói');
    setSvcPrice(String(Math.round(Number(item.unitPrice) || 0)));
    setSvcDesc(item.description || '');
    setShowServiceModal(true);
  };

  const handleSaveService = async () => {
    if (!svcName.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tên dịch vụ.');
      return;
    }
    const priceNum = Number(svcPrice);
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      Alert.alert('Đơn giá chưa hợp lệ', 'Vui lòng nhập đơn giá hợp lệ.');
      return;
    }

    setIsSavingService(true);
    try {
      const payload = {
        serviceName: svcName.trim(),
        unit: svcUnit.trim() || 'Gói',
        unitPrice: priceNum,
        description: svcDesc.trim() || undefined,
      };
      const res = editingService
        ? await updateCatalogService(editingService.id, payload)
        : await createCatalogService({ ...payload, status: 'ACTIVE' });

      if (res.success) {
        setShowServiceModal(false);
        Alert.alert(
          'Thành công',
          editingService ? 'Đã cập nhật dịch vụ & đơn giá!' : 'Đã thêm dịch vụ mới!'
        );
        await loadData(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể lưu dịch vụ.');
      }
    } finally {
      setIsSavingService(false);
    }
  };

  const handleToggleServiceStatus = async (item: CatalogServiceItem) => {
    const nextStatus = item.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setProcessingId(item.id);
    try {
      const res = await toggleCatalogServiceStatus(item.id, nextStatus);
      if (res.success) await loadData(true);
      else Alert.alert('Lỗi', res.message || 'Không thể đổi trạng thái dịch vụ.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleDeleteService = (item: CatalogServiceItem) => {
    Alert.alert('Xóa dịch vụ?', item.serviceName, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          setProcessingId(item.id);
          try {
            const res = await deleteCatalogService(item.id);
            if (res.success) await loadData(true);
            else Alert.alert('Lỗi', res.message || 'Không thể xóa dịch vụ.');
          } finally {
            setProcessingId(null);
          }
        },
      },
    ]);
  };

  // Quotes Actions
  const openCreateQuote = async () => {
    const { custs, svcs } = await ensurePickerRefs();
    setQCustomerId(custs[0]?.id ?? null);
    const activeSvc = svcs.find((s) => s.status === 'ACTIVE') ?? svcs[0];
    setQServiceId(activeSvc?.id ?? null);
    setQQuantity('1');
    setQValidUntil(getFutureIso(14));
    setQNote('');
    setQPaymentTerms(buildDefaultPaymentTerms(1));
    setShowQuoteModal(true);
  };

  const handleCreateQuote = async () => {
    const svc = services.find((s) => s.id === qServiceId);
    if (!qCustomerId || !svc) {
      Alert.alert('Thiếu thông tin', 'Vui lòng chọn khách hàng và dịch vụ.');
      return;
    }
    if (Math.abs(sumPaymentTermPercentages(qPaymentTerms) - 100) > 0.01) {
      Alert.alert('Đợt thanh toán chưa hợp lệ', 'Tổng tỷ lệ các đợt thanh toán phải bằng 100%.');
      return;
    }
    setIsSavingQuote(true);
    try {
      const res = await createQuote({
        customerId: qCustomerId,
        validUntil: qValidUntil.trim() || undefined,
        note: qNote.trim() || undefined,
        items: [
          {
            serviceId: svc.id,
            description: svc.serviceName,
            quantity: Math.max(1, Number(qQuantity) || 1),
            unitPrice: Number(svc.unitPrice) || 0,
          },
        ],
        paymentTerms: normalizePaymentTermsPayload(qPaymentTerms),
      });
      if (res.success) {
        setShowQuoteModal(false);
        Alert.alert('Thành công', 'Đã tạo báo giá mới!');
        await loadData(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể tạo báo giá.');
      }
    } finally {
      setIsSavingQuote(false);
    }
  };

  const handleOpenQuoteDetail = async (item: QuotationItem) => {
    setDetailQuote(item);
    setQuoteHistory([]);
    setIsLoadingQuoteDetail(true);
    try {
      const [detRes, histRes] = await Promise.all([
        getQuoteById(item.id),
        getQuoteHistory(item.id),
      ]);
      if (detRes.success && detRes.data) setDetailQuote(detRes.data);
      if (histRes.success && Array.isArray(histRes.data)) setQuoteHistory(histRes.data);
    } finally {
      setIsLoadingQuoteDetail(false);
    }
  };

  const handleUpdateQuoteStatus = async (status: 'SENT' | 'ACCEPTED' | 'REJECTED') => {
    if (!detailQuote) return;
    setProcessingId(detailQuote.id);
    try {
      const res = await updateQuoteStatus(detailQuote.id, status);
      if (res.success) {
        Alert.alert('Thành công', 'Đã cập nhật trạng thái báo giá!');
        setDetailQuote(null);
        await loadData(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể cập nhật trạng thái báo giá.');
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleDeleteQuote = () => {
    if (!detailQuote) return;
    Alert.alert('Xóa báo giá?', `Xóa ${detailQuote.quotationCode}?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          setProcessingId(detailQuote.id);
          try {
            const res = await deleteQuote(detailQuote.id);
            if (res.success) {
              setDetailQuote(null);
              Alert.alert('Đã xóa', 'Đã xóa báo giá.');
              await loadData(true);
            } else {
              Alert.alert('Lỗi', res.message || 'Không thể xóa báo giá.');
            }
          } finally {
            setProcessingId(null);
          }
        },
      },
    ]);
  };

  const handleSendQuote = (item: QuotationItem) => {
    Alert.alert('Gửi báo giá?', `Gửi báo giá ${item.quotationCode} qua Email?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Gửi ngay',
        onPress: async () => {
          setProcessingId(item.id);
          try {
            const res = await sendQuoteEmail(item.id);
            if (res.success) {
              Alert.alert('Thành công', res.message || `Đã gửi ${item.quotationCode}!`);
              await loadData(true);
            } else {
              Alert.alert('Lỗi', res.message || 'Không thể gửi báo giá.');
            }
          } finally {
            setProcessingId(null);
          }
        },
      },
    ]);
  };

  const handleConvertQuote = (item: QuotationItem) => {
    setConvertTarget(item);
    setConvertStartDate(getTodayIso());
  };

  const handleConfirmConvertQuote = async () => {
    if (!convertTarget) return;
    const item = convertTarget;
    setIsConvertingQuote(true);
    try {
      const res = await convertQuoteToContract(item.id, {
        startDate: convertStartDate.trim() || undefined,
      });
      if (res.success) {
        setConvertTarget(null);
        Alert.alert(
          'Thành công',
          res.data?.contractCode
            ? `Đã tạo hợp đồng ${res.data.contractCode}!`
            : 'Đã chuyển thành hợp đồng!'
        );
        setActiveTab('contracts');
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể chuyển đổi báo giá.');
      }
    } finally {
      setIsConvertingQuote(false);
    }
  };

  // Contracts Actions
  const openCreateContract = async () => {
    const { custs } = await ensurePickerRefs();
    setEditingContract(null);
    setCtrCustomerId(custs[0]?.id ?? null);
    setCtrTemplateVerId(templates[0]?.versions?.[0]?.id ?? null);
    setCtrName('');
    setCtrCode('');
    setCtrValue('');
    setCtrStartDate(getTodayIso());
    setCtrEndDate(getFutureIso(90));
    setCtrContent(templates[0]?.versions?.[0]?.content || '');
    setCtrPaymentTerms(buildDefaultPaymentTerms(1));
    setShowContractModal(true);
  };

  const openEditContract = (c: ContractItem) => {
    setEditingContract(c);
    setCtrCustomerId(c.customerId);
    setCtrTemplateVerId(null);
    setCtrName(c.contractName);
    setCtrCode(c.contractCode);
    setCtrValue(String(Math.round(Number(c.contractValue) || 0)));
    setCtrStartDate(c.startDate ? c.startDate.slice(0, 10) : getTodayIso());
    setCtrEndDate(c.endDate ? c.endDate.slice(0, 10) : getFutureIso(90));
    setCtrContent(c.contractContent || '');
    setCtrPaymentTerms(fromApiPaymentTerms(c.paymentTerms));
    setShowContractModal(true);
  };

  const handleSaveContract = async () => {
    const valNum = Number(ctrValue);
    if (!ctrName.trim() || ctrName.trim().length < 5 || !Number.isFinite(valNum) || valNum <= 0) {
      Alert.alert(
        'Thông tin chưa hợp lệ',
        'Vui lòng nhập tên hợp đồng (>= 5 ký tự) và giá trị lớn hơn 0.'
      );
      return;
    }
    if (!editingContract && !ctrCustomerId) {
      Alert.alert('Thiếu thông tin', 'Vui lòng chọn khách hàng.');
      return;
    }
    if (Math.abs(sumPaymentTermPercentages(ctrPaymentTerms) - 100) > 0.01) {
      Alert.alert('Đợt thanh toán chưa hợp lệ', 'Tổng tỷ lệ các đợt thanh toán phải bằng 100%.');
      return;
    }

    setIsSavingContract(true);
    try {
      const payload = {
        customerId: ctrCustomerId || editingContract!.customerId,
        contractName: ctrName.trim(),
        contractCode: ctrCode.trim() || undefined,
        contractValue: valNum,
        startDate: ctrStartDate.trim() || undefined,
        endDate: ctrEndDate.trim() || undefined,
        contractContent: ctrContent.trim() || undefined,
        templateVersionId: !editingContract ? ctrTemplateVerId || undefined : undefined,
        paymentTerms: normalizePaymentTermsPayload(ctrPaymentTerms),
      };
      const res = editingContract
        ? await updateContract(editingContract.id, payload)
        : await createContract(payload);
      if (res.success) {
        setShowContractModal(false);
        Alert.alert(
          'Thành công',
          editingContract ? 'Đã cập nhật hợp đồng!' : 'Đã tạo hợp đồng mới!'
        );
        await loadData(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể lưu hợp đồng.');
      }
    } finally {
      setIsSavingContract(false);
    }
  };

  const openContractDetail = async (c: ContractItem) => {
    setDetailContract(c);
    setContractSigners([]);
    setSigningStatus(null);
    setIsLoadingContractDetail(true);
    try {
      const [detRes, signersRes, statusRes] = await Promise.all([
        getContractById(c.id),
        getContractSigners(c.id),
        getContractSigningStatus(c.id),
      ]);
      if (detRes.success && detRes.data) setDetailContract(detRes.data);
      if (signersRes.success && Array.isArray(signersRes.data)) setContractSigners(signersRes.data);
      if (statusRes.success && statusRes.data) setSigningStatus(statusRes.data);
    } finally {
      setIsLoadingContractDetail(false);
    }
  };

  const handleAddSigner = async (payload: {
    signerName: string;
    signerEmail: string;
    signerRole: string;
  }): Promise<boolean> => {
    if (!detailContract) return false;
    if (!payload.signerName || !payload.signerEmail) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập họ tên và email người ký.');
      return false;
    }
    setIsAddingSigner(true);
    try {
      const res = await addContractSigner(detailContract.id, {
        ...payload,
        signingOrder: contractSigners.length + 1,
      });
      if (res.success && res.data) {
        setContractSigners((prev) => [...prev, res.data!]);
        Alert.alert('Thành công', 'Đã thêm người ký vào hợp đồng!');
        return true;
      }
      Alert.alert('Lỗi', res.message || 'Không thể thêm người ký.');
      return false;
    } finally {
      setIsAddingSigner(false);
    }
  };

  const handleDeleteContract = () => {
    if (!detailContract) return;
    Alert.alert('Xóa hợp đồng?', `Xóa hợp đồng ${detailContract.contractCode}?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteContract(detailContract.id);
          if (res.success) {
            setDetailContract(null);
            Alert.alert('Đã xóa', 'Đã xóa hợp đồng.');
            await loadData(true);
          } else {
            Alert.alert('Lỗi', res.message || 'Không thể xóa hợp đồng.');
          }
        },
      },
    ]);
  };

  const handleSignContract = (item: ContractItem) => {
    Alert.alert(
      'Ký số Sandbox?',
      `Ký số VNPT-CA cho hợp đồng ${item.contractCode} (${formatVND(item.contractValue)})?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Ký ngay',
          onPress: async () => {
            setProcessingId(item.id);
            try {
              const res = await signContractSandbox(item.id);
              if (res.success) {
                Alert.alert('Thành công', res.message || `Đã ký số ${item.contractCode}!`);
                await loadData(true);
              } else {
                Alert.alert('Lỗi', res.message || 'Không thể ký số hợp đồng.');
              }
            } finally {
              setProcessingId(null);
            }
          },
        },
      ]
    );
  };

  // Acceptances Actions
  const openCreateAcceptance = async (presetContract?: ContractItem) => {
    const { ctrs } = await ensurePickerRefs();
    setEditingAcceptance(null);
    const chosen = presetContract ?? ctrs[0];
    setAccContractId(chosen?.id ?? null);
    setAccDate(getTodayIso());
    setAccContent(
      chosen ? `Nghiệm thu hoàn thành hợp đồng ${chosen.contractName}` : ''
    );
    setAccResult('PASSED');
    setAccIssues('');
    setShowAcceptanceModal(true);
  };

  const openEditAcceptance = (item: AcceptanceRecordItem) => {
    setEditingAcceptance(item);
    setAccContractId(item.contractId);
    setAccDate(item.acceptanceDate ? item.acceptanceDate.slice(0, 10) : getTodayIso());
    setAccContent(item.content || '');
    setAccResult(
      item.result === 'FAILED' || item.result === 'NEED_FIX' ? item.result : 'PASSED'
    );
    setAccIssues(item.issues || '');
    setShowAcceptanceModal(true);
  };

  const handleSaveAcceptance = async () => {
    if (!accContent.trim() || accContent.trim().length < 5) {
      Alert.alert('Thiếu thông tin', 'Nội dung nghiệm thu phải có ít nhất 5 ký tự.');
      return;
    }
    if (!editingAcceptance && !accContractId) {
      Alert.alert('Thiếu thông tin', 'Vui lòng chọn hợp đồng nghiệm thu.');
      return;
    }
    setIsSavingAcceptance(true);
    try {
      const res = editingAcceptance
        ? await updateAcceptance(editingAcceptance.id, {
            acceptanceDate: accDate.trim() || undefined,
            content: accContent.trim(),
            result: accResult,
            issues: accIssues.trim() || undefined,
          })
        : await createAcceptance({
            contractId: accContractId!,
            acceptanceDate: accDate.trim() || undefined,
            content: accContent.trim(),
            result: accResult,
            issues: accIssues.trim() || undefined,
          });
      if (res.success) {
        setShowAcceptanceModal(false);
        Alert.alert(
          'Thành công',
          editingAcceptance ? 'Đã cập nhật biên bản nghiệm thu!' : 'Đã lập biên bản nghiệm thu!'
        );
        setActiveTab('acceptances');
        await loadData(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể lưu biên bản nghiệm thu.');
      }
    } finally {
      setIsSavingAcceptance(false);
    }
  };

  const handleUploadAcceptanceEvidence = async (item: AcceptanceRecordItem) => {
    const picked = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/*', '*/*'],
      copyToCacheDirectory: true,
    });
    if (picked.canceled || !picked.assets?.[0]) return;
    const asset = picked.assets[0];
    setProcessingId(item.id);
    try {
      const res = await uploadAcceptanceEvidence(item.id, {
        uri: asset.uri,
        name: asset.name || `bien-ban-${item.id}.pdf`,
        mimeType: asset.mimeType || 'application/pdf',
      });
      if (res.success) {
        Alert.alert('Thành công', 'Đã đính kèm tài liệu minh chứng nghiệm thu!');
        await loadData(true);
      } else {
        Alert.alert('Lỗi', res.message || 'Không thể đính kèm minh chứng.');
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleCreateInvoiceFromAcceptance = (item: AcceptanceRecordItem) => {
    Alert.alert(
      'Lập hóa đơn bán ra?',
      `Sinh hóa đơn bán ra từ biên bản nghiệm thu ${item.acceptanceCode}?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Lập hóa đơn',
          onPress: async () => {
            setProcessingId(item.id);
            try {
              const res = await createSalesInvoiceFromAcceptance(item.id);
              if (res.success) {
                Alert.alert(
                  'Thành công',
                  `Đã tạo hóa đơn ${res.data?.invoiceNumber || ''} từ nghiệm thu!`
                );
                await loadData(true);
              } else {
                Alert.alert('Lỗi', res.message || 'Không thể lập hóa đơn bán ra.');
              }
            } finally {
              setProcessingId(null);
            }
          },
        },
      ]
    );
  };

  const handleHeaderAdd = () => {
    if (activeTab === 'customers') openCreateCustomer();
    else if (activeTab === 'services') openCreateService();
    else if (activeTab === 'quotes') void openCreateQuote();
    else if (activeTab === 'contracts') void openCreateContract();
    else void openCreateAcceptance();
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Kinh doanh"
        subtitle="Khách hàng, dịch vụ, báo giá, HĐ"
        onPressBack={() => navigation.goBack()}
        rightSlot={
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleHeaderAdd}
            style={styles.addHeaderBtn}
          >
            <Ionicons name="add" size={16} color={COLORS.textInverse} />
            <Text style={styles.addHeaderText}>Thêm</Text>
          </TouchableOpacity>
        }
      />

      <View style={styles.tabSwitch}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabSwitchRow}
        >
          {(
            [
              { key: 'customers', label: 'Khách hàng' },
              { key: 'services', label: 'Dịch vụ' },
              { key: 'quotes', label: 'Báo giá' },
              { key: 'contracts', label: 'Hợp đồng' },
              { key: 'acceptances', label: 'Nghiệm thu' },
            ] as { key: BusinessTab; label: string }[]
          ).map((t) => {
            const active = activeTab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                activeOpacity={0.8}
                onPress={() => {
                  setActiveTab(t.key);
                  setSearch('');
                }}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
              >
                <Text numberOfLines={1} style={[styles.tabText, active && styles.tabTextActive]}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.searchBar}>
        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={16} color={COLORS.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={
              activeTab === 'customers'
                ? 'Tìm khách hàng, MST...'
                : activeTab === 'services'
                  ? 'Tìm tên dịch vụ...'
                  : activeTab === 'quotes'
                    ? 'Tìm mã báo giá, khách hàng...'
                    : activeTab === 'contracts'
                      ? 'Tìm mã hợp đồng...'
                      : 'Tìm mã nghiệm thu, hợp đồng...'
            }
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
          />
          {Boolean(search) && (
            <TouchableOpacity onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color={COLORS.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {isLoading ? (
        <View style={styles.listContent}>
          {Array.from({ length: 4 }).map((_, idx) => (
            <AppCard key={`bsk-${idx}`} style={{ gap: 8 }}>
              <SkeletonBox width="45%" height={14} />
              <SkeletonBox width="85%" height={16} />
              <SkeletonBox width="60%" height={12} />
            </AppCard>
          ))}
        </View>
      ) : activeTab === 'customers' ? (
        <FlatList
          data={customers}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void loadData(true);
              }}
              tintColor={COLORS.primary}
              colors={[COLORS.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="people-outline"
              title="Chưa có khách hàng"
              actionLabel="Thêm khách hàng"
              onAction={openCreateCustomer}
            />
          }
          renderItem={({ item }) => (
            <AppCard style={styles.itemCard}>
              <View style={styles.rowTop}>
                <Text style={styles.itemTitle}>{item.customerName}</Text>
                <StatusBadge
                  label={item.status === 'ACTIVE' ? 'Hoạt động' : 'Ngừng'}
                  tone={item.status === 'ACTIVE' ? 'success' : 'neutral'}
                />
              </View>
              <Text style={styles.mutedSub}>
                MST: {item.taxCode || '—'}
                {item.contactPerson ? ` • LH: ${item.contactPerson}` : ''}
              </Text>
              {(item.phone || item.email) && (
                <Text style={styles.mutedSub} numberOfLines={1}>
                  {[item.phone, item.email].filter(Boolean).join(' • ')}
                </Text>
              )}
              {item._count && (
                <Text style={styles.countMeta}>
                  {item._count.quotations} báo giá • {item._count.contracts} HĐ •{' '}
                  {item._count.salesInvoices} hóa đơn
                </Text>
              )}
              <View style={styles.actionsRow}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => openEditCustomer(item)}
                  style={[styles.miniBtn, styles.miniBtnSoft]}
                >
                  <Ionicons name="create-outline" size={14} color={COLORS.primary} />
                  <Text style={[styles.miniBtnText, { color: COLORS.primary }]}>Sửa</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.8}
                  disabled={processingId === item.id}
                  onPress={() => handleDeleteCustomer(item)}
                  style={styles.iconDeleteBtn}
                >
                  <Ionicons name="trash-outline" size={15} color={COLORS.danger} />
                </TouchableOpacity>
              </View>
            </AppCard>
          )}
        />
      ) : activeTab === 'services' ? (
        <FlatList
          data={services}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void loadData(true);
              }}
              tintColor={COLORS.primary}
              colors={[COLORS.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="pricetag-outline"
              title="Chưa có dịch vụ & đơn giá"
              actionLabel="Thêm dịch vụ"
              onAction={openCreateService}
            />
          }
          renderItem={({ item }) => {
            const isActive = item.status === 'ACTIVE';
            return (
              <AppCard style={styles.itemCard}>
                <View style={styles.rowTop}>
                  <Text style={styles.itemTitle}>{item.serviceName}</Text>
                  <StatusBadge
                    label={isActive ? 'Đang bán' : 'Ngừng'}
                    tone={isActive ? 'success' : 'neutral'}
                  />
                </View>

                <View style={styles.rowBetween}>
                  <Text style={styles.mutedSubFlex}>Đơn vị: {item.unit || 'Gói'}</Text>
                  <Text style={styles.amountVal}>{formatVND(Number(item.unitPrice) || 0)}</Text>
                </View>

                {Boolean(item.description) && (
                  <Text style={styles.mutedSub} numberOfLines={2}>
                    {item.description}
                  </Text>
                )}

                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => openEditService(item)}
                    style={[styles.miniBtn, styles.miniBtnSoft]}
                  >
                    <Ionicons name="create-outline" size={14} color={COLORS.primary} />
                    <Text style={[styles.miniBtnText, { color: COLORS.primary }]}>Sửa giá</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    disabled={processingId === item.id}
                    onPress={() => void handleToggleServiceStatus(item)}
                    style={[styles.miniBtn, styles.miniBtnNeutral]}
                  >
                    <Ionicons
                      name={isActive ? 'pause-circle-outline' : 'play-circle-outline'}
                      size={14}
                      color={COLORS.textSecondary}
                    />
                    <Text style={[styles.miniBtnText, { color: COLORS.textSecondary }]}>
                      {isActive ? 'Tạm ngừng' : 'Kích hoạt'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    disabled={processingId === item.id}
                    onPress={() => handleDeleteService(item)}
                    style={styles.iconDeleteBtn}
                  >
                    <Ionicons name="trash-outline" size={15} color={COLORS.danger} />
                  </TouchableOpacity>
                </View>
              </AppCard>
            );
          }}
        />
      ) : activeTab === 'quotes' ? (
        <FlatList
          data={quotes}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void loadData(true);
              }}
              tintColor={COLORS.primary}
              colors={[COLORS.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="document-text-outline"
              title="Chưa có báo giá nào"
              actionLabel="Tạo báo giá"
              onAction={() => void openCreateQuote()}
            />
          }
          renderItem={({ item }) => {
            const st = getQuoteBadge(item.status);
            return (
              <AppCard style={styles.itemCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.codeText} numberOfLines={1}>
                    {item.quotationCode}
                  </Text>
                  <StatusBadge label={st.label} tone={st.tone} />
                </View>
                <Text style={styles.itemTitle}>
                  {item.customer?.customerName || `Khách hàng #${item.customerId}`}
                </Text>
                <View style={styles.rowBetween}>
                  <Text style={styles.mutedSubFlex}>
                    Hiệu lực: {formatVnDate(item.validUntil || item.createdAt)}
                  </Text>
                  <Text style={styles.amountVal}>{formatVND(item.totalAmount)}</Text>
                </View>
                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => void handleOpenQuoteDetail(item)}
                    style={[styles.miniBtn, styles.miniBtnNeutral]}
                  >
                    <Ionicons name="eye-outline" size={14} color={COLORS.textSecondary} />
                    <Text style={[styles.miniBtnText, { color: COLORS.textSecondary }]}>
                      Chi tiết
                    </Text>
                  </TouchableOpacity>
                  {(item.status === 'DRAFT' || item.status === 'SENT') && (
                    <TouchableOpacity
                      activeOpacity={0.8}
                      disabled={processingId === item.id}
                      onPress={() => handleSendQuote(item)}
                      style={[styles.miniBtn, styles.miniBtnSoft]}
                    >
                      <Ionicons name="mail-outline" size={14} color={COLORS.primary} />
                      <Text style={[styles.miniBtnText, { color: COLORS.primary }]}>Gửi mail</Text>
                    </TouchableOpacity>
                  )}
                  {item.status === 'ACCEPTED' && (
                    <TouchableOpacity
                      activeOpacity={0.8}
                      disabled={processingId === item.id}
                      onPress={() => handleConvertQuote(item)}
                      style={[styles.miniBtn, styles.miniBtnPrimary]}
                    >
                      <Ionicons name="document-outline" size={14} color={COLORS.textInverse} />
                      <Text style={styles.miniBtnTextLight}>Tạo HĐ</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </AppCard>
            );
          }}
        />
      ) : activeTab === 'contracts' ? (
        <FlatList
          data={contracts}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void loadData(true);
              }}
              tintColor={COLORS.primary}
              colors={[COLORS.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="create-outline"
              title="Chưa có hợp đồng kinh tế"
              actionLabel="Tạo hợp đồng"
              onAction={() => void openCreateContract()}
            />
          }
          renderItem={({ item }) => {
            const st = getContractBadge(item.status);
            const canSign =
              item.status === 'DRAFT' ||
              item.status === 'PENDING_SIGN' ||
              item.status === 'SIGNING';

            return (
              <AppCard style={styles.itemCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.codeText} numberOfLines={1}>
                    {item.contractCode}
                  </Text>
                  <StatusBadge label={st.label} tone={st.tone} />
                </View>
                <Text style={styles.itemTitle}>{item.contractName}</Text>
                <Text style={styles.mutedSub}>
                  {item.customer?.customerName || `Khách hàng #${item.customerId}`}
                </Text>
                <View style={styles.rowBetween}>
                  <Text style={styles.mutedSubFlex}>Lập: {formatVnDate(item.createdAt)}</Text>
                  <Text style={styles.amountVal}>{formatVND(item.contractValue)}</Text>
                </View>
                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => void openContractDetail(item)}
                    style={[styles.miniBtn, styles.miniBtnNeutral]}
                  >
                    <Ionicons name="people-outline" size={14} color={COLORS.textSecondary} />
                    <Text style={[styles.miniBtnText, { color: COLORS.textSecondary }]}>
                      Chi tiết
                    </Text>
                  </TouchableOpacity>
                  {canSign && (
                    <>
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => openEditContract(item)}
                        style={[styles.miniBtn, styles.miniBtnSoft]}
                      >
                        <Ionicons name="create-outline" size={14} color={COLORS.primary} />
                        <Text style={[styles.miniBtnText, { color: COLORS.primary }]}>Sửa</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        activeOpacity={0.8}
                        disabled={processingId === item.id}
                        onPress={() => handleSignContract(item)}
                        style={[styles.miniBtn, styles.miniBtnPrimary]}
                      >
                        <Ionicons
                          name="shield-checkmark-outline"
                          size={14}
                          color={COLORS.textInverse}
                        />
                        <Text style={styles.miniBtnTextLight}>Ký số</Text>
                      </TouchableOpacity>
                    </>
                  )}
                  {item.status === 'SIGNED' && (
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => void openCreateAcceptance(item)}
                      style={[styles.miniBtn, styles.miniBtnSoft]}
                    >
                      <Ionicons name="clipboard-outline" size={14} color={COLORS.primary} />
                      <Text style={[styles.miniBtnText, { color: COLORS.primary }]}>
                        Nghiệm thu
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </AppCard>
            );
          }}
        />
      ) : (
        <FlatList
          data={acceptances}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void loadData(true);
              }}
              tintColor={COLORS.primary}
              colors={[COLORS.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="clipboard-outline"
              title="Chưa có biên bản nghiệm thu"
              actionLabel="Lập biên bản"
              onAction={() => void openCreateAcceptance()}
            />
          }
          renderItem={({ item }) => {
            const st = getAcceptanceBadge(item.result);
            const hasInvoice = (item.salesInvoices?.length ?? 0) > 0;
            return (
              <AppCard style={styles.itemCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.codeText} numberOfLines={1}>
                    {item.acceptanceCode}
                  </Text>
                  <StatusBadge label={st.label} tone={st.tone} />
                </View>
                <Text style={styles.itemTitle}>
                  {item.contract?.contractName || `HĐ #${item.contractId}`}
                </Text>
                <Text style={styles.mutedSub} numberOfLines={2}>
                  {item.content}
                </Text>
                <Text style={styles.mutedSub}>
                  Ngày NT: {formatVnDate(item.acceptanceDate || item.createdAt)}
                  {item.evidenceDocument ? ` • Đính kèm: ${item.evidenceDocument.documentName}` : ''}
                </Text>
                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => openEditAcceptance(item)}
                    style={[styles.miniBtn, styles.miniBtnNeutral]}
                  >
                    <Ionicons name="create-outline" size={14} color={COLORS.textSecondary} />
                    <Text style={[styles.miniBtnText, { color: COLORS.textSecondary }]}>Sửa</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    disabled={processingId === item.id}
                    onPress={() => void handleUploadAcceptanceEvidence(item)}
                    style={[styles.miniBtn, styles.miniBtnSoft]}
                  >
                    <Ionicons name="attach-outline" size={14} color={COLORS.primary} />
                    <Text style={[styles.miniBtnText, { color: COLORS.primary }]}>
                      Minh chứng
                    </Text>
                  </TouchableOpacity>
                  {item.result === 'PASSED' && !hasInvoice && (
                    <TouchableOpacity
                      activeOpacity={0.8}
                      disabled={processingId === item.id}
                      onPress={() => handleCreateInvoiceFromAcceptance(item)}
                      style={[styles.miniBtn, styles.miniBtnPrimary]}
                    >
                      <Ionicons name="receipt-outline" size={14} color={COLORS.textInverse} />
                      <Text style={styles.miniBtnTextLight}>Xuất HĐ</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </AppCard>
            );
          }}
        />
      )}

      {/* Modals */}
      <BusinessCustomerModal
        visible={showCustomerModal}
        isEditing={Boolean(editingCustomer)}
        isSaving={isSavingCustomer}
        name={custName}
        taxCode={custTax}
        contactPerson={custContact}
        phone={custPhone}
        email={custEmail}
        address={custAddress}
        onChangeName={setCustName}
        onChangeTax={setCustTax}
        onChangeContact={setCustContact}
        onChangePhone={setCustPhone}
        onChangeEmail={setCustEmail}
        onChangeAddress={setCustAddress}
        onClose={() => setShowCustomerModal(false)}
        onSave={() => void handleSaveCustomer()}
      />

      {/* Service modal */}
      <AppModal
        visible={showServiceModal}
        title={editingService ? 'Sửa dịch vụ & đơn giá' : 'Thêm dịch vụ mới'}
        onClose={() => setShowServiceModal(false)}
        footer={
          <View style={styles.modalFooter}>
            <AppButton
              title="Hủy"
              variant="secondary"
              onPress={() => setShowServiceModal(false)}
              style={styles.flex}
            />
            <AppButton
              title="Lưu"
              isLoading={isSavingService}
              onPress={() => void handleSaveService()}
              style={styles.flex}
            />
          </View>
        }
      >
        <Text style={styles.modalLabel}>Tên dịch vụ *</Text>
        <TextInput
          value={svcName}
          onChangeText={setSvcName}
          placeholder="Ví dụ: Triển khai phần mềm ERP"
          style={styles.modalInput}
        />
        <Text style={styles.modalLabel}>Đơn giá (VNĐ) *</Text>
        <TextInput
          value={svcPrice}
          onChangeText={setSvcPrice}
          keyboardType="numeric"
          placeholder="Ví dụ: 15000000"
          style={styles.modalInput}
        />
        <Text style={styles.modalLabel}>Đơn vị tính</Text>
        <View style={styles.unitChipsRow}>
          {UNIT_PRESETS.map((u) => {
            const active = svcUnit === u;
            return (
              <TouchableOpacity
                key={u}
                onPress={() => setSvcUnit(u)}
                style={[styles.unitChip, active && styles.unitChipActive]}
              >
                <Text style={[styles.unitChipText, active && styles.unitChipTextActive]}>{u}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <Text style={styles.modalLabel}>Mô tả ngắn</Text>
        <TextInput
          value={svcDesc}
          onChangeText={setSvcDesc}
          multiline
          numberOfLines={3}
          textAlignVertical="top"
          placeholder="Phạm vi công việc..."
          style={[styles.modalInput, { minHeight: 72 }]}
        />
      </AppModal>

      <QuoteCreateModal
        visible={showQuoteModal}
        isSaving={isSavingQuote}
        customers={customers}
        services={services}
        customerId={qCustomerId}
        serviceId={qServiceId}
        quantity={qQuantity}
        validUntil={qValidUntil}
        note={qNote}
        paymentTerms={qPaymentTerms}
        onSelectCustomer={setQCustomerId}
        onSelectService={setQServiceId}
        onChangeQuantity={setQQuantity}
        onChangeValidUntil={setQValidUntil}
        onChangeNote={setQNote}
        onChangePaymentTerms={setQPaymentTerms}
        onClose={() => setShowQuoteModal(false)}
        onSubmit={() => void handleCreateQuote()}
      />

      <ConvertQuoteModal
        quote={convertTarget}
        startDate={convertStartDate}
        isConverting={isConvertingQuote}
        onChangeStartDate={setConvertStartDate}
        onClose={() => {
          if (!isConvertingQuote) setConvertTarget(null);
        }}
        onConfirm={() => void handleConfirmConvertQuote()}
      />

      <QuoteDetailModal
        quote={detailQuote}
        history={quoteHistory}
        isLoading={isLoadingQuoteDetail}
        processing={detailQuote ? processingId === detailQuote.id : false}
        onClose={() => setDetailQuote(null)}
        onUpdateStatus={(st) => void handleUpdateQuoteStatus(st)}
        onDelete={handleDeleteQuote}
      />

      <ContractFormModal
        visible={showContractModal}
        isEditing={Boolean(editingContract)}
        isSaving={isSavingContract}
        customers={customers}
        templates={templates}
        customerId={ctrCustomerId}
        templateVersionId={ctrTemplateVerId}
        contractName={ctrName}
        contractCode={ctrCode}
        contractValue={ctrValue}
        startDate={ctrStartDate}
        endDate={ctrEndDate}
        contractContent={ctrContent}
        paymentTerms={ctrPaymentTerms}
        onSelectCustomer={setCtrCustomerId}
        onSelectTemplateVersion={(vid, content) => {
          setCtrTemplateVerId(vid);
          if (content) setCtrContent(content);
        }}
        onChangeName={setCtrName}
        onChangeCode={setCtrCode}
        onChangeValue={setCtrValue}
        onChangeStartDate={setCtrStartDate}
        onChangeEndDate={setCtrEndDate}
        onChangeContent={setCtrContent}
        onChangePaymentTerms={setCtrPaymentTerms}
        onClose={() => setShowContractModal(false)}
        onSubmit={() => void handleSaveContract()}
      />

      <ContractDetailModal
        contract={detailContract}
        signers={contractSigners}
        signingStatus={signingStatus}
        isLoading={isLoadingContractDetail}
        isAddingSigner={isAddingSigner}
        onAddSigner={handleAddSigner}
        onDelete={handleDeleteContract}
        onClose={() => setDetailContract(null)}
      />

      <AcceptanceFormModal
        visible={showAcceptanceModal}
        editingItem={editingAcceptance}
        isSaving={isSavingAcceptance}
        contracts={contracts}
        contractId={accContractId}
        acceptanceDate={accDate}
        content={accContent}
        result={accResult}
        issues={accIssues}
        onSelectContract={setAccContractId}
        onChangeDate={setAccDate}
        onChangeContent={setAccContent}
        onChangeResult={setAccResult}
        onChangeIssues={setAccIssues}
        onClose={() => setShowAcceptanceModal(false)}
        onSubmit={() => void handleSaveAcceptance()}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  addHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  addHeaderText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textInverse },
  tabSwitch: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  tabSwitchRow: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    gap: 6,
  },
  tabBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabBtnActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryAccent },
  tabText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textMuted },
  tabTextActive: { color: COLORS.primary },
  searchBar: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 38,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
  },
  searchInput: { flex: 1, fontSize: FONT_SIZE.sm, color: COLORS.textPrimary, paddingVertical: 5 },
  listContent: { padding: SPACING.lg, gap: SPACING.sm, paddingBottom: 32 },
  itemCard: { padding: SPACING.md, gap: 6 },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  codeText: {
    flex: 1,
    flexShrink: 1,
    fontSize: FONT_SIZE.xs,
    fontWeight: '800',
    color: COLORS.primary,
  },
  itemTitle: {
    flex: 1,
    flexShrink: 1,
    fontSize: FONT_SIZE.md,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  mutedSub: { fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  mutedSubFlex: { flex: 1, flexShrink: 1, fontSize: FONT_SIZE.xs, color: COLORS.textMuted },
  countMeta: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.primary,
    marginTop: 2,
  },
  amountVal: { flexShrink: 0, fontSize: FONT_SIZE.md, fontWeight: '800', color: COLORS.primary },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  miniBtn: {
    flex: 1,
    minWidth: 78,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  miniBtnPrimary: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  miniBtnSoft: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryBorder },
  miniBtnNeutral: { backgroundColor: COLORS.surface, borderColor: COLORS.borderStrong },
  miniBtnText: { fontSize: FONT_SIZE.xs, fontWeight: '700' },
  miniBtnTextLight: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textInverse },
  iconDeleteBtn: {
    width: 34,
    height: 32,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    backgroundColor: COLORS.dangerBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitChipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  unitChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  unitChipActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryAccent },
  unitChipText: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  unitChipTextActive: { color: COLORS.primary },
  modalLabel: { fontSize: FONT_SIZE.xs, fontWeight: '700', color: COLORS.textSecondary },
  modalInput: {
    minHeight: 40,
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    fontSize: FONT_SIZE.sm,
    color: COLORS.textPrimary,
  },
  modalFooter: { flexDirection: 'row', gap: SPACING.sm },
});
