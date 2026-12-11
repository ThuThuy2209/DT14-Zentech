// src/pages/approvals/ApprovalsPage.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  approveRequest,
  getApprovalEmailLogs,
  getApprovals,
  rejectRequest,
  sendApprovalEmail,
  type ApprovalEmailLogItem,
  type ApprovalRequestItem,
} from '../../services/approvalService';
import type {
  ApprovalsMainTab,
  ApprovalStatusFilter,
  ApprovalToastState,
  ApprovalTypeFilter,
  EmailSendStatusFilter,
  SendApprovalEmailForm,
} from './approvals.types';
import { ApprovalsContent } from '../../components/web/approvals/ApprovalsContent';

interface ApprovalsPageProps {
  onNavigate?: (tab: string) => void;
}

export const ApprovalsPage: React.FC<ApprovalsPageProps> = ({ onNavigate }) => {
  const [mainTab, setMainTab] = useState<ApprovalsMainTab>('requests');
  const [toast, setToast] = useState<ApprovalToastState | null>(null);

  // Tab 1: Yêu cầu phê duyệt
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
  const [detailTarget, setDetailTarget] = useState<ApprovalRequestItem | null>(null);

  const [rejectTarget, setRejectTarget] = useState<ApprovalRequestItem | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [isRejecting, setIsRejecting] = useState<boolean>(false);

  const [emailTarget, setEmailTarget] = useState<ApprovalRequestItem | null>(null);
  const [emailForm, setEmailForm] = useState<SendApprovalEmailForm>({
    recipient: '',
    subject: '',
    content: '',
  });
  const [isSendingEmail, setIsSendingEmail] = useState<boolean>(false);

  // Tab 2: Nhật ký gửi Email
  const [emailLogs, setEmailLogs] = useState<ApprovalEmailLogItem[]>([]);
  const [totalEmailLogs, setTotalEmailLogs] = useState<number>(0);
  const [emailLogPage, setEmailLogPage] = useState<number>(1);
  const [emailLogTotalPages, setEmailLogTotalPages] = useState<number>(1);
  const [isLoadingLogs, setIsLoadingLogs] = useState<boolean>(false);
  const [logSearch, setLogSearch] = useState<string>('');
  const [sendStatusFilter, setSendStatusFilter] = useState<EmailSendStatusFilter>('ALL');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [selectedLog, setSelectedLog] = useState<ApprovalEmailLogItem | null>(null);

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
        setApprovalTotalPages(res.data.totalPages || 1);
      } else {
        setToast({
          type: 'error',
          message: res.message || 'Không thể tải danh sách yêu cầu phê duyệt',
        });
      }
    } catch {
      setToast({
        type: 'error',
        message: 'Không thể kết nối tới máy chủ để tải phê duyệt.',
      });
    } finally {
      setIsLoadingApprovals(false);
    }
  }, [approvalPage, statusFilter, typeFilter, approvalSearch]);

  const fetchEmailLogs = useCallback(async () => {
    setIsLoadingLogs(true);
    try {
      const res = await getApprovalEmailLogs({
        page: emailLogPage,
        limit: 15,
        sendStatus: sendStatusFilter === 'ALL' ? undefined : sendStatusFilter,
        search: logSearch.trim() || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });

      if (res.success && res.data) {
        setEmailLogs(res.data.items || []);
        setTotalEmailLogs(res.data.total || 0);
        setEmailLogTotalPages(res.data.totalPages || 1);
      } else {
        setToast({
          type: 'error',
          message: res.message || 'Không thể tải nhật ký gửi email',
        });
      }
    } catch {
      setToast({
        type: 'error',
        message: 'Không thể kết nối tới máy chủ để tải nhật ký email.',
      });
    } finally {
      setIsLoadingLogs(false);
    }
  }, [emailLogPage, sendStatusFilter, logSearch, fromDate, toDate]);

  useEffect(() => {
    if (mainTab === 'requests') {
      void fetchApprovals();
    } else {
      void fetchEmailLogs();
    }
  }, [mainTab, fetchApprovals, fetchEmailLogs]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleApprove = async (item: ApprovalRequestItem) => {
    setProcessingId(item.id);
    try {
      const res = await approveRequest(item.id);
      if (res.success) {
        setToast({
          type: 'success',
          message: res.message || `Đã phê duyệt yêu cầu "${item.title}"`,
        });
        await fetchApprovals();
      } else {
        setToast({
          type: 'error',
          message: res.message || 'Không thể phê duyệt yêu cầu này',
        });
      }
    } catch {
      setToast({ type: 'error', message: 'Lỗi kết nối khi phê duyệt yêu cầu.' });
    } finally {
      setProcessingId(null);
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
      setToast({ type: 'error', message: 'Vui lòng nhập lý do từ chối.' });
      return;
    }

    setIsRejecting(true);
    try {
      const res = await rejectRequest(rejectTarget.id, rejectionReason.trim());
      if (res.success) {
        setToast({
          type: 'success',
          message: res.message || `Đã từ chối yêu cầu "${rejectTarget.title}"`,
        });
        setRejectTarget(null);
        await fetchApprovals();
      } else {
        setToast({
          type: 'error',
          message: res.message || 'Không thể từ chối yêu cầu',
        });
      }
    } catch {
      setToast({ type: 'error', message: 'Lỗi kết nối khi từ chối yêu cầu.' });
    } finally {
      setIsRejecting(false);
    }
  };

  const handleOpenSendEmail = (item: ApprovalRequestItem) => {
    setEmailTarget(item);
    setEmailForm({
      recipient: '',
      subject: item.title || '',
      content: item.content || '',
    });
  };

  const handleSubmitSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailTarget) return;
    if (!emailForm.recipient.trim()) {
      setToast({ type: 'error', message: 'Vui lòng nhập email người nhận.' });
      return;
    }

    setIsSendingEmail(true);
    try {
      const res = await sendApprovalEmail(emailTarget.id, {
        recipient: emailForm.recipient.trim(),
        subject: emailForm.subject.trim() || undefined,
        content: emailForm.content.trim() || undefined,
      });
      if (res.success) {
        setToast({
          type: 'success',
          message: res.message || `Đã gửi email thông báo tới ${emailForm.recipient.trim()}`,
        });
        setEmailTarget(null);
        await fetchApprovals();
      } else {
        setToast({
          type: 'error',
          message: res.message || 'Không thể gửi email từ yêu cầu phê duyệt này',
        });
      }
    } catch {
      setToast({ type: 'error', message: 'Lỗi kết nối khi gửi email.' });
    } finally {
      setIsSendingEmail(false);
    }
  };

  return (
    <ApprovalsContent
      onNavigate={onNavigate}
      mainTab={mainTab}
      onChangeMainTab={setMainTab}
      toast={toast}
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
      onApprove={handleApprove}
      detailTarget={detailTarget}
      onOpenDetail={setDetailTarget}
      onCloseDetail={() => setDetailTarget(null)}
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
      onOpenSendEmail={handleOpenSendEmail}
      onCloseSendEmail={() => setEmailTarget(null)}
      onChangeEmailForm={setEmailForm}
      onSubmitSendEmail={handleSubmitSendEmail}
      emailLogs={emailLogs}
      totalEmailLogs={totalEmailLogs}
      emailLogPage={emailLogPage}
      emailLogTotalPages={emailLogTotalPages}
      isLoadingLogs={isLoadingLogs}
      logSearch={logSearch}
      onChangeLogSearch={(v) => {
        setLogSearch(v);
        setEmailLogPage(1);
      }}
      sendStatusFilter={sendStatusFilter}
      onChangeSendStatusFilter={(v) => {
        setSendStatusFilter(v);
        setEmailLogPage(1);
      }}
      fromDate={fromDate}
      toDate={toDate}
      onChangeFromDate={(v) => {
        setFromDate(v);
        setEmailLogPage(1);
      }}
      onChangeToDate={(v) => {
        setToDate(v);
        setEmailLogPage(1);
      }}
      onChangeEmailLogPage={setEmailLogPage}
      onRefreshLogs={() => {
        void fetchEmailLogs();
      }}
      selectedLog={selectedLog}
      onSelectLog={setSelectedLog}
      onCloseLogDetail={() => setSelectedLog(null)}
    />
  );
};
