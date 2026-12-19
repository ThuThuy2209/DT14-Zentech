import {
  DEFAULT_AI_AGENT_TIMEOUT_MS,
  resolveAiServiceEndpoint,
} from '../../../common/utils/ai-service.util.js';

export interface WeeklySummaryRequestPayload {
  company_id?: string | null;
  company_tax_id?: string;
  company_name?: string;
  period: string;
  total_revenue: number;
  total_expense: number;
  net_cashflow: number;
  overdue_receivables: {
    customer_name: string;
    invoice_no: string;
    amount: number;
    overdue_days: number;
  }[];
  upcoming_obligations: {
    title: string;
    deadline: string;
    estimated_amount: number;
  }[];
}

export interface WeeklyFinancialSummaryResult {
  source: 'AI_SERVICE' | 'LOCAL_FALLBACK';
  period: string;
  executiveSummary: string;
  keyMetrics: {
    totalRevenue: number;
    totalExpense: number;
    netCashflow: number;
    profitMargin: string;
    overdueCount: number;
    overdueTotalAmount: number;
    upcomingObligationsCount: number;
  };
  risksAndAlerts: string[];
  actionRecommendations: string[];
  disclaimer: string;
  auditExplanation: string;
  fallbackReason?: string;
}

const DEFAULT_DISCLAIMER =
  'Lưu ý (FR-107): Báo cáo tóm tắt được khởi tạo tự động bởi AI nhằm mục đích tham khảo hỗ trợ quản trị, không thay thế cho báo cáo tài chính chính thức.';

const DEFAULT_AUDIT =
  'Hệ thống tổng hợp doanh thu, chi phí, công nợ quá hạn và nghĩa vụ pháp lý tuần để phân tích điều hành (BR-AI-07).';

const AI_SUMMARY_TIMEOUT_MS = DEFAULT_AI_AGENT_TIMEOUT_MS;

function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')} VNĐ`;
}

function resolveWeeklySummaryUrl(baseUrl?: string): string {
  return resolveAiServiceEndpoint(baseUrl, '/agent/weekly-financial-summary');
}

function buildKeyMetrics(
  payload: WeeklySummaryRequestPayload,
  rawMetrics?: Record<string, unknown>,
): WeeklyFinancialSummaryResult['keyMetrics'] {
  const overdueTotalAmount = payload.overdue_receivables.reduce(
    (sum, item) => sum + item.amount,
    0,
  );
  const profitMargin =
    payload.total_revenue > 0
      ? `${((payload.net_cashflow / payload.total_revenue) * 100).toFixed(1)}%`
      : '0.0%';

  return {
    totalRevenue: Number(rawMetrics?.total_revenue ?? payload.total_revenue),
    totalExpense: Number(rawMetrics?.total_expense ?? payload.total_expense),
    netCashflow: Number(rawMetrics?.net_cashflow ?? payload.net_cashflow),
    profitMargin:
      typeof rawMetrics?.profit_margin === 'string' &&
      rawMetrics.profit_margin.trim()
        ? rawMetrics.profit_margin
        : profitMargin,
    overdueCount: payload.overdue_receivables.length,
    overdueTotalAmount,
    upcomingObligationsCount: payload.upcoming_obligations.length,
  };
}

function buildLocalFallbackSummary(
  payload: WeeklySummaryRequestPayload,
  fallbackReason: string,
): WeeklyFinancialSummaryResult {
  const keyMetrics = buildKeyMetrics(payload);
  const risksAndAlerts: string[] = [];
  const actionRecommendations: string[] = [];

  if (keyMetrics.overdueCount > 0) {
    const names = payload.overdue_receivables
      .slice(0, 2)
      .map((item) => item.customer_name)
      .join(', ');
    risksAndAlerts.push(
      `Có ${keyMetrics.overdueCount} khoản công nợ quá hạn tổng ${formatVnd(keyMetrics.overdueTotalAmount)} (${names}).`,
    );
    actionRecommendations.push(
      'Rà soát và phê duyệt gửi email nhắc nợ các hóa đơn quá hạn trong mục Công nợ & Phê duyệt.',
    );
  }

  for (const ob of payload.upcoming_obligations.slice(0, 5)) {
    risksAndAlerts.push(
      `Nghĩa vụ cần chú ý: ${ob.title} (hạn ${ob.deadline}).`,
    );
  }
  if (payload.upcoming_obligations.length > 0) {
    actionRecommendations.push(
      'Chuẩn bị hồ sơ, tờ khai và dự trù số dư ngân hàng trước hạn nộp nghĩa vụ pháp lý.',
    );
  }

  if (payload.net_cashflow < 0) {
    risksAndAlerts.push(
      `Dòng tiền tuần đang âm ${formatVnd(Math.abs(payload.net_cashflow))} do chi phí vượt doanh thu.`,
    );
    actionRecommendations.push(
      'Kiểm tra lại các hóa đơn đầu vào và chi phí phát sinh lớn trong kỳ.',
    );
  }

  if (risksAndAlerts.length === 0) {
    risksAndAlerts.push(
      'Chưa ghi nhận rủi ro công nợ quá hạn hoặc nghĩa vụ pháp lý khẩn cấp trong kỳ.',
    );
  }
  if (actionRecommendations.length === 0) {
    actionRecommendations.push(
      'Tiếp tục theo dõi thu tiền khách hàng và đối chiếu sao kê ngân hàng định kỳ.',
    );
  }

  const cashflowText =
    payload.net_cashflow >= 0
      ? `dòng tiền ròng dương ${formatVnd(payload.net_cashflow)} (biên ${keyMetrics.profitMargin})`
      : `dòng tiền ròng âm ${formatVnd(Math.abs(payload.net_cashflow))}`;

  return {
    source: 'LOCAL_FALLBACK',
    period: payload.period,
    executiveSummary: `${payload.period}: Doanh thu đạt ${formatVnd(payload.total_revenue)}, chi phí ${formatVnd(payload.total_expense)}, ${cashflowText}. Hiện có ${keyMetrics.overdueCount} khoản nợ quá hạn và ${keyMetrics.upcomingObligationsCount} kỳ pháp lý cần theo dõi.`,
    keyMetrics,
    risksAndAlerts,
    actionRecommendations,
    disclaimer: DEFAULT_DISCLAIMER,
    auditExplanation: DEFAULT_AUDIT,
    fallbackReason,
  };
}

/**
 * Gửi số liệu tài chính tuần sang ai_service (/api/v1/ai/agent/weekly-financial-summary),
 * tự động fallback sang bản tóm tắt nội bộ nếu ai_service chưa chạy hoặc timeout.
 */
export async function fetchWeeklyAiSummary(
  payload: WeeklySummaryRequestPayload,
  aiServiceBaseUrl?: string,
): Promise<WeeklyFinancialSummaryResult> {
  // endpoint đầy đủ
  const endpoint = resolveWeeklySummaryUrl(aiServiceBaseUrl);
  // dùng để ra lệnh hủy bỏ HTTP request fetch đang chạy giữa chừng.
  const controller = new AbortController();
  //thời gian chờ ai trả lời
  const timeoutId = setTimeout(() => controller.abort(), AI_SUMMARY_TIMEOUT_MS);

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

    if (!data || typeof data.executive_summary !== 'string') {
      throw new Error(
        body?.message || 'Phản hồi từ AI Service không đúng định dạng kỳ vọng',
      );
    }

    return {
      source: 'AI_SERVICE',
      // kỳ báo cáo
      period:
        typeof data.period === 'string' && data.period.trim()
          ? data.period
          : payload.period,
      // Tóm tắt điều hành / Tóm tắt tổng
      executiveSummary: data.executive_summary,
      //  Các chỉ số tài chính trọng yếu
      keyMetrics: buildKeyMetrics(
        payload,
        (data.key_metrics as Record<string, unknown> | undefined) ?? undefined,
      ),
      // Rủi ro và cảnh báo
      risksAndAlerts: Array.isArray(data.risks_and_alerts)
        ? data.risks_and_alerts.map(String)
        : [],
      //  Đề xuất hành động
      actionRecommendations: Array.isArray(data.action_recommendations)
        ? data.action_recommendations.map(String)
        : [],
      // tuyên bố miễn trừ trách nhiệm
      disclaimer:
        typeof data.disclaimer === 'string' && data.disclaimer.trim()
          ? data.disclaimer
          : DEFAULT_DISCLAIMER,
      // Giải trình kiểm toán / Giải thích nguồn gốc số liệu
      auditExplanation:
        typeof data.audit_explanation === 'string' &&
        data.audit_explanation.trim()
          ? data.audit_explanation
          : DEFAULT_AUDIT,
    };
  } catch (error) {
    const reason =
      error instanceof Error && error.name === 'AbortError'
        ? `Quá thời gian chờ AI Service (${AI_SUMMARY_TIMEOUT_MS / 1000}s)`
        : error instanceof Error
          ? error.message
          : 'Không kết nối được tới AI Service';

    return buildLocalFallbackSummary(payload, reason);
  } finally {
    clearTimeout(timeoutId);
  }
}
