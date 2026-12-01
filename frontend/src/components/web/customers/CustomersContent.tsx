// src/components/web/customers/CustomersContent.tsx
import React from 'react';
import {
  Users,
  FileText,
  Clock,
  CheckCircle2,
  Plus,
  ShieldCheck,
  FileSignature,
  X,
  TrendingUp,
  Layers,
  Building2,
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
import { CustomersListTab } from './CustomersListTab';
import { ContractsTab } from './ContractsTab';
import { CustomerModals } from './CustomerModals';
import './CustomersContent.css';

interface CustomersContentProps {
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
          <h1 className="text-2xl font-bold text-slate-900">
            Quản lý Khách hàng &amp; Hợp đồng kinh tế
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Kết nối API PostgreSQL NestJS • Theo dõi vòng đời khách hàng, hợp đồng và ký số VNPT-CA Sandbox
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => onChangeMainViewMode(mainViewMode === 'customers' ? 'contracts' : 'customers')}
            className={`flex items-center gap-2 px-3.5 py-2 border rounded-lg text-xs font-semibold shadow-sm transition-all ${
              mainViewMode === 'customers'
                ? 'bg-blue-50 border-blue-200 text-blue-700'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Users className="w-4 h-4 text-blue-600" />
            <span>{mainViewMode === 'customers' ? 'Đang xem: DS Khách hàng' : 'Xem DS Khách hàng'}</span>
          </button>

          <button
            onClick={onOpenCreateCustomer}
            className="flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4 text-blue-600" />
            <span>Thêm khách hàng mới</span>
          </button>

          <button
            onClick={() => onChangeMainViewMode('contracts')}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-sm shadow-blue-500/20 transition-all"
          >
            <FileText className="w-4 h-4" />
            <span>Hợp đồng &amp; Ký số</span>
          </button>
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

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div
          onClick={() => onChangeMainViewMode('customers')}
          className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm flex items-center justify-between cursor-pointer hover:border-blue-300 transition-colors"
        >
          <div>
            <div className="flex items-center gap-1.5">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Tổng khách hàng</p>
              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-700">API</span>
            </div>
            <div className="flex items-baseline gap-1 mt-1.5">
              <span className="text-2xl font-extrabold text-slate-900">{totalCustomers || 24}</span>
              <span className="text-xs font-medium text-slate-500">Doanh nghiệp</span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Hợp đồng chờ duyệt</p>
            <div className="flex items-baseline gap-1 mt-1.5">
              <span className="text-2xl font-extrabold text-amber-600">3</span>
              <span className="text-xs font-semibold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded">Cần xử lý</span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Đang thực hiện</p>
            <div className="flex items-baseline gap-1 mt-1.5">
              <span className="text-2xl font-extrabold text-slate-900">5</span>
              <span className="text-xs font-medium text-slate-500">Hợp đồng</span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Đã ký số Sandbox</p>
            <div className="flex items-baseline gap-1 mt-1.5">
              <span className="text-2xl font-extrabold text-emerald-600">12</span>
              <span className="text-xs font-medium text-slate-500">Hợp đồng</span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Tổng giá trị HĐ</p>
            <div className="flex items-baseline gap-1 mt-1.5">
              <span className="text-xl font-extrabold text-blue-600">350.000.000</span>
              <span className="text-xs font-bold text-blue-600">đ</span>
            </div>
            <p className="text-[10px] text-slate-400 mt-0.5">Lũy kế 2026</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => onChangeMainViewMode('customers')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
            mainViewMode === 'customers' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Danh sách Khách hàng (API Backend)</span>
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
              mainViewMode === 'customers' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
            }`}
          >
            {totalCustomers}
          </span>
        </button>

        <button
          onClick={() => onChangeMainViewMode('contracts')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
            mainViewMode === 'contracts' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <FileSignature className="w-4 h-4" />
          <span>Hợp đồng &amp; Ký số VNPT SmartCA</span>
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
              mainViewMode === 'contracts' ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
            }`}
          >
            3 chờ ký
          </span>
        </button>
      </div>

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
