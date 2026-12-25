// src/components/web/contracts/ContractsContent.tsx
import React from 'react';
import { Plus } from 'lucide-react';
import {
  Button,
  PageShell,
  SkeletonTableRows,
  type PageFilterOption,
} from '../../common';
import type { ContractItem, ContractTemplateItem } from '../../../services/contractService';
import {
  CONTRACT_STATUS_META,
  type ContractsViewMode,
} from '../../../pages/contracts/contracts.types';
import { formatVnDate } from '../../../utils/dateVn';
import { formatVND } from '../../../utils/format';
import { ContractTemplatesTab } from './ContractTemplatesTab';
import { ContractModals, type ContractModalsProps } from './ContractModals';
import './ContractsContent.css';

const VIEW_TABS: PageFilterOption[] = [
  { key: 'contracts', label: 'Hợp đồng' },
  { key: 'templates', label: 'Mẫu hợp đồng' },
];

const STATUS_FILTERS: PageFilterOption[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'DRAFT', label: 'Bản nháp' },
  { key: 'PENDING_SIGN', label: 'Chờ ký' },
  { key: 'SIGNING', label: 'Đang ký' },
  { key: 'SIGNED', label: 'Đã ký' },
];

interface ContractsContentProps {
  viewMode: ContractsViewMode;
  onChangeViewMode: (mode: ContractsViewMode) => void;

  contracts: ContractItem[];
  totalContracts: number;
  page: number;
  totalPages: number;
  isLoadingContracts: boolean;
  search: string;
  onChangeSearch: (value: string) => void;
  statusFilter: string;
  onChangeStatusFilter: (status: string) => void;
  onChangePage: (page: number) => void;
  onRefresh: () => void;

  templates: ContractTemplateItem[];
  isLoadingTemplates: boolean;
  onOpenCreateTemplate: () => void;
  onPreviewTemplate: (template: ContractTemplateItem) => void;
  onUseTemplate: (template: ContractTemplateItem) => void;

  onOpenCreateContract: () => void;
  onOpenDetail: (contract: ContractItem) => void;
  onOpenSigners: (contract: ContractItem) => void;
  onOpenEdit: (contract: ContractItem) => void;
  onDeleteContract: (contract: ContractItem) => void;

  modalProps: ContractModalsProps;
}

export const ContractsContent: React.FC<ContractsContentProps> = ({
  viewMode,
  onChangeViewMode,
  contracts,
  totalContracts,
  page,
  totalPages,
  isLoadingContracts,
  search,
  onChangeSearch,
  statusFilter,
  onChangeStatusFilter,
  onChangePage,
  templates,
  isLoadingTemplates,
  onOpenCreateTemplate,
  onPreviewTemplate,
  onUseTemplate,
  onOpenCreateContract,
  onOpenDetail,
  onOpenSigners,
  onOpenEdit,
  onDeleteContract,
  modalProps,
}) => {
  const draftCount = contracts.filter((c) => c.status === 'DRAFT').length;
  const signedCount = contracts.filter((c) => c.status === 'SIGNED').length;

  return (
    <>
      <PageShell
        groupLabel="KINH DOANH"
        title="Hợp đồng"
        headerTabs={VIEW_TABS}
        activeHeaderTab={viewMode}
        onHeaderTabChange={(k) =>
          onChangeViewMode(k === 'templates' ? 'templates' : 'contracts')
        }
        primaryAction={
          viewMode === 'contracts' ? (
            <Button variant="primary" onClick={onOpenCreateContract}>
              <Plus className="w-4 h-4" />
              <span>Tạo hợp đồng</span>
            </Button>
          ) : (
            <Button variant="primary" onClick={onOpenCreateTemplate}>
              <Plus className="w-4 h-4" />
              <span>Tạo mẫu mới</span>
            </Button>
          )
        }
        kpis={[
          { label: 'Tổng hợp đồng', value: `${totalContracts} hợp đồng`, accent: 'blue' },
          { label: 'Bản nháp (trang này)', value: `${draftCount} hợp đồng`, accent: 'amber' },
          { label: 'Đã ký (trang này)', value: `${signedCount} hợp đồng`, accent: 'green' },
        ]}
        isLoadingKpis={isLoadingContracts && contracts.length === 0}
        searchValue={viewMode === 'contracts' ? search : undefined}
        onSearchChange={viewMode === 'contracts' ? onChangeSearch : undefined}
        searchPlaceholder="Tìm theo mã HĐ, tên hợp đồng, khách hàng..."
        filters={viewMode === 'contracts' ? STATUS_FILTERS : []}
        activeFilter={statusFilter}
        onFilterChange={onChangeStatusFilter}
      >
        {viewMode === 'templates' ? (
          <ContractTemplatesTab
            templates={templates}
            isLoading={isLoadingTemplates}
            onCreateTemplate={onOpenCreateTemplate}
            onPreviewTemplate={onPreviewTemplate}
            onUseTemplate={onUseTemplate}
          />
        ) : (
          <>
            <div className="opc-table-wrap">
              <table className="opc-table min-w-[820px]">
                <thead>
                  <tr>
                    <th className="opc-th-center">STT</th>
                    <th>Mã HĐ</th>
                    <th>Tên hợp đồng &amp; Khách hàng</th>
                    <th className="opc-th-right">Giá trị</th>
                    <th>Thời hạn</th>
                    <th className="opc-th-center">Người ký</th>
                    <th className="opc-th-center">Trạng thái</th>
                    <th className="opc-th-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoadingContracts ? (
                    <SkeletonTableRows rows={5} cols={8} />
                  ) : contracts.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="ctr-empty-cell">
                        Chưa có hợp đồng nào phù hợp.
                      </td>
                    </tr>
                  ) : (
                    contracts.map((c, idx) => {
                      const statusMeta = CONTRACT_STATUS_META[c.status] || {
                        label: c.status,
                        className: 'ctr-badge ctr-badge--slate',
                      };
                      const canEdit = c.status !== 'SIGNED' && c.status !== 'SIGNING';
                      const canDelete =
                        c.status !== 'SIGNED' &&
                        (c._count?.acceptanceRecords ?? 0) === 0 &&
                        (c._count?.salesInvoices ?? 0) === 0;

                      return (
                        <tr key={c.id}>
                          <td className="opc-stt" title={`ID hệ thống: #${c.id}`}>
                            #{(page - 1) * 10 + idx + 1}
                          </td>
                          <td>
                            <div className="opc-code">{c.contractCode}</div>
                            <div className="ctr-sub">{formatVnDate(c.createdAt)}</div>
                          </td>
                          <td>
                            <div className="ctr-title-cell">{c.contractName}</div>
                            <div className="ctr-sub">
                              {c.customer?.customerName || `Khách hàng #${c.customerId}`}
                            </div>
                          </td>
                          <td className="opc-td-right ctr-amount">
                            {formatVND(Number(c.contractValue) || 0)}
                          </td>
                          <td className="opc-nowrap">
                            {formatVnDate(c.startDate)}
                            {c.endDate ? ` → ${formatVnDate(c.endDate)}` : ''}
                          </td>
                          <td className="opc-td-center">
                            {c._count?.signers ?? c.signers?.length ?? 0}
                          </td>
                          <td className="opc-td-center">
                            <span className={statusMeta.className}>{statusMeta.label}</span>
                          </td>
                          <td className="opc-td-right">
                            <div className="opc-actions">
                              <button
                                type="button"
                                className="opc-link opc-link--muted"
                                onClick={() => onOpenDetail(c)}
                              >
                                Chi tiết
                              </button>
                              {canEdit && (
                                <button
                                  type="button"
                                  className="opc-link opc-link--muted"
                                  onClick={() => onOpenEdit(c)}
                                >
                                  Sửa
                                </button>
                              )}
                              <button
                                type="button"
                                className="opc-link opc-link--muted"
                                onClick={() => onOpenSigners(c)}
                              >
                                Người ký
                              </button>
                              {canDelete && (
                                <button
                                  type="button"
                                  className="opc-link opc-link--danger"
                                  onClick={() => onDeleteContract(c)}
                                >
                                  Xóa
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="ctr-pagination">
                <span>
                  Trang {page} / {totalPages} • Tổng {totalContracts} hợp đồng
                </span>
                <div className="ctr-page-btns">
                  <Button
                    variant="secondary"
                    disabled={page <= 1}
                    onClick={() => onChangePage(page - 1)}
                  >
                    Trước
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={page >= totalPages}
                    onClick={() => onChangePage(page + 1)}
                  >
                    Tiếp
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </PageShell>

      <ContractModals {...modalProps} />
    </>
  );
};
