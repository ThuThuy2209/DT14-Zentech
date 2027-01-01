/**
 * Nạp 3 danh mục loại nghĩa vụ pháp lý dùng chung toàn hệ thống (idempotent).
 */
export async function seedLegalObligationTypes(prisma: any) {
  const ensureType = async (
    typeName: string,
    description: string,
    occurrenceType = 'PERIODIC',
  ) => {
    const existing = await prisma.legalObligationType.findFirst({
      where: { typeName },
    });
    if (existing) return existing;
    return prisma.legalObligationType.create({
      data: { typeName, description, occurrenceType, isActive: true },
    });
  };

  const taxType = await ensureType(
    'Thuế và Ngân sách nhà nước',
    'Các loại thuế GTGT, TNDN, TNCN và lệ phí môn bài',
  );
  const insType = await ensureType(
    'Bảo hiểm xã hội & Lao động',
    'Trích nộp BHXH, BHYT, BHTN hàng tháng',
  );
  const reportType = await ensureType(
    'Báo cáo tài chính & Kiểm toán',
    'Nộp báo cáo tài chính năm và quyết toán thuế năm',
  );

  console.log('   Đã đảm bảo 3 danh mục loại nghĩa vụ pháp lý dùng chung.');
  return { taxType, insType, reportType };
}

export async function seedLegalObligations(prisma: any, companyId?: number) {
  console.log('[8/8] Đang nạp Nghĩa vụ pháp lý & Lịch hạn nộp...');

  const companyField = companyId ? { companyId } : {};

  // 1. Đảm bảo danh mục loại nghĩa vụ toàn hệ thống tồn tại
  const { taxType, insType, reportType } = await seedLegalObligationTypes(prisma);

  // 2. Tạo nghĩa vụ cụ thể theo từng doanh nghiệp
  const obligationCount = await prisma.legalObligation.count({
    where: companyField,
  });
  if (obligationCount === 0) {
    await prisma.legalObligation.create({
      data: {
        ...companyField,
        obligationName: 'Kê khai & nộp thuế GTGT (Mẫu 01/GTGT)',
        obligationTypeId: taxType.id,
        frequencyType: 'QUARTERLY',
        description: 'Tờ khai thuế GTGT Mẫu 01/GTGT theo Thông tư 80/2021/TT-BTC',
        legalBasis: 'Luật Quản lý thuế số 38/2019/QH14',
        applicability: 'APPLICABLE',
        status: 'ACTIVE',
        periods: {
          create: [
            {
              periodName: 'Quý 3/2026',
              startDate: new Date('2026-07-01'),
              dueDate: new Date('2026-10-31'),
              status: 'PENDING',
              note: 'Hạn cuối ngày 31/10/2026',
            },
            {
              periodName: 'Quý 4/2026',
              startDate: new Date('2026-10-01'),
              dueDate: new Date('2027-01-31'),
              status: 'PENDING',
              note: 'Hạn cuối ngày 31/01/2027 (chậm nhất ngày cuối cùng của tháng đầu quý sau)',
            },
          ],
        },
      },
    });

    await prisma.legalObligation.create({
      data: {
        ...companyField,
        obligationName: 'Tạm nộp thuế TNDN theo Quý',
        obligationTypeId: taxType.id,
        frequencyType: 'QUARTERLY',
        description: 'Tạm nộp thuế Thu nhập doanh nghiệp tối thiểu 80% số thuế phải nộp cả năm',
        legalBasis: 'Nghị định 91/2022/NĐ-CP',
        applicability: 'APPLICABLE',
        status: 'ACTIVE',
        periods: {
          create: [
            {
              periodName: 'Quý 3/2026',
              startDate: new Date('2026-07-01'),
              dueDate: new Date('2026-10-30'),
              status: 'PENDING',
            },
            {
              periodName: 'Quý 4/2026',
              startDate: new Date('2026-10-01'),
              dueDate: new Date('2027-01-30'),
              status: 'PENDING',
              note: 'Hạn cuối tạm nộp TNDN Quý 4/2026 ngày 30/01/2027',
            },
          ],
        },
      },
    });

    await prisma.legalObligation.create({
      data: {
        ...companyField,
        obligationName: 'Trích nộp BHXH, BHYT, BHTN hàng tháng',
        obligationTypeId: insType.id,
        frequencyType: 'MONTHLY',
        description: 'Trích đóng BHXH, BHYT, BHTN bắt buộc theo tháng cho người lao động',
        legalBasis: 'Luật Bảo hiểm xã hội & Quyết định 595/QĐ-BHXH',
        applicability: 'APPLICABLE',
        status: 'ACTIVE',
        periods: {
          create: [
            {
              periodName: 'Tháng 12/2026',
              startDate: new Date('2026-12-01'),
              dueDate: new Date('2026-12-31'),
              status: 'PENDING',
              note: 'Hạn cuối ngày cuối cùng của tháng 12/2026',
            },
          ],
        },
      },
    });

    await prisma.legalObligation.create({
      data: {
        ...companyField,
        obligationName: 'Nộp báo cáo tài chính năm 2026',
        obligationTypeId: reportType.id,
        frequencyType: 'ANNUALLY',
        description: 'Báo cáo tài chính theo Chế độ kế toán Doanh nghiệp nhỏ và vừa TT 133/2016/TT-BTC',
        legalBasis: 'Thông tư 133/2016/TT-BTC',
        applicability: 'APPLICABLE',
        status: 'ACTIVE',
        periods: {
          create: [
            {
              periodName: 'Năm tài chính 2026',
              startDate: new Date('2026-01-01'),
              dueDate: new Date('2027-03-31'),
              status: 'PENDING',
              note: 'Hạn nộp chậm nhất là ngày thứ 90 kể từ ngày kết thúc năm tài chính',
            },
          ],
        },
      },
    });

    console.log('   Đã nạp danh mục Nghĩa vụ pháp lý & Lịch hạn Thuế / BHXH / BCTC');
  }
}
