import {
  DEFAULT_AI_AGENT_TIMEOUT_MS,
  resolveAiServiceEndpoint,
} from '../../../common/utils/ai-service.util.js';

export interface AiBusinessContext {
  company: {
    company_id?: string | null;
    company_tax_id?: string;
    company_name: string;
    tax_code: string;
    representative: string;
  };
  financial_summary: {
    total_revenue: number;
    total_collected: number;
    total_purchase_cost: number;
    total_operating_expense: number;
    total_outstanding_receivables: number;
    total_overdue_receivables: number;
    overdue_invoices_count: number;
    needs_review_purchase_invoices_count: number;
  };
  overdue_invoices: {
    customer_name: string;
    invoice_no: string;
    amount: number;
    overdue_days: number;
    due_date: string | null;
    installments?: {
      label: string;
      due_date: string | null;
      remaining_amount: number;
      overdue_days: number;
    }[];
  }[];
  needs_review_invoices?: {
    invoice_no: string;
    supplier_name: string;
    total_amount: number;
    reason: string;
  }[];
  bank_summary?: {
    total_balance: number;
    accounts: {
      bank_name: string;
      account_number_masked: string;
      balance: number;
    }[];
  };
  latest_tax_declaration?: {
    period_name: string;
    status: string;
    item40_tax_payable: number;
    item43_tax_carried_forward: number;
  };
  upcoming_obligations: {
    title: string;
    period_name: string;
    due_date: string;
    computed_status: string;
    days_remaining: number;
    legal_basis: string | null;
  }[];
  debt_reminder_approvals: {
    invoice_no: string;
    status: string;
  }[];
}

export interface AiChatRequestPayload {
  message: string;
  history: { role: 'user' | 'model'; content: string }[];
  context_type: string;
  business_context: AiBusinessContext;
}

export interface AiChatClientResult {
  source: 'AI_SERVICE' | 'LOCAL_FALLBACK';
  reply: string;
  sourceReference: string;
  disclaimer: string;
  interactionType: string;
  suggestedAction?: string | null;
  targetInvoiceNo?: string | null;
  fallbackReason?: string;
}

const DEFAULT_CHAT_DISCLAIMER =
  'Thông tin do AI cung cấp chỉ mang tính chất tham khảo hỗ trợ vận hành, cần kiểm tra căn cứ pháp lý trước khi áp dụng chính thức.';

const DEFAULT_CHAT_SOURCE =
  'Dữ liệu sổ sách nội bộ OPC SmartOffice & Thông tư 133/2016/TT-BTC, Luật Quản lý thuế 38/2019/QH14.';

function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')} VNĐ`;
}

// build lại câu trả lời nếu gọi ai lôi (lấy giá trị mặc định)
function buildLocalFallbackChatReply(
  payload: AiChatRequestPayload,
  fallbackReason: string,
): AiChatClientResult {
  // đưa câu hỏi người dùng về chữ thường
  const q = payload.message.toLowerCase();
  //dữ liệu gọn lại thôi
  const ctx = payload.business_context;
  const fin = ctx.financial_summary;

  // nếu câu hỏi người dùng trong có từ khóa trong mảng này
  if (
    [
      'quá hạn',
      'khách hàng nợ',
      'ai nợ',
      'công nợ',
      'nhắc nợ',
      'chậm thanh toán',
    ].some((kw) => q.includes(kw))
  ) {
    // Kiểm tra xem công ty có thực sự đang bị khách nào nợ quá hạn không
    // lấy 3 hóa đơn đầu tiền nối lại 1 đoạn text dài thôi
    if (ctx.overdue_invoices.length > 0) {
      const lines = ctx.overdue_invoices
        .slice(0, 3)
        .map(
          (inv) =>
            `• ${inv.customer_name} — Hóa đơn #${inv.invoice_no}: còn nợ ${formatVnd(inv.amount)} (quá hạn ${inv.overdue_days} ngày)`,
        )
        .join('\n');
      return {
        source: 'LOCAL_FALLBACK',
        reply: `Qua đối chiếu sổ công nợ của ${ctx.company.company_name}, hiện có ${fin.overdue_invoices_count} hóa đơn quá hạn (tổng ${formatVnd(fin.total_overdue_receivables)}):\n${lines}\n\nBạn có thể tạo bản nháp email nhắc nợ và phê duyệt gửi tại mục Công nợ & Phê duyệt.`,
        sourceReference:
          'Sổ theo dõi công nợ phải thu (Sales Invoices) & Điều 53 Thông tư 133/2016/TT-BTC.',
        disclaimer:
          'Lưu ý (FR-107, BR-21): Email nhắc nợ chỉ được gửi sau khi chủ doanh nghiệp kiểm tra và phê duyệt.',
        interactionType: 'DEBT_REMINDER_ADVISORY',
        fallbackReason,
      };
    }

    return {
      source: 'LOCAL_FALLBACK',
      reply: `Hiện tại ${ctx.company.company_name} không có khoản công nợ phải thu nào bị quá hạn. Tổng số dư phải thu trong hạn là ${formatVnd(fin.total_outstanding_receivables)}.`,
      sourceReference: 'Sổ theo dõi công nợ phải thu (Sales Invoices).',
      disclaimer: DEFAULT_CHAT_DISCLAIMER,
      interactionType: 'DEBT_REMINDER_ADVISORY',
      fallbackReason,
    };
  }

  // 2. Nhánh hỏi về thuế / bảo hiểm / hạn nộp tờ khai
  if (
    [
      'thuế',
      'bhxh',
      'bảo hiểm',
      'môn bài',
      'nghĩa vụ',
      'hạn nộp',
      'tờ khai',
    ].some((kw) => q.includes(kw))
  ) {
    // Lấy tối đa 4 kỳ nghĩa vụ sắp tới hạn/quá hạn nối thành danh sách (nếu có)
    const obligationLines =
      ctx.upcoming_obligations.length > 0
        ? `\nCác kỳ nghĩa vụ cần chú ý trên lịch hệ thống:\n${ctx.upcoming_obligations
            .slice(0, 4)
            .map(
              (ob) =>
                `• ${ob.title} (${ob.period_name}) — hạn ${ob.due_date} [${ob.computed_status}]`,
            )
            .join('\n')}`
        : '';

    return {
      source: 'LOCAL_FALLBACK',
      reply: `Thông tin tra cứu nhanh về nghĩa vụ thuế & bảo hiểm định kỳ:\n• Thuế GTGT / TNDN tạm tính theo quý: hạn nộp chậm nhất ngày cuối cùng của tháng đầu quý tiếp theo.\n• Bảo hiểm xã hội bắt buộc: hạn trích nộp chậm nhất ngày cuối cùng hằng tháng.\n• Lệ phí môn bài: hạn nộp chậm nhất ngày 30/01 hằng năm.${obligationLines}`,
      sourceReference:
        'Điều 44 Luật Quản lý thuế số 38/2019/QH14 & Quyết định 595/QĐ-BHXH.',
      disclaimer:
        'Lưu ý (FR-107, BR-25): Thời hạn pháp lý cụ thể cần được chủ doanh nghiệp kiểm tra căn cứ áp dụng trước khi xác nhận.',
      interactionType: 'LEGAL_TAX_ADVISORY',
      fallbackReason,
    };
  }

  // 3. Nhánh hỏi về doanh thu / chi phí / dòng tiền / hóa đơn
  if (
    ['dòng tiền', 'doanh thu', 'chi phí', 'hóa đơn', 'tài chính'].some((kw) =>
      q.includes(kw),
    )
  ) {
    return {
      source: 'LOCAL_FALLBACK',
      reply: `Tổng hợp số liệu hiện tại của ${ctx.company.company_name}: Doanh thu phát hành ${formatVnd(fin.total_revenue)} (đã thu ${formatVnd(fin.total_collected)}), chi phí hóa đơn mua vào hợp lệ ${formatVnd(fin.total_purchase_cost)}, chi phí vận hành ${formatVnd(fin.total_operating_expense)}. Số hóa đơn đầu vào cần kiểm tra lại (trùng hoặc lệch MST): ${fin.needs_review_purchase_invoices_count}.`,
      sourceReference: DEFAULT_CHAT_SOURCE,
      disclaimer: DEFAULT_CHAT_DISCLAIMER,
      interactionType: 'LEGAL_QA',
      fallbackReason,
    };
  }

  // 4. Nhánh mặc định (câu hỏi không khớp từ khóa nào ở trên) -> báo số liệu tổng quan & nhắc AI đang ngoại tuyến
  return {
    source: 'LOCAL_FALLBACK',
    reply: `Hệ thống đã ghi nhận câu hỏi "${payload.message}". Hiện dịch vụ AI phân tích chuyên sâu đang tạm thời ngoại tuyến; theo dữ liệu sổ sách nội bộ, ${ctx.company.company_name} đang có ${fin.overdue_invoices_count} khoản nợ quá hạn và ${ctx.upcoming_obligations.length} kỳ nghĩa vụ pháp lý cần theo dõi. Vui lòng đối chiếu thêm Thông tư 133/2016/TT-BTC và Luật Quản lý thuế 38/2019/QH14.`,
    sourceReference: DEFAULT_CHAT_SOURCE,
    disclaimer: DEFAULT_CHAT_DISCLAIMER,
    interactionType: 'LEGAL_QA',
    fallbackReason,
  };
}

/**
 * Gửi câu hỏi & ngữ cảnh nghiệp vụ sang `ai_service` (`POST /api/v1/ai/agent/chat`).
 * Tự động fallback sang phản hồi nội bộ từ dữ liệu DB thật nếu `ai_service` ngoại tuyến hoặc quá thời gian chờ.
 */
export async function fetchAiAssistantChat(
  payload: AiChatRequestPayload,
  aiServiceBaseUrl?: string,
): Promise<AiChatClientResult> {
  // đường dẫn endpoint api đầy đủ của ai
  const endpoint = resolveAiServiceEndpoint(aiServiceBaseUrl, '/agent/chat');
  // dùng để ra lệnh hủy bỏ HTTP request fetch đang chạy giữa chừng.
  const controller = new AbortController();
  //thời gian chờ ai trả lời
  const timeoutId = setTimeout(
    () => controller.abort(),
    DEFAULT_AI_AGENT_TIMEOUT_MS,
  );

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`AI Service trả mã lỗi HTTP ${response.status}`);
    }

    const body = (await response.json()) as {
      success?: boolean;
      message?: string;
      data?: Record<string, unknown>;
    };
    const data = body?.data ?? (body as unknown as Record<string, unknown>);

    if (!data || typeof data.reply !== 'string' || !data.reply.trim()) {
      throw new Error(
        body?.message || 'Phản hồi từ AI Service không có trường reply hợp lệ',
      );
    }

    return {
      source: 'AI_SERVICE',
      reply: data.reply.trim(),
      // có dữ liệu trả về thì lấy, k có thì lấy từ default
      sourceReference:
        typeof data.source_reference === 'string' &&
        data.source_reference.trim()
          ? data.source_reference.trim()
          : DEFAULT_CHAT_SOURCE,
      disclaimer:
        typeof data.disclaimer === 'string' && data.disclaimer.trim()
          ? data.disclaimer.trim()
          : DEFAULT_CHAT_DISCLAIMER,
      interactionType:
        typeof data.interaction_type === 'string' &&
        data.interaction_type.trim()
          ? data.interaction_type.trim()
          : 'LEGAL_QA',
      suggestedAction:
        typeof data.suggested_action === 'string' &&
        data.suggested_action.trim()
          ? data.suggested_action.trim()
          : null,
      targetInvoiceNo:
        typeof data.target_invoice_no === 'string' &&
        data.target_invoice_no.trim()
          ? data.target_invoice_no.trim()
          : null,
    };
  } catch (error) {
    const reason =
      error instanceof Error && error.name === 'AbortError'
        ? `Quá thời gian chờ AI Service (${DEFAULT_AI_AGENT_TIMEOUT_MS / 1000}s)`
        : error instanceof Error
          ? error.message
          : 'Không kết nối được tới AI Service';

    return buildLocalFallbackChatReply(payload, reason);
  } finally {
    clearTimeout(timeoutId);
  }
}
