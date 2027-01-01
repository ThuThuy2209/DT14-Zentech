import { Logger } from '@nestjs/common';
import {
  DEFAULT_AI_AGENT_TIMEOUT_MS,
  resolveAiServiceEndpoint,
} from '../../../common/utils/ai-service.util.js';
import type { TaxDeclarationCalculationResult } from './tax-calculator.util.js';

export interface TaxAiCompanyInput {
  name: string;
  tax_code: string;
  address: string;
  representative: string;
}

export interface TaxAiSalesInvoiceInput {
  id: number;
  invoice_number: string;
  customer_name: string;
  invoice_date: string;
  invoice_status: string;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
}

export interface TaxAiPurchaseInvoiceInput {
  id: number;
  invoice_number: string;
  supplier_name: string;
  seller_tax_code: string;
  buyer_tax_code: string;
  invoice_date: string;
  subtotal: number | null;
  tax_amount: number | null;
  total_amount: number;
  duplicate_status: string | null;
  buyer_tax_status: string | null;
  payment_status: string | null;
  ocr_status: string | null;
}

/**
 * Contract JSON gửi sang POST /api/v1/ai/agent/tax-declaration-draft
 */
export interface TaxAiDraftRequestPayload {
  company: TaxAiCompanyInput;
  period_name: string;
  start_date: string;
  end_date: string;
  item22_previous_deduction: number;
  sales_invoices: TaxAiSalesInvoiceInput[];
  purchase_invoices: TaxAiPurchaseInvoiceInput[];
}

export interface TaxDeclarationAiSummary {
  source: 'AI_AGENT';
  executiveExplanation: string;
  warnings: string[];
  disclaimer?: string;
  auditExplanation?: string;
  aiInteractionId?: number;
}

interface RawTaxAiDraftResponse {
  success?: boolean;
  data?: RawTaxAiDraftData;
  indicators?: Record<string, unknown>;
  input_invoices_summary?: {
    total_invoices_count?: number;
    valid_invoices_count?: number;
    invalid_invoices_count?: number;
    valid_invoices?: unknown[];
    invalid_invoices?: unknown[];
  };
  output_invoices_summary?: {
    total_invoices_count?: number;
    total_amount?: number;
    sales_invoices?: unknown[];
  };
  executive_explanation?: string;
  warnings?: string[];
  disclaimer?: string;
  audit_explanation?: string;
}

type RawTaxAiDraftData = Omit<RawTaxAiDraftResponse, 'success' | 'data'>;

const logger = new Logger('TaxAiClient');

const isFullIndicators = (
  indicators: Record<string, unknown> | undefined,
): indicators is Record<string, unknown> => {
  if (!indicators || typeof indicators !== 'object') return false;
  return (
    typeof indicators.item21_noTransactions === 'boolean' &&
    typeof indicators.item25_deductibleInputTax === 'number' &&
    typeof indicators.item34_totalRevenue === 'number' &&
    typeof indicators.item35_totalOutputTax === 'number' &&
    typeof indicators.item36_taxDifference === 'number' &&
    typeof indicators.item40_taxPayable === 'number' &&
    typeof indicators.item43_taxCarriedForward === 'number'
  );
};

/**
 * Gọi AI Service (Agent lập bản nháp tờ khai Mẫu 01/GTGT).
 * Chỉ chấp nhận response đã nâng cấp đủ indicators + bảng kê hóa đơn để tránh lệch số với BE;
 * trả về null khi AI Service tắt, timeout hoặc vẫn ở schema rút gọn cũ để BE fallback an toàn.
 */
export async function requestTaxDeclarationDraftFromAi(
  payload: TaxAiDraftRequestPayload,
  aiServiceUrl?: string,
): Promise<TaxDeclarationCalculationResult | null> {
  const endpoint = resolveAiServiceEndpoint(
    aiServiceUrl,
    '/agent/tax-declaration-draft',
  );
  // dùng để ra lệnh hủy bỏ HTTP request fetch đang chạy giữa chừng.
  const controller = new AbortController();
  //thời gian chờ ai trả lời
  const timeoutId = setTimeout(
    () => controller.abort(),
    DEFAULT_AI_AGENT_TIMEOUT_MS,
  );

  try {
    logger.log(
      `Đang gọi AI Agent lập bản nháp tờ khai ${payload.period_name} tại ${endpoint}`,
    );

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      logger.warn(
        `AI Service lập bản nháp tờ khai phản hồi lỗi: HTTP ${response.status}`,
      );
      return null;
    }

    const result = (await response.json()) as RawTaxAiDraftResponse;
    if (result?.success === false) {
      logger.warn('AI Service trả về success=false cho bản nháp tờ khai');
      return null;
    }

    const data: RawTaxAiDraftData = result?.data ?? result;
    const inSummary = data?.input_invoices_summary;
    const outSummary = data?.output_invoices_summary;

    if (
      !isFullIndicators(data?.indicators) ||
      !inSummary ||
      !Array.isArray(inSummary.valid_invoices) ||
      !Array.isArray(inSummary.invalid_invoices) ||
      !outSummary ||
      !Array.isArray(outSummary.sales_invoices)
    ) {
      logger.warn(
        'AI Service chưa trả về đủ indicators / bảng kê hóa đơn theo contract mới; dùng TaxCalculatorUtil dự phòng.',
      );
      return null;
    }

    return {
      periodName: payload.period_name,
      startDate: payload.start_date,
      endDate: payload.end_date,
      company: {
        name: payload.company.name,
        taxCode: payload.company.tax_code,
        address: payload.company.address,
        representative: payload.company.representative,
      },
      indicators:
        data.indicators as unknown as TaxDeclarationCalculationResult['indicators'],
      inputInvoicesSummary: {
        totalInvoicesCount: Number(inSummary.total_invoices_count ?? 0),
        validInvoicesCount: Number(inSummary.valid_invoices_count ?? 0),
        invalidInvoicesCount: Number(inSummary.invalid_invoices_count ?? 0),
        validInvoices: inSummary.valid_invoices,
        invalidInvoices: inSummary.invalid_invoices,
      },
      outputInvoicesSummary: {
        totalInvoicesCount: Number(outSummary.total_invoices_count ?? 0),
        totalAmount: Number(outSummary.total_amount ?? 0),
        salesInvoices: outSummary.sales_invoices,
      },
      aiSummary: {
        source: 'AI_AGENT',
        executiveExplanation: data.executive_explanation?.trim() || '',
        warnings: Array.isArray(data.warnings) ? data.warnings : [],
        disclaimer: data.disclaimer?.trim() || undefined,
        auditExplanation: data.audit_explanation?.trim() || undefined,
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.warn(
      `Không thể kết nối AI Service lập bản nháp tờ khai (${message}). Dùng TaxCalculatorUtil dự phòng.`,
    );
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}
