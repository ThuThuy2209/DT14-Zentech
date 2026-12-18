import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  RecordStatus,
  UserRole,
} from '../../common/constants/status.constant.js';
import { CreateCompanyDto } from './dto/create-company.dto.js';
import { UpdateCompanyAdminDto } from './dto/update-company-admin.dto.js';
import { FilterCompaniesDto } from './dto/filter-companies.dto.js';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * 1. DANH SÁCH DOANH NGHIỆP (CÓ TÌM KIẾM, PHÂN TRANG)
   */
  async listCompanies(query: FilterCompaniesDto) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.status) {
      where.status = query.status;
    }
    if (query.search?.trim()) {
      const kw = query.search.trim();
      where.OR = [
        { companyName: { contains: kw, mode: 'insensitive' } },
        { taxCode: { contains: kw, mode: 'insensitive' } },
        { representative: { contains: kw, mode: 'insensitive' } },
        { email: { contains: kw, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.company.findMany({
        where,
        skip,
        take: limit,
        orderBy: { id: 'asc' },
        include: {
          users: {
            select: {
              id: true,
              username: true,
              email: true,
              fullName: true,
              role: true,
              status: true,
              createdAt: true,
            },
          },
          _count: {
            select: {
              documents: true,
              purchaseInvoices: true,
              salesInvoices: true,
              contracts: true,
              quotations: true,
              expenses: true,
            },
          },
        },
      }),
      this.prisma.company.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * 3. CHI TIẾT 1 DOANH NGHIỆP
   */
  async getCompanyById(id: number) {
    const company = await this.prisma.company.findUnique({
      where: { id },
      include: {
        users: {
          select: {
            id: true,
            username: true,
            email: true,
            fullName: true,
            role: true,
            status: true,
            createdAt: true,
          },
        },
        _count: {
          select: {
            documents: true,
            purchaseInvoices: true,
            salesInvoices: true,
            contracts: true,
            quotations: true,
            acceptanceRecords: true,
            expenses: true,
            legalObligations: true,
          },
        },
      },
    });

    if (!company) {
      throw new NotFoundException(`Không tìm thấy doanh nghiệp với ID #${id}`);
    }

    return company;
  }

  /**
   * 4. THÊM MỚI DOANH NGHIỆP + TÀI KHOẢN ĐĂNG NHẬP
   */
  async createCompany(dto: CreateCompanyDto) {
    const taxCode = dto.taxCode.trim();
    const companyName = dto.companyName.trim();
    const username = (dto.username?.trim() || `dn_${taxCode}`).toLowerCase();
    const userEmail = (
      dto.email?.trim() || `${taxCode}@opc-company.local`
    ).toLowerCase();

    const [existingTax, existingUsername, existingEmail] = await Promise.all([
      this.prisma.company.findUnique({ where: { taxCode } }),
      this.prisma.user.findUnique({ where: { username } }),
      this.prisma.user.findUnique({ where: { email: userEmail } }),
    ]);

    if (existingTax) {
      throw new ConflictException(`Mã số thuế ${taxCode} đã tồn tại!`);
    }
    if (existingUsername) {
      throw new ConflictException(`Tên đăng nhập ${username} đã tồn tại!`);
    }
    if (existingEmail) {
      throw new ConflictException(`Email ${userEmail} đã tồn tại!`);
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    return this.prisma.$transaction(async (tx) => {
      const company = await tx.company.create({
        data: {
          companyName,
          taxCode,
          address: dto.address?.trim() || null,
          email: dto.email?.trim() || null,
          phone: dto.phone?.trim() || null,
          representative: dto.representative?.trim() || null,
          status: RecordStatus.ACTIVE,
        },
      });

      const user = await tx.user.create({
        data: {
          companyId: company.id,
          username,
          passwordHash,
          email: userEmail,
          fullName: dto.representative?.trim() || companyName,
          role: UserRole.COMPANY_ADMIN,
          status: RecordStatus.ACTIVE,
        },
        select: {
          id: true,
          username: true,
          email: true,
          fullName: true,
          role: true,
          status: true,
          companyId: true,
        },
      });

      return { company, user };
    });
  }

  /**
   * 5. CẬP NHẬT THÔNG TIN DOANH NGHIỆP
   */
  async updateCompany(id: number, dto: UpdateCompanyAdminDto) {
    const existing = await this.prisma.company.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy doanh nghiệp với ID #${id}`);
    }

    if (dto.taxCode && dto.taxCode.trim() !== existing.taxCode) {
      const duplicateTax = await this.prisma.company.findUnique({
        where: { taxCode: dto.taxCode.trim() },
      });
      if (duplicateTax) {
        throw new ConflictException(
          `Mã số thuế ${dto.taxCode.trim()} đã thuộc về doanh nghiệp khác!`,
        );
      }
    }

    const passwordHash = dto.password
      ? await bcrypt.hash(dto.password, 10)
      : undefined;

    return this.prisma.$transaction(async (tx) => {
      const company = await tx.company.update({
        where: { id },
        data: {
          ...(dto.companyName && { companyName: dto.companyName.trim() }),
          ...(dto.taxCode && { taxCode: dto.taxCode.trim() }),
          ...(dto.address !== undefined && {
            address: dto.address?.trim() || null,
          }),
          ...(dto.email !== undefined && { email: dto.email?.trim() || null }),
          ...(dto.phone !== undefined && { phone: dto.phone?.trim() || null }),
          ...(dto.representative !== undefined && {
            representative: dto.representative?.trim() || null,
          }),
          ...(dto.status && { status: dto.status }),
        },
      });

      if (dto.status || passwordHash) {
        await tx.user.updateMany({
          where: { companyId: id, role: { not: UserRole.SUPER_ADMIN } },
          data: {
            ...(dto.status && { status: dto.status }),
            ...(passwordHash && { passwordHash }),
          },
        });
      }

      return company;
    });
  }

  /**
   * 6. KHÓA / MỞ KHÓA TÀI KHOẢN DOANH NGHIỆP
   */
  async setCompanyLockStatus(id: number, lock: boolean) {
    const existing = await this.prisma.company.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy doanh nghiệp với ID #${id}`);
    }

    const nextStatus = lock ? RecordStatus.INACTIVE : RecordStatus.ACTIVE;

    return this.prisma.$transaction(async (tx) => {
      const company = await tx.company.update({
        where: { id },
        data: { status: nextStatus },
      });

      await tx.user.updateMany({
        where: { companyId: id, role: { not: UserRole.SUPER_ADMIN } },
        data: { status: nextStatus },
      });

      return company;
    });
  }

  /**
   * 7. XÓA MỀM DOANH NGHIỆP (KHÓA HOẠT ĐỘNG ĐỂ BẢO TOÀN CHỨNG TỪ KẾ TOÁN)
   */
  async deleteCompany(id: number) {
    const existing = await this.prisma.company.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy doanh nghiệp với ID #${id}`);
    }

    if (existing.taxCode === '0319002001') {
      throw new BadRequestException(
        'Không thể xóa doanh nghiệp mặc định (Minh Software - 0319002001)!',
      );
    }

    const company = await this.setCompanyLockStatus(id, true);
    return {
      isSoftDeleted: true,
      company,
    };
  }
}
