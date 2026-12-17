import { PrismaClient } from '../../generated/prisma/client.js';

export interface PrimaryCompanyInfo {
  companyName: string;
  taxCode: string;
  address: string;
  email: string;
  phone: string;
  representative: string;
}

export const DEFAULT_COMPANY_INFO: PrimaryCompanyInfo = {
  companyName: 'Công ty TNHH Một thành viên Minh Software',
  taxCode: '0319002001',
  address: 'Số 2 Võ Oanh, P. Thạnh Mỹ Tây, TP.HCM',
  email: 'ketoan@minhsoftware.example',
  phone: '02835122001',
  representative: 'Nguyễn Minh Tuấn',
};

/**
 * Lấy thông tin doanh nghiệp chính từ bảng `companies` (có fallback an toàn nếu chưa seed).
 */
export async function getPrimaryCompanyInfo(
  prisma: Pick<PrismaClient, 'company'>,
): Promise<PrimaryCompanyInfo> {
  const company = await prisma.company.findFirst({
    orderBy: { id: 'asc' },
  });

  if (!company) {
    return DEFAULT_COMPANY_INFO;
  }

  return {
    companyName: company.companyName || DEFAULT_COMPANY_INFO.companyName,
    taxCode: company.taxCode || DEFAULT_COMPANY_INFO.taxCode,
    address: company.address || DEFAULT_COMPANY_INFO.address,
    email: company.email || DEFAULT_COMPANY_INFO.email,
    phone: company.phone || DEFAULT_COMPANY_INFO.phone,
    representative:
      company.representative || DEFAULT_COMPANY_INFO.representative,
  };
}
