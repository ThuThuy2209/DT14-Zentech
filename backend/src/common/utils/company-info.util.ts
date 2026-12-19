import { PrismaClient } from '../../generated/prisma/client.js';
import { SigningStatus } from '../constants/status.constant.js';

export interface PrimaryCompanyInfo {
  id?: number | null;
  companyName: string;
  taxCode: string;
  address: string;
  email: string;
  phone: string;
  representative: string;
}

export interface DefaultContractSignerCustomer {
  customerName: string;
  contactPerson?: string | null;
  email?: string | null;
}

/**
 * Tạo danh sách người ký mặc định cho hợp đồng:
 * - Bên A (thứ tự 1): đại diện doanh nghiệp đang đăng nhập.
 * - Bên B (thứ tự 2): đại diện khách hàng (nếu khách hàng có email).
 */
export function buildDefaultContractSigners(
  contractId: number,
  company: Pick<PrimaryCompanyInfo, 'representative' | 'email'>,
  customer: DefaultContractSignerCustomer,
) {
  return [
    {
      contractId,
      signerName: company.representative,
      signerEmail: company.email,
      signerRole: 'Đại diện Bên A (Giám đốc)',
      signingOrder: 1,
      signingStatus: SigningStatus.PENDING,
    },
    ...(customer.email
      ? [
          {
            contractId,
            signerName: customer.contactPerson || customer.customerName,
            signerEmail: customer.email,
            signerRole: 'Đại diện Bên B (Khách hàng)',
            signingOrder: 2,
            signingStatus: SigningStatus.PENDING,
          },
        ]
      : []),
  ];
}

export const DEFAULT_COMPANY_INFO: PrimaryCompanyInfo = {
  id: null,
  companyName: 'Công ty TNHH Một thành viên Minh Software',
  taxCode: '0319002001',
  address: 'Số 2 Võ Oanh, P. Thạnh Mỹ Tây, TP.HCM',
  email: 'ketoan@minhsoftware.example',
  phone: '02835122001',
  representative: 'Nguyễn Văn Minh',
};

/**
 * Lấy thông tin doanh nghiệp theo companyId (hoặc doanh nghiệp chính nếu chưa truyền companyId),
 * có fallback an toàn nếu chưa seed.
 */
export async function getPrimaryCompanyInfo(
  prisma: Pick<PrismaClient, 'company'>,
  companyId?: number | null,
): Promise<PrimaryCompanyInfo> {
  const company = companyId
    ? await prisma.company.findFirst({ where: { id: companyId } })
    : await prisma.company.findFirst({
        orderBy: { id: 'asc' },
      });

  if (!company) {
    return DEFAULT_COMPANY_INFO;
  }

  return {
    id: company.id ?? null,
    companyName: company.companyName || DEFAULT_COMPANY_INFO.companyName,
    taxCode: company.taxCode || DEFAULT_COMPANY_INFO.taxCode,
    address: company.address || DEFAULT_COMPANY_INFO.address,
    email: company.email || DEFAULT_COMPANY_INFO.email,
    phone: company.phone || DEFAULT_COMPANY_INFO.phone,
    representative:
      company.representative || DEFAULT_COMPANY_INFO.representative,
  };
}
