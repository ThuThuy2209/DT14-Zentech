// src/components/web/customers/CustomersContent.tsx
import React from 'react';
import { Plus } from 'lucide-react';
import type { CreateCustomerPayload, CustomerItem } from '../../../services/customerService';
import type { CustomerStatusFilter } from '../../../pages/customers/customers.types';
import { Skeleton } from '../../common';
import { CustomersListTab } from './CustomersListTab';
import { CustomerModals } from './CustomerModals';
import './CustomersContent.css';

interface CustomersContentProps {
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
  };
}

export const CustomersContent: React.FC<CustomersContentProps> = ({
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
  modalProps,
}) => (
  <div className="cust-page">
    <div className="cust-header">
      <div>
        <div className="cust-breadcrumb">
          KINH DOANH / <span className="cust-breadcrumb-current">Khách hàng</span>
        </div>
        <h1 className="cust-title">Khách hàng</h1>
      </div>

      <div className="cust-header-actions">
        <button type="button" onClick={onOpenCreateCustomer} className="cust-btn cust-btn--primary">
          <Plus className="w-4 h-4" />
          <span>Thêm khách hàng</span>
        </button>
      </div>
    </div>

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

    <CustomerModals {...modalProps} />
  </div>
);
