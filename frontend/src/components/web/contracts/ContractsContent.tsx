// src/components/web/contracts/ContractsContent.tsx
import React from 'react';
import { Plus, RefreshCw } from 'lucide-react';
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
  onRefresh,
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
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={onRefresh}
              disabled={viewMode === 'contracts' ? isLoadingContracts : isLoadingTemplates}
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  (viewMode === 'contracts' ? isLoadingContracts : isLoadingTemplates)
                    ? 'animate-spin'
                    : ''
                }`}
              />
              <span>Làm mới</span>
            </Button>
            {viewMode === 'contracts' ? (
              <Button variant="primary" onClick={onOpenCreateContract}>
                <Plus className="w-4 h-4" />
                <span>Tạo hợp đồng</span>
              </Button>
            ) : (
              <Button variant="primary" onClick={onOpenCreateTemplate}>
                <Plus className="w-4 h-4" />
                <span>Tạo mẫu mới</span>
              </Button>
            )}
          </div>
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
            <div className="ctr-table-wrap">
              <table className="ctr-table">
                <thead>
                  <tr>
                    <th>MÃ HĐ</th>
                    <th>TÊN HỢP ĐỒNG &amp; KHÁCH HÀNG</th>
                    <th className="ctr-th-right">GIÁ TRỊ</th>
                    <th>THỜI HẠN</th>
                    <th className="ctr-th-center">NGƯỜI KÝ</th>
                    <th className="ctr-th-center">TRẠNG THÁI</th>
                    <th className="ctr-th-right">THAO TÁC</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoadingContracts ? (
                    <SkeletonTableRows rows={5} cols={7} />
                  ) : contracts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="ctr-empty-cell">
                        Chưa có hợp đồng nào phù hợp.
                      </td>
                    </tr>
                  ) : (
                    contracts.map((c) => {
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
                          <td>
                            <div className="ctr-code">{c.contractCode}</div>
                            <div className="ctr-sub">{formatVnDate(c.createdAt)}</div>
                          </td>
                          <td>
                            <div className="ctr-title-cell">{c.contractName}</div>
                            <div className="ctr-sub">
                              {c.customer?.customerName || `Khách hàng #${c.customerId}`}
                            </div>
                          </td>
                          <td className="ctr-td-right ctr-amount">
                            {formatVND(Number(c.contractValue) || 0)}
                          </td>
                          <td className="ctr-nowrap">
                            {formatVnDate(c.startDate)}
                            {c.endDate ? ` → ${formatVnDate(c.endDate)}` : ''}
                          </td>
                          <td className="ctr-td-center">
                            {c._count?.signers ?? c.signers?.length ?? 0}
                          </td>
                          <td className="ctr-td-center">
                            <span className={statusMeta.className}>{statusMeta.label}</span>
                          </td>
                          <td className="ctr-td-right">
                            <div className="ctr-actions">
                              <button
                                type="button"
                                className="ctr-link"
                                onClick={() => onOpenDetail(c)}
                              >
                                Chi tiết
                              </button>
                              <button
                                type="button"
                                className="ctr-link ctr-link--muted"
                                onClick={() => onOpenSigners(c)}
                              >
                                Người ký
                              </button>
                              {canEdit && (
                                <button
                                  type="button"
                                  className="ctr-link ctr-link--muted"
                                  onClick={() => onOpenEdit(c)}
                                >
                                  Sửa
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  className="ctr-link ctr-link--danger"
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
