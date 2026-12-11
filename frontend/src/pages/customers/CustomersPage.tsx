// src/pages/customers/CustomersPage.tsx
import React, { useState, useEffect, useCallback } from 'react';
import {
  getCustomers,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  type CustomerItem,
  type CreateCustomerPayload,
} from '../../services/customerService';
import {
  createContract,
  getContracts,
  getContractTemplates,
  signContractSandbox,
  updateContract,
  type ContractTemplateItem,
} from '../../services/contractService';
import {
  getAcceptances,
  createAcceptance,
  uploadAcceptanceEvidence,
  type AcceptanceRecordItem,
} from '../../services/quoteService';
import { createSalesInvoiceFromAcceptance } from '../../services/invoiceService';
import { AcceptanceResult } from '../../constants/status.constant';
import { formatVnDate, getTodayVnIso } from '../../utils/dateVn';
import type {
  AcceptanceFormState,
  ContractCreateForm,
  ContractEditForm,
  ContractItem,
  CustomerApiNotice,
  CustomerStatusFilter,
  CustomersMainMode,
} from './customers.types';
import { CustomersContent } from '../../components/web/customers/CustomersContent';
const INITIAL_CUSTOMER_FORM: CreateCustomerPayload = {
  customerName: '',
  taxCode: '',
  contactPerson: '',
  phone: '',
  email: '',
  address: '',
  status: 'ACTIVE',
};

const INITIAL_CONTRACT_CREATE_FORM: ContractCreateForm = {
  customerId: '',
  templateVersionId: '',
  contractName: '',
  contractCode: '',
  contractValue: '',
  startDate: getTodayVnIso(),
  endDate: '',
  contractContent: '',
};

const INITIAL_CONTRACTS: ContractItem[] = [
  {
    id: '1',
    code: 'HĐ-04/2026/MS-VNPT',
    customerName: 'Công ty TNHH Dịch vụ An Khang',
    taxId: '9900000004',
    representative: 'Nguyễn Văn An',
    phone: '028 3500 0004',
    email: 'muahang04@company.example',
    service: 'Bảo trì hệ thống phần mềm 3 tháng',
    value: 6600000,
    paid: 4000000,
    debt: 2600000,
    status: 'cho_duyet',
    statusText: 'Chờ duyệt điều khoản & Ký số',
    createdAt: '03/11/2026',
    milestone: {
      name: 'Giai đoạn 1: Thiết lập hạ tầng',
      percent: 50,
      subtext: 'Chờ ký số để kích hoạt',
    },
    aiInsight:
      '✓ Điều khoản phạt hợp đồng phù hợp, cam kết SLA 99.9% hợp chuẩn, chưa phát hiện rủi ro pháp lý.',
  },
  {
    id: '2',
    code: 'HĐ-22/2026/MS-FPT',
    customerName: 'Công ty TNHH Giải pháp Số Việt',
    taxId: '9900000022',
    representative: 'Nguyễn Văn An',
    phone: '028 3500 0022',
    email: 'muahang22@company.example',
    service: 'Tư vấn chuyển đổi số',
    value: 22000000,
    paid: 0,
    debt: 22000000,
    status: 'cho_duyet',
    statusText: 'Chờ duyệt nghiệm thu Giai đoạn 1',
    createdAt: '12/11/2026',
    milestone: {
      name: 'Nghiệm thu phần mềm kho',
      percent: 60,
      subtext: 'Đã có biên bản bàn giao',
    },
    attachment:
      'Biên bản bàn giao kỹ thuật đợt 1 đã có chữ ký số khách hàng, sẵn sàng ký đối soát.',
  },
  {
    id: '3',
    code: 'HĐ-02/2026/MS-ĐV',
    customerName: 'Công ty CP Công nghệ Đại Việt',
    taxId: '9900000002',
    representative: 'Nguyễn Văn An',
    phone: '028 3500 0004',
    email: 'muahang02@company.example',
    service: 'Phát triển phần mềm quản lý',
    value: 16500000,
    paid: 12000000,
    debt: 4500000,
    status: 'dang_thuc_hien',
    statusText: 'Đang triển khai - Quá hạn 30 ngày',
    createdAt: '02/11/2026',
    milestone: {
      name: 'Đợt 1: Nghiệm thu hoàn tất 100%',
      percent: 100,
      subtext: 'Giá trị đợt: 30.000.000 đ',
    },
  },
  {
    id: '4',
    code: 'HĐ-01/2026/MS-HG',
    customerName: 'Công ty TNHH Thương mại Hoàng Gia',
    taxId: '9900000001',
    representative: 'Nguyễn Văn An',
    phone: '028 3500 0001',
    email: 'muahang01@company.example',
    service: 'Thiết kế website doanh nghiệp',
    value: 8800000,
    paid: 8800000,
    debt: 0,
    status: 'hoan_tat',
    statusText: 'Đã quyết toán đủ 100%',
    createdAt: '01/11/2026',
    milestone: {
      name: 'Bàn giao & Nghiệm thu 100%',
      percent: 100,
      subtext: 'Biên bản số: BB-01/MS-HG',
    },
  },
  {
    id: '5',
    code: 'HĐ-05/2026/MS-TC',
    customerName: 'Công ty CP Đầu tư Thành Công',
    taxId: '9900000005',
    representative: 'Nguyễn Văn An',
    phone: '028 3500 0005',
    email: 'muahang05@company.example',
    service: 'Phần mềm quản lý nhân sự',
    value: 13200000,
    paid: 8200000,
    debt: 5000000,
    status: 'dang_thuc_hien',
    statusText: 'Đang chạy thử nghiệm',
    createdAt: '03/11/2026',
    milestone: {
      name: 'Giai đoạn 2: Đang chạy thử nghiệm 60%',
      percent: 60,
      subtext: 'Hạn chót: 03/12/2026',
    },
  },
  {
    id: '6',
    code: 'HĐ-04/2026/MS-PN',
    customerName: 'Công ty TNHH Nội thất Phương Nam',
    taxId: '9900000003',
    representative: 'Nguyễn Văn An',
    phone: '028 3500 0003',
    email: 'muahang03@company.example',
    service: 'Thiết kế website bán hàng',
    value: 10450000,
    paid: 0,
    debt: 10450000,
    status: 'cho_nghiem_thu',
    statusText: 'Đã duyệt wireframe',
    createdAt: '02/11/2026',
    milestone: {
      name: 'Giai đoạn 1: Đã duyệt wireframe 25%',
      percent: 25,
      subtext: 'Khởi tạo mốc đợt 1',
    },
  },
];

interface CustomersPageProps {
  initialMode?: CustomersMainMode;
  onNavigate?: (tab: string) => void;
}

export const CustomersPage: React.FC<CustomersPageProps> = ({
  initialMode = 'customers',
  onNavigate,
}) => {
  const [mainViewMode, setMainViewMode] = useState<CustomersMainMode>(initialMode);

  useEffect(() => {
    setMainViewMode(initialMode);
  }, [initialMode]);

  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [isLoadingCustomers, setIsLoadingCustomers] = useState<boolean>(false);
  const [customerSearch, setCustomerSearch] = useState<string>('');
  const [customerStatusFilter, setCustomerStatusFilter] = useState<CustomerStatusFilter>('ALL');
  const [customerPage, setCustomerPage] = useState<number>(1);
  const [totalCustomers, setTotalCustomers] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [apiNotice, setApiNotice] = useState<CustomerApiNotice | null>(null);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [createForm, setCreateForm] = useState<CreateCustomerPayload>(INITIAL_CUSTOMER_FORM);
  const [isSubmittingCreate, setIsSubmittingCreate] = useState<boolean>(false);

  const [editingCustomer, setEditingCustomer] = useState<CustomerItem | null>(null);
  const [editCustomerForm, setEditCustomerForm] =
    useState<CreateCustomerPayload>(INITIAL_CUSTOMER_FORM);
  const [isSubmittingEdit, setIsSubmittingEdit] = useState<boolean>(false);

  const [deletingCustomer, setDeletingCustomer] = useState<CustomerItem | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<string>('tat_ca');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [contracts, setContracts] = useState<ContractItem[]>(INITIAL_CONTRACTS);
  const [selectedContractForSign, setSelectedContractForSign] = useState<ContractItem | null>(null);
  const [selectedContractForEdit, setSelectedContractForEdit] = useState<ContractItem | null>(null);
  const [editForm, setEditForm] = useState<ContractEditForm>({
    customerName: '',
    taxId: '',
    representative: '',
    phone: '',
    email: '',
    service: '',
    contractName: '',
    contractCode: '',
    contractValue: '',
    startDate: '',
    endDate: '',
    contractContent: '',
  });
  const [isSubmittingEditContract, setIsSubmittingEditContract] = useState<boolean>(false);
  const [isCreateContractOpen, setIsCreateContractOpen] = useState<boolean>(false);
  const [contractCreateForm, setContractCreateForm] = useState<ContractCreateForm>(
    INITIAL_CONTRACT_CREATE_FORM
  );
  const [contractTemplates, setContractTemplates] = useState<ContractTemplateItem[]>([]);
  const [isSubmittingCreateContract, setIsSubmittingCreateContract] = useState<boolean>(false);
  const [isSigningSandbox, setIsSigningSandbox] = useState<boolean>(false);

  const [acceptances, setAcceptances] = useState<AcceptanceRecordItem[]>([]);
  const [isLoadingAcceptances, setIsLoadingAcceptances] = useState<boolean>(false);
  const [acceptanceContract, setAcceptanceContract] = useState<ContractItem | null>(null);
  const [isSubmittingAcceptance, setIsSubmittingAcceptance] = useState<boolean>(false);
  const [acceptanceForm, setAcceptanceForm] = useState<AcceptanceFormState>({
    acceptanceCode: '',
    acceptanceDate: getTodayVnIso(),
    content: '',
    result: AcceptanceResult.PASSED,
    issues: '',
    evidenceFile: null,
  });

  const fetchCustomerList = useCallback(async () => {
    setIsLoadingCustomers(true);
    try {
      const res = await getCustomers({
        search: customerSearch.trim() || undefined,
        status: customerStatusFilter === 'ALL' ? undefined : customerStatusFilter,
        page: customerPage,
        limit: 10,
      });

      if (res.success && res.data) {
        setCustomers(res.data.items || []);
        setTotalCustomers(res.data.total || 0);
        setTotalPages(res.data.totalPages || 1);
      } else {
        setApiNotice({
          type: 'error',
          message: res.message || 'Không thể tải danh sách khách hàng từ máy chủ',
        });
      }
    } catch {
      setApiNotice({
        type: 'error',
        message: 'Không thể kết nối tới máy chủ. Vui lòng thử lại sau.',
      });
    } finally {
      setIsLoadingCustomers(false);
    }
  }, [customerSearch, customerStatusFilter, customerPage]);

  const fetchContractList = useCallback(async () => {
    try {
      const res = await getContracts({ page: 1, limit: 50 });
      if (res.success && res.data && res.data.items.length > 0) {
        const mapped: ContractItem[] = res.data.items.map((c) => ({
          id: String(c.id),
          isFromApi: true,
          customerId: c.customerId,
          code: c.contractCode,
          customerName: c.customer?.customerName || `Khách hàng #${c.customerId}`,
          taxId: c.customer?.taxCode || '—',
          representative: 'Nguyễn Văn An',
          phone: c.customer?.phone || '—',
          email: c.customer?.email || '—',
          service: c.contractName,
          value: Number(c.contractValue) || 0,
          paid: c.status === 'SIGNED' ? Number(c.contractValue) || 0 : 0,
          debt: c.status === 'SIGNED' ? 0 : Number(c.contractValue) || 0,
          status:
            c.status === 'SIGNED'
              ? 'hoan_tat'
              : c.status === 'PENDING_SIGN' || c.status === 'SIGNING' || c.status === 'DRAFT'
                ? 'cho_duyet'
                : 'dang_thuc_hien',
          rawStatus: c.status,
          statusText: c.status,
          createdAt: formatVnDate(c.createdAt),
          startDate: c.startDate ? c.startDate.slice(0, 10) : '',
          endDate: c.endDate ? c.endDate.slice(0, 10) : '',
          contractContent: c.contractContent || '',
          milestone: {
            name: c.contractName,
            percent: c.status === 'SIGNED' ? 100 : 50,
            subtext: `Trạng thái: ${c.status}`,
          },
        }));
        setContracts(mapped);
      }
    } catch {
      // Giữ fallback INITIAL_CONTRACTS nếu backend chưa sẵn sàng
    }
  }, []);

  const fetchAcceptanceList = useCallback(async () => {
    setIsLoadingAcceptances(true);
    try {
      const res = await getAcceptances({ page: 1, limit: 50 });
      if (res.success && res.data) {
        setAcceptances(res.data.items || []);
      }
    } catch {
      // Giữ danh sách rỗng nếu backend chưa sẵn sàng
    } finally {
      setIsLoadingAcceptances(false);
    }
  }, []);

  useEffect(() => {
    fetchCustomerList();
  }, [fetchCustomerList]);

  useEffect(() => {
    void fetchContractList();
    void fetchAcceptanceList();
  }, [fetchContractList, fetchAcceptanceList]);

  const handleCreateCustomerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.customerName.trim()) {
      alert('Vui lòng nhập tên khách hàng');
      return;
    }
    setIsSubmittingCreate(true);
    try {
      const res = await createCustomer({
        customerName: createForm.customerName.trim(),
        taxCode: createForm.taxCode?.trim() || undefined,
        contactPerson: createForm.contactPerson?.trim() || undefined,
        phone: createForm.phone?.trim() || undefined,
        email: createForm.email?.trim() || undefined,
        address: createForm.address?.trim() || undefined,
        status: createForm.status || 'ACTIVE',
      });
      if (res.success) {
        setApiNotice({
          type: 'success',
          message: `Thêm mới khách hàng "${createForm.customerName}" thành công!`,
        });
        setIsCreateModalOpen(false);
        setCreateForm(INITIAL_CUSTOMER_FORM);
        fetchCustomerList();
      } else {
        alert(res.message || 'Thêm khách hàng thất bại');
      }
    } catch {
      alert('Lỗi kết nối khi thêm khách hàng!');
    } finally {
      setIsSubmittingCreate(false);
    }
  };

  const handleOpenEditCustomer = (customer: CustomerItem) => {
    setEditingCustomer(customer);
    setEditCustomerForm({
      customerName: customer.customerName,
      taxCode: customer.taxCode || '',
      contactPerson: customer.contactPerson || '',
      phone: customer.phone || '',
      email: customer.email || '',
      address: customer.address || '',
      status: customer.status,
    });
  };

  const handleUpdateCustomerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCustomer) return;
    setIsSubmittingEdit(true);
    try {
      const res = await updateCustomer(editingCustomer.id, {
        customerName: editCustomerForm.customerName.trim(),
        taxCode: editCustomerForm.taxCode?.trim() || undefined,
        contactPerson: editCustomerForm.contactPerson?.trim() || undefined,
        phone: editCustomerForm.phone?.trim() || undefined,
        email: editCustomerForm.email?.trim() || undefined,
        address: editCustomerForm.address?.trim() || undefined,
        status: editCustomerForm.status,
      });
      if (res.success) {
        setApiNotice({
          type: 'success',
          message: `Cập nhật khách hàng #${editingCustomer.id} thành công!`,
        });
        setEditingCustomer(null);
        fetchCustomerList();
      } else {
        alert(res.message || 'Cập nhật thất bại');
      }
    } catch {
      alert('Lỗi kết nối khi cập nhật khách hàng!');
    } finally {
      setIsSubmittingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingCustomer) return;
    setIsDeleting(true);
    try {
      const res = await deleteCustomer(deletingCustomer.id);
      if (res.success) {
        setApiNotice({
          type: 'success',
          message: `Đã cập nhật trạng thái/ngừng hoạt động khách hàng #${deletingCustomer.id}`,
        });
        setDeletingCustomer(null);
        fetchCustomerList();
      } else {
        alert(res.message || 'Xóa thất bại');
      }
    } catch {
      alert('Lỗi kết nối khi xóa khách hàng!');
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredContracts = contracts.filter((c) => {
    const matchSearch =
      c.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.taxId.includes(searchTerm);
    if (activeTab === 'tat_ca') return matchSearch;
    return matchSearch && c.status === activeTab;
  });

  const handleOpenCreateContract = async () => {
    setContractCreateForm({
      ...INITIAL_CONTRACT_CREATE_FORM,
      customerId: customers[0] ? String(customers[0].id) : '',
    });
    setIsCreateContractOpen(true);

    try {
      const tplRes = await getContractTemplates();
      if (tplRes.success && Array.isArray(tplRes.data)) {
        setContractTemplates(tplRes.data);
        const firstVer = tplRes.data[0]?.versions?.[0];
        if (firstVer) {
          setContractCreateForm((prev) => ({
            ...prev,
            templateVersionId: prev.templateVersionId || String(firstVer.id),
          }));
        }
      }
    } catch {
      // Giữ danh sách mẫu rỗng nếu chưa tải được
    }
  };

  const handleCreateContractSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const customerIdNum = Number(contractCreateForm.customerId);
    const valueNum = Number(contractCreateForm.contractValue);
    if (!customerIdNum || !contractCreateForm.contractName.trim() || !valueNum || valueNum <= 0) {
      setApiNotice({
        type: 'error',
        message: 'Vui lòng chọn khách hàng, nhập tên hợp đồng (>= 5 ký tự) và giá trị hợp lệ.',
      });
      return;
    }

    setIsSubmittingCreateContract(true);
    try {
      const res = await createContract({
        customerId: customerIdNum,
        contractName: contractCreateForm.contractName.trim(),
        contractCode: contractCreateForm.contractCode.trim() || undefined,
        contractValue: valueNum,
        startDate: contractCreateForm.startDate || undefined,
        endDate: contractCreateForm.endDate || undefined,
        templateVersionId: contractCreateForm.templateVersionId
          ? Number(contractCreateForm.templateVersionId)
          : undefined,
        contractContent: contractCreateForm.contractContent.trim() || undefined,
      });

      if (res.success) {
        setApiNotice({
          type: 'success',
          message: `Đã tạo hợp đồng mới ${res.data?.contractCode || ''} thành công!`,
        });
        setIsCreateContractOpen(false);
        await fetchContractList();
      } else {
        setApiNotice({
          type: 'error',
          message: res.message || 'Không thể tạo hợp đồng mới',
        });
      }
    } catch {
      setApiNotice({ type: 'error', message: 'Lỗi kết nối khi tạo hợp đồng mới!' });
    } finally {
      setIsSubmittingCreateContract(false);
    }
  };

  const handleOpenEditContract = (contract: ContractItem) => {
    setSelectedContractForEdit(contract);
    setEditForm({
      customerName: contract.customerName,
      taxId: contract.taxId,
      representative: contract.representative,
      phone: contract.phone,
      email: contract.email,
      service: contract.service,
      contractName: contract.service,
      contractCode: contract.code,
      contractValue: String(contract.value || ''),
      startDate: contract.startDate || '',
      endDate: contract.endDate || '',
      contractContent: contract.contractContent || '',
    });
  };

  const handleSaveContractEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedContractForEdit) return;

    const numId = parseInt(selectedContractForEdit.id, 10);
    if (selectedContractForEdit.isFromApi && !isNaN(numId) && numId > 0) {
      setIsSubmittingEditContract(true);
      try {
        const res = await updateContract(numId, {
          contractName: editForm.contractName.trim() || editForm.service.trim(),
          contractCode: editForm.contractCode.trim() || undefined,
          contractValue: Number(editForm.contractValue) || undefined,
          startDate: editForm.startDate || undefined,
          endDate: editForm.endDate || undefined,
          contractContent: editForm.contractContent.trim() || undefined,
        });

        if (res.success) {
          setApiNotice({
            type: 'success',
            message: `Đã cập nhật hợp đồng ${editForm.contractCode || selectedContractForEdit.code} thành công!`,
          });
          setSelectedContractForEdit(null);
          await fetchContractList();
        } else {
          setApiNotice({
            type: 'error',
            message: res.message || 'Không thể cập nhật hợp đồng',
          });
        }
      } catch {
        setApiNotice({ type: 'error', message: 'Lỗi kết nối khi cập nhật hợp đồng!' });
      } finally {
        setIsSubmittingEditContract(false);
      }
      return;
    }

    setContracts((prev) =>
      prev.map((c) =>
        c.id === selectedContractForEdit.id
          ? {
              ...c,
              ...editForm,
              code: editForm.contractCode || c.code,
              service: editForm.contractName || editForm.service,
              value: Number(editForm.contractValue) || c.value,
            }
          : c
      )
    );
    setSelectedContractForEdit(null);
  };

  const handleSignConfirm = async () => {
    if (!selectedContractForSign) return;
    setIsSigningSandbox(true);
    try {
      const numId = parseInt(selectedContractForSign.id, 10);
      if (!isNaN(numId) && numId > 0) {
        const res = await signContractSandbox(numId);
        if (res.success) {
          setApiNotice({
            type: 'success',
            message: `Hợp đồng ${selectedContractForSign.code} đã ký số thành công bằng chứng thư số VNPT SmartCA Sandbox!`,
          });
        }
      }
      setContracts((prev) =>
        prev.map((c) =>
          c.id === selectedContractForSign.id
            ? {
                ...c,
                status: 'dang_thuc_hien',
                statusText: 'Đã ký số VNPT-CA thành công (Sandbox)',
              }
            : c
        )
      );
    } catch {
      setContracts((prev) =>
        prev.map((c) =>
          c.id === selectedContractForSign.id
            ? {
                ...c,
                status: 'dang_thuc_hien',
                statusText: 'Đã ký số VNPT-CA thành công (Sandbox)',
              }
            : c
        )
      );
    } finally {
      setIsSigningSandbox(false);
      setSelectedContractForSign(null);
    }
  };

  const handleOpenAcceptanceModal = (contract: ContractItem) => {
    setAcceptanceContract(contract);
    setAcceptanceForm({
      acceptanceCode: '',
      acceptanceDate: getTodayVnIso(),
      content: `Nghiệm thu hoàn thành dịch vụ: ${contract.service}`,
      result: AcceptanceResult.PASSED,
      issues: '',
      evidenceFile: null,
    });
  };

  const handleSubmitAcceptance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptanceContract) return;
    const contractId = Number(acceptanceContract.id);
    if (!contractId || Number.isNaN(contractId)) {
      setApiNotice({ type: 'error', message: 'Hợp đồng không hợp lệ để tạo nghiệm thu' });
      return;
    }

    setIsSubmittingAcceptance(true);
    try {
      const res = await createAcceptance({
        contractId,
        acceptanceCode: acceptanceForm.acceptanceCode.trim() || undefined,
        acceptanceDate: acceptanceForm.acceptanceDate || undefined,
        content: acceptanceForm.content.trim(),
        result: acceptanceForm.result,
        issues: acceptanceForm.issues.trim() || undefined,
      });

      if (res.success && res.data) {
        if (acceptanceForm.evidenceFile) {
          await uploadAcceptanceEvidence(res.data.id, acceptanceForm.evidenceFile);
        }
        setApiNotice({
          type: 'success',
          message: `Đã lập biên bản nghiệm thu cho hợp đồng ${acceptanceContract.code}!`,
        });
        setAcceptanceContract(null);
        fetchAcceptanceList();
      } else {
        setApiNotice({
          type: 'error',
          message: res.message || 'Không thể tạo biên bản nghiệm thu',
        });
      }
    } catch {
      setApiNotice({
        type: 'error',
        message: 'Lỗi kết nối máy chủ khi tạo biên bản nghiệm thu.',
      });
    } finally {
      setIsSubmittingAcceptance(false);
    }
  };

  const handleUploadEvidenceForRecord = async (acceptanceId: number, file: File) => {
    try {
      const res = await uploadAcceptanceEvidence(acceptanceId, file);
      if (res.success) {
        setApiNotice({
          type: 'success',
          message: `Đã đính kèm tệp minh chứng "${file.name}"!`,
        });
        fetchAcceptanceList();
      } else {
        setApiNotice({ type: 'error', message: res.message || 'Tải minh chứng thất bại' });
      }
    } catch {
      setApiNotice({ type: 'error', message: 'Lỗi kết nối khi tải tệp minh chứng!' });
    }
  };

  const handleCreateInvoiceFromAcceptance = async (acceptance: AcceptanceRecordItem) => {
    if (!window.confirm(`Xuất hóa đơn bán ra từ biên bản nghiệm thu ${acceptance.acceptanceCode}?`)) {
      return;
    }
    try {
      const res = await createSalesInvoiceFromAcceptance(acceptance.id, { taxRate: 10 });
      if (res.success) {
        setApiNotice({
          type: 'success',
          message: `Đã xuất hóa đơn bán ra ${res.data?.invoiceNumber || ''} từ nghiệm thu ${acceptance.acceptanceCode}!`,
        });
        fetchAcceptanceList();
      } else {
        setApiNotice({
          type: 'error',
          message: res.message || 'Không thể xuất hóa đơn từ biên bản nghiệm thu',
        });
      }
    } catch {
      setApiNotice({ type: 'error', message: 'Lỗi kết nối máy chủ khi xuất hóa đơn bán ra!' });
    }
  };

  return (
    <CustomersContent
      onNavigate={onNavigate}
      mainViewMode={mainViewMode}
      apiNotice={apiNotice}
      onDismissNotice={() => setApiNotice(null)}
      customers={customers}
      isLoadingCustomers={isLoadingCustomers}
      customerSearch={customerSearch}
      onChangeCustomerSearch={(v) => {
        setCustomerSearch(v);
        setCustomerPage(1);
      }}
      customerStatusFilter={customerStatusFilter}
      onChangeCustomerStatusFilter={(v) => {
        setCustomerStatusFilter(v);
        setCustomerPage(1);
      }}
      customerPage={customerPage}
      totalCustomers={totalCustomers}
      totalPages={totalPages}
      onChangeCustomerPage={setCustomerPage}
      onRefreshCustomers={fetchCustomerList}
      onOpenCreateCustomer={() => setIsCreateModalOpen(true)}
      onOpenEditCustomer={handleOpenEditCustomer}
      onOpenDeleteCustomer={setDeletingCustomer}
      onOpenCreateContract={handleOpenCreateContract}
      contracts={contracts}
      filteredContracts={filteredContracts}
      acceptances={acceptances}
      isLoadingAcceptances={isLoadingAcceptances}
      contractActiveTab={activeTab}
      onChangeContractTab={setActiveTab}
      contractSearchTerm={searchTerm}
      onChangeContractSearchTerm={setSearchTerm}
      onSelectContractForSign={setSelectedContractForSign}
      onOpenEditContract={handleOpenEditContract}
      onOpenAcceptanceModal={handleOpenAcceptanceModal}
      onUploadAcceptanceEvidence={handleUploadEvidenceForRecord}
      onCreateInvoiceFromAcceptance={handleCreateInvoiceFromAcceptance}
      modalProps={{
        isCreateOpen: isCreateModalOpen,
        createForm,
        onChangeCreateForm: setCreateForm,
        onCloseCreate: () => setIsCreateModalOpen(false),
        onSubmitCreate: handleCreateCustomerSubmit,
        isSubmittingCreate,
        editingCustomer,
        editCustomerForm,
        onChangeEditCustomerForm: setEditCustomerForm,
        onCloseEditCustomer: () => setEditingCustomer(null),
        onSubmitEditCustomer: handleUpdateCustomerSubmit,
        isSubmittingEdit,
        deletingCustomer,
        onCloseDelete: () => setDeletingCustomer(null),
        onConfirmDelete: handleConfirmDelete,
        isDeleting,
        signingContract: selectedContractForSign,
        onCloseSign: () => setSelectedContractForSign(null),
        onConfirmSign: handleSignConfirm,
        isSigningSandbox,
        onRequestEditFromSign: (contract) => {
          setSelectedContractForSign(null);
          handleOpenEditContract(contract);
        },
        editingContract: selectedContractForEdit,
        contractEditForm: editForm,
        onChangeContractEditForm: setEditForm,
        onCloseEditContract: () => setSelectedContractForEdit(null),
        onSubmitEditContract: handleSaveContractEdit,
        isSubmittingEditContract,
        isCreateContractOpen,
        contractCreateForm,
        contractTemplates,
        onChangeContractCreateForm: setContractCreateForm,
        onCloseCreateContract: () => setIsCreateContractOpen(false),
        onSubmitCreateContract: handleCreateContractSubmit,
        isSubmittingCreateContract,
        acceptanceContract,
        acceptanceForm,
        onChangeAcceptanceForm: setAcceptanceForm,
        onCloseAcceptance: () => setAcceptanceContract(null),
        onSubmitAcceptance: handleSubmitAcceptance,
        isSubmittingAcceptance,
      }}
    />
  );
};