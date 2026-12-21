// src/components/web/contracts/ContractModals.tsx
import React from 'react';
import {
  ClipboardCheck,
  FilePlus2,
  Pencil,
  Printer,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { Button, LoadingState, Modal } from '../../common';
import type {
  ContractItem,
  ContractSignatureRequestItem,
  ContractSigner,
  ContractTemplateItem,
} from '../../../services/contractService';
import type { CustomerItem } from '../../../services/customerService';
import {
  CONTRACT_STATUS_META,
  SIGNER_STATUS_META,
  type ContractCreateFormState,
  type ContractEditFormState,
  type ContractSignerFormState,
  type ContractTemplateFormState,
} from '../../../pages/contracts/contracts.types';
import { formatVnDate, formatVnDateTime } from '../../../utils/dateVn';
import { formatVND } from '../../../utils/format';

const printContractContent = (contract: ContractItem) => {
  const win = window.open('', '_blank', 'width=900,height=720');
  if (!win) return;
  const escaped = (contract.contractContent || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  win.document.write(`<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>${contract.contractCode} - ${contract.contractName}</title>
  <style>
    body { font-family: "Times New Roman", serif; font-size: 13pt; line-height: 1.55; margin: 24mm 20mm; color: #111; }
    pre { white-space: pre-wrap; word-wrap: break-word; font-family: inherit; margin: 0; }
  </style>
</head>
<body><pre>${escaped}</pre></body>
</html>`);
  win.document.close();
  win.focus();
  win.print();
};

export interface ContractModalsProps {
  customers: CustomerItem[];
  templates: ContractTemplateItem[];

  // Create template
  isCreateTemplateOpen: boolean;
  templateForm: ContractTemplateFormState;
  isSubmittingTemplate: boolean;
  onChangeTemplateForm: (next: ContractTemplateFormState) => void;
  onLoadStandardSoftwareTemplate: () => void;
  onCloseCreateTemplate: () => void;
  onSubmitCreateTemplate: (e: React.FormEvent) => void;

  // Preview template
  previewTemplate: ContractTemplateItem | null;
  onClosePreviewTemplate: () => void;
  onUseTemplate: (template: ContractTemplateItem) => void;

  // Create contract
  isCreateContractOpen: boolean;
  createForm: ContractCreateFormState;
  isSubmittingCreate: boolean;
  onChangeCreateForm: (next: ContractCreateFormState) => void;
  onOpenCreateTemplateFromForm: () => void;
  onCloseCreateContract: () => void;
  onSubmitCreateContract: (e: React.FormEvent) => void;

  // Edit contract
  editingContract: ContractItem | null;
  editForm: ContractEditFormState;
  isSubmittingEdit: boolean;
  onChangeEditForm: (next: ContractEditFormState) => void;
  onCloseEditContract: () => void;
  onSubmitEditContract: (e: React.FormEvent) => void;

  // Detail modal
  detailContract: ContractItem | null;
  isLoadingDetail: boolean;
  signingRequests: ContractSignatureRequestItem[];
  onCloseDetail: () => void;
  onOpenEditFromDetail: (c: ContractItem) => void;
  onOpenSignersFromDetail: (c: ContractItem) => void;
  onGoToAcceptances?: () => void;

  // Signers & sandbox signing modal
  signersContract: ContractItem | null;
  signers: ContractSigner[];
  isLoadingSigners: boolean;
  signerForm: ContractSignerFormState;
  isSubmittingSigner: boolean;
  isSigningSandbox: boolean;
  onChangeSignerForm: (next: ContractSignerFormState) => void;
  onCloseSigners: () => void;
  onRefreshSigners: () => void;
  onSubmitAddSigner: (e: React.FormEvent) => void;
  onSignSandbox: () => void;
}

export const ContractModals: React.FC<ContractModalsProps> = ({
  customers,
  templates,
  isCreateTemplateOpen,
  templateForm,
  isSubmittingTemplate,
  onChangeTemplateForm,
  onLoadStandardSoftwareTemplate,
  onCloseCreateTemplate,
  onSubmitCreateTemplate,
  previewTemplate,
  onClosePreviewTemplate,
  onUseTemplate,
  isCreateContractOpen,
  createForm,
  isSubmittingCreate,
  onChangeCreateForm,
  onOpenCreateTemplateFromForm,
  onCloseCreateContract,
  onSubmitCreateContract,
  editingContract,
  editForm,
  isSubmittingEdit,
  onChangeEditForm,
  onCloseEditContract,
  onSubmitEditContract,
  detailContract,
  isLoadingDetail,
  signingRequests,
  onCloseDetail,
  onOpenEditFromDetail,
  onOpenSignersFromDetail,
  onGoToAcceptances,
  signersContract,
  signers,
  isLoadingSigners,
  signerForm,
  isSubmittingSigner,
  isSigningSandbox,
  onChangeSignerForm,
  onCloseSigners,
  onRefreshSigners,
  onSubmitAddSigner,
  onSignSandbox,
}) => {
  const isDetailLocked =
    detailContract?.status === 'SIGNED' || detailContract?.status === 'SIGNING';
  const isSignersLocked = signersContract?.status === 'SIGNED';

  return (
    <>
      {/* 1. Tạo mẫu hợp đồng mới */}
      <Modal
        isOpen={isCreateTemplateOpen}
        onClose={onCloseCreateTemplate}
        title="Tạo mẫu hợp đồng mới"
        subtitle="Lưu mẫu hợp đồng dùng lại nhiều lần khi tạo hợp đồng từ báo giá hoặc khách hàng."
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={onSubmitCreateTemplate} className="ctr-form">
          <div className="ctr-note-banner flex flex-wrap items-center justify-between gap-2">
            <span>
              Hỗ trợ các biến tự động: <code>{'{{contract_code}}'}</code>,{' '}
              <code>{'{{customer_name}}'}</code>, <code>{'{{tax_code}}'}</code>,{' '}
              <code>{'{{representative}}'}</code>, <code>{'{{contract_value}}'}</code>,{' '}
              <code>{'{{date}}'}</code>.
            </span>
            <Button
              type="button"
              variant="secondary"
              onClick={onLoadStandardSoftwareTemplate}
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>Nạp mẫu chuẩn HĐ Phần mềm</span>
            </Button>
          </div>

          <div>
            <label className="ctr-label">
              Tên mẫu hợp đồng <span className="ctr-req">*</span>
            </label>
            <input
              type="text"
              required
              minLength={5}
              maxLength={255}
              value={templateForm.templateName}
              onChange={(e) =>
                onChangeTemplateForm({ ...templateForm, templateName: e.target.value })
              }
              placeholder="Ví dụ: Hợp đồng Cung cấp Phần mềm"
              className="ctr-input"
            />
          </div>

          <div>
            <label className="ctr-label">Mô tả ngắn</label>
            <input
              type="text"
              value={templateForm.description}
              onChange={(e) =>
                onChangeTemplateForm({ ...templateForm, description: e.target.value })
              }
              placeholder="Ghi chú phạm vi áp dụng của mẫu..."
              className="ctr-input"
            />
          </div>

          <div>
            <label className="ctr-label">
              Nội dung &amp; điều khoản mẫu <span className="ctr-req">*</span>
            </label>
            <textarea
              required
              minLength={10}
              rows={13}
              value={templateForm.content}
              onChange={(e) =>
                onChangeTemplateForm({ ...templateForm, content: e.target.value })
              }
              placeholder="Nhập hoặc dán nội dung mẫu hợp đồng (tối thiểu 10 ký tự)..."
              className="ctr-input ctr-textarea"
            />
          </div>

          <div className="ctr-modal-footer">
            <Button type="button" variant="secondary" onClick={onCloseCreateTemplate}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmittingTemplate}>
              {isSubmittingTemplate ? 'Đang lưu mẫu...' : 'Lưu mẫu hợp đồng'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* 2. Xem trước mẫu hợp đồng */}
      <Modal
        isOpen={!!previewTemplate}
        onClose={onClosePreviewTemplate}
        title={previewTemplate?.templateName || 'Xem mẫu hợp đồng'}
        subtitle={
          previewTemplate?.versions?.[0]
            ? `Phiên bản v${previewTemplate.versions[0].versionNumber}`
            : undefined
        }
        maxWidthClass="max-w-3xl"
      >
        {previewTemplate && (
          <div className="ctr-form">
            <div className="ctr-doc-box">
              {previewTemplate.versions?.[0]?.content || 'Mẫu này chưa có nội dung.'}
            </div>
            <div className="ctr-modal-footer">
              <Button type="button" variant="secondary" onClick={onClosePreviewTemplate}>
                Đóng
              </Button>
              {previewTemplate.versions?.[0] && (
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => {
                    onClosePreviewTemplate();
                    onUseTemplate(previewTemplate);
                  }}
                >
                  Dùng mẫu này
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* 3. Tạo hợp đồng mới (DRAFT) */}
      <Modal
        isOpen={isCreateContractOpen}
        onClose={onCloseCreateContract}
        title="Tạo hợp đồng mới"
        subtitle="Hợp đồng được tạo ở trạng thái Bản nháp (DRAFT) và tự thêm 2 bên ký mặc định."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={onSubmitCreateContract} className="ctr-form">
          <div>
            <label className="ctr-label">
              Khách hàng <span className="ctr-req">*</span>
            </label>
            <select
              required
              value={createForm.customerId}
              onChange={(e) =>
                onChangeCreateForm({ ...createForm, customerId: e.target.value })
              }
              className="ctr-input"
            >
              <option value="">-- Chọn khách hàng --</option>
              {customers.map((cust) => (
                <option key={cust.id} value={cust.id}>
                  {cust.customerName}
                  {cust.taxCode ? ` (${cust.taxCode})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="ctr-label-row">
              <label className="ctr-label">Mẫu hợp đồng</label>
              <button
                type="button"
                onClick={onOpenCreateTemplateFromForm}
                className="ctr-link"
              >
                + Tạo mẫu mới
              </button>
            </div>
            <select
              value={createForm.templateVersionId}
              onChange={(e) =>
                onChangeCreateForm({ ...createForm, templateVersionId: e.target.value })
              }
              className="ctr-input"
            >
              <option value="">-- Tự soạn nội dung (không dùng mẫu) --</option>
              {templates.map((tpl) => {
                const ver = tpl.versions?.[0];
                return ver ? (
                  <option key={ver.id} value={ver.id}>
                    {tpl.templateName} (v{ver.versionNumber})
                  </option>
                ) : null;
              })}
            </select>
            {createForm.templateVersionId && (
              <p className="ctr-hint">
                Hệ thống sẽ tự động điền mã hợp đồng, tên khách hàng, MST, địa chỉ, người đại diện
                và giá trị hợp đồng vào mẫu đã chọn. Bạn có thể bấm <strong>Sửa</strong> sau khi
                tạo để điều chỉnh chi tiết các điều khoản / phụ lục.
              </p>
            )}
          </div>

          <div>
            <label className="ctr-label">
              Tên hợp đồng <span className="ctr-req">*</span>
            </label>
            <input
              type="text"
              required
              minLength={5}
              maxLength={255}
              value={createForm.contractName}
              onChange={(e) =>
                onChangeCreateForm({ ...createForm, contractName: e.target.value })
              }
              placeholder="Ví dụ: Hợp đồng cung cấp phần mềm quản trị nội bộ"
              className="ctr-input"
            />
          </div>

          <div className="ctr-grid-2">
            <div>
              <label className="ctr-label">Mã hợp đồng (bỏ trống để tự sinh)</label>
              <input
                type="text"
                value={createForm.contractCode}
                onChange={(e) =>
                  onChangeCreateForm({ ...createForm, contractCode: e.target.value })
                }
                placeholder="HD-202612-0001"
                className="ctr-input ctr-input--mono"
              />
            </div>
            <div>
              <label className="ctr-label">
                Giá trị hợp đồng (VNĐ) <span className="ctr-req">*</span>
              </label>
              <input
                type="number"
                required
                min={1}
                value={createForm.contractValue}
                onChange={(e) =>
                  onChangeCreateForm({ ...createForm, contractValue: e.target.value })
                }
                placeholder="50000000"
                className="ctr-input"
              />
            </div>
          </div>

          <div className="ctr-grid-2">
            <div>
              <label className="ctr-label">Ngày bắt đầu</label>
              <input
                type="date"
                value={createForm.startDate}
                onChange={(e) =>
                  onChangeCreateForm({ ...createForm, startDate: e.target.value })
                }
                className="ctr-input"
              />
            </div>
            <div>
              <label className="ctr-label">Ngày kết thúc</label>
              <input
                type="date"
                value={createForm.endDate}
                onChange={(e) =>
                  onChangeCreateForm({ ...createForm, endDate: e.target.value })
                }
                className="ctr-input"
              />
            </div>
          </div>

          {!createForm.templateVersionId && (
            <div>
              <label className="ctr-label">Nội dung / Điều khoản hợp đồng</label>
              <textarea
                rows={7}
                value={createForm.contractContent}
                onChange={(e) =>
                  onChangeCreateForm({ ...createForm, contractContent: e.target.value })
                }
                placeholder="Nhập điều khoản hợp đồng (tối thiểu 10 ký tự nếu nhập)..."
                className="ctr-input ctr-textarea"
              />
            </div>
          )}

          <div className="ctr-modal-footer">
            <Button type="button" variant="secondary" onClick={onCloseCreateContract}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmittingCreate}>
              {isSubmittingCreate ? 'Đang tạo...' : 'Tạo bản nháp hợp đồng'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* 4. Chỉnh sửa hợp đồng trước khi ký */}
      <Modal
        isOpen={!!editingContract}
        onClose={onCloseEditContract}
        title={
          editingContract
            ? `Chỉnh sửa hợp đồng ${editingContract.contractCode}`
            : 'Chỉnh sửa hợp đồng'
        }
        subtitle="Chỉ áp dụng khi hợp đồng chưa gửi ký hoặc chưa hoàn tất ký."
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={onSubmitEditContract} className="ctr-form">
          <div className="ctr-grid-2">
            <div>
              <label className="ctr-label">
                Tên hợp đồng <span className="ctr-req">*</span>
              </label>
              <input
                type="text"
                required
                minLength={5}
                value={editForm.contractName}
                onChange={(e) =>
                  onChangeEditForm({ ...editForm, contractName: e.target.value })
                }
                className="ctr-input"
              />
            </div>
            <div>
              <label className="ctr-label">
                Giá trị hợp đồng (VNĐ) <span className="ctr-req">*</span>
              </label>
              <input
                type="number"
                required
                min={1}
                value={editForm.contractValue}
                onChange={(e) =>
                  onChangeEditForm({ ...editForm, contractValue: e.target.value })
                }
                className="ctr-input"
              />
            </div>
          </div>

          <div className="ctr-grid-2">
            <div>
              <label className="ctr-label">Ngày bắt đầu</label>
              <input
                type="date"
                value={editForm.startDate}
                onChange={(e) =>
                  onChangeEditForm({ ...editForm, startDate: e.target.value })
                }
                className="ctr-input"
              />
            </div>
            <div>
              <label className="ctr-label">Ngày kết thúc</label>
              <input
                type="date"
                value={editForm.endDate}
                onChange={(e) =>
                  onChangeEditForm({ ...editForm, endDate: e.target.value })
                }
                className="ctr-input"
              />
            </div>
          </div>

          <div>
            <label className="ctr-label">Nội dung &amp; điều khoản hợp đồng</label>
            <textarea
              rows={14}
              value={editForm.contractContent}
              onChange={(e) =>
                onChangeEditForm({ ...editForm, contractContent: e.target.value })
              }
              className="ctr-input ctr-textarea"
            />
          </div>

          <div className="ctr-modal-footer">
            <Button type="button" variant="secondary" onClick={onCloseEditContract}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmittingEdit}>
              {isSubmittingEdit ? 'Đang lưu...' : 'Lưu thay đổi'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* 5. Chi tiết hợp đồng */}
      <Modal
        isOpen={!!detailContract}
        onClose={onCloseDetail}
        title={
          detailContract ? `Chi tiết hợp đồng ${detailContract.contractCode}` : 'Chi tiết hợp đồng'
        }
        subtitle={detailContract?.contractName}
        maxWidthClass="max-w-4xl"
      >
        {detailContract && (
          <div>
            {isLoadingDetail ? (
              <LoadingState message="Đang tải chi tiết hợp đồng..." />
            ) : (
              <>
                <div className="ctr-meta-grid">
                  <div className="ctr-meta-card">
                    <div className="ctr-meta-label">Khách hàng</div>
                    <div className="ctr-meta-value">
                      {detailContract.customer?.customerName || `#${detailContract.customerId}`}
                    </div>
                  </div>
                  <div className="ctr-meta-card">
                    <div className="ctr-meta-label">Giá trị hợp đồng</div>
                    <div className="ctr-meta-value">
                      {formatVND(Number(detailContract.contractValue) || 0)}
                    </div>
                  </div>
                  <div className="ctr-meta-card">
                    <div className="ctr-meta-label">Thời hạn</div>
                    <div className="ctr-meta-value">
                      {formatVnDate(detailContract.startDate)} →{' '}
                      {detailContract.endDate ? formatVnDate(detailContract.endDate) : '—'}
                    </div>
                  </div>
                  <div className="ctr-meta-card">
                    <div className="ctr-meta-label">Trạng thái</div>
                    <div className="mt-1">
                      <span
                        className={
                          CONTRACT_STATUS_META[detailContract.status]?.className ||
                          'ctr-badge ctr-badge--slate'
                        }
                      >
                        {CONTRACT_STATUS_META[detailContract.status]?.label || detailContract.status}
                      </span>
                    </div>
                  </div>
                </div>

                {detailContract.templateVersion?.template && (
                  <p className="ctr-hint mb-2">
                    Mẫu áp dụng: <strong>{detailContract.templateVersion.template.templateName}</strong>{' '}
                    (v{detailContract.templateVersion.versionNumber})
                  </p>
                )}

                <div className="ctr-doc-box">
                  {detailContract.contractContent || 'Chưa có nội dung hợp đồng.'}
                </div>

                {detailContract.signers && detailContract.signers.length > 0 && (
                  <div className="ctr-section-box">
                    <h4 className="ctr-section-title">
                      Người ký ({detailContract.signers.length})
                    </h4>
                    <div className="ctr-signer-list">
                      {detailContract.signers.map((signer) => (
                        <div key={signer.id} className="ctr-signer-row">
                          <div className="ctr-signer-left">
                            <span className="ctr-order-circle">{signer.signingOrder}</span>
                            <div>
                              <div className="ctr-signer-name">{signer.signerName}</div>
                              <div className="ctr-signer-meta">
                                {signer.signerRole} • {signer.signerEmail}
                              </div>
                            </div>
                          </div>
                          <span
                            className={
                              SIGNER_STATUS_META[signer.signingStatus]?.className ||
                              'ctr-badge ctr-badge--slate'
                            }
                          >
                            {SIGNER_STATUS_META[signer.signingStatus]?.label ||
                              signer.signingStatus}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {signingRequests.length > 0 && (
                  <div className="ctr-section-box">
                    <h4 className="ctr-section-title">
                      Lịch sử ký số Sandbox ({signingRequests[0]?.transactionId || 'N/A'})
                    </h4>
                    <div className="ctr-events-list">
                      {(signingRequests[0]?.events || []).map((ev) => (
                        <div key={ev.id} className="ctr-event-item">
                          <span className="ctr-event-time">
                            {formatVnDateTime(ev.eventTime)}
                          </span>
                          <span>• {ev.eventMessage}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="ctr-modal-footer ctr-modal-footer--between mt-4">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => printContractContent(detailContract)}
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>In / Lưu PDF</span>
                  </Button>
                  <div className="flex flex-wrap items-center gap-2">
                    {!isDetailLocked && (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => onOpenEditFromDetail(detailContract)}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Sửa điều khoản</span>
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => onOpenSignersFromDetail(detailContract)}
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>Người ký</span>
                    </Button>
                    {detailContract.status === 'SIGNED' && onGoToAcceptances && (
                      <Button
                        type="button"
                        variant="primary"
                        onClick={() => {
                          onCloseDetail();
                          onGoToAcceptances();
                        }}
                      >
                        <ClipboardCheck className="w-3.5 h-3.5" />
                        <span>Sang trang Nghiệm thu</span>
                      </Button>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>

      {/* 6. Danh sách người ký & Ký số Sandbox */}
      <Modal
        isOpen={!!signersContract}
        onClose={onCloseSigners}
        title={
          signersContract
            ? `Người ký hợp đồng ${signersContract.contractCode}`
            : 'Người ký hợp đồng'
        }
        subtitle={signersContract?.contractName}
        maxWidthClass="max-w-2xl"
      >
        {signersContract && (
          <div className="ctr-form">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">
                Danh sách người ký hiện tại ({signers.length})
              </span>
              <Button
                type="button"
                variant="secondary"
                onClick={onRefreshSigners}
                disabled={isLoadingSigners}
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isLoadingSigners ? 'animate-spin' : ''}`}
                />
                <span>Kiểm tra lại</span>
              </Button>
            </div>

            {isLoadingSigners && signers.length === 0 ? (
              <LoadingState message="Đang tải danh sách người ký..." />
            ) : signers.length === 0 ? (
              <div className="ctr-empty-cell">Chưa có người ký nào được thêm.</div>
            ) : (
              <div className="ctr-signer-list">
                {signers.map((signer) => (
                  <div key={signer.id} className="ctr-signer-row">
                    <div className="ctr-signer-left">
                      <span className="ctr-order-circle">{signer.signingOrder}</span>
                      <div>
                        <div className="ctr-signer-name">{signer.signerName}</div>
                        <div className="ctr-signer-meta">
                          {signer.signerRole} • {signer.signerEmail}
                        </div>
                      </div>
                    </div>
                    <span
                      className={
                        SIGNER_STATUS_META[signer.signingStatus]?.className ||
                        'ctr-badge ctr-badge--slate'
                      }
                    >
                      {SIGNER_STATUS_META[signer.signingStatus]?.label || signer.signingStatus}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {!isSignersLocked && (
              <form onSubmit={onSubmitAddSigner} className="ctr-section-box ctr-form">
                <h4 className="ctr-section-title flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-[#197a42]" />
                  <span>Thêm người ký mới</span>
                </h4>
                <div className="ctr-grid-2">
                  <div>
                    <label className="ctr-label">
                      Họ và tên <span className="ctr-req">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={signerForm.signerName}
                      onChange={(e) =>
                        onChangeSignerForm({ ...signerForm, signerName: e.target.value })
                      }
                      placeholder="Nguyễn Văn A"
                      className="ctr-input"
                    />
                  </div>
                  <div>
                    <label className="ctr-label">
                      Email <span className="ctr-req">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={signerForm.signerEmail}
                      onChange={(e) =>
                        onChangeSignerForm({ ...signerForm, signerEmail: e.target.value })
                      }
                      placeholder="daidien@congty.vn"
                      className="ctr-input"
                    />
                  </div>
                </div>
                <div className="ctr-grid-2">
                  <div>
                    <label className="ctr-label">Vai trò</label>
                    <input
                      type="text"
                      value={signerForm.signerRole}
                      onChange={(e) =>
                        onChangeSignerForm({ ...signerForm, signerRole: e.target.value })
                      }
                      placeholder="Đại diện Khách hàng"
                      className="ctr-input"
                    />
                  </div>
                  <div>
                    <label className="ctr-label">Thứ tự ký</label>
                    <input
                      type="number"
                      min={1}
                      value={signerForm.signingOrder}
                      onChange={(e) =>
                        onChangeSignerForm({ ...signerForm, signingOrder: e.target.value })
                      }
                      className="ctr-input"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button type="submit" variant="secondary" isLoading={isSubmittingSigner}>
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{isSubmittingSigner ? 'Đang thêm...' : 'Thêm người ký'}</span>
                  </Button>
                </div>
              </form>
            )}

            <div className="ctr-modal-footer ctr-modal-footer--between">
              <Button type="button" variant="secondary" onClick={onCloseSigners}>
                Đóng
              </Button>
              {!isSignersLocked && (
                <Button
                  type="button"
                  variant="primary"
                  disabled={signers.length === 0}
                  isLoading={isSigningSandbox}
                  onClick={onSignSandbox}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{isSigningSandbox ? 'Đang ký số...' : 'Gửi ký số Sandbox'}</span>
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </>
  );
};
