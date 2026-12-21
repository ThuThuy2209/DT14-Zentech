// src/pages/contracts/ContractsPage.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  addContractSigner,
  createContract,
  createContractTemplate,
  deleteContract,
  getContractById,
  getContracts,
  getContractSigners,
  getContractSigningStatus,
  getContractTemplates,
  signContractSandbox,
  updateContract,
  type ContractItem,
  type ContractSignatureRequestItem,
  type ContractSigner,
  type ContractTemplateItem,
} from '../../services/contractService';
import { getCustomers, type CustomerItem } from '../../services/customerService';
import { getTodayVnIso } from '../../utils/dateVn';
import { confirmAction, notifyError, notifySuccess } from '../../utils/notify';
import { getActiveTenantInfo } from '../../utils/tenantContext';
import {
  buildSoftwareContractTemplateContent,
  SOFTWARE_CONTRACT_TEMPLATE_DESC,
  SOFTWARE_CONTRACT_TEMPLATE_NAME,
} from './softwareContractTemplate';
import type {
  ContractCreateFormState,
  ContractEditFormState,
  ContractSignerFormState,
  ContractsViewMode,
  ContractTemplateFormState,
} from './contracts.types';
import { ContractsContent } from '../../components/web/contracts/ContractsContent';

interface ContractsPageProps {
  onNavigate?: (tab: string) => void;
}

const createInitialContractForm = (): ContractCreateFormState => ({
  customerId: '',
  templateVersionId: '',
  contractName: '',
  contractCode: '',
  contractValue: '',
  startDate: getTodayVnIso(),
  endDate: '',
  contractContent: '',
});

const INITIAL_TEMPLATE_FORM: ContractTemplateFormState = {
  templateName: '',
  description: '',
  content: '',
};

const INITIAL_SIGNER_FORM: ContractSignerFormState = {
  signerName: '',
  signerEmail: '',
  signerRole: 'Đại diện Khách hàng',
  signingOrder: '1',
};

export const ContractsPage: React.FC<ContractsPageProps> = ({ onNavigate }) => {
  const [viewMode, setViewMode] = useState<ContractsViewMode>('contracts');

  // Lists
  const [contracts, setContracts] = useState<ContractItem[]>([]);
  const [totalContracts, setTotalContracts] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [isLoadingContracts, setIsLoadingContracts] = useState(false);

  const [templates, setTemplates] = useState<ContractTemplateItem[]>([]);
  const [isLoadingTemplates, setIsLoadingTemplates] = useState(false);
  const [customers, setCustomers] = useState<CustomerItem[]>([]);

  // Template modals
  const [isCreateTemplateOpen, setIsCreateTemplateOpen] = useState(false);
  const [reopenContractAfterTemplate, setReopenContractAfterTemplate] = useState(false);
  const [templateForm, setTemplateForm] =
    useState<ContractTemplateFormState>(INITIAL_TEMPLATE_FORM);
  const [isSubmittingTemplate, setIsSubmittingTemplate] = useState(false);
  const [previewTemplate, setPreviewTemplate] = useState<ContractTemplateItem | null>(null);

  // Create contract modal
  const [isCreateContractOpen, setIsCreateContractOpen] = useState(false);
  const [createForm, setCreateForm] = useState<ContractCreateFormState>(
    createInitialContractForm
  );
  const [isSubmittingCreate, setIsSubmittingCreate] = useState(false);

  // Edit contract modal
  const [editingContract, setEditingContract] = useState<ContractItem | null>(null);
  const [editForm, setEditForm] = useState<ContractEditFormState>({
    contractName: '',
    contractValue: '',
    startDate: '',
    endDate: '',
    contractContent: '',
  });
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);

  // Detail modal
  const [detailContract, setDetailContract] = useState<ContractItem | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [signingRequests, setSigningRequests] = useState<ContractSignatureRequestItem[]>([]);

  // Signers modal
  const [signersContract, setSignersContract] = useState<ContractItem | null>(null);
  const [signers, setSigners] = useState<ContractSigner[]>([]);
  const [isLoadingSigners, setIsLoadingSigners] = useState(false);
  const [signerForm, setSignerForm] = useState<ContractSignerFormState>(INITIAL_SIGNER_FORM);
  const [isSubmittingSigner, setIsSubmittingSigner] = useState(false);
  const [isSigningSandbox, setIsSigningSandbox] = useState(false);

  const fetchTemplates = useCallback(async () => {
    setIsLoadingTemplates(true);
    try {
      const res = await getContractTemplates();
      if (res.success && Array.isArray(res.data)) {
        setTemplates(res.data);
      } else {
        void notifyError(res.message || 'Không thể tải danh sách mẫu hợp đồng.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi tải mẫu hợp đồng.');
    } finally {
      setIsLoadingTemplates(false);
    }
  }, []);

  const fetchContracts = useCallback(async () => {
    setIsLoadingContracts(true);
    try {
      const res = await getContracts({
        page,
        limit: 10,
        search: search.trim() || undefined,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
      });
      if (res.success && res.data) {
        setContracts(res.data.items || []);
        setTotalContracts(res.data.total || 0);
        setTotalPages(Math.max(1, res.data.totalPages || 1));
      } else {
        void notifyError(res.message || 'Không thể tải danh sách hợp đồng.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi tải danh sách hợp đồng.');
    } finally {
      setIsLoadingContracts(false);
    }
  }, [page, search, statusFilter]);

  const fetchCustomers = useCallback(async () => {
    try {
      const res = await getCustomers({ status: 'ACTIVE', page: 1, limit: 100 });
      if (res.success && res.data) {
        setCustomers(res.data.items || []);
      }
    } catch {
      // ignore initial customer dropdown load failure until user submits
    }
  }, []);

  useEffect(() => {
    void fetchContracts();
  }, [fetchContracts]);

  useEffect(() => {
    void fetchTemplates();
    void fetchCustomers();
  }, [fetchTemplates, fetchCustomers]);

  const handleOpenCreateContract = (presetTemplateVersionId?: string) => {
    setCreateForm({
      ...createInitialContractForm(),
      templateVersionId:
        presetTemplateVersionId ??
        (templates[0]?.versions?.[0]?.id ? String(templates[0].versions[0].id) : ''),
    });
    setIsCreateContractOpen(true);
  };

  const handleLoadStandardSoftwareTemplate = () => {
    const tenant = getActiveTenantInfo();
    setTemplateForm({
      templateName: SOFTWARE_CONTRACT_TEMPLATE_NAME,
      description: SOFTWARE_CONTRACT_TEMPLATE_DESC,
      content: buildSoftwareContractTemplateContent(tenant),
    });
  };

  const handleSubmitCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (templateForm.templateName.trim().length < 5) {
      void notifyError('Tên mẫu hợp đồng phải có ít nhất 5 ký tự.');
      return;
    }
    if (templateForm.content.trim().length < 10) {
      void notifyError('Nội dung mẫu hợp đồng phải có ít nhất 10 ký tự.');
      return;
    }

    setIsSubmittingTemplate(true);
    try {
      const res = await createContractTemplate({
        templateName: templateForm.templateName.trim(),
        description: templateForm.description.trim() || undefined,
        content: templateForm.content.trim(),
      });
      if (res.success && res.data) {
        const newVersionId = res.data.versions?.[0]?.id;
        void notifySuccess('Đã tạo mẫu hợp đồng mới!');
        setIsCreateTemplateOpen(false);
        setTemplateForm(INITIAL_TEMPLATE_FORM);
        await fetchTemplates();
        if (reopenContractAfterTemplate) {
          setReopenContractAfterTemplate(false);
          setCreateForm((prev) => ({
            ...prev,
            templateVersionId: newVersionId ? String(newVersionId) : prev.templateVersionId,
          }));
          setIsCreateContractOpen(true);
        }
      } else {
        void notifyError(res.message || 'Không thể tạo mẫu hợp đồng.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi tạo mẫu hợp đồng.');
    } finally {
      setIsSubmittingTemplate(false);
    }
  };

  const handleSubmitCreateContract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.customerId) {
      void notifyError('Vui lòng chọn khách hàng.');
      return;
    }
    const contractValue = Number(createForm.contractValue);
    if (!contractValue || contractValue <= 0) {
      void notifyError('Giá trị hợp đồng phải lớn hơn 0.');
      return;
    }
    if (createForm.startDate && createForm.endDate && createForm.endDate < createForm.startDate) {
      void notifyError('Ngày kết thúc không được nhỏ hơn ngày bắt đầu.');
      return;
    }

    setIsSubmittingCreate(true);
    try {
      const res = await createContract({
        customerId: Number(createForm.customerId),
        templateVersionId: createForm.templateVersionId
          ? Number(createForm.templateVersionId)
          : undefined,
        contractName: createForm.contractName.trim(),
        contractCode: createForm.contractCode.trim() || undefined,
        contractValue,
        startDate: createForm.startDate || undefined,
        endDate: createForm.endDate || undefined,
        contractContent:
          !createForm.templateVersionId && createForm.contractContent.trim().length >= 10
            ? createForm.contractContent.trim()
            : undefined,
      });

      if (res.success && res.data) {
        const created = res.data;
        void notifySuccess(
          `Đã tạo bản nháp hợp đồng ${created.contractCode}. Vui lòng kiểm tra danh sách người ký.`
        );
        setIsCreateContractOpen(false);
        setPage(1);
        await fetchContracts();
        void handleOpenSigners(created);
      } else {
        void notifyError(res.message || 'Không thể tạo hợp đồng.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi tạo hợp đồng.');
    } finally {
      setIsSubmittingCreate(false);
    }
  };

  const handleOpenDetail = async (contract: ContractItem) => {
    setDetailContract(contract);
    setSigningRequests([]);
    setIsLoadingDetail(true);
    try {
      const [detailRes, signStatusRes] = await Promise.allSettled([
        getContractById(contract.id),
        getContractSigningStatus(contract.id),
      ]);
      if (
        detailRes.status === 'fulfilled' &&
        detailRes.value.success &&
        detailRes.value.data
      ) {
        setDetailContract(detailRes.value.data);
      }
      if (
        signStatusRes.status === 'fulfilled' &&
        signStatusRes.value.success &&
        Array.isArray(signStatusRes.value.data)
      ) {
        setSigningRequests(signStatusRes.value.data);
      }
    } catch {
      void notifyError('Không thể tải chi tiết hợp đồng.');
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleOpenEdit = async (contract: ContractItem) => {
    let target = contract;
    if (!target.contractContent) {
      try {
        const res = await getContractById(contract.id);
        if (res.success && res.data) target = res.data;
      } catch {
        // fallback to row data
      }
    }
    setEditingContract(target);
    setEditForm({
      contractName: target.contractName,
      contractValue: String(Number(target.contractValue) || ''),
      startDate: target.startDate ? target.startDate.slice(0, 10) : '',
      endDate: target.endDate ? target.endDate.slice(0, 10) : '',
      contractContent: target.contractContent || '',
    });
  };

  const handleSubmitEditContract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingContract) return;
    const contractValue = Number(editForm.contractValue);
    if (!contractValue || contractValue <= 0) {
      void notifyError('Giá trị hợp đồng phải lớn hơn 0.');
      return;
    }
    if (editForm.startDate && editForm.endDate && editForm.endDate < editForm.startDate) {
      void notifyError('Ngày kết thúc không được nhỏ hơn ngày bắt đầu.');
      return;
    }

    setIsSubmittingEdit(true);
    try {
      const res = await updateContract(editingContract.id, {
        contractName: editForm.contractName.trim(),
        contractValue,
        startDate: editForm.startDate || undefined,
        endDate: editForm.endDate || undefined,
        contractContent:
          editForm.contractContent.trim().length >= 10
            ? editForm.contractContent.trim()
            : undefined,
      });

      if (res.success) {
        void notifySuccess('Đã cập nhật nội dung hợp đồng!');
        setEditingContract(null);
        await fetchContracts();
        if (detailContract && detailContract.id === editingContract.id) {
          void handleOpenDetail(res.data || editingContract);
        }
      } else {
        void notifyError(res.message || 'Không thể cập nhật hợp đồng.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi cập nhật hợp đồng.');
    } finally {
      setIsSubmittingEdit(false);
    }
  };

  const handleDeleteContract = async (contract: ContractItem) => {
    const ok = await confirmAction({
      title: `Xóa hợp đồng ${contract.contractCode}?`,
      text: 'Chỉ nên xóa hợp đồng chưa ký và chưa phát sinh nghiệm thu / hóa đơn.',
      confirmText: 'Xác nhận xóa',
      isDanger: true,
    });
    if (!ok) return;

    try {
      const res = await deleteContract(contract.id);
      if (res.success) {
        void notifySuccess(res.message || 'Đã xóa hợp đồng!');
        await fetchContracts();
      } else {
        void notifyError(res.message || 'Không thể xóa hợp đồng.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi xóa hợp đồng.');
    }
  };

  const fetchSignersForContract = useCallback(async (contractId: number) => {
    setIsLoadingSigners(true);
    try {
      const res = await getContractSigners(contractId);
      if (res.success && Array.isArray(res.data)) {
        setSigners(res.data);
        setSignerForm((prev) => ({
          ...prev,
          signingOrder: String(res.data!.length + 1),
        }));
      } else {
        void notifyError(res.message || 'Không thể tải danh sách người ký.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi tải danh sách người ký.');
    } finally {
      setIsLoadingSigners(false);
    }
  }, []);

  const handleOpenSigners = async (contract: ContractItem) => {
    setSignersContract(contract);
    setSigners([]);
    setSignerForm(INITIAL_SIGNER_FORM);
    await fetchSignersForContract(contract.id);
  };

  const handleSubmitAddSigner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signersContract) return;
    setIsSubmittingSigner(true);
    try {
      const res = await addContractSigner(signersContract.id, {
        signerName: signerForm.signerName.trim(),
        signerEmail: signerForm.signerEmail.trim(),
        signerRole: signerForm.signerRole.trim() || 'Đại diện Khách hàng',
        signingOrder: Number(signerForm.signingOrder) || signers.length + 1,
      });
      if (res.success) {
        void notifySuccess('Đã thêm người ký vào hợp đồng!');
        setSignerForm({
          signerName: '',
          signerEmail: '',
          signerRole: 'Đại diện Khách hàng',
          signingOrder: String(signers.length + 2),
        });
        await fetchSignersForContract(signersContract.id);
        void fetchContracts();
      } else {
        void notifyError(res.message || 'Không thể thêm người ký.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi thêm người ký.');
    } finally {
      setIsSubmittingSigner(false);
    }
  };

  const handleSignSandbox = async () => {
    if (!signersContract) return;
    const ok = await confirmAction({
      title: `Ký số Sandbox hợp đồng ${signersContract.contractCode}?`,
      text: `Xác nhận gửi ký số thử nghiệm cho ${signers.length} người ký trong danh sách.`,
      confirmText: 'Ký số ngay',
    });
    if (!ok) return;

    setIsSigningSandbox(true);
    try {
      const res = await signContractSandbox(signersContract.id);
      if (res.success) {
        void notifySuccess(res.message || 'Ký số hợp đồng qua cổng Sandbox thành công!');
        setSignersContract((prev) => (prev ? { ...prev, status: 'SIGNED' } : null));
        await Promise.all([
          fetchSignersForContract(signersContract.id),
          fetchContracts(),
        ]);
      } else {
        void notifyError(res.message || 'Ký số Sandbox thất bại.');
      }
    } catch {
      void notifyError('Lỗi kết nối tới cổng ký số Sandbox.');
    } finally {
      setIsSigningSandbox(false);
    }
  };

  return (
    <ContractsContent
      viewMode={viewMode}
      onChangeViewMode={setViewMode}
      contracts={contracts}
      totalContracts={totalContracts}
      page={page}
      totalPages={totalPages}
      isLoadingContracts={isLoadingContracts}
      search={search}
      onChangeSearch={(v) => {
        setSearch(v);
        setPage(1);
      }}
      statusFilter={statusFilter}
      onChangeStatusFilter={(st) => {
        setStatusFilter(st);
        setPage(1);
      }}
      onChangePage={setPage}
      onRefresh={() => {
        if (viewMode === 'contracts') void fetchContracts();
        else void fetchTemplates();
      }}
      templates={templates}
      isLoadingTemplates={isLoadingTemplates}
      onOpenCreateTemplate={() => {
        setReopenContractAfterTemplate(false);
        setTemplateForm(INITIAL_TEMPLATE_FORM);
        setIsCreateTemplateOpen(true);
      }}
      onPreviewTemplate={setPreviewTemplate}
      onUseTemplate={(tpl) => {
        const verId = tpl.versions?.[0]?.id;
        setViewMode('contracts');
        handleOpenCreateContract(verId ? String(verId) : '');
      }}
      onOpenCreateContract={() => handleOpenCreateContract()}
      onOpenDetail={(c) => void handleOpenDetail(c)}
      onOpenSigners={(c) => void handleOpenSigners(c)}
      onOpenEdit={(c) => void handleOpenEdit(c)}
      onDeleteContract={(c) => void handleDeleteContract(c)}
      modalProps={{
        customers,
        templates,
        isCreateTemplateOpen,
        templateForm,
        isSubmittingTemplate,
        onChangeTemplateForm: setTemplateForm,
        onLoadStandardSoftwareTemplate: handleLoadStandardSoftwareTemplate,
        onCloseCreateTemplate: () => {
          setIsCreateTemplateOpen(false);
          if (reopenContractAfterTemplate) {
            setReopenContractAfterTemplate(false);
            setIsCreateContractOpen(true);
          }
        },
        onSubmitCreateTemplate: (e) => void handleSubmitCreateTemplate(e),
        previewTemplate,
        onClosePreviewTemplate: () => setPreviewTemplate(null),
        onUseTemplate: (tpl) => {
          const verId = tpl.versions?.[0]?.id;
          setViewMode('contracts');
          handleOpenCreateContract(verId ? String(verId) : '');
        },
        isCreateContractOpen,
        createForm,
        isSubmittingCreate,
        onChangeCreateForm: setCreateForm,
        onOpenCreateTemplateFromForm: () => {
          setIsCreateContractOpen(false);
          setReopenContractAfterTemplate(true);
          setTemplateForm(INITIAL_TEMPLATE_FORM);
          setIsCreateTemplateOpen(true);
        },
        onCloseCreateContract: () => setIsCreateContractOpen(false),
        onSubmitCreateContract: (e) => void handleSubmitCreateContract(e),
        editingContract,
        editForm,
        isSubmittingEdit,
        onChangeEditForm: setEditForm,
        onCloseEditContract: () => setEditingContract(null),
        onSubmitEditContract: (e) => void handleSubmitEditContract(e),
        detailContract,
        isLoadingDetail,
        signingRequests,
        onCloseDetail: () => setDetailContract(null),
        onOpenEditFromDetail: (c) => {
          setDetailContract(null);
          void handleOpenEdit(c);
        },
        onOpenSignersFromDetail: (c) => {
          setDetailContract(null);
          void handleOpenSigners(c);
        },
        onGoToAcceptances: onNavigate ? () => onNavigate('acceptances') : undefined,
        signersContract,
        signers,
        isLoadingSigners,
        signerForm,
        isSubmittingSigner,
        isSigningSandbox,
        onChangeSignerForm: setSignerForm,
        onCloseSigners: () => setSignersContract(null),
        onRefreshSigners: () => {
          if (signersContract) void fetchSignersForContract(signersContract.id);
        },
        onSubmitAddSigner: (e) => void handleSubmitAddSigner(e),
        onSignSandbox: () => void handleSignSandbox(),
      }}
    />
  );
};
