import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { UpdatePurchaseInvoiceDto } from './dto/update-purchase-invoice.dto.js';
import { FilterPurchaseInvoiceDto } from './dto/filter-purchase-invoice.dto.js';
import { AiExtractionService } from './ai-extraction.service.js';
import * as fs from 'fs';
import * as path from 'path';
import {
  addDaysToVnDate,
  diffVnDays,
  formatVnDate,
  getTodayVnDate,
  toVnDate,
} from '../../common/utils/date-vn.util.js';
import {
  ALLOWED_INVOICE_OCR_EXTS,
  ALLOWED_INVOICE_OCR_MIMES,
  getDocRelPath,
  normalizeFilename,
} from '../documents/multer.config.js';
import { getPrimaryCompanyInfo } from '../../common/utils/company-info.util.js';
import { formatOcrStatus } from '../../common/utils/activity-log-format.util.js';
import {
  BuyerTaxStatus,
  PurchaseDuplicateStatus,
  PurchaseOcrStatus,
  PurchasePaymentStatus,
} from '../../common/constants/status.constant.js';

@Injectable()
export class PurchaseInvoicesService {
  private readonly logger = new Logger(PurchaseInvoicesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly aiExtractionService: AiExtractionService,
  ) {}

  /**
   * Xác định công ty đang thao tác theo companyId của tài khoản đăng nhập
   */
  private async resolveCompanyInfo(companyId?: number) {
    if (companyId) {
      const company = await this.prisma.company.findUnique({
        where: { id: companyId },
      });
      if (company) {
        return {
          companyId: company.id,
          companyName: company.companyName,
          taxCode: company.taxCode,
        };
      }
    }

    const fallback = await getPrimaryCompanyInfo(this.prisma);
    return {
      companyId: companyId ?? null,
      companyName: fallback.companyName,
      taxCode: fallback.taxCode,
    };
  }

  /**
   * ĐỒNG BỘ 25 HÓA ĐƠN MẪU (CHUẨN KỊCH BẢN SRS)
   */
  async syncDemoInvoices(userId?: number, companyId?: number) {
    const jsonPath = path.resolve(
      process.cwd(),
      'src/modules/invoices/data/mock-invoices-25.json',
    );

    if (!fs.existsSync(jsonPath)) {
      throw new NotFoundException('Không tìm thấy tệp mock-invoices-25.json');
    }

    const raw = fs.readFileSync(jsonPath, 'utf-8');
    const invoices = JSON.parse(raw);
    const createdInvoices = [];
    const {
      companyId: resolvedCompanyId,
      companyName,
      taxCode: companyTaxCode,
    } = await this.resolveCompanyInfo(companyId);

    // Tự động dọn dẹp các hóa đơn upload test tạm thời ngoài bộ 25 mẫu gốc (nếu có)
    const demoNumbers = invoices.map((inv: any) => inv.invoiceNumber);
    const testInvoices = await this.prisma.purchaseInvoice.findMany({
      where: {
        ...(resolvedCompanyId ? { companyId: resolvedCompanyId } : {}),
        OR: [
          { invoiceNumber: { notIn: demoNumbers } },
          { document: { filePath: { contains: 'uploads/documents' } } },
        ],
      },
      select: { id: true, documentId: true },
    });

    for (const t of testInvoices) {
      await this.prisma.purchaseInvoice
        .delete({ where: { id: t.id } })
        .catch(() => {});
      if (t.documentId) {
        await this.prisma.document
          .delete({ where: { id: t.documentId } })
          .catch(() => {});
      }
    }

    for (const inv of invoices) {
      const pdfRelPath = `uploads/mock_invoices/HD_${inv.invoiceNumber}.pdf`;

      // 1. Tạo hoặc lấy bản ghi Document
      let doc = await this.prisma.document.findFirst({
        where: {
          filePath: pdfRelPath,
          ...(resolvedCompanyId ? { companyId: resolvedCompanyId } : {}),
        },
      });

      if (!doc) {
        doc = await this.prisma.document.create({
          data: {
            companyId: resolvedCompanyId,
            documentName: `Hóa đơn GTGT ${inv.invoiceNumber} - ${inv.sellerName}.pdf`,
            filePath: pdfRelPath,
            fileType: 'application/pdf',
            documentType: 'PURCHASE_INVOICE',
            uploadedBy: userId || null,
          },
        });
      }

      // 2. Kiểm tra xem hóa đơn này đã được import chưa
      let purchaseInv = await this.prisma.purchaseInvoice.findFirst({
        where: {
          invoiceNumber: inv.invoiceNumber,
          sellerTaxCode: inv.sellerTaxCode,
          ...(resolvedCompanyId ? { companyId: resolvedCompanyId } : {}),
        },
      });

      // Xác định trạng thái nghiệp vụ theo tài liệu kiểm thử:
      // - Hóa đơn 000024: MST người bán trùng với nhà cung cấp số 1 (9900000001)
      // - Hóa đơn 000025: MST người bán sai là 9999999999 (theo danh mục là 9900000025)
      let duplicateStatus: string = PurchaseDuplicateStatus.VALID;
      let buyerTaxStatus: string = BuyerTaxStatus.MATCHED;

      if (inv.invoiceNumber === '000024') {
        duplicateStatus = PurchaseDuplicateStatus.DUPLICATE;
      }

      if (
        inv.buyerTaxCode !== companyTaxCode ||
        inv.sellerTaxStatus === 'INVALID' ||
        inv.invoiceNumber === '000025'
      ) {
        buyerTaxStatus = BuyerTaxStatus.MISMATCHED;
      }

      const invDate = inv.invoiceDate
        ? toVnDate(inv.invoiceDate)
        : getTodayVnDate();
      const dueDate = addDaysToVnDate(invDate, 30); // 30 ngày

      if (!purchaseInv) {
        purchaseInv = await this.prisma.purchaseInvoice.create({
          data: {
            companyId: resolvedCompanyId,
            supplierName: inv.sellerName,
            invoiceNumber: inv.invoiceNumber,
            sellerTaxCode: inv.sellerTaxCode,
            buyerTaxCode: inv.buyerTaxCode,
            invoiceDate: invDate,
            dueDate,
            subtotal: inv.subtotal != null ? Number(inv.subtotal) : null,
            taxAmount: inv.taxAmount != null ? Number(inv.taxAmount) : null,
            totalAmount: Number(inv.totalAmount),
            paidAmount: 0,
            outstandingAmount: Number(inv.totalAmount),
            duplicateStatus,
            buyerTaxStatus,
            ocrStatus: PurchaseOcrStatus.COMPLETED,
            paymentStatus: PurchasePaymentStatus.UNPAID,
            documentId: doc.id,
          },
        });
      } else {
        // Cập nhật lại trạng thái chuẩn
        purchaseInv = await this.prisma.purchaseInvoice.update({
          where: { id: purchaseInv.id },
          data: {
            companyId: resolvedCompanyId ?? purchaseInv.companyId,
            subtotal: inv.subtotal != null ? Number(inv.subtotal) : undefined,
            taxAmount:
              inv.taxAmount != null ? Number(inv.taxAmount) : undefined,
            duplicateStatus,
            buyerTaxStatus,
            ocrStatus: PurchaseOcrStatus.COMPLETED,
            paymentStatus: PurchasePaymentStatus.UNPAID,
            documentId: doc.id,
          },
        });
      }

      createdInvoices.push(purchaseInv);
    }

    await this.prisma.activityLog.create({
      data: {
        companyId: resolvedCompanyId,
        userId: userId || null,
        action: 'SYNC_DEMO_PURCHASE_INVOICES',
        entityType: 'PURCHASE_INVOICE',
        description: `Đồng bộ thành công 25 hóa đơn đầu vào mẫu cho ${companyName} (MST: ${companyTaxCode})`,
      },
    });

    return {
      success: true,
      count: createdInvoices.length,
      companyName,
      companyTaxCode,
      message: 'Đồng bộ thành công 25 hóa đơn mua vào mẫu kèm tệp PDF!',
      items: createdInvoices,
    };
  }

  /**
   * TẢI LÊN FILE HÓA ĐƠN (PDF / ẢNH) VÀ AI TỰ ĐỘNG BÓC TÁCH (OCR)
   */
  async uploadInvoice(
    file: Express.Multer.File,
    userId?: number,
    companyId?: number,
  ) {
    if (!file) {
      throw new BadRequestException(
        'Vui lòng chọn tệp hóa đơn (PDF hoặc hình ảnh) để tải lên',
      );
    }

    const originalName = normalizeFilename(file.originalname || '');
    const ext = path.extname(originalName).toLowerCase();
    const mime = (file.mimetype || '').toLowerCase();

    if (
      !ALLOWED_INVOICE_OCR_EXTS.has(ext) ||
      (mime && !ALLOWED_INVOICE_OCR_MIMES.has(mime))
    ) {
      if (file.path && fs.existsSync(file.path)) {
        try {
          fs.unlinkSync(file.path);
        } catch {
          // Bỏ qua lỗi xóa file tạm
        }
      }
      throw new BadRequestException(
        `Định dạng tệp "${ext || mime || 'không xác định'}" không được hỗ trợ cho OCR hóa đơn. Chỉ chấp nhận: PDF, PNG, JPG, JPEG, WEBP`,
      );
    }

    // 1. Chuẩn hóa đường dẫn tương đối để phục vụ qua /uploads/documents/... nhất quán mọi môi trường
    const relFilePath = getDocRelPath(file.filename);
    const {
      companyId: resolvedCompanyId,
      companyName,
      taxCode: companyTaxCode,
    } = await this.resolveCompanyInfo(companyId);

    // 2. Gửi sang AI Service bóc tách dữ liệu trước khi lưu DB (từ chối ảnh không hợp lệ sẽ không lưu rác)
    let extracted;
    try {
      extracted = await this.aiExtractionService.extractInvoice(
        file.path,
        originalName,
        {
          companyId: resolvedCompanyId,
          companyTaxId: companyTaxCode,
          companyName,
        },
      );
    } catch (error) {
      if (file.path && fs.existsSync(file.path)) {
        try {
          fs.unlinkSync(file.path);
        } catch {
          // Bỏ qua lỗi xóa file tạm
        }
      }
      throw error;
    }

    // 3. Tạo bản ghi Document lưu thông tin file
    const document = await this.prisma.document.create({
      data: {
        companyId: resolvedCompanyId,
        documentName: originalName,
        filePath: relFilePath,
        fileType: file.mimetype,
        fileSize: BigInt(file.size),
        documentType: 'PURCHASE_INVOICE',
        uploadedBy: userId || null,
      },
    });

    // 4. Kiểm tra quy tắc nghiệp vụ:
    const normalizedInvoiceNumber = extracted.invoiceNumber?.trim() || null;
    const normalizedSellerTaxCode = extracted.sellerTaxCode?.trim() || null;
    const normalizedBuyerTaxCode = extracted.buyerTaxCode?.trim() || null;

    // a. Chỉ kiểm tra trùng lặp khi OCR đọc được đủ số hóa đơn và MST người bán
    const existing =
      normalizedInvoiceNumber && normalizedSellerTaxCode
        ? await this.prisma.purchaseInvoice.findFirst({
            where: {
              invoiceNumber: normalizedInvoiceNumber,
              sellerTaxCode: normalizedSellerTaxCode,
              ...(resolvedCompanyId ? { companyId: resolvedCompanyId } : {}),
            },
          })
        : null;
    const duplicateStatus = existing
      ? PurchaseDuplicateStatus.DUPLICATE
      : PurchaseDuplicateStatus.VALID;

    // b. Kiểm tra MST người mua đối chiếu với MST doanh nghiệp đang thao tác (thiếu MST -> MISMATCHED)
    const buyerTaxStatus =
      normalizedBuyerTaxCode && normalizedBuyerTaxCode === companyTaxCode
        ? BuyerTaxStatus.MATCHED
        : BuyerTaxStatus.MISMATCHED;

    const invoiceDate = extracted.invoiceDate
      ? toVnDate(extracted.invoiceDate)
      : null;
    const dueDate = invoiceDate ? addDaysToVnDate(invoiceDate, 30) : null;

    // 5. Lưu vào bảng purchase_invoices
    const purchaseInvoice = await this.prisma.purchaseInvoice.create({
      data: {
        companyId: resolvedCompanyId,
        supplierName: extracted.supplierName,
        invoiceNumber: normalizedInvoiceNumber,
        sellerTaxCode: normalizedSellerTaxCode,
        buyerTaxCode: normalizedBuyerTaxCode,
        invoiceDate,
        dueDate,
        subtotal: extracted.subtotal ?? null,
        taxAmount: extracted.taxAmount ?? null,
        totalAmount: extracted.totalAmount,
        paidAmount: 0,
        outstandingAmount: extracted.totalAmount,
        duplicateStatus,
        buyerTaxStatus,
        ocrStatus: extracted.ocrStatus,
        paymentStatus: PurchasePaymentStatus.UNPAID,
        documentId: document.id,
      },
      include: {
        document: true,
      },
    });

    // 6. Ghi nhật ký hoạt động
    await this.prisma.activityLog.create({
      data: {
        companyId: resolvedCompanyId,
        userId: userId || null,
        action: 'UPLOAD_PURCHASE_INVOICE',
        entityType: 'PURCHASE_INVOICE',
        entityId: purchaseInvoice.id,
        description: `Tải lên và trích xuất hóa đơn đầu vào ${purchaseInvoice.invoiceNumber || '(Chưa có số HĐ)'} (${purchaseInvoice.supplierName || 'Chưa rõ nhà cung cấp'}) - Trạng thái đọc tự động: ${formatOcrStatus(extracted.ocrStatus)} (${Math.round((extracted.confidenceScore ?? 0) * 100)}%)`,
      },
    });

    return {
      invoice: {
        ...purchaseInvoice,
        document: purchaseInvoice.document
          ? {
              ...purchaseInvoice.document,
              fileSize: purchaseInvoice.document.fileSize
                ? Number(purchaseInvoice.document.fileSize)
                : null,
            }
          : null,
      },
      document: {
        ...document,
        fileSize: document.fileSize ? Number(document.fileSize) : null,
      },
      aiExtraction: extracted,
      alerts: {
        isDuplicate: duplicateStatus === PurchaseDuplicateStatus.DUPLICATE,
        isTaxMismatched: buyerTaxStatus === BuyerTaxStatus.MISMATCHED,
        isOcrFailed: extracted.ocrStatus === 'FAILED',
      },
    };
  }

  /**
   * DANH SÁCH HÓA ĐƠN MUA VÀO (THEO TAB GIAO DIỆN)
   */
  async findAll(query: FilterPurchaseInvoiceDto, companyId?: number) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const skip = (page - 1) * limit;

    const tenantScope = companyId ? { companyId } : {};

    // Điều kiện lọc chuẩn cho từng tab
    const needsReviewWhere = {
      ...tenantScope,
      OR: [
        { duplicateStatus: PurchaseDuplicateStatus.DUPLICATE },
        { buyerTaxStatus: BuyerTaxStatus.MISMATCHED },
        { ocrStatus: 'FAILED' },
      ],
      paymentStatus: { not: PurchasePaymentStatus.REJECTED },
    };
    const validWhere = {
      ...tenantScope,
      duplicateStatus: PurchaseDuplicateStatus.VALID,
      buyerTaxStatus: BuyerTaxStatus.MATCHED,
      ocrStatus: { not: 'FAILED' },
      paymentStatus: { not: PurchasePaymentStatus.REJECTED },
    };
    const rejectedWhere = {
      ...tenantScope,
      paymentStatus: PurchasePaymentStatus.REJECTED,
    };

    const andConditions: any[] = [];
    if (companyId) {
      andConditions.push({ companyId });
    }
    if (query.tab === 'NEEDS_REVIEW') {
      andConditions.push(needsReviewWhere);
    } else if (query.tab === 'VALID') {
      andConditions.push(validWhere);
    } else if (query.tab === 'REJECTED') {
      andConditions.push(rejectedWhere);
    }

    if (query.search) {
      const kw = query.search.trim();
      andConditions.push({
        OR: [
          { invoiceNumber: { contains: kw, mode: 'insensitive' } },
          { supplierName: { contains: kw, mode: 'insensitive' } },
          { sellerTaxCode: { contains: kw, mode: 'insensitive' } },
        ],
      });
    }

    const where: any = andConditions.length > 0 ? { AND: andConditions } : {};

    const [
      items,
      total,
      allCount,
      needsReviewCount,
      validCount,
      rejectedCount,
    ] = await Promise.all([
      this.prisma.purchaseInvoice.findMany({
        where,
        skip,
        take: limit,
        orderBy: { id: 'desc' },
        include: {
          document: true,
        },
      }),
      this.prisma.purchaseInvoice.count({ where }),
      this.prisma.purchaseInvoice.count({ where: tenantScope }),
      this.prisma.purchaseInvoice.count({ where: needsReviewWhere }),
      this.prisma.purchaseInvoice.count({ where: validWhere }),
      this.prisma.purchaseInvoice.count({ where: rejectedWhere }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      tabCounts: {
        all: allCount,
        needsReview: needsReviewCount,
        valid: validCount,
        rejected: rejectedCount,
      },
    };
  }

  /**
   * XEM CHI TIẾT 1 HÓA ĐƠN MUA VÀO (CHO GIAO DIỆN SPLIT-VIEW)
   */
  async findOne(id: number, companyId?: number) {
    const invoice = companyId
      ? await this.prisma.purchaseInvoice.findFirst({
          where: { id, companyId },
          include: {
            document: true,
            emailMessage: true,
          },
        })
      : await this.prisma.purchaseInvoice.findUnique({
          where: { id },
          include: {
            document: true,
            emailMessage: true,
          },
        });

    if (!invoice) {
      throw new NotFoundException(
        `Không tìm thấy hóa đơn mua vào với ID #${id}`,
      );
    }

    return invoice;
  }

  /**
   * CẬP NHẬT THÔNG TIN HÓA ĐƠN (KHI CHỦ DOANH NGHIỆP SỬA Ô INPUT)
   */
  async update(
    id: number,
    dto: UpdatePurchaseInvoiceDto,
    userId?: number,
    companyId?: number,
  ) {
    const existingInvoice = await this.findOne(id, companyId);
    const resolvedCompanyId =
      companyId ?? existingInvoice.companyId ?? undefined;

    const nextInvoiceDate = dto.invoiceDate
      ? toVnDate(dto.invoiceDate)
      : existingInvoice.invoiceDate;
    const nextDueDate = dto.dueDate
      ? toVnDate(dto.dueDate)
      : existingInvoice.dueDate;

    if (
      (dto.invoiceDate !== undefined || dto.dueDate !== undefined) &&
      nextInvoiceDate &&
      nextDueDate &&
      diffVnDays(toVnDate(nextInvoiceDate), toVnDate(nextDueDate)) < 0
    ) {
      throw new BadRequestException(
        `Hạn thanh toán (${formatVnDate(nextDueDate, 'vn')}) phải bằng hoặc sau ngày lập hóa đơn (${formatVnDate(nextInvoiceDate, 'vn')})!`,
      );
    }

    const nextSubtotal =
      dto.subtotal !== undefined
        ? Math.round(Number(dto.subtotal) * 100) / 100
        : existingInvoice.subtotal != null
          ? Number(existingInvoice.subtotal)
          : undefined;
    const nextTaxAmount =
      dto.taxAmount !== undefined
        ? Math.round(Number(dto.taxAmount) * 100) / 100
        : existingInvoice.taxAmount != null
          ? Number(existingInvoice.taxAmount)
          : undefined;
    const hasSubtotalOrTaxUpdate =
      dto.subtotal !== undefined || dto.taxAmount !== undefined;

    let nextTotalAmount = Number(existingInvoice.totalAmount);
    if (dto.totalAmount !== undefined) {
      nextTotalAmount = Math.round(Number(dto.totalAmount) * 100) / 100;
      if (
        hasSubtotalOrTaxUpdate &&
        nextSubtotal !== undefined &&
        nextTaxAmount !== undefined &&
        Math.abs(nextSubtotal + nextTaxAmount - nextTotalAmount) > 0.01
      ) {
        throw new BadRequestException(
          `Tổng tiền thanh toán (${nextTotalAmount.toLocaleString('vi-VN')} VNĐ) không khớp với tiền hàng và thuế GTGT (${nextSubtotal.toLocaleString('vi-VN')} + ${nextTaxAmount.toLocaleString('vi-VN')})!`,
        );
      }
    } else if (
      hasSubtotalOrTaxUpdate &&
      nextSubtotal !== undefined &&
      nextTaxAmount !== undefined
    ) {
      nextTotalAmount = Math.round((nextSubtotal + nextTaxAmount) * 100) / 100;
    }

    const paidAmount = Number(existingInvoice.paidAmount || 0);
    if (nextTotalAmount < paidAmount) {
      throw new BadRequestException(
        'Tổng tiền hóa đơn không được nhỏ hơn số tiền đã thanh toán!',
      );
    }

    const nextInvoiceNumber =
      dto.invoiceNumber?.trim() ?? existingInvoice.invoiceNumber;
    const nextSellerTaxCode =
      dto.sellerTaxCode?.trim() ?? existingInvoice.sellerTaxCode;
    const nextBuyerTaxCode =
      dto.buyerTaxCode?.trim() ?? existingInvoice.buyerTaxCode;

    let nextDuplicateStatus = dto.duplicateStatus;
    if (
      nextDuplicateStatus === undefined &&
      (dto.invoiceNumber !== undefined || dto.sellerTaxCode !== undefined)
    ) {
      const duplicate = await this.prisma.purchaseInvoice.findFirst({
        where: {
          invoiceNumber: nextInvoiceNumber,
          sellerTaxCode: nextSellerTaxCode,
          ...(resolvedCompanyId ? { companyId: resolvedCompanyId } : {}),
          NOT: { id },
        },
      });
      nextDuplicateStatus = duplicate
        ? PurchaseDuplicateStatus.DUPLICATE
        : PurchaseDuplicateStatus.VALID;
    }

    let nextBuyerTaxStatus = dto.buyerTaxStatus;
    if (nextBuyerTaxStatus === undefined && dto.buyerTaxCode !== undefined) {
      const { taxCode: companyTaxCode } =
        await this.resolveCompanyInfo(resolvedCompanyId);
      nextBuyerTaxStatus =
        nextBuyerTaxCode === companyTaxCode
          ? BuyerTaxStatus.MATCHED
          : BuyerTaxStatus.MISMATCHED;
    }

    const totalChanged =
      nextTotalAmount !== Number(existingInvoice.totalAmount);

    const nextSupplierName =
      dto.supplierName?.trim() ?? existingInvoice.supplierName;
    const isSupplierValid =
      Boolean(nextSupplierName) && !nextSupplierName.includes('OCR lỗi');
    const isManualFieldsComplete =
      isSupplierValid &&
      Boolean(nextInvoiceNumber) &&
      Boolean(nextSellerTaxCode) &&
      Boolean(nextBuyerTaxCode) &&
      nextTotalAmount > 0;
    const nextOcrStatus =
      existingInvoice.ocrStatus === 'FAILED' && isManualFieldsComplete
        ? 'COMPLETED'
        : undefined;

    const updated = await this.prisma.purchaseInvoice.update({
      where: { id },
      data: {
        supplierName: dto.supplierName?.trim(),
        invoiceNumber: dto.invoiceNumber?.trim(),
        sellerTaxCode: dto.sellerTaxCode?.trim(),
        buyerTaxCode: dto.buyerTaxCode?.trim(),
        invoiceDate: dto.invoiceDate ? nextInvoiceDate : undefined,
        dueDate: dto.dueDate ? nextDueDate : undefined,
        subtotal: dto.subtotal !== undefined ? nextSubtotal : undefined,
        taxAmount: dto.taxAmount !== undefined ? nextTaxAmount : undefined,
        totalAmount:
          dto.totalAmount !== undefined || totalChanged
            ? nextTotalAmount
            : undefined,
        outstandingAmount: totalChanged
          ? Math.max(0, Math.round((nextTotalAmount - paidAmount) * 100) / 100)
          : undefined,
        duplicateStatus: nextDuplicateStatus,
        buyerTaxStatus: nextBuyerTaxStatus,
        ...(nextOcrStatus ? { ocrStatus: nextOcrStatus } : {}),
      },
      include: {
        document: true,
      },
    });

    await this.prisma.activityLog.create({
      data: {
        companyId: resolvedCompanyId ?? null,
        userId: userId || null,
        action: 'UPDATE_PURCHASE_INVOICE',
        entityType: 'PURCHASE_INVOICE',
        entityId: id,
        description: `Chỉnh sửa thông tin hóa đơn đầu vào ${updated.invoiceNumber || '(Chưa có số HĐ)'}`,
      },
    });

    return updated;
  }

  /**
   * PHÊ DUYỆT / XÁC NHẬN GHI SỔ HÓA ĐƠN HỢP LỆ
   */
  async confirm(id: number, userId?: number, companyId?: number) {
    const invoice = await this.findOne(id, companyId);

    if (invoice.duplicateStatus === PurchaseDuplicateStatus.DUPLICATE) {
      throw new BadRequestException(
        `Hóa đơn ${invoice.invoiceNumber} đang bị cảnh báo TRÙNG LẶP (BR-03). Vui lòng chỉnh sửa số hóa đơn/MST cho đúng hoặc từ chối hóa đơn!`,
      );
    }

    if (invoice.buyerTaxStatus === BuyerTaxStatus.MISMATCHED) {
      throw new BadRequestException(
        `Hóa đơn ${invoice.invoiceNumber} có MST người mua chưa khớp với MST doanh nghiệp (BR-04). Vui lòng chỉnh sửa MST cho khớp hoặc từ chối hóa đơn!`,
      );
    }

    if (invoice.ocrStatus === 'FAILED') {
      throw new BadRequestException(
        `Hóa đơn ${invoice.invoiceNumber || `#${invoice.id}`} đang ở trạng thái lỗi OCR. Vui lòng nhập đầy đủ thông tin (Nhà cung cấp, Số hóa đơn, MST người bán/mua, Tổng tiền > 0) trước khi xác nhận!`,
      );
    }

    const nextPaymentStatus =
      invoice.paymentStatus === PurchasePaymentStatus.REJECTED
        ? PurchasePaymentStatus.UNPAID
        : invoice.paymentStatus;

    const updated = await this.prisma.purchaseInvoice.update({
      where: { id },
      data: {
        duplicateStatus: PurchaseDuplicateStatus.VALID,
        buyerTaxStatus: BuyerTaxStatus.MATCHED,
        paymentStatus: nextPaymentStatus,
      },
      include: {
        document: true,
      },
    });

    await this.prisma.activityLog.create({
      data: {
        companyId: companyId ?? invoice.companyId ?? null,
        userId: userId || null,
        action: 'CONFIRM_PURCHASE_INVOICE',
        entityType: 'PURCHASE_INVOICE',
        entityId: id,
        description: `Chủ doanh nghiệp phê duyệt xác nhận hóa đơn đầu vào ${invoice.invoiceNumber || '(Chưa có số HĐ)'} (${invoice.supplierName || 'Chưa rõ nhà cung cấp'})`,
      },
    });

    return updated;
  }

  /**
   * TỪ CHỐI HÓA ĐƠN TRÙNG LẶP HOẶC KHÔNG HỢP LỆ
   */
  async reject(id: number, reason?: string, userId?: number, companyId?: number) {
    const invoice = await this.findOne(id, companyId);

    if (Number(invoice.paidAmount) > 0) {
      throw new BadRequestException(
        'Không thể từ chối hóa đơn đã có khoản thanh toán!',
      );
    }

    const updated = await this.prisma.purchaseInvoice.update({
      where: { id },
      data: {
        paymentStatus: PurchasePaymentStatus.REJECTED,
      },
      include: {
        document: true,
      },
    });

    await this.prisma.activityLog.create({
      data: {
        companyId: companyId ?? invoice.companyId ?? null,
        userId: userId || null,
        action: 'REJECT_PURCHASE_INVOICE',
        entityType: 'PURCHASE_INVOICE',
        entityId: id,
        description: `Chủ doanh nghiệp từ chối hóa đơn đầu vào ${invoice.invoiceNumber || '(Chưa có số HĐ)'}${reason ? ` (Lý do: ${reason})` : ''}`,
      },
    });

    return updated;
  }
}
