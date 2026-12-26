export async function seedExpenses(prisma: any, companyId?: number) {
  console.log('[7/8] Đang nạp danh mục Khoản chi phí (Expenses) mẫu...');

  const companyField = companyId ? { companyId } : {};
  const count = await prisma.expense.count({ where: companyField });
  if (count === 0) {
    const officeExpense = await prisma.expense.create({
      data: {
        ...companyField,
        category: 'Văn phòng',
        description: 'Tiền thuê văn phòng làm việc tháng 10/2026',
        amount: 8000000,
        expenseDate: new Date('2026-10-01'),
        dueDate: new Date('2026-10-05'),
        status: 'PAID',
      },
    });

    await prisma.expense.createMany({
      data: [
        {
          ...companyField,
          category: 'Tiện ích',
          description: 'Cước Internet cáp quang Viettel tháng 10',
          amount: 550000,
          expenseDate: new Date('2026-10-10'),
          dueDate: new Date('2026-10-15'),
          status: 'PAID',
        },
        {
          ...companyField,
          category: 'Tiếp khách',
          description: 'Chi phí cà phê & ăn trưa tiếp đối tác Hoàng Gia',
          amount: 2000000,
          expenseDate: new Date('2026-10-15'),
          dueDate: null,
          status: 'PAID',
        },
        {
          ...companyField,
          category: 'Văn phòng phẩm',
          description: 'Mua giấy in và mực in hợp đồng',
          amount: 650000,
          expenseDate: new Date('2026-10-18'),
          dueDate: null,
          status: 'PAID',
        },
        {
          ...companyField,
          category: 'Cộng tác viên',
          description: 'Thù lao hỗ trợ lập trình cho CTV tháng 10',
          amount: 7000000,
          expenseDate: new Date('2026-10-31'),
          dueDate: new Date('2026-11-05'),
          status: 'UNPAID', // Demo bộ lọc "Chờ đối chiếu" trong Sổ Thu–Chi
        },
      ],
    });

    // Khớp sao kê mẫu cho khoản thuê văn phòng 8.000.000đ để Sổ Thu–Chi có dòng chi "Đã khớp"
    const bankAccount = await prisma.bankAccount.findFirst({
      where: companyField,
      orderBy: { id: 'asc' },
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
      const existingTx = await prisma.bankTransaction.findFirst({
        where: {
          statementId: statementT10.id,
          externalTransactionId: 'FT261002001',
        },
      });
      if (!existingTx) {
        const rentTx = await prisma.bankTransaction.create({
          data: {
            statementId: statementT10.id,
            externalTransactionId: 'FT261002001',
            transactionDate: new Date('2026-10-02'),
            description: 'THANH TOAN TIEN THUE VAN PHONG T10/2026',
            debitAmount: 8000000,
            creditAmount: 0,
            referenceCode: 'FT261002001',
            duplicateStatus: 'UNIQUE',
            reconciliationStatus: 'RECONCILED',
          },
        });
        await prisma.bankReconciliation.create({
          data: {
            transactionId: rentTx.id,
            expenseId: officeExpense.id,
            matchedAmount: 8000000,
            matchStatus: 'CONFIRMED',
            confirmedAt: new Date('2026-10-02T09:00:00.000Z'),
            notes: 'Đối chiếu mẫu cho tiền thuê văn phòng tháng 10/2026',
          },
        });
      }
    }
    console.log('   Đã tạo 5 khoản chi phí mẫu (1 MATCHED, 3 PAID, 1 UNPAID chờ đối chiếu)');
  }
}
