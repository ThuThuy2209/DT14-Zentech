import { Module } from '@nestjs/common';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { CustomersModule } from './modules/customers/customers.module.js';
import { ServicesModule } from './modules/services/services.module.js';
import { QuotesModule } from './modules/quotes/quotes.module.js';
import { ContractsModule } from './modules/contracts/contracts.module.js';
import { AcceptanceModule } from './modules/acceptance/acceptance.module.js';
import { InvoicesModule } from './modules/invoices/invoices.module.js';
import { ReceivablesModule } from './modules/receivables/receivables.module.js';
import { ExpensesModule } from './modules/expenses/expenses.module.js';
import { BankModule } from './modules/bank/bank.module.js';
import { TaxDeclarationsModule } from './modules/tax-declarations/tax-declarations.module.js';
import { LegalsModule } from './modules/legals/legals.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { ActivityLogsModule } from './modules/activity-logs/activity-logs.module.js';
import { DocumentsModule } from './modules/documents/documents.module.js';
import { ApprovalsModule } from './modules/approvals/approvals.module.js';
import { DashboardReportsModule } from './modules/dashboard-reports/dashboard-reports.module.js';
import { EmailsModule } from './modules/emails/emails.module.js';
import { AiAssistantModule } from './modules/ai-assistant/ai-assistant.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { type AppConfig, configuration } from './config/configuration.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // ConfigModule for environment variables (kiểm tra biến bắt buộc ngay khi khởi động)
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),

    ObserveModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService<AppConfig>) => {
        const observeAppKey = configService.get('observe.observeAppKey', {
          infer: true,
        });
        const observeAppSecret = configService.get('observe.observeAppSecret', {
          infer: true,
        });

        return {
          enabled: Boolean(observeAppKey && observeAppSecret),
          appKey: observeAppKey,
          appSecret: observeAppSecret,
          serviceId: 'backend',
        };
      },
    }),

    AdminModule,
    AuthModule,
    CustomersModule,
    ServicesModule,
    QuotesModule,
    ContractsModule,
    AcceptanceModule,
    InvoicesModule,
    ReceivablesModule,
    ExpensesModule,
    BankModule,
    TaxDeclarationsModule,
    LegalsModule,
    NotificationsModule,
    ActivityLogsModule,
    DocumentsModule,
    ApprovalsModule,
    DashboardReportsModule,
    EmailsModule,
    AiAssistantModule,
    PrismaModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
