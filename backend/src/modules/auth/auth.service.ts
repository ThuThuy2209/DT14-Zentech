import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service.js';
import { LoginDto } from './dto/login.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { UpdateCompanyDto } from './dto/update-company.dto.js';
import { getVnYear } from '../../common/utils/date-vn.util.js';
import {
  RecordStatus,
  UserRole,
} from '../../common/constants/status.constant.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  /**
   * 1. ĐĂNG NHẬP DOANH NGHIỆP (BẰNG MÃ SỐ THUẾ + MẬT KHẨU, HOẶC USERNAME/EMAIL)
   */
  async login(loginDto: LoginDto) {
    const rawTaxCode = loginDto.taxCode?.trim();
    const rawIdentifier = (rawTaxCode || loginDto.usernameOrEmail || '').trim();
    const { password } = loginDto;

    if (!rawIdentifier) {
      throw new BadRequestException(
        'Vui lòng nhập mã số thuế hoặc tên đăng nhập!',
      );
    }

    let user: any = null;
    let company: any = null;

    // Ưu tiên tìm doanh nghiệp theo Mã số thuế (MST)
    const companyByTaxCode = await this.prisma.company.findUnique({
      where: { taxCode: rawIdentifier },
    });

    if (companyByTaxCode) {
      if (companyByTaxCode.status !== RecordStatus.ACTIVE) {
        throw new UnauthorizedException(
          'Tài khoản doanh nghiệp hiện đang bị khóa!',
        );
      }

      company = companyByTaxCode;
      user = await this.prisma.user.findFirst({
        where: { companyId: companyByTaxCode.id },
        orderBy: { id: 'asc' },
      });

      if (!user) {
        throw new UnauthorizedException(
          'Doanh nghiệp chưa có tài khoản đăng nhập!',
        );
      }
    } else if (rawTaxCode) {
      // Nếu client truyền tường minh field taxCode mà không tìm thấy MST
      throw new UnauthorizedException(
        'Mã số thuế hoặc mật khẩu không chính xác!',
      );
    } else {
      // Fallback tìm theo username hoặc email
      user = await this.prisma.user.findFirst({
        where: {
          OR: [{ username: rawIdentifier }, { email: rawIdentifier }],
        },
      });

      if (user?.companyId) {
        company = await this.prisma.company.findUnique({
          where: { id: user.companyId },
        });
        if (company && company.status !== RecordStatus.ACTIVE) {
          throw new UnauthorizedException(
            'Tài khoản doanh nghiệp hiện đang bị khóa!',
          );
        }
      }
    }

    if (!user) {
      throw new UnauthorizedException(
        'Mã số thuế hoặc mật khẩu không chính xác!',
      );
    }

    if (user.role === UserRole.SUPER_ADMIN) {
      throw new UnauthorizedException(
        'Tài khoản quản trị hệ thống vui lòng đăng nhập tại cổng Super Admin!',
      );
    }

    if (user.status !== RecordStatus.ACTIVE) {
      throw new UnauthorizedException('Tài khoản của bạn hiện đang bị khóa!');
    }

    // So khớp mật khẩu băm
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException(
        'Mã số thuế hoặc mật khẩu không chính xác!',
      );
    }

    // Sinh access token (hạn 7 ngày cho app/web)
    const payload = {
      sub: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      companyId: user.companyId ?? null,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    return {
      accessToken,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        companyId: user.companyId ?? null,
        status: user.status,
      },
      company: company || null,
    };
  }

  /**
   * 1B. ĐĂNG NHẬP SUPER ADMIN (QUẢN TRỊ HỆ THỐNG)
   */
  async loginSuperAdmin(usernameOrEmail: string, password: string) {
    const identifier = usernameOrEmail.trim();
    const user = await this.prisma.user.findFirst({
      where: {
        OR: [{ username: identifier }, { email: identifier }],
      },
    });

    if (!user || user.role !== UserRole.SUPER_ADMIN) {
      throw new UnauthorizedException(
        'Tài khoản quản trị hoặc mật khẩu không chính xác!',
      );
    }

    if (user.status !== RecordStatus.ACTIVE) {
      throw new UnauthorizedException(
        'Tài khoản quản trị hiện đang bị khóa!',
      );
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException(
        'Tài khoản quản trị hoặc mật khẩu không chính xác!',
      );
    }

    const payload = {
      sub: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      companyId: null,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    return {
      accessToken,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        companyId: null,
        status: user.status,
      },
    };
  }

  /**
   * 2. LẤY THÔNG TIN TÀI KHOẢN (ME)
   */
  async getProfile(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        email: true,
        fullName: true,
        role: true,
        companyId: true,
        status: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Không tìm thấy thông tin tài khoản!');
    }

    const company = user.companyId
      ? await this.prisma.company.findUnique({
          where: { id: user.companyId },
        })
      : null;

    return {
      user,
      company: company || null,
    };
  }

  /**
   * 3. ĐỔI MẬT KHẨU
   */
  async changePassword(userId: number, changePasswordDto: ChangePasswordDto) {
    const { currentPassword, newPassword } = changePasswordDto;

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản người dùng!');
    }

    // Kiểm tra mật khẩu hiện tại có đúng không
    const isCurrentValid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isCurrentValid) {
      throw new BadRequestException('Mật khẩu hiện tại không chính xác!');
    }

    // Kiểm tra mật khẩu mới không được trùng mật khẩu cũ
    const isSameAsOld = await bcrypt.compare(newPassword, user.passwordHash);
    if (isSameAsOld) {
      throw new BadRequestException('Mật khẩu mới không được trùng với mật khẩu hiện tại!');
    }

    // Băm mật khẩu mới và cập nhật DB
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    return {
      message: 'Đổi mật khẩu thành công! Vui lòng đăng nhập lại với mật khẩu mới.',
    };
  }

  /**
   * 4. XEM THÔNG TIN DOANH NGHIỆP
   */
  async getCompany(companyId?: number | null) {
    if (!companyId) {
      throw new NotFoundException('Tài khoản chưa gắn với doanh nghiệp nào!');
    }
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
    });
    if (!company) {
      throw new NotFoundException('Chưa có thông tin doanh nghiệp trong hệ thống!');
    }
    return company;
  }

  /**
   * 5. CẬP NHẬT THÔNG TIN DOANH NGHIỆP
   */
  async updateCompany(companyId: number | null | undefined, dto: UpdateCompanyDto) {
    if (!companyId) {
      throw new NotFoundException('Tài khoản chưa gắn với doanh nghiệp nào!');
    }

    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
    });

    if (!company) {
      throw new NotFoundException('Chưa có thông tin doanh nghiệp trong hệ thống!');
    }

    if (dto.taxCode && dto.taxCode.trim() !== company.taxCode) {
      const duplicateTax = await this.prisma.company.findUnique({
        where: { taxCode: dto.taxCode.trim() },
      });
      if (duplicateTax && duplicateTax.id !== company.id) {
        throw new ConflictException(
          `Mã số thuế ${dto.taxCode.trim()} đã thuộc về doanh nghiệp khác!`,
        );
      }
    }

    // Cập nhật thông tin công ty hiện có
    return this.prisma.company.update({
      where: { id: company.id },
      data: {
        ...(dto.companyName && { companyName: dto.companyName.trim() }),
        ...(dto.taxCode && { taxCode: dto.taxCode.trim() }),
        ...(dto.address !== undefined && { address: dto.address?.trim() || null }),
        ...(dto.email !== undefined && { email: dto.email?.trim() || null }),
        ...(dto.phone !== undefined && { phone: dto.phone?.trim() || null }),
        ...(dto.representative !== undefined && {
          representative: dto.representative?.trim() || null,
        }),
      },
    });
  }

  /**
   * 6. CẤU HÌNH HỆ THỐNG
   */
  async getSystemConfig() {
    return {
      systemName: 'OPC SmartOffice',
      version: '1.0.0',
      description: 'Hệ thống Quản lý Doanh nghiệp Một thành viên (One-Person Company)',
      currency: 'VND',
      fiscalYear: getVnYear(),
      modules: {
        customers: 'ACTIVE',
        quotes: 'ACTIVE',
        contracts: 'ACTIVE',
        salesInvoices: 'ACTIVE',
        receivables: 'ACTIVE',
        digitalSigningSandbox: 'ENABLED',
      },
    };
  }
}
