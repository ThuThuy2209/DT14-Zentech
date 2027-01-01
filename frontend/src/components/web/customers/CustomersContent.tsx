// src/components/web/customers/CustomersContent.tsx
import React from 'react';
import { Plus } from 'lucide-react';
import type { CreateCustomerPayload, CustomerItem } from '../../../services/customerService';
import type { CustomerStatusFilter } from '../../../pages/customers/customers.types';
import { Button, PageShell, type PageFilterOption } from '../../common';
import { CustomersListTab } from './CustomersListTab';
import { CustomerModals } from './CustomerModals';

const CUSTOMER_FILTER_OPTIONS: PageFilterOption[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'ACTIVE', label: 'Hoạt động' },
  { key: 'INACTIVE', label: 'Ngừng' },
];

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
  activeCustomersCount: number;
  inactiveCustomersCount: number;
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
  activeCustomersCount,
  inactiveCustomersCount,
  onChangeCustomerPage,
  onOpenCreateCustomer,
  onOpenEditCustomer,
  onOpenDeleteCustomer,
  modalProps,
}) => (
  <>
    <PageShell
      groupLabel="KINH DOANH"
      title="Khách hàng"
      primaryAction={
        <Button variant="primary" onClick={onOpenCreateCustomer}>
          <Plus className="w-4 h-4" />
          <span>Thêm khách hàng</span>
        </Button>
      }
      kpis={[
        {
          label: 'Tổng khách hàng',
          value: `${totalCustomers} doanh nghiệp`,
          accent: 'blue',
        },
        {
          label: 'Đang hợp tác',
          value: `${activeCustomersCount} hoạt động`,
          accent: 'green',
        },
        {
          label: 'Ngừng hoạt động',
          value: `${inactiveCustomersCount} đối tác`,
          accent: 'amber',
        },
      ]}
      isLoadingKpis={isLoadingCustomers && customers.length === 0}
      searchValue={customerSearch}
      onSearchChange={onChangeCustomerSearch}
      searchPlaceholder="Tìm theo tên, MST, SĐT, Email..."
      filters={CUSTOMER_FILTER_OPTIONS}
      activeFilter={customerStatusFilter}
      onFilterChange={(key) => onChangeCustomerStatusFilter(key as CustomerStatusFilter)}
    >
      <CustomersListTab
        customers={customers}
        isLoading={isLoadingCustomers}
        page={customerPage}
        totalCustomers={totalCustomers}
        totalPages={totalPages}
        onChangePage={onChangeCustomerPage}
        onOpenEdit={onOpenEditCustomer}
        onOpenDelete={onOpenDeleteCustomer}
      />
    </PageShell>

    <CustomerModals {...modalProps} />
  </>
);
