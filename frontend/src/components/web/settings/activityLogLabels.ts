// src/components/web/settings/activityLogLabels.ts

export const ENTITY_TYPE_LABELS: Record<string, string> = {
  APPROVAL_REQUEST: 'Phê duyệt / Tờ khai',
  CUSTOMER: 'Khách hàng',
  SERVICE: 'Danh mục dịch vụ',
  QUOTATION: 'Báo giá',
  CONTRACT: 'Hợp đồng / Nghiệm thu',
  PURCHASE_INVOICE: 'Hóa đơn đầu vào',
  SALES_INVOICE: 'Hóa đơn đầu ra',
  PAYMENT: 'Thanh toán công nợ',
  EXPENSE: 'Chi phí',
  BANK_ACCOUNT: 'Tài khoản ngân hàng',
  BANK_STATEMENT: 'Sao kê ngân hàng',
  BANK_RECONCILIATION: 'Đối chiếu ngân hàng',
  LEGAL_OBLIGATION: 'Nghĩa vụ pháp lý',
  LEGAL_OBLIGATION_PERIOD: 'Kỳ nghĩa vụ',
  EMAIL_ACCOUNT: 'Tài khoản email',
  EMAIL_MESSAGE: 'Hộp thư email',
  EMAIL_LOG: 'Lịch sử gửi email',
  DOCUMENT: 'Kho tài liệu',
  REPORT: 'Báo cáo tài chính',
  AUTH: 'Xác thực hệ thống',
  USER: 'Tài khoản người dùng',
  COMPANY: 'Hồ sơ doanh nghiệp',
};

export const ACTION_LABELS: Record<string, string> = {
  // Xác thực & Hệ thống
  LOGIN_SUCCESS: 'Đăng nhập',
  LOGIN_FAILED: 'Đăng nhập thất bại',
  SUPER_ADMIN_LOGIN_SUCCESS: 'Quản trị viên đăng nhập',
  SUPER_ADMIN_LOGIN_FAILED: 'Quản trị viên đăng nhập thất bại',
  LOGOUT: 'Đăng xuất',
  CHANGE_PASSWORD: 'Đổi mật khẩu',
  UPDATE_COMPANY: 'Cập nhật hồ sơ công ty',
  ADMIN_CREATE_COMPANY: 'Tạo doanh nghiệp mới',
  ADMIN_UPDATE_COMPANY: 'Cập nhật doanh nghiệp',
  ADMIN_LOCK_COMPANY: 'Khóa doanh nghiệp',
  ADMIN_UNLOCK_COMPANY: 'Mở khóa doanh nghiệp',
  ADMIN_DELETE_COMPANY: 'Xóa doanh nghiệp',
  ADMIN_RESET_USER_PASSWORD: 'Đặt lại mật khẩu người dùng',

  // Khách hàng & Dịch vụ
  CREATE_CUSTOMER: 'Thêm khách hàng',
  UPDATE_CUSTOMER: 'Cập nhật khách hàng',
  DELETE_CUSTOMER: 'Xóa / ngừng khách hàng',
  CREATE_SERVICE: 'Thêm dịch vụ',
  UPDATE_SERVICE: 'Cập nhật dịch vụ',
  UPDATE_SERVICE_PRICE: 'Cập nhật đơn giá dịch vụ',
  UPDATE_SERVICE_STATUS: 'Đổi trạng thái dịch vụ',
  DELETE_SERVICE: 'Xóa / ngừng dịch vụ',

  // Báo giá, Hợp đồng & Nghiệm thu
  CREATE_QUOTATION: 'Tạo báo giá',
  UPDATE_QUOTATION: 'Cập nhật báo giá',
  CHANGE_QUOTATION_STATUS: 'Đổi trạng thái báo giá',
  SEND_QUOTATION_EMAIL: 'Gửi email báo giá',
  CONVERT_TO_CONTRACT: 'Chuyển báo giá thành hợp đồng',
  DELETE_QUOTATION: 'Xóa báo giá',
  CREATE_CONTRACT: 'Tạo hợp đồng',
  UPDATE_CONTRACT: 'Cập nhật hợp đồng',
  DELETE_CONTRACT: 'Xóa hợp đồng',
  SIGN_CONTRACT_SANDBOX: 'Ký số hợp đồng',
  CREATE_ACCEPTANCE_RECORD: 'Tạo biên bản nghiệm thu',
  UPDATE_ACCEPTANCE_RECORD: 'Cập nhật nghiệm thu',
  ATTACH_ACCEPTANCE_EVIDENCE: 'Đính kèm minh chứng nghiệm thu',

  // Hóa đơn, Công nợ & Chi phí
  SYNC_DEMO_PURCHASE_INVOICES: 'Đồng bộ hóa đơn mẫu',
  UPLOAD_PURCHASE_INVOICE: 'Tải lên hóa đơn đầu vào',
  UPDATE_PURCHASE_INVOICE: 'Cập nhật hóa đơn đầu vào',
  CONFIRM_PURCHASE_INVOICE: 'Xác nhận hóa đơn đầu vào',
  REJECT_PURCHASE_INVOICE: 'Từ chối hóa đơn đầu vào',
  CREATE_SALES_INVOICE: 'Tạo hóa đơn đầu ra',
  CREATE_SALES_INVOICE_FROM_ACCEPTANCE: 'Xuất hóa đơn từ nghiệm thu',
  UPDATE_SALES_INVOICE: 'Cập nhật hóa đơn đầu ra',
  ISSUE_SALES_INVOICE: 'Phát hành hóa đơn đầu ra',
  CANCEL_SALES_INVOICE: 'Hủy hóa đơn đầu ra',
  RECORD_PENDING_PAYMENT: 'Ghi nhận chuyển khoản chờ sao kê',
  RECORD_PAYMENT: 'Ghi nhận thanh toán',
  DELETE_PENDING_PAYMENT: 'Hủy chuyển khoản chờ sao kê',
  AI_DRAFT_DEBT_REMINDER: 'AI soạn email nhắc nợ',
  SEND_REMINDER_EMAIL: 'Gửi email nhắc nợ',
  APPROVE_AND_SEND_DEBT_REMINDER: 'Duyệt & gửi nhắc nợ',
  CREATE_EXPENSE: 'Tạo chi phí',
  UPDATE_EXPENSE: 'Cập nhật chi phí',
  DELETE_EXPENSE: 'Xóa chi phí',

  // Ngân hàng & Đối chiếu
  CREATE_BANK_ACCOUNT: 'Thêm tài khoản ngân hàng',
  UPDATE_BANK_ACCOUNT: 'Cập nhật tài khoản ngân hàng',
  UPDATE_BANK_ACCOUNT_STATUS: 'Đổi trạng thái tài khoản ngân hàng',
  DELETE_BANK_ACCOUNT: 'Xóa tài khoản ngân hàng',
  UPLOAD_BANK_STATEMENT: 'Tải lên sao kê ngân hàng',
  DELETE_BANK_STATEMENT: 'Xóa sao kê ngân hàng',
  CONFIRM_BANK_RECONCILIATION: 'Xác nhận đối chiếu',
  REJECT_BANK_RECONCILIATION: 'Từ chối đối chiếu',
  REMOVE_BANK_RECONCILIATION: 'Hủy đối chiếu',

  // Thuế, Pháp lý, Phê duyệt & Báo cáo
  CREATE_TAX_DECLARATION_DRAFT: 'Lập nháp tờ khai thuế',
  UPDATE_TAX_DECLARATION_DRAFT: 'Cập nhật nháp tờ khai thuế',
  APPROVE_TAX_DECLARATION: 'Phê duyệt tờ khai thuế',
  REJECT_TAX_DECLARATION: 'Từ chối tờ khai thuế',
  CREATE_LEGAL_OBLIGATION: 'Tạo nghĩa vụ pháp lý',
  UPDATE_LEGAL_OBLIGATION: 'Cập nhật nghĩa vụ pháp lý',
  DELETE_LEGAL_OBLIGATION: 'Xóa nghĩa vụ pháp lý',
  CREATE_LEGAL_OBLIGATION_PERIOD: 'Tạo kỳ nghĩa vụ',
  UPDATE_LEGAL_OBLIGATION_PERIOD: 'Cập nhật kỳ nghĩa vụ',
  COMPLETE_LEGAL_OBLIGATION_PERIOD: 'Hoàn thành kỳ nghĩa vụ',
  DELETE_LEGAL_OBLIGATION_PERIOD: 'Xóa kỳ nghĩa vụ',
  UPDATE_APPROVAL_DRAFT: 'Cập nhật bản nháp phê duyệt',
  REVOKE_APPROVAL_ON_EDIT: 'Thu hồi duyệt để duyệt lại',
  APPROVE_REQUEST: 'Phê duyệt yêu cầu',
  REJECT_REQUEST: 'Từ chối yêu cầu',
  SEND_APPROVED_EMAIL: 'Gửi email đã duyệt',
  SEND_EMAIL_FAILED: 'Gửi email thất bại',
  EXPORT_REPORT: 'Xuất báo cáo Excel',

  // Hộp thư Email & Tài liệu
  CONNECT_EMAIL_ACCOUNT: 'Kết nối tài khoản email',
  CONNECT_EMAIL_FAILED: 'Kết nối email thất bại',
  TEST_EMAIL_CONNECTION: 'Kiểm tra kết nối email',
  TEST_EMAIL_CONNECTION_FAILED: 'Kiểm tra kết nối thất bại',
  DISCONNECT_EMAIL_ACCOUNT: 'Ngắt kết nối email',
  DELETE_EMAIL_ACCOUNT: 'Xóa tài khoản email',
  SYNC_EMAILS: 'Đồng bộ hộp thư email',
  SYNC_EMAIL_FAILED: 'Đồng bộ email thất bại',
  CLASSIFY_EMAIL: 'Phân loại email',
  ARCHIVE_EMAIL_ATTACHMENT: 'Lưu đính kèm vào kho',
  IMPORT_INVOICE_FROM_EMAIL: 'Nhập hóa đơn từ email',
  IMPORT_INVOICE_FROM_EMAIL_FAILED: 'Nhập hóa đơn từ email thất bại',
  UPLOAD_DOCUMENT: 'Tải lên tài liệu',
  DELETE_DOCUMENT: 'Xóa tài liệu',
};

const ENUM_TRANSLATIONS: Record<string, string> = {
  INVOICE: 'Hóa đơn',
  CUSTOMER: 'Khách hàng',
  CONTRACT: 'Hợp đồng',
  OTHER: 'Khác',
  DRAFT: 'Bản nháp',
  SENT: 'Đã gửi',
  ACCEPTED: 'Khách đồng ý',
  REJECTED: 'Từ chối',
  EXPIRED: 'Hết hạn',
  CONVERTED: 'Đã lập hợp đồng',
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
};

export const getEntityLabel = (entityType: string): string =>
  ENTITY_TYPE_LABELS[entityType] || entityType;

export const getActionLabel = (action: string): string =>
  ACTION_LABELS[action] || action;

export const getActionBadgeClass = (action: string): string => {
  if (action.endsWith('_FAILED') || action.startsWith('REJECT_')) {
    return 'logs-badge logs-badge--danger';
  }
  if (
    action.startsWith('DELETE_') ||
    action.startsWith('REMOVE_') ||
    action.startsWith('CANCEL_') ||
    action.startsWith('DISCONNECT_') ||
    action.startsWith('REVOKE_') ||
    action.includes('_LOCK_')
  ) {
    return 'logs-badge logs-badge--amber';
  }
  return 'logs-badge';
};

/**
 * Chuẩn hóa một số mã enum hoặc lỗi kỹ thuật tiếng Anh cũ trong mô tả nhật ký sang tiếng Việt dễ đọc.
 */
export const formatActivityDescription = (description?: string | null): string => {
  if (!description) return '—';

  let text = description.trim();

  // Chuẩn hóa mô tả lịch sử cũ chứa ID người dùng nội bộ hoặc mã nhà cung cấp email thô
  text = text.replace(
    /^Người dùng ID #\d+\s+đăng xuất khỏi hệ thống$/i,
    'Đăng xuất khỏi hệ thống',
  );
  text = text
    .replace(/\s*\(GMAIL\)/g, ' (Gmail)')
    .replace(/\s*\(OUTLOOK\)/g, ' (Outlook)')
    .replace(/\s*\(CUSTOM\)/g, ' (IMAP/SMTP tùy chỉnh)');

  // Rút gọn chuỗi lỗi thô từ Gmail / IMAP trong các bản ghi lịch sử cũ
  text = text.replace(
    /:\s*Invalid login:.*$/i,
    ': Sai thông tin đăng nhập email hoặc mật khẩu ứng dụng',
  );
  text = text.replace(
    /:\s*Command failed\b.*$/i,
    ': Cấu hình chưa đúng hoặc kết nối thất bại',
  );

  // Dịch các mã trạng thái/phân loại tiếng Anh hay xuất hiện sau từ khóa "từ / sang / về"
  text = text.replace(
    /\b(từ|sang|về)\s+(INVOICE|CUSTOMER|CONTRACT|OTHER|DRAFT|SENT|ACCEPTED|REJECTED|EXPIRED|CONVERTED|PENDING|APPROVED)\b/g,
    (_, prep: string, token: string) =>
      `${prep} ${ENUM_TRANSLATIONS[token] || token}`,
  );

  return text;
};
