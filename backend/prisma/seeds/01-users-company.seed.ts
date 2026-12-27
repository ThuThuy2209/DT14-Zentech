import bcrypt from 'bcrypt';

export interface TenantSeedDefinition {
  companyName: string;
  taxCode: string;
  address: string;
  email: string;
  phone: string;
  representative: string;
  username: string;
  password: string;
  industryNote?: string;
}

export const DEMO_TENANTS: TenantSeedDefinition[] = [
  {
    companyName: 'Công ty TNHH Một thành viên Minh Software',
    taxCode: '0319002001',
    address: 'Số 2 Võ Oanh, P. Thạnh Mỹ Tây, TP.HCM',
    email: 'ketoan@minhsoftware.example',
    phone: '02835122001',
    representative: 'Nguyễn Văn Minh',
    username: 'minh.sw',
    password: 'Minh@2026',
    industryNote: 'Phát triển phần mềm, dịch vụ CNTT',
  },
  {
    companyName: 'Công ty TNHH MTV Lan Creative Studio',
    taxCode: '0319002002',
    address: '142 Điện Biên Phủ, Quận 3, TP.HCM',
    email: 'lan.studio@opc-demo.example',
    phone: '02835122002',
    representative: 'Nguyễn Thị Lan',
    username: 'lan.studio',
    password: 'Lan@2026',
    industryNote: 'Thiết kế đồ họa, in ấn, bản quyền ảnh',
  },
  {
    companyName: 'Công ty TNHH MTV Hùng Digital Marketing',
    taxCode: '0319002003',
    address: '85 Hoàng Văn Thụ, Quận Phú Nhuận, TP.HCM',
    email: 'hung.mkt@opc-demo.example',
    phone: '02835122003',
    representative: 'Trần Quốc Hùng',
    username: 'hung.mkt',
    password: 'Hung@2026',
    industryNote: 'Chạy quảng cáo Facebook/Google, seeding',
  },
  {
    companyName: 'Công ty TNHH MTV Thảo Content & Media',
    taxCode: '0109002004',
    address: '28 Láng Hạ, Quận Đống Đa, Hà Nội',
    email: 'thao.media@opc-demo.example',
    phone: '02435122004',
    representative: 'Phạm Phương Thảo',
    username: 'thao.media',
    password: 'Thao@2026',
    industryNote: 'Sản xuất nội dung, thuê thiết bị quay dựng',
  },
  {
    companyName: 'Công ty TNHH MTV Đạt Tech Solutions',
    taxCode: '0319002005',
    address: '19 Tân Thuận, Quận 7, TP.HCM',
    email: 'dat.tech@opc-demo.example',
    phone: '02835122005',
    representative: 'Lê Tấn Đạt',
    username: 'dat.tech',
    password: 'Dat@2026',
    industryNote: 'Tư vấn giải pháp IT, thuê server/cloud',
  },
  {
    companyName: 'Công ty TNHH MTV Mai Translation Services',
    taxCode: '0109002006',
    address: '64 Trần Hưng Đạo, Quận Hoàn Kiếm, Hà Nội',
    email: 'mai.trans@opc-demo.example',
    phone: '02435122006',
    representative: 'Hoàng Ngọc Mai',
    username: 'mai.trans',
    password: 'Mai@2026',
    industryNote: 'Biên phiên dịch, công chứng tài liệu',
  },
  {
    companyName: 'Công ty TNHH MTV Khoa Architecture',
    taxCode: '0319002007',
    address: '215 Nguyễn Đình Chiểu, Quận 3, TP.HCM',
    email: 'khoa.arch@opc-demo.example',
    phone: '02835122007',
    representative: 'Võ Đăng Khoa',
    username: 'khoa.arch',
    password: 'Khoa@2026',
    industryNote: 'Thiết kế kiến trúc, phần mềm dựng 3D',
  },
  {
    companyName: 'Công ty TNHH MTV Linh Event & PR',
    taxCode: '0319002008',
    address: '50 Phan Xích Long, Quận Bình Thạnh, TP.HCM',
    email: 'linh.event@opc-demo.example',
    phone: '02835122008',
    representative: 'Đỗ Khánh Linh',
    username: 'linh.event',
    password: 'Linh@2026',
    industryNote: 'Tổ chức sự kiện nhỏ, thuê âm thanh ánh sáng',
  },
  {
    companyName: 'Công ty TNHH MTV Quân Data Analytics',
    taxCode: '0109002009',
    address: '108 Duy Tân, Quận Cầu Giấy, Hà Nội',
    email: 'quan.data@opc-demo.example',
    phone: '02435122009',
    representative: 'Bùi Minh Quân',
    username: 'quan.data',
    password: 'Quan@2026',
    industryNote: 'Phân tích dữ liệu, mua API và công cụ BI',
  },
  {
    companyName: 'Công ty TNHH MTV Vy Legal Consulting',
    taxCode: '0319002010',
    address: '112 Pasteur, Quận 1, TP.HCM',
    email: 'vy.legal@opc-demo.example',
    phone: '02835122010',
    representative: 'Ngô Thảo Vy',
    username: 'vy.legal',
    password: 'Vy@2026',
    industryNote: 'Tư vấn pháp lý doanh nghiệp, văn phòng phẩm',
  },
  {
    companyName: 'Công ty TNHH MTV Bảo E-Commerce',
    taxCode: '0319002011',
    address: '390 Cộng Hòa, Quận Tân Bình, TP.HCM',
    email: 'bao.ecom@opc-demo.example',
    phone: '02835122011',
    representative: 'Phan Gia Bảo',
    username: 'bao.ecom',
    password: 'Bao@2026',
    industryNote: 'Kinh doanh sàn TMĐT, phí vận chuyển, bao bì',
  },
  {
    companyName: 'Công ty TNHH MTV Thủy Education & Coaching',
    taxCode: '0109002012',
    address: '75 Nguyễn Chí Thanh, Quận Đống Đa, Hà Nội',
    email: 'thuy.edu@opc-demo.example',
    phone: '02435122012',
    representative: 'Đặng Thu Thủy',
    username: 'thuy.edu',
    password: 'Thuy@2026',
    industryNote: 'Đào tạo kỹ năng, thuê nền tảng Zoom/LMS',
  },
  {
    companyName: 'Công ty TNHH MTV Đức Photography',
    taxCode: '0409002013',
    address: '45 Bạch Đằng, Quận Hải Châu, Đà Nẵng',
    email: 'duc.photo@opc-demo.example',
    phone: '02363512013',
    representative: 'Huỳnh Trung Đức',
    username: 'duc.photo',
    password: 'Duc@2026',
    industryNote: 'Chụp ảnh thương mại, thuê studio/lens',
  },
  {
    companyName: 'Công ty TNHH MTV Hương HR Consulting',
    taxCode: '0319002014',
    address: '18A Nguyễn Thị Minh Khai, Quận 1, TP.HCM',
    email: 'huong.hr@opc-demo.example',
    phone: '02835122014',
    representative: 'Lý Thu Hương',
    username: 'huong.hr',
    password: 'Huong@2026',
    industryNote: 'Tuyển dụng nhân sự, đăng tin tuyển dụng',
  },
  {
    companyName: 'Công ty TNHH MTV Sơn Logistics Agency',
    taxCode: '0319002015',
    address: '62 Trường Sơn, Quận Tân Bình, TP.HCM',
    email: 'son.log@opc-demo.example',
    phone: '02835122015',
    representative: 'Trương Thái Sơn',
    username: 'son.log',
    password: 'Son@2026',
    industryNote: 'Đại lý giao nhận, cước vận tải, xăng dầu',
  },
  {
    companyName: 'Công ty TNHH MTV Trà Interior Design',
    taxCode: '0109002016',
    address: '92 Bà Triệu, Quận Hai Bà Trưng, Hà Nội',
    email: 'tra.design@opc-demo.example',
    phone: '02435122016',
    representative: 'Vũ Thanh Trà',
    username: 'tra.design',
    password: 'Tra@2026',
    industryNote: 'Thiết kế nội thất, mẫu vật liệu',
  },
  {
    companyName: 'Công ty TNHH MTV Quỳnh Mobile App',
    taxCode: '0319002017',
    address: '234 Quang Trung, Quận Gò Vấp, TP.HCM',
    email: 'quynh.app@opc-demo.example',
    phone: '02835122017',
    representative: 'Mai Như Quỳnh',
    username: 'quynh.app',
    password: 'Quynh@2026',
    industryNote: 'Lập trình ứng dụng di động, phí Apple/Google',
  },
  {
    companyName: 'Công ty TNHH MTV Yến Financial Advisory',
    taxCode: '0109002018',
    address: '54 Liễu Giai, Quận Ba Đình, Hà Nội',
    email: 'yen.fin@opc-demo.example',
    phone: '02435122018',
    representative: 'Nguyễn Hải Yến',
    username: 'yen.fin',
    password: 'Yen@2026',
    industryNote: 'Tư vấn tài chính cá nhân, phần mềm kế toán',
  },
  {
    companyName: 'Công ty TNHH MTV Tiến Video Production',
    taxCode: '0409002019',
    address: '120 Nguyễn Văn Linh, Quận Thanh Khê, Đà Nẵng',
    email: 'tien.video@opc-demo.example',
    phone: '02363512019',
    representative: 'Đinh Nhật Tiến',
    username: 'tien.video',
    password: 'Tien@2026',
    industryNote: 'Dựng phim, hậu kỳ, mua nhạc bản quyền',
  },
  {
    companyName: 'Công ty TNHH MTV Hà Brand Strategy',
    taxCode: '0319002020',
    address: '30 Lê Lợi, Quận 1, TP.HCM',
    email: 'ha.brand@opc-demo.example',
    phone: '02835122020',
    representative: 'Cao Thu Hà',
    username: 'ha.brand',
    password: 'Ha@2026',
    industryNote: 'Tư vấn thương hiệu, đăng ký nhãn hiệu',
  },
];

export async function seedUsersAndCompany(prisma: any) {
  console.log('[1/8] Nap 20 Doanh nghiep va Tai khoan chu doanh nghiep...');

  let createdCompanies = 0;
  let createdUsers = 0;

  for (const tenant of DEMO_TENANTS) {
    let company = await prisma.company.findUnique({
      where: { taxCode: tenant.taxCode },
    });

    if (!company) {
      company = await prisma.company.create({
        data: {
          companyName: tenant.companyName,
          taxCode: tenant.taxCode,
          address: tenant.address,
          email: tenant.email,
          phone: tenant.phone,
          representative: tenant.representative,
        },
      });
      createdCompanies += 1;
    }

    // Nếu DB cũ từng dùng username 'admin' cho Minh Software thì chuyển sang 'minh.sw'
    if (tenant.taxCode === '0319002001') {
      const legacyMinhAdmin = await prisma.user.findFirst({
        where: {
          username: 'admin',
          OR: [{ companyId: company.id }, { email: tenant.email }],
        },
      });
      if (legacyMinhAdmin) {
        const minhHash = await bcrypt.hash(tenant.password, 10);
        await prisma.user.update({
          where: { id: legacyMinhAdmin.id },
          data: {
            username: tenant.username,
            passwordHash: minhHash,
            companyId: company.id,
            role: 'COMPANY_ADMIN',
            status: 'ACTIVE',
          },
        });
      }
    }

    const existingUser = await prisma.user.findUnique({
      where: { username: tenant.username },
    });

    if (!existingUser) {
      const passwordHash = await bcrypt.hash(tenant.password, 10);
      await prisma.user.create({
        data: {
          companyId: company.id,
          username: tenant.username,
          passwordHash,
          email: tenant.email,
          fullName: tenant.representative,
          role: 'COMPANY_ADMIN',
          status: 'ACTIVE',
        },
      });
      createdUsers += 1;
    } else if (!existingUser.companyId || existingUser.role !== 'COMPANY_ADMIN') {
      await prisma.user.update({
        where: { id: existingUser.id },
        data: { companyId: company.id, role: 'COMPANY_ADMIN' },
      });
    }
  }

  // Nạp tài khoản Super Admin hệ thống (admin / Admin@123)
  const superAdminHash = await bcrypt.hash('Admin@123', 10);
  await prisma.user.upsert({
    where: { username: 'admin' },
    update: {
      passwordHash: superAdminHash,
      role: 'SUPER_ADMIN',
      companyId: null,
      status: 'ACTIVE',
    },
    create: {
      username: 'admin',
      passwordHash: superAdminHash,
      email: 'superadmin@opc-smartoffice.local',
      fullName: 'Quản trị viên Hệ thống',
      role: 'SUPER_ADMIN',
      companyId: null,
      status: 'ACTIVE',
    },
  });

  console.log(
    `   Hoan tat nap multi-tenant: +${createdCompanies} cong ty moi, +${createdUsers} tai khoan moi (tong ${DEMO_TENANTS.length} doanh nghiep + 1 Super Admin).`,
  );
}
