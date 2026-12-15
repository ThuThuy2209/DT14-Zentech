import {
  BadRequestException,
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
import { RecordStatus } from '../../common/constants/status.constant.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  /**
   * 1. ĐĂNG NHẬP
   */
  async login(loginDto: LoginDto) {
    const { usernameOrEmail, password } = loginDto;

    // Tìm kiếm tài khoản theo username hoặc email
    const user = await this.prisma.user.findFirst({
      where: {
        OR: [
          { username: usernameOrEmail },
          { email: usernameOrEmail },
        ],
      },
    });

    if (!user) {
      // Ghi nhật ký đăng nhập thất bại (không ghi mật khẩu theo NFR-SEC-09)
      await this.prisma.activityLog.create({
        data: {
          userId: null,
          action: 'LOGIN_FAILED',
          entityType: 'USER',
          entityId: 0,
          description: `Đăng nhập thất bại với tài khoản "${usernameOrEmail}" (không tồn tại)`,
        },
      });
      throw new UnauthorizedException('Tên đăng nhập hoặc mật khẩu không chính xác!');
    }

    if (user.status !== RecordStatus.ACTIVE) {
      await this.prisma.activityLog.create({
        data: {
          userId: user.id,
          action: 'LOGIN_FAILED',
          entityType: 'USER',
          entityId: user.id,
          description: `Đăng nhập bị từ chối cho tài khoản "${user.username}" do trạng thái ${user.status}`,
        },
      });
      throw new UnauthorizedException('Tài khoản của bạn hiện đang bị khóa!');
    }

    // So khớp mật khẩu băm
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      await this.prisma.activityLog.create({
        data: {
          userId: user.id,
          action: 'LOGIN_FAILED',
          entityType: 'USER',
          entityId: user.id,
          description: `Đăng nhập thất bại cho tài khoản "${user.username}" (sai mật khẩu)`,
        },
      });
      throw new UnauthorizedException('Tên đăng nhập hoặc mật khẩu không chính xác!');
    }

    // Lấy thông tin công ty của chủ doanh nghiệp
    const company = await this.prisma.company.findFirst();

    // Sinh access token (hạn 7 ngày cho app/web)
    const payload = {
      sub: user.id,
      username: user.username,
      email: user.email,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    await this.prisma.activityLog.create({
      data: {
        userId: user.id,
        action: 'LOGIN_SUCCESS',
        entityType: 'USER',
        entityId: user.id,
        description: `Tài khoản "${user.username}" đăng nhập hệ thống thành công`,
      },
    });

    return {
      accessToken,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        status: user.status,
      },
      company: company || null,
    };
  }

  /**
   * 1b. ĐĂNG XUẤT (Ghi nhật ký phiên làm việc)
   */
  async logout(userId?: number) {
    if (!userId) return;
    await this.prisma.activityLog.create({
      data: {
        userId,
        action: 'LOGOUT',
        entityType: 'USER',
        entityId: userId,
        description: `Người dùng ID #${userId} đăng xuất khỏi hệ thống`,
      },
    });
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
        status: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Không tìm thấy thông tin tài khoản!');
    }

    const company = await this.prisma.company.findFirst();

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

    // Ghi nhật ký đổi mật khẩu (tuyệt đối không lưu mật khẩu cũ/mới theo NFR-SEC-09)
    await this.prisma.activityLog.create({
      data: {
        userId,
        action: 'CHANGE_PASSWORD',
        entityType: 'USER',
        entityId: userId,
        description: `Tài khoản "${user.username}" đã thay đổi mật khẩu thành công`,
      },
    });

    return {
      message: 'Đổi mật khẩu thành công! Vui lòng đăng nhập lại với mật khẩu mới.',
    };
  }

  /**
   * 4. XEM THÔNG TIN DOANH NGHIỆP
   */
  async getCompany() {
    const company = await this.prisma.company.findFirst();
    if (!company) {
      throw new NotFoundException('Chưa có thông tin doanh nghiệp trong hệ thống!');
    }
    return company;
  }

  /**
   * 5. CẬP NHẬT THÔNG TIN DOANH NGHIỆP
   */
  async updateCompany(dto: UpdateCompanyDto, userId?: number) {
    let company = await this.prisma.company.findFirst();

    if (!company) {
      // Nếu chưa có thì khởi tạo mới
      company = await this.prisma.company.create({
        data: {
          companyName: dto.companyName || 'Công ty TNHH Một thành viên',
          taxCode: dto.taxCode || '0000000000',
          address: dto.address || null,
          email: dto.email || null,
          phone: dto.phone || null,
          representative: dto.representative || null,
        },
      });

      await this.prisma.activityLog.create({
        data: {
          userId: userId ?? null,
          action: 'CREATE_COMPANY',
          entityType: 'COMPANY',
          entityId: company.id,
          description: `Khởi tạo thông tin doanh nghiệp "${company.companyName}" (MST: ${company.taxCode})`,
        },
      });

      return company;
    }

    const oldName = company.companyName;
    const oldTaxCode = company.taxCode;

    // Cập nhật thông tin công ty hiện có
    const updated = await this.prisma.company.update({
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

    await this.prisma.activityLog.create({
      data: {
        userId: userId ?? null,
        action: 'UPDATE_COMPANY',
        entityType: 'COMPANY',
        entityId: updated.id,
        description: `Cập nhật thông tin doanh nghiệp (Tên: "${oldName}" -> "${updated.companyName}", MST: ${oldTaxCode} -> ${updated.taxCode})`,
      },
    });

    return updated;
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
