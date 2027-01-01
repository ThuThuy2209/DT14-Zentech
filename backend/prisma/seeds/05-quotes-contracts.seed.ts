export async function seedQuotesAndContracts(prisma: any, companyId?: number) {
  console.log('[5/8] Đang nạp Báo giá, Mẫu hợp đồng & Hồ sơ nghiệm thu...');

  const companyField = companyId ? { companyId } : {};

  // 1. Lấy khách hàng đầu tiên (Hoàng Gia)
  const customer = await prisma.customer.findFirst({
    where: { ...companyField, taxCode: '9900000001' },
  });
  if (!customer) return;

  // 2. Lấy dịch vụ đầu tiên
  const service = await prisma.service.findFirst({ where: companyField });

  const paymentTerms = [
    {
      installment: 1,
      percentage: 40,
      description: 'Tạm ứng ngay khi ký hợp đồng',
      dueDate: '2026-09-20',
      amount: 12000000,
    },
    {
      installment: 2,
      percentage: 60,
      description: 'Thanh toán sau nghiệm thu và xuất hóa đơn',
      dueDate: '2026-10-13',
      amount: 18000000,
    },
  ];

  // 3. Tạo Báo giá mẫu (khớp tổng 30.000.000đ với HĐ & Hóa đơn mẫu)
  let quotation = await prisma.quotation.findFirst({
    where: { ...companyField, quotationCode: 'BG-2026-001' },
  });

  if (!quotation) {
    quotation = await prisma.quotation.create({
      data: {
        ...companyField,
        quotationCode: 'BG-2026-001',
        customerId: customer.id,
        createdDate: new Date('2026-09-01'),
        validUntil: new Date('2026-09-30'),
        subtotal: 27272727,
        discountAmount: 0,
        taxAmount: 2727273,
        totalAmount: 30000000,
        status: 'ACCEPTED',
        note: 'Báo giá phát triển phần mềm quản lý kho cho Cty Hoàng Gia',
        paymentTerms,
        items: {
          create: [
            {
              serviceId: service?.id,
              description: 'Phát triển phần mềm quản lý kho và bán hàng',
              quantity: 1,
              unitPrice: 27272727,
              discountAmount: 0,
              taxRate: 10,
              lineTotal: 30000000,
            },
          ],
        },
      },
    });
    console.log('   Đã tạo Báo giá BG-2026-001 (ACCEPTED - 30tr, 2 đợt thanh toán)');
  }

  // 4. Tạo Mẫu hợp đồng (khớp placeholder & nhãn Bên A/Bên B của BE)
  let template = await prisma.contractTemplate.findFirst({
    where: { ...companyField, templateName: 'Mẫu hợp đồng cung cấp dịch vụ phần mềm' },
  });

  if (!template) {
    template = await prisma.contractTemplate.create({
      data: {
        ...companyField,
        templateName: 'Mẫu hợp đồng cung cấp dịch vụ phần mềm',
        description: 'Mẫu chuẩn dùng cho khách hàng doanh nghiệp cung cấp dịch vụ CNTT',
        status: 'ACTIVE',
        versions: {
          create: [
            {
              versionNumber: 1,
              content:
                'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM\nĐộc lập - Tự do - Hạnh phúc\n-----------------------------\n\nHỢP ĐỒNG DỊCH VỤ PHẦN MỀM\nSố: {{contract_code}}\n\nHôm nay, ngày {{date}}, tại TP. Hồ Chí Minh, chúng tôi gồm có:\n\nBÊN A (BÊN SỬ DỤNG DỊCH VỤ):\n- Tên khách hàng: {{customer_name}}\n- Mã số thuế: {{tax_code}}\n- Địa chỉ: {{customer_address}}\n- Đại diện: {{representative}}\n\nBÊN B (BÊN CUNG CẤP DỊCH VỤ):\n- Tên công ty: Công ty TNHH Một thành viên Minh Software\n- Mã số thuế: 0319002001\n- Đại diện: Ông/Bà Nguyễn Văn Minh - Chức vụ: Giám đốc\n\nHai bên cùng thống nhất ký kết hợp đồng dịch vụ với tổng giá trị: {{contract_value}} VNĐ.\nThời hạn và tiến độ thanh toán theo các mốc thỏa thuận.',
              placeholderConfig: {
                placeholders: [
                  '{{customer_name}}',
                  '{{tax_code}}',
                  '{{customer_address}}',
                  '{{representative}}',
                  '{{contract_value}}',
                  '{{contract_code}}',
                  '{{date}}',
                ],
              },
            },
          ],
        },
      },
      include: { versions: true },
    });
    console.log('   Đã tạo Mẫu hợp đồng & Phiên bản v1 (đúng placeholder chuẩn BE)');
  }

  const templateVersion = await prisma.contractTemplateVersion.findFirst({
    where: { templateId: template.id },
  });

  // 5. Tạo Hợp đồng mẫu (PR #140: Bên A = Khách hàng, Bên B = Công ty)
  let contract = await prisma.contract.findFirst({
    where: { ...companyField, contractCode: 'HD-2026-001' },
  });

  if (!contract) {
    contract = await prisma.contract.create({
      data: {
        ...companyField,
        contractCode: 'HD-2026-001',
        quotationId: quotation.id,
        customerId: customer.id,
        templateVersionId: templateVersion?.id,
        contractName: 'Hợp đồng phát triển phần mềm quản lý kho Hoàng Gia',
        contractValue: 30000000,
        startDate: new Date('2026-09-05'),
        endDate: new Date('2026-10-05'),
        contractContent: 'Nội dung hợp đồng chi tiết phát triển hệ thống phần mềm quản lý kho...',
        paymentTerms,
        status: 'SIGNED',
        signers: {
          create: [
            {
              signerName: 'Nguyễn Văn Minh',
              signerEmail: 'ketoan@minhsoftware.example',
              signerRole: 'Đại diện Bên B (Giám đốc)',
              signingOrder: 1,
              signingStatus: 'SIGNED',
            },
            {
              signerName: 'Trần Hoàng Gia',
              signerEmail: 'contact@hoanggia.example',
              signerRole: 'Đại diện Bên A (Khách hàng)',
              signingOrder: 2,
              signingStatus: 'SIGNED',
            },
          ],
        },
      },
    });
    console.log('   Đã tạo Hợp đồng HD-2026-001 (SIGNED - 30tr, 2 đợt, Bên A/B chuẩn PR #140)');
  }

  // 6. Tạo Biên bản nghiệm thu (trước ngày lập hóa đơn 13/09/2026)
  let acceptance = await prisma.acceptanceRecord.findFirst({
    where: { ...companyField, acceptanceCode: 'NT-2026-001' },
  });

  if (!acceptance) {
    acceptance = await prisma.acceptanceRecord.create({
      data: {
        ...companyField,
        contractId: contract.id,
        acceptanceCode: 'NT-2026-001',
        acceptanceDate: new Date('2026-09-12'),
        content: 'Nghiệm thu toàn bộ tính năng quản lý kho theo đúng tiến độ và cam kết',
        result: 'PASSED',
        issues: 'Không có lỗi tồn đọng',
      },
    });
    console.log('   Đã tạo Biên bản nghiệm thu NT-2026-001 (PASSED - 12/09/2026)');
  }
}
