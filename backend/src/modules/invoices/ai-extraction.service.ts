import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { formatVnDate } from '../../common/utils/date-vn.util.js';
import { DEFAULT_AI_OCR_TIMEOUT_MS } from '../../common/utils/ai-service.util.js';

export interface ExtractedInvoiceResult {
  supplierName: string;
  invoiceNumber: string;
  sellerTaxCode: string;
  buyerTaxCode: string;
  invoiceDate: string;
  subtotal?: number;
  taxAmount?: number;
  totalAmount: number;
  ocrStatus: 'COMPLETED' | 'FAILED' | 'PENDING';
  confidenceScore?: number;
  extractedTextPreview?: string;
  suggestedAccount?: string;
  flags?: string[];
}

@Injectable()
export class AiExtractionService {
  private readonly logger = new Logger(AiExtractionService.name);

  /**
   * BÓC TÁCH DỮ LIỆU TỪ HÓA ĐƠN (FILE PDF HOẶC ẢNH) QUA AI SERVICE
   * Nếu AI Service chưa bật, hệ thống tự động Fallback dùng bộ dữ liệu mô phỏng.
   */
  async extractInvoice(
    filePath: string,
    originalName: string,
    companyContext?: {
      companyId?: number | null;
      companyTaxId?: string;
      companyName?: string;
    },
  ): Promise<ExtractedInvoiceResult> {
    const rawUrl = (
      process.env.AI_SERVICE_URL || 'http://localhost:5000'
    ).trim();
    // Endpoint chuẩn theo mã nguồn AI Service của SV05 (Vy): /api/v1/ai/invoices/extract-ocr
    const rootUrl = rawUrl.replace(/\/api\/v1.*$/i, '').replace(/\/+$/, '');
    const aiServiceUrl = `${rootUrl}/api/v1/ai/invoices/extract-ocr`;

    try {
      // 1. Thử gọi sang AI Service (Python FastAPI của SV05) nếu service đang chạy
      this.logger.log(
        `Đang gửi file ${originalName} sang AI Service tại ${aiServiceUrl}`,
      );

      // Kiểm tra file có tồn tại không
      if (fs.existsSync(filePath)) {
        // dùng để ra lệnh hủy bỏ HTTP request fetch đang chạy giữa chừng.
        const controller = new AbortController();
        // thời gian chờ AI OCR trả lời
        const timeoutId = setTimeout(
          () => controller.abort(),
          DEFAULT_AI_OCR_TIMEOUT_MS,
        );

        try {
          const formData = new FormData();
          const fileBuffer = fs.readFileSync(filePath);
          const blob = new Blob([fileBuffer]);
          formData.append('file', blob, originalName);
          if (companyContext?.companyId != null) {
            formData.append('company_id', String(companyContext.companyId));
          }
          if (companyContext?.companyTaxId) {
            formData.append('company_tax_id', companyContext.companyTaxId);
          }
          if (companyContext?.companyName) {
            formData.append('company_name', companyContext.companyName);
          }

          const response = await fetch(aiServiceUrl, {
            method: 'POST',
            body: formData,
            signal: controller.signal,
          });

          if (response.ok) {
            const result = await response.json();
            const d = result?.data || result;

            if (
              d?.errorCode === 'ERR_NOT_AN_INVOICE' ||
              d?.error_code === 'ERR_NOT_AN_INVOICE' ||
              result?.errorCode === 'ERR_NOT_AN_INVOICE' ||
              d?.is_invoice === false ||
              result?.is_invoice === false ||
              d?.ocr_status === 'INVALID_DOCUMENT' ||
              d?.ocrStatus === 'INVALID_DOCUMENT'
            ) {
              throw new BadRequestException(
                d?.message ||
                  result?.message ||
                  'Tài liệu tải lên không phải hóa đơn GTGT',
              );
            }

            this.logger.log(
              `AI Service bóc tách thành công file ${originalName}`,
            );

            // 1. Trường hợp AI Service đã trả về đầy đủ các trường cấu trúc (Bản mới của SV05)
            if (d.supplier_name || d.supplierName) {
              return {
                supplierName: String(
                  d.supplier_name || d.supplierName || '',
                ).trim(),
                invoiceNumber: String(
                  d.invoice_number || d.invoiceNumber || '',
                ).trim(),
                sellerTaxCode: String(
                  d.supplier_tax_id || d.sellerTaxCode || '',
                ).trim(),
                buyerTaxCode: String(
                  d.buyer_tax_id || d.buyerTaxCode || '',
                ).trim(),
                invoiceDate: this.normalizeExtractedDate(
                  d.invoice_date || d.invoiceDate,
                ),
                subtotal: d.subtotal != null ? Number(d.subtotal) : undefined,
                taxAmount:
                  d.vat_amount != null
                    ? Number(d.vat_amount)
                    : d.tax_amount != null
                      ? Number(d.tax_amount)
                      : d.taxAmount != null
                        ? Number(d.taxAmount)
                        : undefined,
                totalAmount: Number(d.total_amount || d.totalAmount || 0),
                ocrStatus: 'COMPLETED',
                confidenceScore: 0.95,
                extractedTextPreview:
                  d.accounting_reason || 'Bóc tách thành công bởi Gemini AI',
                suggestedAccount: d.suggested_account || undefined,
                flags: Array.isArray(d.flags) ? d.flags : undefined,
              };
            }

            // 2. Trường hợp AI Service trả về raw_text (Bản OCR thô)
            if (d.raw_text) {
              const parsedFromText = this.parseRawInvoiceText(d.raw_text);
              if (parsedFromText) {
                return parsedFromText;
              }
            }
          } else if (response.status === 400 || response.status === 422) {
            const errPayload = await response.json().catch(() => null);
            const isNotInvoice =
              errPayload?.errorCode === 'ERR_NOT_AN_INVOICE' ||
              errPayload?.error_code === 'ERR_NOT_AN_INVOICE' ||
              errPayload?.data?.errorCode === 'ERR_NOT_AN_INVOICE';
            throw new BadRequestException(
              errPayload?.message ||
                errPayload?.detail ||
                (isNotInvoice
                  ? 'Tài liệu tải lên không phải hóa đơn GTGT'
                  : 'Ảnh/tệp tải lên không phải hóa đơn GTGT hợp lệ. Vui lòng kiểm tra lại!'),
            );
          } else {
            this.logger.warn(
              `AI Service phản hồi lỗi: HTTP ${response.status}`,
            );
          }
        } finally {
          clearTimeout(timeoutId);
        }
      }
    } catch (err: any) {
      if (err instanceof BadRequestException) {
        throw err;
      }
      this.logger.warn(
        `Không thể kết nối AI Service (${err?.message}). Kích hoạt bộ phân tích dự phòng (Fallback Heuristic)...`,
      );
    }

    // 2. Chế độ dự phòng (Fallback): Tra cứu theo số hóa đơn nếu là file trong bộ 25 mẫu
    return this.fallbackExtraction(filePath, originalName);
  }

  /**
   * Chuẩn hóa ngày OCR (YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY) sang YYYY-MM-DD an toàn
   */
  private normalizeExtractedDate(rawDate?: string): string {
    if (rawDate) {
      try {
        return formatVnDate(rawDate, 'iso');
      } catch {
        // Bỏ qua chuỗi ngày OCR lỗi và trả rỗng để lưu null
      }
    }
    return '';
  }

  /**
   * Trích xuất thông tin từ văn bản thô OCR
   */
  private parseRawInvoiceText(rawText: string): ExtractedInvoiceResult | null {
    if (!rawText || !rawText.trim()) return null;

    const sellerMatch = rawText.match(
      /(?:DON VI BAN HANG|NGUOI BAN)[\s:(NGUOI BAN)]*:\s*([^\n\r]+)/i,
    );
    const sellerTaxMatch = rawText.match(
      /(?:Ma so thue ben ban|MST ben ban|Ma so thue nguoi ban|Ma so thue)[\s:]*([0-9]{10,14})/i,
    );
    const buyerTaxMatch = rawText.match(
      /(?:DON VI MUA HANG[\s\S]*?)(?:Ma so thue|MST)[\s\w]*:\s*([0-9]{10,14})/i,
    );
    const invNumMatch = rawText.match(
      /(?:So hoa don|Số hóa đơn)[\s:]*([0-9]{6,8})/i,
    );
    const dateMatch = rawText.match(
      /(?:Ngay|Ngày)[\s:]*([0-9]{4}-[0-9]{2}-[0-9]{2}|[0-9]{2}\/[0-9]{2}\/[0-9]{4})/i,
    );
    const subtotalMatch = rawText.match(
      /(?:CONG TIEN HANG|Cộng tiền hàng|Tiền hàng chưa thuế)[\s:]*([0-9.,]+)/i,
    );
    const vatMatch = rawText.match(
      /(?:TIEN THUE GTGT|Tiền thuế GTGT|Thuế GTGT)[\s:]*([0-9.,]+)/i,
    );
    const totalMatch = rawText.match(
      /(?:TONG CONG TIEN THANH TOAN|Tổng thanh toán|Tổng cộng)[\s:]*([0-9.,]+)/i,
    );

    const parseMoney = (val?: string) =>
      val ? Number(val.replace(/\./g, '').replace(/,/g, '')) || 0 : 0;

    const totalAmount = totalMatch ? parseMoney(totalMatch[1]) : 0;
    const subtotal = subtotalMatch ? parseMoney(subtotalMatch[1]) : undefined;
    const taxAmount = vatMatch ? parseMoney(vatMatch[1]) : undefined;

    if (sellerMatch || invNumMatch) {
      return {
        supplierName: sellerMatch ? sellerMatch[1].trim() : '',
        invoiceNumber: invNumMatch ? invNumMatch[1].trim() : '',
        sellerTaxCode: sellerTaxMatch ? sellerTaxMatch[1].trim() : '',
        buyerTaxCode: buyerTaxMatch ? buyerTaxMatch[1].trim() : '',
        invoiceDate: this.normalizeExtractedDate(dateMatch?.[1]),
        subtotal,
        taxAmount,
        totalAmount,
        ocrStatus: 'COMPLETED',
        confidenceScore: 0.96,
        extractedTextPreview: `[AI OCR] ${sellerMatch ? sellerMatch[1].trim() : 'Bóc tách thành công'}`,
      };
    }
    return null;
  }

  /**
   * Khi AI Service không phản hồi hoặc lỗi: trả trạng thái FAILED trung thực (không bịa số tiền/MST giả),
   * chỉ tra 25 mẫu gốc khi bật rõ biến môi trường ENABLE_OCR_MOCK_FALLBACK=true.
   */
  private fallbackExtraction(
    _filePath: string,
    originalName: string,
  ): ExtractedInvoiceResult {
    if (process.env.ENABLE_OCR_MOCK_FALLBACK === 'true') {
      try {
        const jsonPath = path.resolve(
          process.cwd(),
          'src/modules/invoices/data/mock-invoices-25.json',
        );
        if (fs.existsSync(jsonPath)) {
          const raw = fs.readFileSync(jsonPath, 'utf-8');
          const invoices = JSON.parse(raw);

          const match = originalName.match(/(\d{6})/);
          if (match) {
            const invNum = match[1];
            const found = invoices.find(
              (inv: any) => inv.invoiceNumber === invNum,
            );
            if (found) {
              return {
                supplierName: found.sellerName,
                invoiceNumber: found.invoiceNumber,
                sellerTaxCode: found.sellerTaxCode,
                buyerTaxCode: found.buyerTaxCode,
                invoiceDate: found.invoiceDate,
                subtotal:
                  found.subtotal != null ? Number(found.subtotal) : undefined,
                taxAmount:
                  found.taxAmount != null ? Number(found.taxAmount) : undefined,
                totalAmount: found.totalAmount,
                ocrStatus: 'COMPLETED',
                confidenceScore: 0.98,
                extractedTextPreview: `[AI Heuristic] Bóc tách: ${found.itemName} - ${found.sellerName}`,
              };
            }
          }
        }
      } catch (e: any) {
        this.logger.error('Lỗi khi đọc file mock data:', e?.message);
      }
    }

    return {
      supplierName: '',
      invoiceNumber: '',
      sellerTaxCode: '',
      buyerTaxCode: '',
      invoiceDate: '',
      subtotal: 0,
      taxAmount: 0,
      totalAmount: 0,
      ocrStatus: 'FAILED',
      confidenceScore: 0,
      extractedTextPreview: `Không thể kết nối hoặc bóc tách tệp ${originalName} qua AI Service. Vui lòng kiểm tra và nhập thủ công trên giao diện đối chiếu.`,
    };
  }
}
