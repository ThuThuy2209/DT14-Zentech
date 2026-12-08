// src/components/web/customers/CustomersContent.tsx
import React from 'react';
import {
  CheckCircle2,
  Plus,
  X,
  AlertCircle,
} from 'lucide-react';
import type { CreateCustomerPayload, CustomerItem } from '../../../services/customerService';
import type {
  ContractEditForm,
  ContractItem,
  CustomerApiNotice,
  CustomerStatusFilter,
  CustomersMainMode,
} from '../../../pages/customers/customers.types';
import { formatVND } from '../../../utils/format';
import { CustomersListTab } from './CustomersListTab';
import { ContractsTab } from './ContractsTab';
import { CustomerModals } from './CustomerModals';
import './CustomersContent.css';

interface CustomersContentProps {
  onNavigate?: (tab: string) => void;
  mainViewMode: CustomersMainMode;
  onChangeMainViewMode: (mode: CustomersMainMode) => void;
  apiNotice: CustomerApiNotice | null;
  onDismissNotice: () => void;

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

  contracts: ContractItem[];
  filteredContracts: ContractItem[];
  contractActiveTab: string;
  onChangeContractTab: (tab: string) => void;
  contractSearchTerm: string;
  onChangeContractSearchTerm: (v: string) => void;
  onSelectContractForSign: (c: ContractItem) => void;
  onOpenEditContract: (c: ContractItem) => void;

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
  };
}

export const CustomersContent: React.FC<CustomersContentProps> = ({
  onNavigate,
  mainViewMode,
  onChangeMainViewMode,
  apiNotice,
  onDismissNotice,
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
  contracts,
  filteredContracts,
  contractActiveTab,
  onChangeContractTab,
  contractSearchTerm,
  onChangeContractSearchTerm,
  onSelectContractForSign,
  onOpenEditContract,
  modalProps,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-slate-400 mb-1">
            KINH DOANH /{' '}
            <span className="text-slate-700">
              {mainViewMode === 'customers' ? 'Khách hàng' : 'Hợp đồng & Nghiệm thu'}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            {mainViewMode === 'customers' ? 'Khách hàng' : 'Hợp đồng & Nghiệm thu'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {mainViewMode === 'customers'
              ? 'Danh bạ đối tác, MST & trạng thái hợp tác'
              : 'Hợp đồng kinh tế, ký số Sandbox & biên bản nghiệm thu'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-sm transition-colors cursor-pointer"
            >
              ← Về Tổng quan
            </button>
          )}

          {mainViewMode === 'customers' ? (
            <button
              type="button"
              onClick={onOpenCreateCustomer}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-sm shadow-blue-500/20 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm khách hàng</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onChangeMainViewMode('contracts')}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-sm shadow-blue-500/20 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tạo hợp đồng từ mẫu</span>
            </button>
          )}
        </div>
      </div>

      {apiNotice && (
        <div
          className={`p-3.5 rounded-lg text-xs flex items-center justify-between shadow-sm animate-in fade-in duration-200 ${
            apiNotice.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {apiNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600" />
            )}
            <span className="font-semibold">{apiNotice.message}</span>
          </div>
          <button onClick={onDismissNotice} className="text-slate-400 hover:text-slate-600 p-0.5 rounded">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {mainViewMode === 'customers' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white p-4 rounded-lg border border-slate-200 border-t-[3px] border-t-blue-600 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Tổng khách hàng</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1.5">
              {totalCustomers || customers.length} doanh nghiệp
            </p>
          </div>
          <div className="bg-white p-4 rounded-lg border border-slate-200 border-t-[3px] border-t-emerald-600 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Đang hợp tác</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1.5">
              {customers.filter((c) => c.status === 'ACTIVE').length} hoạt động
            </p>
          </div>
          <div className="bg-white p-4 rounded-lg border border-slate-200 border-t-[3px] border-t-amber-600 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Ngừng hoạt động</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1.5">
              {customers.filter((c) => c.status !== 'ACTIVE').length} đối tác
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white p-4 rounded-lg border border-slate-200 border-t-[3px] border-t-blue-600 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Tổng giá trị hợp đồng</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1.5">
              {formatVND(contracts.reduce((s, c) => s + c.value, 0))}
            </p>
          </div>
          <div className="bg-white p-4 rounded-lg border border-slate-200 border-t-[3px] border-t-amber-600 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Chờ ký số Sandbox</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1.5">
              {contracts.filter((c) => c.status === 'cho_duyet').length} hợp đồng
            </p>
          </div>
          <div className="bg-white p-4 rounded-lg border border-slate-200 border-t-[3px] border-t-emerald-600 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Đã ký &amp; nghiệm thu</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1.5">
              {contracts.filter((c) => c.status === 'hoan_tat').length} hợp đồng
            </p>
          </div>
        </div>
      )}

      {mainViewMode === 'customers' && (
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
          onOpenCreate={onOpenCreateCustomer}
          onOpenEdit={onOpenEditCustomer}
          onOpenDelete={onOpenDeleteCustomer}
        />
      )}

      {mainViewMode === 'contracts' && (
        <ContractsTab
          contracts={contracts}
          filteredContracts={filteredContracts}
          activeTab={contractActiveTab}
          onChangeTab={onChangeContractTab}
          searchTerm={contractSearchTerm}
          onChangeSearchTerm={onChangeContractSearchTerm}
          onSelectForSign={onSelectContractForSign}
          onOpenEdit={onOpenEditContract}
        />
      )}

      <CustomerModals {...modalProps} />
    </div>
  );
};
