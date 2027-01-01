export async function seedInvoices(prisma: any, companyId?: number) {
  console.log('[6/8] Đang nạp Hóa đơn bán ra & Bộ dữ liệu 25+ Hóa đơn mua vào mẫu...');

  const companyField = companyId ? { companyId } : {};

  const customer = await prisma.customer.findFirst({
    where: { ...companyField, taxCode: '9900000001' },
  });
  const customerDaiViet = await prisma.customer.findFirst({
    where: { ...companyField, taxCode: '9900000002' },
  });
  const contract = await prisma.contract.findFirst({
    where: { ...companyField, contractCode: 'HD-2026-001' },
  });
  const acceptance = await prisma.acceptanceRecord.findFirst({
    where: { ...companyField, acceptanceCode: 'NT-2026-001' },
  });
  const bankAccount = await prisma.bankAccount.findFirst({
    where: companyField,
    orderBy: { id: 'asc' },
  });

  // 1. HÓA ĐƠN BÁN RA 1 (Quý 3/2026 - Tình huống 2 BRD: Chậm thanh toán Đợt 2)
  // Tổng tiền: 30.000.000đ | Đợt 1 đã thu: 12.000.000đ (khớp sao kê) | Đợt 2 còn nợ: 18.000.000đ
  const existingSalesInvoice = await prisma.salesInvoice.findFirst({
    where: { ...companyField, invoiceNumber: 'HD-BAN-2026-001' },
  });

  if (!existingSalesInvoice && customer) {
    const salesInvoice = await prisma.salesInvoice.create({
      data: {
        ...companyField,
        invoiceNumber: 'HD-BAN-2026-001',
        customerId: customer.id,
        contractId: contract?.id,
        acceptanceId: acceptance?.id,
        issueDate: new Date('2026-09-13'),
        invoiceDate: new Date('2026-09-13'),
        dueDate: new Date('2026-10-13'), // Hạn thanh toán Đợt 2 (đã quá hạn)
        subtotal: 27272727,
        taxAmount: 2727273,
        totalAmount: 30000000,
        paidAmount: 12000000,
        outstandingAmount: 18000000,
        invoiceStatus: 'PARTIALLY_PAID',
        paymentStatus: 'OVERDUE',
      },
    });

    // Tạo sao kê + đối chiếu khớp cho khoản tạm ứng Đợt 1 (12.000.000đ) để Sổ Thu–Chi hiển thị "Đã khớp"
    let paymentNote = '[Đợt 1] Khách hàng Hoàng Gia tạm ứng đợt 1';

    if (bankAccount) {
      let statementT9 = await prisma.bankStatement.findFirst({
        where: {
          accountId: bankAccount.id,
          fileHash: 'seed-tam-ung-hd-ban-2026-001',
        },
      });
      if (!statementT9) {
        statementT9 = await prisma.bankStatement.create({
          data: {
            accountId: bankAccount.id,
            fileName: 'sao_ke_seed_tam_ung_t9_2026.xlsx',
            periodStart: new Date('2026-09-01'),
            periodEnd: new Date('2026-09-30'),
            fileHash: 'seed-tam-ung-hd-ban-2026-001',
            importStatus: 'SUCCESS',
          },
        });
      }
      const bankTx = await prisma.bankTransaction.create({
        data: {
          statementId: statementT9.id,
          externalTransactionId: 'FT260920001',
          transactionDate: new Date('2026-09-20'),
          description: 'CONG TY HOANG GIA TAM UNG DOT 1 HD-BAN-2026-001',
          debitAmount: 0,
          creditAmount: 12000000,
          referenceCode: 'FT260920001',
          duplicateStatus: 'UNIQUE',
          reconciliationStatus: 'RECONCILED',
        },
      });
      const reconciliation = await prisma.bankReconciliation.create({
        data: {
          transactionId: bankTx.id,
          salesInvoiceId: salesInvoice.id,
          matchedAmount: 12000000,
          matchStatus: 'CONFIRMED',
          confirmedAt: new Date('2026-09-20T09:00:00.000Z'),
          notes: 'Đối chiếu mẫu cho khoản tạm ứng đợt 1 HD-BAN-2026-001',
        },
      });
      paymentNote = `${paymentNote} [REC-${reconciliation.id}]`;
    }

    // Tạo bản ghi thanh toán Đợt 1 đã xác nhận (12.000.000đ)
    await prisma.payment.create({
      data: {
        salesInvoiceId: salesInvoice.id,
        paymentDate: new Date('2026-09-20'),
        amount: 12000000,
        paymentMethod: 'BANK_TRANSFER',
        transactionReference: 'FT260920001',
        paymentStatus: 'CONFIRMED',
        note: paymentNote,
      },
    });
    console.log('   Đã tạo Hóa đơn bán ra HD-BAN-2026-001 (Quý 3/2026, nợ Đợt 2: 18tr, đã khớp Đợt 1: 12tr)');
  }

  // 1b. HÓA ĐƠN BÁN RA 2 (Quý 4/2026 - Demo Tờ khai thuế Quý 4 + Khoản thu CK PENDING chờ đối chiếu sao kê)
  const existingSalesInvoice2 = await prisma.salesInvoice.findFirst({
    where: { ...companyField, invoiceNumber: 'HD-BAN-2026-002' },
  });

  if (!existingSalesInvoice2 && customerDaiViet) {
    const salesInvoice2 = await prisma.salesInvoice.create({
      data: {
        ...companyField,
        invoiceNumber: 'HD-BAN-2026-002',
        customerId: customerDaiViet.id,
        issueDate: new Date('2026-10-15'),
        invoiceDate: new Date('2026-10-15'),
        dueDate: new Date('2026-11-15'),
        subtotal: 10000000,
        taxAmount: 1000000,
        totalAmount: 11000000,
        paidAmount: 0,
        outstandingAmount: 11000000,
        invoiceStatus: 'ISSUED',
        paymentStatus: 'UNPAID',
      },
    });

    await prisma.payment.create({
      data: {
        salesInvoiceId: salesInvoice2.id,
        paymentDate: new Date('2026-10-18'),
        amount: 11000000,
        paymentMethod: 'BANK_TRANSFER',
        transactionReference: 'FT261018002',
        paymentStatus: 'PENDING',
        note: 'Khách hàng Đại Việt báo chuyển khoản thanh toán HD-BAN-2026-002',
      },
    });

    if (bankAccount) {
      let statementT10 = await prisma.bankStatement.findFirst({
        where: {
          accountId: bankAccount.id,
          fileHash: 'seed-sao-ke-t10-2026',
        },
      });
      if (!statementT10) {
        statementT10 = await prisma.bankStatement.create({
          data: {
            accountId: bankAccount.id,
            fileName: 'sao_ke_seed_t10_2026.xlsx',
            periodStart: new Date('2026-10-01'),
            periodEnd: new Date('2026-10-31'),
            fileHash: 'seed-sao-ke-t10-2026',
            importStatus: 'SUCCESS',
          },
        });
      }
      await prisma.bankTransaction.create({
        data: {
          statementId: statementT10.id,
          externalTransactionId: 'FT261018002',
          transactionDate: new Date('2026-10-18'),
          description: 'CTY DAI VIET THANH TOAN HD-BAN-2026-002',
          debitAmount: 0,
          creditAmount: 11000000,
          referenceCode: 'FT261018002',
          duplicateStatus: 'UNIQUE',
          reconciliationStatus: 'UNRECONCILED',
        },
      });
    }
    console.log('   Đã tạo Hóa đơn bán ra HD-BAN-2026-002 (Quý 4/2026, 11tr - có CK PENDING & giao dịch chờ đối chiếu)');
  }

  // 2. BỘ 25 HÓA ĐƠN MUA VÀO (TÌNH HUỐNG 1 TRONG BRD)
  // Gồm: 1 hóa đơn trùng + 1 hóa đơn sai MST người mua + 23 hóa đơn hợp lệ (rải cả Quý 3 và Quý 4/2026, có 2 HĐ đã trả)
  const purchaseCount = await prisma.purchaseInvoice.count({ where: companyField });
  if (purchaseCount === 0) {
    const buyerTaxCodeMinhSoftware = '0319002001';

    const purchaseInvoicesData: any[] = [
      // 1. Hóa đơn gốc
      {
        ...companyField,
        supplierName: 'Công ty Cổ phần Viễn thông FPT',
        invoiceNumber: 'FPT-INV-001',
        sellerTaxCode: '0101778163',
        buyerTaxCode: buyerTaxCodeMinhSoftware,
        invoiceDate: new Date('2026-10-01'),
        dueDate: new Date('2026-10-20'),
        subtotal: 5000000,
        taxAmount: 500000,
        totalAmount: 5500000,
        paidAmount: 0,
        outstandingAmount: 5500000,
        duplicateStatus: 'VALID',
        buyerTaxStatus: 'MATCHED',
        ocrStatus: 'COMPLETED',
        paymentStatus: 'UNPAID',
      },
      // 2. HÓA ĐƠN BỊ TRÙNG LẶP (Trùng nhà cung cấp và số hóa đơn với hóa đơn 1 - Demo KPI03)
      {
        ...companyField,
        supplierName: 'Công ty Cổ phần Viễn thông FPT',
        invoiceNumber: 'FPT-INV-001',
        sellerTaxCode: '0101778163',
        buyerTaxCode: buyerTaxCodeMinhSoftware,
        invoiceDate: new Date('2026-10-01'),
        dueDate: new Date('2026-10-20'),
        subtotal: 5000000,
        taxAmount: 500000,
        totalAmount: 5500000,
        paidAmount: 0,
        outstandingAmount: 5500000,
        duplicateStatus: 'DUPLICATE', // CẢNH BÁO TRÙNG
        buyerTaxStatus: 'MATCHED',
        ocrStatus: 'COMPLETED',
        paymentStatus: 'UNPAID',
      },
      // 3. HÓA ĐƠN SAI MÃ SỐ THUẾ NGƯỜI MUA (Demo KPI03)
      {
        ...companyField,
        supplierName: 'Tập đoàn Công nghiệp - Viễn thông Quân đội Viettel',
        invoiceNumber: 'VTT-INV-002',
        sellerTaxCode: '0100109106',
        buyerTaxCode: '9999999999', // SAI MST DOANH NGHIỆP
        invoiceDate: new Date('2026-10-02'),
        dueDate: new Date('2026-10-22'),
        subtotal: 3000000,
        taxAmount: 300000,
        totalAmount: 3300000,
        paidAmount: 0,
        outstandingAmount: 3300000,
        duplicateStatus: 'VALID',
        buyerTaxStatus: 'MISMATCHED', // CẢNH BÁO SAI MST
        ocrStatus: 'COMPLETED',
        paymentStatus: 'UNPAID',
      },
    ];

    // Tạo thêm 22 hóa đơn mua vào hợp lệ còn lại (tổng đủ 25 hóa đơn)
    const suppliers = [
      { name: 'Công ty TNHH Phần mềm Quản trị MISA', tax: '0101243150', amount: 2200000 },
      { name: 'Công ty TNHH Microsoft Việt Nam', tax: '0106208392', amount: 6500000 },
      { name: 'Công ty TNHH Google Cloud Việt Nam', tax: '0315482910', amount: 4800000 },
      { name: 'Tổng công ty Điện lực TP.HCM (EVN HCMC)', tax: '0300951119', amount: 1850000 },
      { name: 'Công ty Cổ phần Cấp nước Gia Định', tax: '0304344558', amount: 320000 },
      { name: 'Công ty CP Bưu chính Viettel (Viettel Post)', tax: '0104093672', amount: 450000 },
      { name: 'Công ty CP Văn phòng phẩm Hồng Hà', tax: '0100100867', amount: 890000 },
      { name: 'Công ty CP Thế Giới Di Động', tax: '0303217354', amount: 15400000 },
      { name: 'Công ty TNHH Thiết bị Công nghệ Phong Vũ', tax: '0304998358', amount: 8900000 },
      { name: 'Công ty CP Dịch vụ Di động Trực tuyến (MoMo)', tax: '0305364967', amount: 600000 },
      { name: 'Công ty CP Giải pháp Thanh toán VNPay', tax: '0102182292', amount: 750000 },
    ];

    for (let i = 4; i <= 25; i++) {
      const sup = suppliers[(i - 4) % suppliers.length];
      const subtotal = Math.round(sup.amount / 1.1);
      const taxAmount = sup.amount - subtotal;
      // 5 HĐ (i=4..8) đặt ở Tháng 09/2026 để Tờ khai thuế Quý 3/2026 có đủ cả đầu ra & đầu vào
      const isQ3 = i <= 8;
      const invoiceDate = isQ3
        ? new Date(`2026-09-${String(11 + i).padStart(2, '0')}`)
        : new Date(`2026-10-${String(i).padStart(2, '0')}`);
      // 2 HĐ đầu đã thanh toán để Sổ Thu–Chi có dòng chi từ Hóa đơn mua vào
      const isPaid = i === 4 || i === 5;
      purchaseInvoicesData.push({
        ...companyField,
        supplierName: sup.name,
        invoiceNumber: `INV-2026-${String(i).padStart(3, '0')}`,
        sellerTaxCode: sup.tax,
        buyerTaxCode: buyerTaxCodeMinhSoftware,
        invoiceDate,
        dueDate: isQ3 ? new Date('2026-10-15') : new Date('2026-11-10'),
        subtotal,
        taxAmount,
        totalAmount: sup.amount,
        paidAmount: isPaid ? sup.amount : 0,
        outstandingAmount: isPaid ? 0 : sup.amount,
        duplicateStatus: 'VALID',
        buyerTaxStatus: 'MATCHED',
        ocrStatus: 'COMPLETED',
        paymentStatus: isPaid ? 'PAID' : 'UNPAID',
      });
    }

    await prisma.purchaseInvoice.createMany({
      data: purchaseInvoicesData,
    });
    console.log('   Đã nạp trọn bộ 25 Hóa đơn mua vào (1 trùng, 1 sai MST, 23 hợp lệ - rải Quý 3 & Quý 4, có 2 HĐ PAID)');
  }

  // 3. 1 HÓA ĐƠN MUA VÀO LỖI OCR THIẾU NGÀY (Demo cảnh báo & chặn FAILED trên thuế, báo cáo, bank, notify)
  const existingFailedOcr = await prisma.purchaseInvoice.findFirst({
    where: {
      ...companyField,
      ocrStatus: 'FAILED',
      supplierName: 'Hóa đơn ảnh mờ chưa nhận diện',
    },
  });
  if (!existingFailedOcr) {
    await prisma.purchaseInvoice.create({
      data: {
        ...companyField,
        supplierName: 'Hóa đơn ảnh mờ chưa nhận diện',
        invoiceNumber: null,
        sellerTaxCode: null,
        buyerTaxCode: null,
        invoiceDate: null,
        dueDate: null,
        subtotal: null,
        taxAmount: null,
        totalAmount: 0,
        paidAmount: 0,
        outstandingAmount: 0,
        duplicateStatus: 'VALID',
        buyerTaxStatus: 'MATCHED',
        ocrStatus: 'FAILED',
        paymentStatus: 'UNPAID',
      },
    });
    console.log('   Đã tạo 1 Hóa đơn mua vào mẫu lỗi OCR (FAILED, thiếu invoiceDate)');
  }
}
