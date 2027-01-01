// src/components/web/contracts/ContractModals.tsx
import React, { useMemo, useState } from 'react';
import {
  ClipboardCheck,
  Eye,
  EyeOff,
  FilePlus2,
  Pencil,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { Button, LoadingState, Modal } from '../../common';
import {
  PaymentScheduleEditor,
  PaymentScheduleTable,
} from '../../common/PaymentScheduleEditor/PaymentScheduleEditor';
import {
  fromApiPaymentTerms,
  resolveQuotePaymentSchedule,
} from '../../../utils/paymentSchedule';
import type {
  ContractItem,
  ContractSignatureRequestItem,
  ContractSigner,
  ContractTemplateItem,
} from '../../../services/contractService';
import type { QuotationItem } from '../../../services/quoteService';
import type { BankAccountItem } from '../../../services/financeService';
import type { CustomerItem } from '../../../services/customerService';
import {
  CONTRACT_STATUS_META,
  SIGNER_STATUS_META,
  type ContractCreateFormState,
  type ContractEditFormState,
  type ContractSignerFormState,
  type ContractTemplateFormState,
} from '../../../pages/contracts/contracts.types';
import { buildSoftwareContractTemplateContent } from '../../../pages/contracts/softwareContractTemplate';
import { formatVnDate, formatVnDateTime } from '../../../utils/dateVn';
import { formatVND } from '../../../utils/format';
import { getActiveTenantInfo } from '../../../utils/tenantContext';
import {
  ContractDocumentPreview,
  SAVED_CONTENT_SOURCE_KEY,
  STANDARD_SOFTWARE_SOURCE_KEY,
} from './ContractDocumentPreview';
import { ContractRichEditor } from './ContractRichEditor';

export interface ContractModalsProps {
  customers: CustomerItem[];
  templates: ContractTemplateItem[];
  bankAccount: BankAccountItem | null;

  // Create template
  isCreateTemplateOpen: boolean;
  templateForm: ContractTemplateFormState;
  templateEditorResetSignal: number;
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
  editEditorResetSignal: number;
  isSubmittingEdit: boolean;
  onChangeEditForm: (next: ContractEditFormState) => void;
  onCloseEditContract: () => void;
  onSubmitEditContract: (e: React.FormEvent) => void;

  // Detail modal
  detailContract: ContractItem | null;
  detailQuotation: QuotationItem | null;
  detailSourceKey: string;
  onChangeDetailSourceKey: (key: string) => void;
  isApplyingTemplate: boolean;
  onApplyTemplateToDetail: (filledPlainText: string, templateVersionId?: number) => void;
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
  bankAccount,
  isCreateTemplateOpen,
  templateForm,
  templateEditorResetSignal,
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
  editEditorResetSignal,
  isSubmittingEdit,
  onChangeEditForm,
  onCloseEditContract,
  onSubmitEditContract,
  detailContract,
  detailQuotation,
  detailSourceKey,
  onChangeDetailSourceKey,
  isApplyingTemplate,
  onApplyTemplateToDetail,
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
  const [showCreatePreview, setShowCreatePreview] = useState(false);
  const company = useMemo(() => getActiveTenantInfo(), []);

  const isDetailLocked =
    detailContract?.status === 'SIGNED' || detailContract?.status === 'SIGNING';
  const isSignersLocked = signersContract?.status === 'SIGNED';

  const standardTemplateContent = useMemo(
    () =>
      buildSoftwareContractTemplateContent({
        companyName: company.companyName,
        address: company.address,
        taxCode: company.taxCode,
        representative: company.representative,
        phone: company.phone,
        email: company.email,
        bankAccount: bankAccount?.accountNumber,
        bankName: bankAccount
          ? `${bankAccount.bankName}${bankAccount.branch ? ` - CN ${bankAccount.branch}` : ''}`
          : undefined,
      }),
    [company, bankAccount]
  );

  const selectedCreateTemplateContent = useMemo(() => {
    if (!createForm.templateVersionId) return '';
    for (const tpl of templates) {
      const match = tpl.versions?.find(
        (v) => String(v.id) === createForm.templateVersionId
      );
      if (match?.content) return match.content;
    }
    return '';
  }, [createForm.templateVersionId, templates]);

  const selectedCreateCustomer = useMemo(
    () => customers.find((c) => String(c.id) === createForm.customerId) || null,
    [customers, createForm.customerId]
  );

  const detailTemplateContent = useMemo(() => {
    if (!detailContract) return '';
    if (detailSourceKey === SAVED_CONTENT_SOURCE_KEY) {
      return detailContract.contractContent || 'Chưa có nội dung hợp đồng.';
    }
    if (detailSourceKey === STANDARD_SOFTWARE_SOURCE_KEY) {
      return standardTemplateContent;
    }
    if (detailSourceKey.startsWith('tpl:')) {
      const versionId = detailSourceKey.slice(4);
      for (const tpl of templates) {
        const match = tpl.versions?.find((v) => String(v.id) === versionId);
        if (match?.content) return match.content;
      }
      if (
        detailContract.templateVersion &&
        String(detailContract.templateVersion.id) === versionId &&
        detailContract.templateVersion.content
      ) {
        return detailContract.templateVersion.content;
      }
    }
    return standardTemplateContent;
  }, [detailContract, detailSourceKey, standardTemplateContent, templates]);

  const hasSavedDetailContent = Boolean(
    detailContract?.contractContent && detailContract.contractContent.trim().length > 0
  );

  return (
    <>
      {/* 1. Tạo mẫu hợp đồng mới */}
      <Modal
        isOpen={isCreateTemplateOpen}
        onClose={onCloseCreateTemplate}
        title="Tạo mẫu hợp đồng mới"
        subtitle="Soạn như Word — bấm nút màu xanh để chèn thông tin tự động, không cần nhớ mã."
        maxWidthClass="max-w-4xl"
      >
        <form onSubmit={onSubmitCreateTemplate} className="ctr-form">
          <div className="ctr-note-banner flex flex-wrap items-center justify-between gap-2">
            <span>
              Tự tạo mẫu bất kỳ hoặc dùng mẫu hợp đồng phần mềm có sẵn rồi chỉnh sửa trực tiếp.
            </span>
            <Button
              type="button"
              variant="secondary"
              onClick={onLoadStandardSoftwareTemplate}
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>Nạp mẫu chuẩn HĐ Phần mềm (Điều 1–18)</span>
            </Button>
          </div>

          <div className="ctr-grid-2">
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
          </div>

          <div>
            <label className="ctr-label">
              Nội dung &amp; điều khoản mẫu <span className="ctr-req">*</span>
            </label>
            <ContractRichEditor
              value={templateForm.content}
              resetSignal={templateEditorResetSignal}
              onChange={(html) =>
                onChangeTemplateForm({ ...templateForm, content: html })
              }
              minHeight={340}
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

      {/* 2. Xem trước mẫu hợp đồng (khung A4 không bo góc) */}
      <Modal
        isOpen={!!previewTemplate}
        onClose={onClosePreviewTemplate}
        title={previewTemplate?.templateName || 'Xem mẫu hợp đồng'}
        subtitle={
          previewTemplate?.versions?.[0]
            ? `Phiên bản v${previewTemplate.versions[0].versionNumber} — Xem trước khổ A4`
            : undefined
        }
        maxWidthClass="max-w-4xl"
      >
        {previewTemplate && (
          <div className="ctr-form">
            <ContractDocumentPreview
              rawTemplate={previewTemplate.versions?.[0]?.content || 'Mẫu này chưa có nội dung.'}
              renderContext={{
                contract: {
                  contractCode: 'HD-MAU-0001',
                  contractName: previewTemplate.templateName,
                  contractValue: 50000000,
                },
                company,
                bankAccount,
              }}
            />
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
        onClose={() => {
          setShowCreatePreview(false);
          onCloseCreateContract();
        }}
        title="Tạo hợp đồng mới"
        subtitle="Hợp đồng được tạo ở trạng thái Bản nháp (DRAFT) và tự thêm 2 bên ký mặc định."
        maxWidthClass={showCreatePreview ? 'max-w-4xl' : 'max-w-2xl'}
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
              <div className="mt-1.5 flex flex-col gap-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="ctr-hint flex-1">
                    Hệ thống tự động điền thông tin doanh nghiệp, khách hàng, giá trị hợp đồng và
                    các điều khoản mặc định vào mẫu đã chọn. Khi xem chi tiết hợp đồng có thể tải
                    file <strong>.html</strong> hoặc <strong>In / Lưu PDF</strong> khổ A4.
                  </p>
                  {selectedCreateTemplateContent && (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setShowCreatePreview((prev) => !prev)}
                    >
                      {showCreatePreview ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                      <span>{showCreatePreview ? 'Ẩn xem trước' : 'Xem trước mẫu A4'}</span>
                    </Button>
                  )}
                </div>

                {showCreatePreview && selectedCreateTemplateContent && (
                  <ContractDocumentPreview
                    rawTemplate={selectedCreateTemplateContent}
                    hideExportActions
                    maxStageHeightClass="ctd-stage--compact"
                    renderContext={{
                      contract: {
                        contractCode: createForm.contractCode.trim() || 'HD-DU-KIEN',
                        contractName: createForm.contractName.trim() || 'Hợp đồng cung cấp phần mềm',
                        contractValue: Number(createForm.contractValue) || 0,
                        startDate: createForm.startDate || null,
                        customer: selectedCreateCustomer || undefined,
                      },
                      company,
                      bankAccount,
                    }}
                  />
                )}
              </div>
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
              <p className="ctr-hint mt-1">
                Có thể chỉnh theo ngày ký thực tế để tính hạn thanh toán các đợt.
              </p>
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

          <PaymentScheduleEditor
            totalAmount={Number(createForm.contractValue) || 0}
            value={createForm.paymentSchedule}
            onChange={(paymentSchedule) =>
              onChangeCreateForm({ ...createForm, paymentSchedule })
            }
          />

          {!createForm.templateVersionId && (
            <div>
              <label className="ctr-label">Nội dung / Điều khoản hợp đồng</label>
              <ContractRichEditor
                value={createForm.contractContent}
                onChange={(html) =>
                  onChangeCreateForm({ ...createForm, contractContent: html })
                }
                placeholder="Tự soạn điều khoản hợp đồng hoặc bấm nút màu xanh phía trên để chèn thông tin..."
                minHeight={240}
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
        maxWidthClass="max-w-4xl"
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

          <PaymentScheduleEditor
            totalAmount={Number(editForm.contractValue) || 0}
            value={editForm.paymentSchedule}
            onChange={(paymentSchedule) =>
              onChangeEditForm({ ...editForm, paymentSchedule })
            }
          />

          <div>
            <label className="ctr-label">Nội dung &amp; điều khoản hợp đồng</label>
            <ContractRichEditor
              value={editForm.contractContent}
              resetSignal={editEditorResetSignal}
              onChange={(html) =>
                onChangeEditForm({ ...editForm, contractContent: html })
              }
              minHeight={340}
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
                    Mẫu gắn với HĐ:{' '}
                    <strong>{detailContract.templateVersion.template.templateName}</strong> (v
                    {detailContract.templateVersion.versionNumber})
                    {detailQuotation?.quotationCode && (
                      <>
                        {' '}
                        • Báo giá liên kết: <strong>{detailQuotation.quotationCode}</strong>
                      </>
                    )}
                  </p>
                )}
                {!detailContract.templateVersion?.template && detailQuotation?.quotationCode && (
                  <p className="ctr-hint mb-2">
                    Báo giá liên kết: <strong>{detailQuotation.quotationCode}</strong>
                  </p>
                )}

                <ContractDocumentPreview
                  rawTemplate={detailTemplateContent}
                  renderContext={{
                    contract: detailContract,
                    company,
                    quotation: detailQuotation,
                    bankAccount,
                  }}
                  templates={templates}
                  selectedSourceKey={detailSourceKey}
                  onChangeSourceKey={onChangeDetailSourceKey}
                  showSavedOption={hasSavedDetailContent}
                  canApplyToDraft={!isDetailLocked}
                  isApplyingTemplate={isApplyingTemplate}
                  onApplyToDraft={onApplyTemplateToDetail}
                />

                {detailContract && (() => {
                  const schedule =
                    fromApiPaymentTerms(detailContract.paymentTerms) ||
                    (detailQuotation
                      ? resolveQuotePaymentSchedule(detailQuotation)
                      : null);
                  if (!schedule) return null;
                  return (
                    <PaymentScheduleTable
                      schedule={schedule}
                      totalAmount={Number(detailContract.contractValue) || 0}
                      variant="card"
                    />
                  );
                })()}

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

                <div className="ctr-modal-footer mt-4">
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
                    <Button type="button" variant="ghost" onClick={onCloseDetail}>
                      Đóng
                    </Button>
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
