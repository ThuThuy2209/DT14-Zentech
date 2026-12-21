// src/components/web/customers/CustomersContent.tsx
import React from 'react';
import { ClipboardCheck, Plus } from 'lucide-react';
import { AcceptanceResult } from '../../../constants/status.constant';
import type { CreateCustomerPayload, CustomerItem } from '../../../services/customerService';
import type { ContractTemplateItem } from '../../../services/contractService';
import type { AcceptanceRecordItem } from '../../../services/quoteService';
import type {
  AcceptanceFormState,
  ContractCreateForm,
  ContractEditForm,
  ContractItem,
  CustomerStatusFilter,
  CustomersMainMode,
} from '../../../pages/customers/customers.types';
import { formatVND } from '../../../utils/format';
import { Skeleton } from '../../common';
import { CustomersListTab } from './CustomersListTab';
import { ContractsTab } from './ContractsTab';
import { CustomerModals } from './CustomerModals';
import './CustomersContent.css';

interface CustomersContentProps {
  mainViewMode: CustomersMainMode;

  customers: CustomerItem[];
  isLoadingCustomers: boolean;
  customerSearch: string;
  onChangeCustomerSearch: (v: string) => void;
  customerStatusFilter: CustomerStatusFilter;
  onChangeCustomerStatusFilter: (v: CustomerStatusFilter) => void;
  customerPage: number;
  totalCustomers: number;
  totalPages: number;
  onChangeCustomerPage: (p: number) => void;
  onRefreshCustomers: () => void;
  onOpenCreateCustomer: () => void;
  onOpenEditCustomer: (c: CustomerItem) => void;
  onOpenDeleteCustomer: (c: CustomerItem) => void;
  onOpenCreateContract: () => void;
  onOpenCreateAcceptance: () => void;

  contracts: ContractItem[];
  isLoadingContracts: boolean;
  filteredContracts: ContractItem[];
  acceptances: AcceptanceRecordItem[];
  isLoadingAcceptances: boolean;
  contractActiveTab: string;
  onChangeContractTab: (tab: string) => void;
  contractSearchTerm: string;
  onChangeContractSearchTerm: (v: string) => void;
  onSelectContractForSign: (c: ContractItem) => void;
  onOpenEditContract: (c: ContractItem) => void;
  onOpenAcceptanceModal: (c: ContractItem) => void;
  onUploadAcceptanceEvidence: (acceptanceId: number, file: File) => void;
  onCreateInvoiceFromAcceptance: (acceptance: AcceptanceRecordItem) => void;

  modalProps: {
    isCreateOpen: boolean;
    createForm: CreateCustomerPayload;
    onChangeCreateForm: (form: CreateCustomerPayload) => void;
    onCloseCreate: () => void;
    onSubmitCreate: (e: React.FormEvent) => void;
    isSubmittingCreate: boolean;
    editingCustomer: CustomerItem | null;
    editCustomerForm: CreateCustomerPayload;
    onChangeEditCustomerForm: (form: CreateCustomerPayload) => void;
    onCloseEditCustomer: () => void;
    onSubmitEditCustomer: (e: React.FormEvent) => void;
    isSubmittingEdit: boolean;
    deletingCustomer: CustomerItem | null;
    onCloseDelete: () => void;
    onConfirmDelete: () => void;
    isDeleting: boolean;
    signingContract: ContractItem | null;
    onCloseSign: () => void;
    onConfirmSign: () => void;
    isSigningSandbox: boolean;
    onRequestEditFromSign: (c: ContractItem) => void;
    editingContract: ContractItem | null;
    contractEditForm: ContractEditForm;
    onChangeContractEditForm: (form: ContractEditForm) => void;
    onCloseEditContract: () => void;
    onSubmitEditContract: (e: React.FormEvent) => void;
    isSubmittingEditContract: boolean;
    isCreateContractOpen: boolean;
    contractCreateForm: ContractCreateForm;
    contractTemplates: ContractTemplateItem[];
    onChangeContractCreateForm: (form: ContractCreateForm) => void;
    onCloseCreateContract: () => void;
    onSubmitCreateContract: (e: React.FormEvent) => void;
    isSubmittingCreateContract: boolean;
    acceptanceContract: ContractItem | null;
    acceptanceForm: AcceptanceFormState;
    onChangeAcceptanceForm: (form: AcceptanceFormState) => void;
    onCloseAcceptance: () => void;
    onSubmitAcceptance: (e: React.FormEvent) => void;
    isSubmittingAcceptance: boolean;
  };
}

export const CustomersContent: React.FC<CustomersContentProps> = ({
  mainViewMode,
  customers,
  isLoadingCustomers,
  customerSearch,
  onChangeCustomerSearch,
  customerStatusFilter,
  onChangeCustomerStatusFilter,
  customerPage,
  totalCustomers,
  totalPages,
  onChangeCustomerPage,
  onRefreshCustomers,
  onOpenCreateCustomer,
  onOpenEditCustomer,
  onOpenDeleteCustomer,
  onOpenCreateContract,
  onOpenCreateAcceptance,
  contracts,
  isLoadingContracts,
  filteredContracts,
  acceptances,
  isLoadingAcceptances,
  contractActiveTab,
  onChangeContractTab,
  contractSearchTerm,
  onChangeContractSearchTerm,
  onSelectContractForSign,
  onOpenEditContract,
  onOpenAcceptanceModal,
  onUploadAcceptanceEvidence,
  onCreateInvoiceFromAcceptance,
  modalProps,
}) => {
  const isCustomersMode = mainViewMode === 'customers';
  const isAcceptancesMode = mainViewMode === 'acceptances';
  const modeTitle = isCustomersMode
    ? 'Khách hàng'
    : isAcceptancesMode
      ? 'Nghiệm thu'
      : 'Hợp đồng';
  const passedAcceptancesCount = acceptances.filter(
    (a) => a.result === AcceptanceResult.PASSED
  ).length;
  const invoicedAcceptancesCount = acceptances.filter(
    (a) => (a.salesInvoices?.length ?? 0) > 0
  ).length;

  return (
    <div className="cust-page">
      <div className="cust-header">
        <div>
          <div className="cust-breadcrumb">
            KINH DOANH / <span className="cust-breadcrumb-current">{modeTitle}</span>
          </div>
          <h1 className="cust-title">{modeTitle}</h1>
        </div>

        <div className="cust-header-actions">
          {isCustomersMode ? (
            <button type="button" onClick={onOpenCreateCustomer} className="cust-btn cust-btn--primary">
              <Plus className="w-4 h-4" />
              <span>Thêm khách hàng</span>
            </button>
          ) : isAcceptancesMode ? (
            <button
              type="button"
              onClick={onOpenCreateAcceptance}
              className="cust-btn cust-btn--primary"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>Lập biên bản nghiệm thu</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenCreateContract}
              className="cust-btn cust-btn--primary"
            >
              <Plus className="w-4 h-4" />
              <span>Tạo hợp đồng từ mẫu</span>
            </button>
          )}
        </div>
      </div>

      {isCustomersMode ? (
        <div className="cust-kpi-grid">
          <div className="cust-kpi-card cust-kpi-card--blue">
            <p className="cust-kpi-label">Tổng khách hàng</p>
            <p className="cust-kpi-value">
              {isLoadingCustomers && customers.length === 0 ? (
                <Skeleton width="60%" height={24} />
              ) : (
                `${totalCustomers || customers.length} doanh nghiệp`
              )}
            </p>
          </div>
          <div className="cust-kpi-card cust-kpi-card--emerald">
            <p className="cust-kpi-label">Đang hợp tác</p>
            <p className="cust-kpi-value">
              {isLoadingCustomers && customers.length === 0 ? (
                <Skeleton width="60%" height={24} />
              ) : (
                `${customers.filter((c) => c.status === 'ACTIVE').length} hoạt động`
              )}
            </p>
          </div>
          <div className="cust-kpi-card cust-kpi-card--amber">
            <p className="cust-kpi-label">Ngừng hoạt động</p>
            <p className="cust-kpi-value">
              {isLoadingCustomers && customers.length === 0 ? (
                <Skeleton width="60%" height={24} />
              ) : (
                `${customers.filter((c) => c.status !== 'ACTIVE').length} đối tác`
              )}
            </p>
          </div>
        </div>
      ) : isAcceptancesMode ? (
        <div className="cust-kpi-grid">
          <div className="cust-kpi-card cust-kpi-card--blue">
            <p className="cust-kpi-label">Tổng biên bản nghiệm thu</p>
            <p className="cust-kpi-value">
              {isLoadingAcceptances && acceptances.length === 0 ? (
                <Skeleton width="55%" height={24} />
              ) : (
                `${acceptances.length} biên bản`
              )}
            </p>
          </div>
          <div className="cust-kpi-card cust-kpi-card--emerald">
            <p className="cust-kpi-label">Đã đạt (PASSED)</p>
            <p className="cust-kpi-value">
              {isLoadingAcceptances && acceptances.length === 0 ? (
                <Skeleton width="55%" height={24} />
              ) : (
                `${passedAcceptancesCount} biên bản`
              )}
            </p>
          </div>
          <div className="cust-kpi-card cust-kpi-card--amber">
            <p className="cust-kpi-label">Đã xuất hóa đơn</p>
            <p className="cust-kpi-value">
              {isLoadingAcceptances && acceptances.length === 0 ? (
                <Skeleton width="55%" height={24} />
              ) : (
                `${invoicedAcceptancesCount} biên bản`
              )}
            </p>
          </div>
        </div>
      ) : (
        <div className="cust-kpi-grid">
          <div className="cust-kpi-card cust-kpi-card--blue">
            <p className="cust-kpi-label">Tổng giá trị hợp đồng</p>
            <p className="cust-kpi-value">
              {isLoadingContracts && contracts.length === 0 ? (
                <Skeleton width="64%" height={24} />
              ) : (
                formatVND(contracts.reduce((s, c) => s + c.value, 0))
              )}
            </p>
          </div>
          <div className="cust-kpi-card cust-kpi-card--amber">
            <p className="cust-kpi-label">Chờ ký số Sandbox</p>
            <p className="cust-kpi-value">
              {isLoadingContracts && contracts.length === 0 ? (
                <Skeleton width="55%" height={24} />
              ) : (
                `${contracts.filter((c) => c.status === 'cho_duyet').length} hợp đồng`
              )}
            </p>
          </div>
          <div className="cust-kpi-card cust-kpi-card--emerald">
            <p className="cust-kpi-label">Đã ký &amp; nghiệm thu</p>
            <p className="cust-kpi-value">
              {isLoadingContracts && contracts.length === 0 ? (
                <Skeleton width="55%" height={24} />
              ) : (
                `${contracts.filter((c) => c.status === 'hoan_tat').length} hợp đồng`
              )}
            </p>
          </div>
        </div>
      )}

      {isCustomersMode ? (
        <CustomersListTab
          customers={customers}
          isLoading={isLoadingCustomers}
          search={customerSearch}
          onChangeSearch={onChangeCustomerSearch}
          statusFilter={customerStatusFilter}
          onChangeStatusFilter={onChangeCustomerStatusFilter}
          page={customerPage}
          totalCustomers={totalCustomers}
          totalPages={totalPages}
          onChangePage={onChangeCustomerPage}
          onRefresh={onRefreshCustomers}
          onOpenEdit={onOpenEditCustomer}
          onOpenDelete={onOpenDeleteCustomer}
        />
      ) : (
        <ContractsTab
          section={isAcceptancesMode ? 'acceptances' : 'contracts'}
          contracts={contracts}
          isLoadingContracts={isLoadingContracts}
          filteredContracts={filteredContracts}
          acceptances={acceptances}
          isLoadingAcceptances={isLoadingAcceptances}
          activeTab={contractActiveTab}
          onChangeTab={onChangeContractTab}
          searchTerm={contractSearchTerm}
          onChangeSearchTerm={onChangeContractSearchTerm}
          onSelectForSign={onSelectContractForSign}
          onOpenEdit={onOpenEditContract}
          onOpenAcceptanceModal={onOpenAcceptanceModal}
          onUploadAcceptanceEvidence={onUploadAcceptanceEvidence}
          onCreateInvoiceFromAcceptance={onCreateInvoiceFromAcceptance}
        />
      )}

      <CustomerModals customers={customers} {...modalProps} />
    </div>
  );
};
