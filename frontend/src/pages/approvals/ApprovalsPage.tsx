// src/pages/approvals/ApprovalsPage.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  approveRequest,
  getApprovals,
  rejectRequest,
  sendApprovalEmail,
  updateApproval,
  type ApprovalRequestItem,
} from '../../services/approvalService';
import { exportTaxDeclarationExcel } from '../../services/taxService';
import type { TaxPreviewTab } from '../../components/web/tax-calendar/TaxDeclarationPreviewModal';
import { confirmAction, notifyError, notifySuccess } from '../../utils/notify';
import { refreshSidebarBadges } from '../../utils/sidebarEvents';
import type {
  ApprovalStatusFilter,
  ApprovalTypeFilter,
  EditApprovalForm,
  SendApprovalEmailForm,
} from './approvals.types';
import { ApprovalsContent } from '../../components/web/approvals/ApprovalsContent';

interface ApprovalsPageProps {
  onNavigate?: (tab: string) => void;
}

export const ApprovalsPage: React.FC<ApprovalsPageProps> = () => {
  const [approvals, setApprovals] = useState<ApprovalRequestItem[]>([]);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [totalApprovals, setTotalApprovals] = useState<number>(0);
  const [approvalPage, setApprovalPage] = useState<number>(1);
  const [approvalTotalPages, setApprovalTotalPages] = useState<number>(1);
  const [isLoadingApprovals, setIsLoadingApprovals] = useState<boolean>(false);
  const [approvalSearch, setApprovalSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<ApprovalStatusFilter>('ALL');
  const [typeFilter, setTypeFilter] = useState<ApprovalTypeFilter>('ALL');

  const [processingId, setProcessingId] = useState<number | null>(null);
  const [sendingId, setSendingId] = useState<number | null>(null);
  const [detailTarget, setDetailTarget] = useState<ApprovalRequestItem | null>(null);
  const [taxDetailTab, setTaxDetailTab] = useState<TaxPreviewTab>('indicators');

  const [editTarget, setEditTarget] = useState<ApprovalRequestItem | null>(null);
  const [editForm, setEditForm] = useState<EditApprovalForm>({
    title: '',
    content: '',
    recipient: '',
    subject: '',
  });
  const [isUpdatingApproval, setIsUpdatingApproval] = useState<boolean>(false);

  const [rejectTarget, setRejectTarget] = useState<ApprovalRequestItem | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [isRejecting, setIsRejecting] = useState<boolean>(false);

  const [emailTarget, setEmailTarget] = useState<ApprovalRequestItem | null>(null);
  const [emailForm, setEmailForm] = useState<SendApprovalEmailForm>({ recipient: '' });
  const [isSendingEmail, setIsSendingEmail] = useState<boolean>(false);

  const fetchApprovals = useCallback(async () => {
    setIsLoadingApprovals(true);
    try {
      const res = await getApprovals({
        page: approvalPage,
        limit: 15,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        approvalType: typeFilter === 'ALL' ? undefined : typeFilter,
        search: approvalSearch.trim() || undefined,
      });

      if (res.success && res.data) {
        setApprovals(res.data.items || []);
        setPendingCount(res.data.pendingCount || 0);
        setTotalApprovals(res.data.total || 0);
        setApprovalTotalPages(Math.max(1, res.data.totalPages || 1));
      } else {
        void notifyError(res.message || 'Không thể tải danh sách yêu cầu phê duyệt');
      }
    } catch {
      void notifyError('Không thể kết nối tới máy chủ để tải phê duyệt.');
    } finally {
      setIsLoadingApprovals(false);
    }
  }, [approvalPage, statusFilter, typeFilter, approvalSearch]);

  useEffect(() => {
    const delay = approvalSearch.trim() ? 250 : 0;
    const timer = window.setTimeout(() => {
      void fetchApprovals();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [fetchApprovals, approvalSearch]);

  const handleApprove = async (item: ApprovalRequestItem) => {
    const ok = await confirmAction({
      title: 'Phê duyệt yêu cầu này?',
      text: item.title,
      confirmText: 'Duyệt',
    });
    if (!ok) return;

    setProcessingId(item.id);
    try {
      const res = await approveRequest(item.id);
      if (res.success) {
        void notifySuccess(res.message || 'Đã phê duyệt yêu cầu.');
        refreshSidebarBadges();
        await fetchApprovals();
      } else {
        void notifyError(res.message || 'Không thể phê duyệt yêu cầu này');
      }
    } catch {
      void notifyError('Lỗi kết nối khi phê duyệt yêu cầu.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleOpenDetail = (item: ApprovalRequestItem) => {
    setTaxDetailTab('indicators');
    setDetailTarget(item);
  };

  const handleExportTaxExcel = async (id?: number) => {
    const targetId = id || detailTarget?.id;
    if (!targetId) return;
    try {
      const blob = await exportTaxDeclarationExcel(targetId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `ToKhai_GTGT_${targetId}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      void notifySuccess(`Đã xuất tờ khai ToKhai_GTGT_${targetId}.xlsx!`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Xuất file Excel thất bại';
      void notifyError(message);
    }
  };

  const handleOpenEditApproval = (item: ApprovalRequestItem) => {
    const latestLog = item.emailLogs?.[0];
    setEditTarget(item);
    setEditForm({
      title: item.title || '',
      content: latestLog?.content || item.content || '',
      recipient: latestLog?.recipient || '',
      subject: latestLog?.subject || '',
    });
  };

  const handleSubmitEditApproval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    if (!editForm.title.trim()) {
      void notifyError('Tiêu đề yêu cầu không được để trống.');
      return;
    }

    const latestLog = editTarget.emailLogs?.[0];
    const hasEmailFields =
      editTarget.approvalType === 'DEBT_REMINDER' || (editTarget.emailLogs?.length ?? 0) > 0;
    const nextRecipient = editForm.recipient.trim();
    const nextSubject = editForm.subject.trim();

    if (hasEmailFields && !latestLog && nextSubject && !nextRecipient) {
      void notifyError('Vui lòng nhập email người nhận khi đặt tiêu đề email.');
      return;
    }

    setIsUpdatingApproval(true);
    try {
      const res = await updateApproval(editTarget.id, {
        title: editForm.title.trim(),
        content: editForm.content.trim() || undefined,
        ...(hasEmailFields && nextRecipient ? { recipient: nextRecipient } : {}),
        ...(hasEmailFields && nextSubject ? { subject: nextSubject } : {}),
      });
      if (res.success) {
        setEditTarget(null);
        void notifySuccess(res.message || 'Đã cập nhật bản nháp.');
        refreshSidebarBadges();
        await fetchApprovals();
      } else {
        void notifyError(res.message || 'Không thể cập nhật bản nháp.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi cập nhật bản nháp.');
    } finally {
      setIsUpdatingApproval(false);
    }
  };

  const handleOpenReject = (item: ApprovalRequestItem) => {
    setRejectTarget(item);
    setRejectionReason('');
  };

  const handleSubmitReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    if (!rejectionReason.trim()) {
      void notifyError('Vui lòng nhập lý do từ chối.');
      return;
    }

    setIsRejecting(true);
    try {
      const res = await rejectRequest(rejectTarget.id, rejectionReason.trim());
      if (res.success) {
        void notifySuccess(res.message || 'Đã từ chối yêu cầu.');
        setRejectTarget(null);
        refreshSidebarBadges();
        await fetchApprovals();
      } else {
        void notifyError(res.message || 'Không thể từ chối yêu cầu');
      }
    } catch {
      void notifyError('Lỗi kết nối khi từ chối yêu cầu.');
    } finally {
      setIsRejecting(false);
    }
  };

  const handleSendEmailClick = async (item: ApprovalRequestItem) => {
    const savedRecipient = item.emailLogs?.[0]?.recipient?.trim();
    if (!savedRecipient) {
      // Bản ghi chưa có EmailLog gắn sẵn -> chỉ hỏi đúng 1 ô email người nhận
      setEmailTarget(item);
      setEmailForm({ recipient: '' });
      return;
    }

    const savedSubject = item.emailLogs?.[0]?.subject?.trim() || item.title;
    const ok = await confirmAction({
      title: 'Gửi email đã duyệt?',
      text: `Người nhận: ${savedRecipient}\nTiêu đề: ${savedSubject}`,
      confirmText: 'Gửi email',
    });
    if (!ok) return;

    setSendingId(item.id);
    try {
      const res = await sendApprovalEmail(item.id, {});
      if (res.success) {
        void notifySuccess(res.message || `Đã gửi email tới ${savedRecipient}.`);
        await fetchApprovals();
      } else {
        void notifyError(res.message || 'Không thể gửi email.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi gửi email.');
    } finally {
      setSendingId(null);
    }
  };

  const handleSubmitSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailTarget) return;
    const recipient = emailForm.recipient.trim();
    if (!recipient) {
      void notifyError('Vui lòng nhập email người nhận.');
      return;
    }

    setIsSendingEmail(true);
    try {
      const res = await sendApprovalEmail(emailTarget.id, { recipient });
      if (res.success) {
        void notifySuccess(res.message || `Đã gửi email tới ${recipient}.`);
        setEmailTarget(null);
        await fetchApprovals();
      } else {
        void notifyError(res.message || 'Không thể gửi email.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi gửi email.');
    } finally {
      setIsSendingEmail(false);
    }
  };

  return (
    <ApprovalsContent
      approvals={approvals}
      pendingCount={pendingCount}
      totalApprovals={totalApprovals}
      approvalPage={approvalPage}
      approvalTotalPages={approvalTotalPages}
      isLoadingApprovals={isLoadingApprovals}
      approvalSearch={approvalSearch}
      onChangeApprovalSearch={(v) => {
        setApprovalSearch(v);
        setApprovalPage(1);
      }}
      statusFilter={statusFilter}
      onChangeStatusFilter={(v) => {
        setStatusFilter(v);
        setApprovalPage(1);
      }}
      typeFilter={typeFilter}
      onChangeTypeFilter={(v) => {
        setTypeFilter(v);
        setApprovalPage(1);
      }}
      onChangeApprovalPage={setApprovalPage}
      onRefreshApprovals={() => {
        void fetchApprovals();
      }}
      processingId={processingId}
      sendingId={sendingId}
      onApprove={(item) => void handleApprove(item)}
      onSendEmailClick={(item) => void handleSendEmailClick(item)}
      detailTarget={detailTarget}
      taxDetailTab={taxDetailTab}
      onChangeTaxDetailTab={setTaxDetailTab}
      onExportTaxExcel={(id) => void handleExportTaxExcel(id)}
      onOpenDetail={handleOpenDetail}
      onCloseDetail={() => setDetailTarget(null)}
      editTarget={editTarget}
      editForm={editForm}
      isUpdatingApproval={isUpdatingApproval}
      onOpenEdit={handleOpenEditApproval}
      onCloseEdit={() => setEditTarget(null)}
      onChangeEditForm={setEditForm}
      onSubmitEdit={handleSubmitEditApproval}
      rejectTarget={rejectTarget}
      rejectionReason={rejectionReason}
      isRejecting={isRejecting}
      onOpenReject={handleOpenReject}
      onCloseReject={() => setRejectTarget(null)}
      onChangeRejectionReason={setRejectionReason}
      onSubmitReject={handleSubmitReject}
      emailTarget={emailTarget}
      emailForm={emailForm}
      isSendingEmail={isSendingEmail}
      onCloseSendEmail={() => setEmailTarget(null)}
      onChangeEmailForm={setEmailForm}
      onSubmitSendEmail={handleSubmitSendEmail}
    />
  );
};
