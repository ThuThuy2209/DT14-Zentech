// src/pages/customers/CustomersPage.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  createCustomer,
  deleteCustomer,
  getCustomers,
  updateCustomer,
  type CreateCustomerPayload,
  type CustomerItem,
} from '../../services/customerService';
import { notifyError, notifySuccess } from '../../utils/notify';
import type { CustomerStatusFilter } from './customers.types';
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

export const CustomersPage: React.FC = () => {
  const [allCustomers, setAllCustomers] = useState<CustomerItem[]>([]);
  const [isLoadingCustomers, setIsLoadingCustomers] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerStatusFilter, setCustomerStatusFilter] =
    useState<CustomerStatusFilter>('ALL');
  const [customerPage, setCustomerPage] = useState(1);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createForm, setCreateForm] = useState<CreateCustomerPayload>(INITIAL_CUSTOMER_FORM);
  const [isSubmittingCreate, setIsSubmittingCreate] = useState(false);

  const [editingCustomer, setEditingCustomer] = useState<CustomerItem | null>(null);
  const [editCustomerForm, setEditCustomerForm] =
    useState<CreateCustomerPayload>(INITIAL_CUSTOMER_FORM);
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);

  const [deletingCustomer, setDeletingCustomer] = useState<CustomerItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchCustomerList = useCallback(async () => {
    setIsLoadingCustomers(true);
    try {
      const baseParams = {
        search: customerSearch.trim() || undefined,
        status: customerStatusFilter === 'ALL' ? undefined : customerStatusFilter,
        limit: 100,
      };
      const firstRes = await getCustomers({ ...baseParams, page: 1 });

      if (firstRes.success && firstRes.data) {
        let collected = [...(firstRes.data.items || [])];
        const fetchedTotalPages = firstRes.data.totalPages || 1;
        if (fetchedTotalPages > 1) {
          const rest = await Promise.all(
            Array.from({ length: fetchedTotalPages - 1 }, (_, idx) =>
              getCustomers({ ...baseParams, page: idx + 2 })
            )
          );
          rest.forEach((r) => {
            if (r.success && r.data?.items) {
              collected = collected.concat(r.data.items);
            }
          });
        }
        // Sắp xếp từ cũ đến mới (ID tăng dần: thêm trước ở trên, thêm sau ở dưới)
        collected.sort((a, b) => a.id - b.id);
        setAllCustomers(collected);
      } else {
        void notifyError(firstRes.message || 'Không thể tải danh sách khách hàng từ máy chủ.');
      }
    } catch {
      void notifyError('Không thể kết nối tới máy chủ. Vui lòng thử lại sau.');
    } finally {
      setIsLoadingCustomers(false);
    }
  }, [customerSearch, customerStatusFilter]);

  const PAGE_SIZE = 10;
  const totalCustomers = allCustomers.length;
  const totalPages = Math.max(1, Math.ceil(totalCustomers / PAGE_SIZE));
  const safePage = Math.min(customerPage, totalPages);
  const customers = allCustomers.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const activeCustomersCount = allCustomers.filter((c) => c.status === 'ACTIVE').length;
  const inactiveCustomersCount = totalCustomers - activeCustomersCount;

  useEffect(() => {
    void fetchCustomerList();
  }, [fetchCustomerList]);

  const handleCreateCustomerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.customerName.trim()) {
      void notifyError('Vui lòng nhập tên khách hàng.');
      return;
    }

    setIsSubmittingCreate(true);
    try {
      const res = await createCustomer({
        ...createForm,
        customerName: createForm.customerName.trim(),
        taxCode: createForm.taxCode?.trim() || undefined,
        contactPerson: createForm.contactPerson?.trim() || undefined,
        phone: createForm.phone?.trim() || undefined,
        email: createForm.email?.trim() || undefined,
        address: createForm.address?.trim() || undefined,
      });

      if (res.success) {
        setIsCreateModalOpen(false);
        setCreateForm(INITIAL_CUSTOMER_FORM);
        void notifySuccess(res.message || 'Thêm mới khách hàng thành công!');
        await fetchCustomerList();
      } else {
        void notifyError(res.message || 'Thêm mới khách hàng thất bại.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi thêm khách hàng!');
    } finally {
      setIsSubmittingCreate(false);
    }
  };

  const handleOpenEditCustomer = (c: CustomerItem) => {
    setEditingCustomer(c);
    setEditCustomerForm({
      customerName: c.customerName || '',
      taxCode: c.taxCode || '',
      contactPerson: c.contactPerson || '',
      phone: c.phone || '',
      email: c.email || '',
      address: c.address || '',
      status: c.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
    });
  };

  const handleUpdateCustomerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCustomer) return;

    setIsSubmittingEdit(true);
    try {
      const res = await updateCustomer(editingCustomer.id, {
        ...editCustomerForm,
        customerName: editCustomerForm.customerName.trim(),
        taxCode: editCustomerForm.taxCode?.trim() || undefined,
        contactPerson: editCustomerForm.contactPerson?.trim() || undefined,
        phone: editCustomerForm.phone?.trim() || undefined,
        email: editCustomerForm.email?.trim() || undefined,
        address: editCustomerForm.address?.trim() || undefined,
      });

      if (res.success) {
        setEditingCustomer(null);
        void notifySuccess(res.message || 'Cập nhật thông tin khách hàng thành công!');
        await fetchCustomerList();
      } else {
        void notifyError(res.message || 'Cập nhật khách hàng thất bại.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi cập nhật khách hàng!');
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
        setDeletingCustomer(null);
        void notifySuccess(res.message || 'Đã ngừng hoạt động khách hàng!');
        await fetchCustomerList();
      } else {
        void notifyError(res.message || 'Xóa khách hàng thất bại.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi xóa khách hàng!');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <CustomersContent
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
      customerPage={safePage}
      totalCustomers={totalCustomers}
      totalPages={totalPages}
      activeCustomersCount={activeCustomersCount}
      inactiveCustomersCount={inactiveCustomersCount}
      onChangeCustomerPage={setCustomerPage}
      onRefreshCustomers={() => void fetchCustomerList()}
      onOpenCreateCustomer={() => setIsCreateModalOpen(true)}
      onOpenEditCustomer={handleOpenEditCustomer}
      onOpenDeleteCustomer={setDeletingCustomer}
      modalProps={{
        isCreateOpen: isCreateModalOpen,
        createForm,
        onChangeCreateForm: setCreateForm,
        onCloseCreate: () => setIsCreateModalOpen(false),
        onSubmitCreate: (e) => void handleCreateCustomerSubmit(e),
        isSubmittingCreate,
        editingCustomer,
        editCustomerForm,
        onChangeEditCustomerForm: setEditCustomerForm,
        onCloseEditCustomer: () => setEditingCustomer(null),
        onSubmitEditCustomer: (e) => void handleUpdateCustomerSubmit(e),
        isSubmittingEdit,
        deletingCustomer,
        onCloseDelete: () => setDeletingCustomer(null),
        onConfirmDelete: () => void handleConfirmDelete(),
        isDeleting,
      }}
    />
  );
};
