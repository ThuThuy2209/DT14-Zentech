// src/pages/tax-calendar/TaxCalendarPage.tsx
import React, { useState } from 'react';
import type {
  FilingHistoryItem,
  InsuranceConfig,
  InsuranceHistoryItem,
} from './tax.types';
import {
  buildMonthGridCells,
  getDaysInMonth,
  getQuarter,
  stepMonth,
} from '../../utils/calendar';
import { TaxCalendarContent } from '../../components/web/tax-calendar/TaxCalendarContent';

interface TaxCalendarPageProps {
  onNavigate?: (tab: string) => void;
}

const INSURANCE_HISTORY: InsuranceHistoryItem[] = [
  { id: 'BH-10', period: 'Tháng 10/2026', amount: '1.920.000 đ', payDate: '19/10/2026 10:15', bankRef: 'FT2629391024', status: 'Cơ quan BHXH đã ghi nhận', agency: 'BHXH TP.HCM' },
  { id: 'BH-09', period: 'Tháng 09/2026', amount: '1.920.000 đ', payDate: '20/09/2026 09:30', bankRef: 'FT2626490192', status: 'Cơ quan BHXH đã ghi nhận', agency: 'BHXH TP.HCM' },
  { id: 'BH-08', period: 'Tháng 08/2026', amount: '1.920.000 đ', payDate: '18/08/2026 14:05', bankRef: 'FT2623110293', status: 'Cơ quan BHXH đã ghi nhận', agency: 'BHXH TP.HCM' },
];

const FILING_HISTORY: FilingHistoryItem[] = [
  { id: 'TK-01', formName: 'Tờ khai thuế GTGT (Mẫu 01/GTGT)', period: 'Kỳ Quý 3/2026', submitDate: '20/10/2026 09:15:32', txnCode: '20261020091524881', payableAmount: '2.800.000 đ', status: 'CQT đã chấp nhận', statusColor: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  { id: 'TK-02', formName: 'Tạm nộp thuế TNDN Quý 3/2026', period: 'Kỳ Quý 3/2026', submitDate: '30/10/2026 14:20:11', txnCode: '20261030142011204', payableAmount: '4.500.000 đ', status: 'Đã hoàn tất nộp tiền', statusColor: 'text-blue-700 bg-blue-50 border-blue-200' },
  { id: 'TK-03', formName: 'Tờ khai thuế GTGT (Mẫu 01/GTGT)', period: 'Kỳ Quý 2/2026', submitDate: '20/07/2026 10:05:40', txnCode: '20260720100540192', payableAmount: '3.100.000 đ', status: 'CQT đã chấp nhận', statusColor: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  { id: 'TK-04', formName: 'Báo cáo tình hình sử dụng hóa đơn (BC26/AC)', period: 'Kỳ Quý 2/2026', submitDate: '20/07/2026 10:12:15', txnCode: '20260720101215550', payableAmount: '0 đ', status: 'CQT đã chấp nhận', statusColor: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
];

export const TaxCalendarPage: React.FC<TaxCalendarPageProps> = ({ onNavigate }) => {
  const now = new Date();
  const [viewYear, setViewYear] = useState<number>(now.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(now.getMonth() + 1);
  const [selectedDay, setSelectedDay] = useState<number>(20);
  const [showHistoryModal, setShowHistoryModal] = useState<boolean>(false);
  const [showInsuranceModal, setShowInsuranceModal] = useState<boolean>(false);
  const [showPaymentModal, setShowPaymentModal] = useState<boolean>(false);
  const [paymentSuccessNotice, setPaymentSuccessNotice] = useState<string>('');

  const calendarDays = buildMonthGridCells(viewYear, viewMonth, now);
  const currentMonthLabel = `Tháng ${viewMonth}, ${viewYear}`;
  const currentQuarter = getQuarter(viewMonth);

  const [insuranceConfig, setInsuranceConfig] = useState<InsuranceConfig>({
    deadlineDay: 20,
    remindDaysBefore: 3,
    baseSalary: 6000000,
    employeesCount: 1,
    unitCode: 'TZ0192A',
    agencyName: 'Bảo hiểm Xã hội TP. Hồ Chí Minh',
    bankAccount: '0071000998877 - Vietcombank CN TP.HCM',
    isPaid: false,
    paidDate: '',
    autoRemindEnabled: true,
    notifyEmail: true,
    notifyInApp: true,
  });

  const totalInsuranceAmount = Math.round(insuranceConfig.baseSalary * 0.32 * insuranceConfig.employeesCount);
  const employerAmount = Math.round(insuranceConfig.baseSalary * 0.215 * insuranceConfig.employeesCount);
  const employeeAmount = Math.round(insuranceConfig.baseSalary * 0.105 * insuranceConfig.employeesCount);

  const deadlineDate = new Date(viewYear, viewMonth - 1, insuranceConfig.deadlineDay);
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysUntilInsurance = Math.round(
    (deadlineDate.getTime() - startToday.getTime()) / (1000 * 60 * 60 * 24)
  );

  const isInsuranceReminderActive =
    !insuranceConfig.isPaid &&
    insuranceConfig.autoRemindEnabled &&
    daysUntilInsurance >= 0 &&
    daysUntilInsurance <= insuranceConfig.remindDaysBefore;

  const handleChangeMonth = (delta: -1 | 1) => {
    const next = stepMonth(viewYear, viewMonth, delta);
    setViewYear(next.year);
    setViewMonth(next.month);
    const maxDay = getDaysInMonth(next.year, next.month);
    if (selectedDay > maxDay) setSelectedDay(maxDay);
  };

  const handleMarkAsPaid = () => {
    const d = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()} 10:30`;
    setInsuranceConfig((prev) => ({
      ...prev,
      isPaid: true,
      paidDate: d,
    }));
    setShowPaymentModal(false);
    setPaymentSuccessNotice(
      `Đã xác nhận nộp thành công ${totalInsuranceAmount.toLocaleString('vi-VN')} đ tiền BHXH Tháng ${viewMonth}/${viewYear}!`
    );
    setTimeout(() => setPaymentSuccessNotice(''), 6000);
  };

  return (
    <TaxCalendarContent
      onNavigate={onNavigate}
      currentMonth={currentMonthLabel}
      viewYear={viewYear}
      viewMonth={viewMonth}
      currentQuarter={currentQuarter}
      todayDay={now.getDate()}
      todayMonth={now.getMonth() + 1}
      todayYear={now.getFullYear()}
      onPrevMonth={() => handleChangeMonth(-1)}
      onNextMonth={() => handleChangeMonth(1)}
      selectedDay={selectedDay}
      onSelectDay={setSelectedDay}
      calendarDays={calendarDays}
      insuranceConfig={insuranceConfig}
      onChangeInsuranceConfig={setInsuranceConfig}
      totalInsuranceAmount={totalInsuranceAmount}
      employerAmount={employerAmount}
      employeeAmount={employeeAmount}
      daysUntilInsurance={daysUntilInsurance}
      isInsuranceReminderActive={isInsuranceReminderActive}
      paymentSuccessNotice={paymentSuccessNotice}
      onClearPaymentNotice={() => setPaymentSuccessNotice('')}
      onMarkAsPaid={handleMarkAsPaid}
      showInsuranceModal={showInsuranceModal}
      onOpenInsuranceModal={() => setShowInsuranceModal(true)}
      onCloseInsuranceModal={() => setShowInsuranceModal(false)}
      showPaymentModal={showPaymentModal}
      onOpenPaymentModal={() => setShowPaymentModal(true)}
      onClosePaymentModal={() => setShowPaymentModal(false)}
      showHistoryModal={showHistoryModal}
      onOpenHistoryModal={() => setShowHistoryModal(true)}
      onCloseHistoryModal={() => setShowHistoryModal(false)}
      insuranceHistory={INSURANCE_HISTORY}
      filingHistory={FILING_HISTORY}
    />
  );
};
