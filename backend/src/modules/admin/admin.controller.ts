import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator.js';
import { AuthService } from '../auth/auth.service.js';
import { AdminService } from './admin.service.js';
import { SuperAdminGuard } from './guards/super-admin.guard.js';
import { AdminLoginDto } from './dto/admin-login.dto.js';
import { CreateCompanyDto } from './dto/create-company.dto.js';
import { UpdateCompanyAdminDto } from './dto/update-company-admin.dto.js';
import { FilterCompaniesDto } from './dto/filter-companies.dto.js';

@ApiTags('Super Admin')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly authService: AuthService,
  ) {}

  /**
   * 1. Đăng nhập Super Admin (admin / Admin@123)
   */
  @ApiOperation({ summary: 'Đăng nhập Super Admin' })
  @Public()
  @Post('auth/login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: AdminLoginDto) {
    const identifier = (dto.username || dto.usernameOrEmail || '').trim();
    if (!identifier) {
      throw new BadRequestException('Vui lòng nhập tên đăng nhập!');
    }
    const data = await this.authService.loginSuperAdmin(identifier, dto.password);
    return {
      success: true,
      message: 'Đăng nhập Super Admin thành công',
      data,
    };
  }

  /**
   * 2. Danh sách doanh nghiệp
   */
  @ApiOperation({ summary: 'Lấy danh sách doanh nghiệp' })
  @UseGuards(SuperAdminGuard)
  @Get('companies')
  async listCompanies(@Query() query: FilterCompaniesDto) {
    const data = await this.adminService.listCompanies(query);
    return {
      success: true,
      message: 'Lấy danh sách doanh nghiệp thành công',
      data,
    };
  }

  /**
   * 4. Chi tiết 1 doanh nghiệp
   */
  @ApiOperation({ summary: 'Xem chi tiết doanh nghiệp' })
  @UseGuards(SuperAdminGuard)
  @Get('companies/:id')
  async getCompany(@Param('id', ParseIntPipe) id: number) {
    const data = await this.adminService.getCompanyById(id);
    return {
      success: true,
      message: 'Lấy thông tin doanh nghiệp thành công',
      data,
    };
  }

  /**
   * 5. Thêm mới doanh nghiệp
   */
  @ApiOperation({ summary: 'Thêm mới doanh nghiệp' })
  @UseGuards(SuperAdminGuard)
  @Post('companies')
  async createCompany(@Body() dto: CreateCompanyDto) {
    const data = await this.adminService.createCompany(dto);
    return {
      success: true,
      message: 'Tạo doanh nghiệp mới thành công',
      data,
    };
  }

  /**
   * 6. Sửa thông tin doanh nghiệp
   */
  @ApiOperation({ summary: 'Cập nhật thông tin doanh nghiệp' })
  @UseGuards(SuperAdminGuard)
  @Patch('companies/:id')
  async updateCompany(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCompanyAdminDto,
  ) {
    const data = await this.adminService.updateCompany(id, dto);
    return {
      success: true,
      message: 'Cập nhật thông tin doanh nghiệp thành công',
      data,
    };
  }

  /**
   * 7. Khóa tài khoản doanh nghiệp
   */
  @ApiOperation({ summary: 'Khóa tài khoản doanh nghiệp' })
  @UseGuards(SuperAdminGuard)
  @Patch('companies/:id/lock')
  async lockCompany(@Param('id', ParseIntPipe) id: number) {
    const data = await this.adminService.setCompanyLockStatus(id, true);
    return {
      success: true,
      message: 'Đã khóa tài khoản doanh nghiệp',
      data,
    };
  }

  /**
   * 8. Mở khóa tài khoản doanh nghiệp
   */
  @ApiOperation({ summary: 'Mở khóa tài khoản doanh nghiệp' })
  @UseGuards(SuperAdminGuard)
  @Patch('companies/:id/unlock')
  async unlockCompany(@Param('id', ParseIntPipe) id: number) {
    const data = await this.adminService.setCompanyLockStatus(id, false);
    return {
      success: true,
      message: 'Đã mở khóa tài khoản doanh nghiệp',
      data,
    };
  }

  /**
   * 9. Xóa mềm doanh nghiệp (chuyển trạng thái INACTIVE, giữ nguyên chứng từ lịch sử)
   */
  @ApiOperation({ summary: 'Xóa mềm doanh nghiệp (chuyển INACTIVE)' })
  @UseGuards(SuperAdminGuard)
  @Delete('companies/:id')
  async deleteCompany(@Param('id', ParseIntPipe) id: number) {
    const data = await this.adminService.deleteCompany(id);
    return {
      success: true,
      message:
        'Đã xóa mềm (ngưng hoạt động) doanh nghiệp thành công và giữ nguyên dữ liệu chứng từ',
      data,
    };
  }
}
