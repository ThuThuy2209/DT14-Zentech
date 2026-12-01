// src/components/web/tax-calendar/TaxCalendarContent.tsx
import React from 'react';
import {
  Calendar as CalendarIcon,
  Download,
  History,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Sparkles,
  RefreshCw,
  Calculator,
  FileText,
  ChevronLeft,
  ChevronRight,
  Printer,
  Bell,
  HeartPulse,
  Settings,
  CreditCard,
  Check,
} from 'lucide-react';
import type {
  CalendarDayCell,
  FilingHistoryItem,
  InsuranceConfig,
  InsuranceHistoryItem,
} from '../../../pages/tax-calendar/tax.types';
import { getDaysRemainingText } from '../../../utils/calendar';
import { TaxCalendarModals } from './TaxCalendarModals';
import './TaxCalendarContent.css';

interface TaxCalendarContentProps {
  onNavigate?: (tab: string) => void;
  currentMonth: string;
  viewYear: number;
  viewMonth: number;
  currentQuarter: number;
  todayDay: number;
  todayMonth: number;
  todayYear: number;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  selectedDay: number;
  onSelectDay: (day: number) => void;
  calendarDays: CalendarDayCell[];
  insuranceConfig: InsuranceConfig;
  onChangeInsuranceConfig: React.Dispatch<React.SetStateAction<InsuranceConfig>>;
  totalInsuranceAmount: number;
  employerAmount: number;
  employeeAmount: number;
  daysUntilInsurance: number;
  isInsuranceReminderActive: boolean;
  paymentSuccessNotice: string;
  onClearPaymentNotice: () => void;
  onMarkAsPaid: () => void;
  showInsuranceModal: boolean;
  onOpenInsuranceModal: () => void;
  onCloseInsuranceModal: () => void;
  showPaymentModal: boolean;
  onOpenPaymentModal: () => void;
  onClosePaymentModal: () => void;
  showHistoryModal: boolean;
  onOpenHistoryModal: () => void;
  onCloseHistoryModal: () => void;
  insuranceHistory: InsuranceHistoryItem[];
  filingHistory: FilingHistoryItem[];
}

export const TaxCalendarContent: React.FC<TaxCalendarContentProps> = ({
  onNavigate,
  currentMonth,
  viewYear,
  viewMonth,
  currentQuarter,
  todayDay,
  todayMonth,
  todayYear,
  onPrevMonth,
  onNextMonth,
  selectedDay,
  onSelectDay,
  calendarDays,
  insuranceConfig,
  onChangeInsuranceConfig,
  totalInsuranceAmount,
  employerAmount,
  employeeAmount,
  daysUntilInsurance,
  isInsuranceReminderActive,
  paymentSuccessNotice,
  onClearPaymentNotice,
  onMarkAsPaid,
  showInsuranceModal,
  onOpenInsuranceModal,
  onCloseInsuranceModal,
  showPaymentModal,
  onOpenPaymentModal,
  onClosePaymentModal,
  showHistoryModal,
  onOpenHistoryModal,
  onCloseHistoryModal,
  insuranceHistory,
  filingHistory,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
              KỲ KÊ KHAI QUÝ {currentQuarter}/{viewYear} • Chuẩn mẫu biểu eTax (TCT)
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
              <HeartPulse className="w-3 h-3 text-amber-600" />
              Theo dõi Nghĩa vụ BHXH &amp; BHYT
            </span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1.5">Lịch Nghĩa vụ Pháp lý, Thuế &amp; Bảo hiểm</h1>
          <p className="text-xs text-slate-500 mt-1">
            Hệ thống tự động theo dõi thời hạn pháp lý theo lịch thuế điện tử và chu kỳ đóng bảo hiểm xã hội (BHXH) Việt Nam dành cho doanh nghiệp một người (OPC).
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenInsuranceModal}
            className="flex items-center gap-2 px-3.5 py-2 bg-amber-50/80 hover:bg-amber-100 border border-amber-200 rounded-lg text-xs font-semibold text-amber-800 shadow-xs transition-colors"
            title="Quản lý cấu hình nhắc nộp BHXH và lịch sử các kỳ"
          >
            <HeartPulse className="w-3.5 h-3.5 text-amber-600" />
            <span>Nghĩa vụ Bảo hiểm (BHXH)</span>
          </button>

          <button
            type="button"
            onClick={onOpenHistoryModal}
            className="flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
          >
            <History className="w-3.5 h-3.5 text-slate-500" />
            <span>Lịch sử nộp tờ khai</span>
          </button>

          <button
            type="button"
            onClick={() => alert('Đang xuất file XML định dạng chuẩn nộp eTax Tổng cục Thuế!')}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-sm shadow-blue-500/20 transition-all"
          >
            <Download className="w-4 h-4" />
            <span>Xuất file tờ khai eTax</span>
          </button>
        </div>
      </div>

      {paymentSuccessNotice && (
        <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-lg flex items-center justify-between text-emerald-800 text-xs font-semibold animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{paymentSuccessNotice}</span>
          </div>
          <button type="button" onClick={onClearPaymentNotice} className="text-emerald-600 hover:text-emerald-800 text-sm font-bold">
            ✕
          </button>
        </div>
      )}

      {isInsuranceReminderActive ? (
        <div className="bg-gradient-to-r from-amber-50 via-orange-50/60 to-amber-50/80 border-2 border-amber-300/80 rounded-lg p-4 sm:p-5 shadow-sm shadow-amber-500/5 relative overflow-hidden animate-in fade-in">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm shadow-amber-500/30">
                <Bell className="w-5 h-5 animate-bounce" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-200 text-amber-900">
                    CẢNH BÁO NGHĨA VỤ PHÁP LÝ ĐẾN HẠN
                  </span>
                  <span className="text-[11px] font-extrabold text-rose-600 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    Còn {daysUntilInsurance} ngày nữa (Hạn chót: {insuranceConfig.deadlineDay}/{viewMonth}/{viewYear})
                  </span>
                  <span className="text-[10px] text-amber-800 bg-amber-100/60 px-2 py-0.5 rounded-md">
                    Kích hoạt chu kỳ nhắc: Trước hạn {insuranceConfig.remindDaysBefore} ngày → Ngày hạn
                  </span>
                </div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  Nhắc đóng Bảo hiểm Xã hội, Y tế &amp; Thất nghiệp (BHXH - BHYT - BHTN) Tháng {viewMonth}/{viewYear}
                </h2>
                <p className="text-xs text-slate-600 max-w-3xl leading-relaxed">
                  Đã bước vào khung giờ nhắc nhở trước hạn 3 ngày. Doanh nghiệp cần hoàn tất nộp tiền bảo hiểm bắt buộc số tiền <strong className="text-slate-900 font-extrabold">{totalInsuranceAmount.toLocaleString('vi-VN')} đ</strong> (cho {insuranceConfig.employeesCount} nhân sự/chủ OPC) về tài khoản <strong className="text-slate-800">{insuranceConfig.agencyName}</strong> để không bị phạt lãi chậm đóng theo quy định.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0 self-end lg:self-center">
              <button
                type="button"
                onClick={onOpenPaymentModal}
                className="flex items-center gap-1.5 px-4 py-2.5 bg-amber-600 hover:bg-amber-700 active:scale-95 text-white text-xs font-bold rounded-lg shadow-md shadow-amber-600/20 transition-all cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                <span>Nộp tiền / Ủy nhiệm chi ngay</span>
              </button>

              <button
                type="button"
                onClick={onMarkAsPaid}
                className="flex items-center gap-1.5 px-3.5 py-2.5 bg-white hover:bg-slate-50 border border-amber-300 active:scale-95 text-amber-900 text-xs font-semibold rounded-lg shadow-xs transition-all cursor-pointer"
              >
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Đã nộp</span>
              </button>

              <button
                type="button"
                onClick={onOpenInsuranceModal}
                className="p-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-500 hover:text-slate-700 rounded-lg transition-colors cursor-pointer"
                title="Cài đặt thông số nhắc nhở"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      ) : insuranceConfig.isPaid ? (
        <div className="bg-emerald-50/80 border border-emerald-200 rounded-lg p-4 flex items-center justify-between text-xs text-emerald-800 shadow-xs animate-in fade-in">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <p className="font-bold text-slate-900">
                Đã hoàn tất nghĩa vụ đóng BHXH, BHYT &amp; BHTN Tháng 11/2026 ({totalInsuranceAmount.toLocaleString('vi-VN')} đ)
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Xác nhận nộp lúc {insuranceConfig.paidDate || '17/11/2026 10:30'} • Mã tham chiếu kho bạc: FT2632201991 • Doanh nghiệp tuân thủ pháp luật 100%.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onChangeInsuranceConfig((prev) => ({ ...prev, isPaid: false }))}
              className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 underline cursor-pointer"
            >
              Hủy đánh dấu
            </button>
            <button
              type="button"
              onClick={onOpenInsuranceModal}
              className="px-3 py-1.5 bg-white border border-emerald-200 rounded-lg text-emerald-700 font-bold hover:bg-emerald-50 transition-colors"
            >
              Xem lịch sử
            </button>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white rounded-lg border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                  <CalendarIcon className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Lịch Thuế &amp; Nghĩa vụ Bảo hiểm</h2>
                  <p className="text-[11px] text-slate-400">Tháng {viewMonth} Năm {viewYear} • Giờ Hà Nội (GMT+7)</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={onPrevMonth}
                  className="p-0.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
                  title="Tháng trước"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="min-w-[95px] text-center">{currentMonth}</span>
                <button
                  type="button"
                  onClick={onNextMonth}
                  className="p-0.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
                  title="Tháng sau"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-xs">
              {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => (
                <div key={d} className="py-1.5 font-bold text-[11px] text-slate-400">{d}</div>
              ))}
              {calendarDays.map((d, index) => {
                const isSelected = d.isCurrentMonth && selectedDay === d.day;
                return (
                  <button
                    key={index}
                    type="button"
                    disabled={!d.isCurrentMonth}
                    onClick={() => d.isCurrentMonth && onSelectDay(d.day)}
                    className={`py-2 text-xs rounded-lg flex flex-col items-center justify-center relative transition-all ${
                      !d.isCurrentMonth ? 'text-slate-300 cursor-not-allowed' : 'text-slate-700 font-medium hover:bg-slate-50 cursor-pointer'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 flex items-center justify-center rounded-full transition-all ${
                        isSelected
                          ? 'bg-blue-600 text-white font-bold ring-4 ring-blue-100 scale-110 shadow-sm'
                          : d.isUrgent
                            ? 'bg-rose-500 text-white font-bold ring-4 ring-rose-100'
                            : d.isDue
                              ? 'bg-purple-600 text-white font-bold ring-4 ring-purple-100'
                              : d.isInfo
                                ? 'border-2 border-blue-500 text-blue-600 font-bold'
                                : d.isToday
                                  ? 'bg-blue-50 text-blue-700 font-bold border border-blue-200'
                                  : ''
                      }`}
                    >
                      {d.day}
                    </span>
                    <div className="flex items-center gap-0.5 mt-1 h-1.5">
                      {d.isUrgent && !isSelected && <span className="w-1 h-1 bg-rose-500 rounded-full" title="Hạn nộp thuế GTGT & TNCN" />}
                      {d.hasInsurance && !isSelected && <span className="w-1 h-1 bg-amber-500 rounded-full" title="Hạn đóng BHXH, BHYT (Trước hạn 3 ngày)" />}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                <span>Thuế GTGT, TNCN (20/{viewMonth})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span className="font-semibold text-amber-800">Đóng BHXH, BHYT (Trước hạn 3 ngày)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-purple-600" />
                <span>Tạm nộp TNDN (30/{viewMonth})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-blue-600" />
                <span>Hôm nay ({todayDay}/{todayMonth}/{todayYear})</span>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {selectedDay === 20 && (
              <div className="space-y-3">
                <div
                  className={`border rounded-lg p-4 shadow-xs animate-in fade-in transition-colors ${
                    insuranceConfig.isPaid ? 'bg-emerald-50/70 border-emerald-200' : 'bg-amber-50/90 border-amber-300'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                        insuranceConfig.isPaid ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white shadow-xs'
                      }`}
                    >
                      <HeartPulse className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <h3 className="text-xs font-bold text-slate-900">
                            Ngày 20/{viewMonth}/{viewYear}: Hạn đóng Bảo hiểm Xã hội, Y tế &amp; Thất nghiệp (BHXH - BHYT - BHTN)
                          </h3>
                          <span className="px-2 py-0.5 bg-amber-100 text-amber-800 text-[10px] font-bold rounded-md">
                            Mã ĐV: {insuranceConfig.unitCode}
                          </span>
                        </div>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold rounded-md shrink-0 ${
                            insuranceConfig.isPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {insuranceConfig.isPaid ? '✔ Đã hoàn thành' : getDaysRemainingText(viewYear, viewMonth, 20)}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-600 mt-1">
                        Căn cứ theo Luật BHXH và Quyết định 595/QĐ-BHXH. Doanh nghiệp cần đóng bảo hiểm cho {insuranceConfig.employeesCount} lao động/chủ OPC với mức lương căn cứ {insuranceConfig.baseSalary.toLocaleString('vi-VN')} đ.
                      </p>

                      <div className="mt-3 bg-white/90 rounded-lg p-3 border border-amber-200/80 text-xs">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                          <div className="p-2 bg-slate-50 rounded-lg">
                            <span className="text-[10px] text-slate-500 block">BHXH (25.5%)</span>
                            <span className="font-bold text-slate-800 text-xs">{Math.round(insuranceConfig.baseSalary * 0.255).toLocaleString('vi-VN')} đ</span>
                            <span className="text-[9px] text-slate-400 block mt-0.5">DN 17.5% + NLĐ 8%</span>
                          </div>
                          <div className="p-2 bg-slate-50 rounded-lg">
                            <span className="text-[10px] text-slate-500 block">BHYT (4.5%)</span>
                            <span className="font-bold text-slate-800 text-xs">{Math.round(insuranceConfig.baseSalary * 0.045).toLocaleString('vi-VN')} đ</span>
                            <span className="text-[9px] text-slate-400 block mt-0.5">DN 3% + NLĐ 1.5%</span>
                          </div>
                          <div className="p-2 bg-slate-50 rounded-lg">
                            <span className="text-[10px] text-slate-500 block">BHTN (2.0%)</span>
                            <span className="font-bold text-slate-800 text-xs">{Math.round(insuranceConfig.baseSalary * 0.02).toLocaleString('vi-VN')} đ</span>
                            <span className="text-[9px] text-slate-400 block mt-0.5">DN 1% + NLĐ 1%</span>
                          </div>
                          <div className="p-2 bg-amber-50/70 border border-amber-200 rounded-lg">
                            <span className="text-[10px] font-bold text-amber-900 block">Tổng nộp (32%)</span>
                            <span className="font-black text-amber-900 text-xs">{totalInsuranceAmount.toLocaleString('vi-VN')} đ</span>
                            <span className="text-[9px] text-amber-700 block mt-0.5">DN: {employerAmount.toLocaleString('vi-VN')} đ | NLĐ: {employeeAmount.toLocaleString('vi-VN')} đ</span>
                          </div>
                        </div>

                        <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]">
                          <span className="text-slate-500">
                            TK nhận: <span className="font-mono font-semibold text-slate-800">{insuranceConfig.bankAccount}</span> ({insuranceConfig.agencyName})
                          </span>
                          <div className="flex items-center gap-2">
                            {!insuranceConfig.isPaid ? (
                              <>
                                <button
                                  type="button"
                                  onClick={onOpenPaymentModal}
                                  className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg transition-colors cursor-pointer"
                                >
                                  Tạo lệnh thanh toán
                                </button>
                                <button
                                  type="button"
                                  onClick={onMarkAsPaid}
                                  className="px-3 py-1 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-semibold rounded-lg transition-colors cursor-pointer"
                                >
                                  Đánh dấu đã nộp
                                </button>
                              </>
                            ) : (
                              <span className="font-bold text-emerald-700 flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Đã nộp ngày {insuranceConfig.paidDate || '17/11/2026'}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-rose-50/90 border border-rose-300 rounded-lg p-4 flex items-start gap-3 shadow-xs animate-in fade-in">
                  <div className="w-8 h-8 rounded-lg bg-rose-500 text-white flex items-center justify-center shrink-0 font-black text-xs mt-0.5">!</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-bold text-slate-900">
                        Ngày 20/{viewMonth}/{viewYear}: Hạn nộp tờ khai &amp; tiền thuế GTGT, TNCN kỳ trước
                      </h3>
                      <span className="px-2 py-0.5 bg-rose-100 text-rose-700 text-[10px] font-bold rounded-md shrink-0">
                        {getDaysRemainingText(viewYear, viewMonth, 20)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1">
                      Áp dụng cho kỳ khai thuế định kỳ tháng. Hệ thống tự động tạo mã nộp tiền điện tử vào Kho bạc Nhà nước.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {selectedDay === 30 && (
              <div className="bg-purple-50/90 border border-purple-300 rounded-lg p-4 flex items-start gap-3 shadow-xs animate-in fade-in">
                <div className="w-7 h-7 rounded-lg bg-purple-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <Clock className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-slate-900">
                      Ngày 30/{viewMonth}/{viewYear}: Hạn tạm nộp thuế TNDN tạm tính Quý {currentQuarter}
                    </h3>
                    <span className="px-2 py-0.5 bg-purple-100 text-purple-700 text-[10px] font-bold rounded-md shrink-0">
                      {getDaysRemainingText(viewYear, viewMonth, 30)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Mức tạm nộp không được thấp hơn 80% tổng số thuế TNDN phải nộp cả năm quyết toán theo Nghị định 91/2022/NĐ-CP.
                  </p>
                </div>
              </div>
            )}

            {selectedDay === 15 && (
              <div className="bg-blue-50/90 border border-blue-300 rounded-lg p-4 flex items-start gap-3 shadow-xs animate-in fade-in">
                <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0 text-xs mt-0.5">📅</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-slate-900">
                      Ngày 15/{viewMonth}/{viewYear}: Đối soát định kỳ sao kê ngân hàng &amp; công nợ đối tác
                    </h3>
                    <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-[10px] font-bold rounded-md shrink-0">Định kỳ tháng</span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Kiểm tra đối soát hóa đơn đầu ra và sao kê tài khoản ngân hàng Vietcombank của Minh Software.
                  </p>
                </div>
              </div>
            )}

            {selectedDay !== 20 && selectedDay !== 30 && selectedDay !== 15 && (
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-4 flex items-start gap-3 shadow-xs animate-in fade-in">
                <div className="w-7 h-7 rounded-lg bg-emerald-500 text-white flex items-center justify-center shrink-0 text-xs mt-0.5">✔</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-slate-900">
                      Ngày {selectedDay}/{viewMonth}/{viewYear}: Không có nghĩa vụ thuế &amp; bảo hiểm đến hạn
                    </h3>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-bold rounded-md shrink-0">An toàn</span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Doanh nghiệp tuân thủ tốt. Dữ liệu kế toán Minh Software tiếp tục được Trợ lý AI đồng bộ tự động.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-lg border border-slate-200 p-5 shadow-sm space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">THÔNG TIN PHÁP LÝ DOANH NGHIỆP</span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                eTax &amp; BHXH Điện tử Kết nối
              </span>
            </div>

            <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
              <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-bold text-slate-900 truncate">Công ty TNHH Một thành viên Minh Software</h3>
                <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                  MST: 0319002001 • Mã BHXH: {insuranceConfig.unitCode}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
              <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                <span className="text-[10px] text-slate-400 block font-medium">Đại diện pháp luật</span>
                <span className="font-bold text-slate-800 text-xs">Anh Minh (Giám đốc)</span>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                <span className="text-[10px] text-slate-400 block font-medium">Cơ quan quản lý BHXH</span>
                <span className="font-bold text-slate-800 text-xs truncate block">{insuranceConfig.agencyName}</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-slate-200 p-5 shadow-sm space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800">Tiến độ hồ sơ Quý 4</h3>
              <span className="text-xs font-extrabold text-blue-600">85% Hoàn tất</span>
            </div>

            <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
              <div className="bg-blue-600 h-full rounded-md transition-all duration-500 w-[85%]"></div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center pt-1">
              <div className="p-2 bg-slate-50 rounded-lg">
                <span className="text-[10px] text-slate-400 block">Đầu ra</span>
                <span className="font-bold text-xs text-emerald-600">14/14 HĐ</span>
              </div>
              <div className="p-2 bg-slate-50 rounded-lg">
                <span className="text-[10px] text-slate-400 block">Đầu vào</span>
                <span className="font-bold text-xs text-blue-600">23/23 HĐ</span>
              </div>
              <div className="p-2 bg-slate-50 rounded-lg">
                <span className="text-[10px] text-slate-400 block">Nghi vấn</span>
                <span className="font-bold text-xs text-rose-600">1 giải trình</span>
              </div>
            </div>

            <div className="p-3 bg-purple-50 border border-purple-100 rounded-lg flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
              <p className="text-[11px] text-purple-900 leading-relaxed">
                AI đã rà soát: Chi phí lưu trữ đám mây &amp; phần mềm tăng 12% so với Quý 3, đã tối ưu toàn bộ vào thuế GTGT khấu trừ hợp lý.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Bản nháp Tờ khai Mẫu 01/GTGT */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-sm">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900">Bản nháp Tờ khai thuế Quý 4</h2>
                <span className="px-2 py-0.5 text-[10px] font-bold bg-blue-50 text-blue-700 rounded-md border border-blue-200">
                  AI tổng hợp tự động từ sổ sách
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Mẫu số: 01/GTGT (Ban hành kèm theo Thông tư số 80/2021/TT-BTC của Bộ Tài chính)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => alert('Đang kích hoạt AI tính toán lại tờ khai theo hóa đơn mới nhất...')}
              className="px-3 py-1.5 border border-slate-200 text-slate-600 rounded-lg text-xs font-medium hover:bg-slate-50 flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Tính toán lại</span>
            </button>
            <button
              type="button"
              onClick={() => alert('Công thức tính Chỉ tiêu [40] = Thuế đầu ra [32] (12.000.000 đ) - Thuế đầu vào [24] (8.500.000 đ) = 3.500.000 đ.')}
              className="px-3 py-1.5 border border-slate-200 text-slate-600 rounded-lg text-xs font-medium hover:bg-slate-50 flex items-center gap-1.5 transition-colors"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>Xem công thức</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                <th className="py-3 px-4 w-16 text-center">Chỉ tiêu</th>
                <th className="py-3 px-4">Nội dung chỉ tiêu theo Mẫu 01/GTGT</th>
                <th className="py-3 px-4 text-center">Thuế suất / Ghi chú</th>
                <th className="py-3 px-4 text-right">Giá trị tính thuế (VND)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              <tr className="hover:bg-slate-50/60 transition-colors">
                <td className="py-3.5 px-4 font-mono font-bold text-center text-blue-600 bg-blue-50/30">[22]</td>
                <td className="py-3.5 px-4">
                  <span className="font-semibold text-slate-800">Thuế GTGT còn được khấu trừ kỳ trước chuyển sang</span>
                </td>
                <td className="py-3.5 px-4 text-center text-slate-400">Kỳ Quý 3/2026</td>
                <td className="py-3.5 px-4 font-bold text-right font-mono">0 đ</td>
              </tr>

              <tr className="hover:bg-slate-50/60 transition-colors">
                <td className="py-3.5 px-4 font-mono font-bold text-center text-blue-600 bg-blue-50/30">[29]</td>
                <td className="py-3.5 px-4">
                  <span className="font-semibold text-slate-800">Tổng doanh thu chịu thuế GTGT bán ra</span>
                  <p className="text-[11px] text-slate-400 mt-0.5">Tổng hợp từ 14 hóa đơn dịch vụ công nghệ đã phát hành</p>
                </td>
                <td className="py-3.5 px-4 text-center">
                  <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md font-medium text-[10px]">Chịu thuế</span>
                </td>
                <td className="py-3.5 px-4 font-bold text-right font-mono text-slate-900">120.000.000 đ</td>
              </tr>

              <tr className="hover:bg-slate-50/60 transition-colors">
                <td className="py-3.5 px-4 font-mono font-bold text-center text-blue-600 bg-blue-50/30">[32]</td>
                <td className="py-3.5 px-4">
                  <span className="font-semibold text-slate-800">Tổng thuế GTGT của hàng hóa dịch vụ bán ra</span>
                  <p className="text-[11px] text-slate-400 mt-0.5">Phát sinh trong kỳ kê khai</p>
                </td>
                <td className="py-3.5 px-4 text-center font-bold text-blue-600">10%</td>
                <td className="py-3.5 px-4 font-bold text-right font-mono text-blue-600">12.000.000 đ</td>
              </tr>

              <tr className="hover:bg-slate-50/60 transition-colors">
                <td className="py-3.5 px-4 font-mono font-bold text-center text-blue-600 bg-blue-50/30">[24]</td>
                <td className="py-3.5 px-4">
                  <span className="font-semibold text-slate-800">Tổng thuế GTGT đầu vào hợp lệ được khấu trừ</span>
                  <p className="text-[11px] text-slate-400 mt-0.5">Đã đối soát từ 23 hóa đơn mua vào hợp lệ</p>
                </td>
                <td className="py-3.5 px-4 text-center">
                  <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded-md font-bold text-[10px] border border-emerald-200">
                    ✔ 23 hóa đơn
                  </span>
                </td>
                <td className="py-3.5 px-4 font-bold text-right font-mono text-emerald-600">8.500.000 đ</td>
              </tr>

              <tr className="bg-blue-50/40 border-t-2 border-blue-200">
                <td className="py-4 px-4 font-mono font-black text-center text-blue-700 text-sm bg-blue-100/50">[40]</td>
                <td className="py-4 px-4">
                  <span className="font-black text-slate-900 text-sm uppercase tracking-tight">
                    Số tiền thuế GTGT ước tính phải nộp Quý 4
                  </span>
                  <p className="text-[11px] text-slate-500 mt-0.5">Công thức tính: Chỉ tiêu [40] = [32] - [24] - [22]</p>
                </td>
                <td className="py-4 px-4 text-center">
                  <span className="px-3 py-1 bg-blue-600 text-white rounded-md font-bold text-[10px] uppercase shadow-xs">Phải nộp</span>
                </td>
                <td className="py-4 px-4 font-black text-right font-mono text-blue-700 text-xl">
                  3.500.000 đ
                  <span className="block text-[10px] font-normal text-slate-400 mt-0.5">Ba triệu năm trăm nghìn đồng</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* AI Pre-tax Audit */}
      <div className="bg-white rounded-lg border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-purple-600" />
            <h2 className="text-sm font-bold text-slate-900">Kiểm tra rủi ro hóa đơn trước khi nộp (AI Pre-tax Audit)</h2>
          </div>
          <span className="text-[11px] font-semibold text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-md border border-purple-200">
            ● 3/4 Tiêu chí Đạt
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-lg flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-bold text-slate-900">Đối soát hóa đơn đầu vào</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Đã đối soát <strong>23/23 hóa đơn đầu vào</strong> có mã hợp lệ Tổng cục Thuế và chữ ký số người bán nguyên vẹn.
              </p>
            </div>
          </div>

          <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-lg flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-bold text-slate-900">Chứng từ thanh toán không dùng tiền mặt</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Toàn bộ các khoản thanh toán trên 20 triệu đều có ủy nhiệm chi ngân hàng khớp số tài khoản bên bán.
              </p>
            </div>
          </div>

          <div className="p-3.5 bg-rose-50/70 border border-rose-200 rounded-lg flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="text-xs flex-1">
              <div className="flex items-center justify-between">
                <p className="font-bold text-rose-950">1 hóa đơn đang bị tạm dừng khấu trừ</p>
                <button
                  type="button"
                  onClick={() => onNavigate?.('invoices')}
                  className="text-[10px] font-bold text-rose-700 underline hover:text-rose-900 cursor-pointer transition-colors"
                >
                  Xử lý ngay
                </button>
              </div>
              <p className="text-[11px] text-rose-800 mt-0.5">
                Hóa đơn #000001 đang bị tạm dừng do nghi vấn trùng số từ NCC máy chủ chưa được giải trình bổ sung.
              </p>
            </div>
          </div>

          <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-lg flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-bold text-slate-900">Tình trạng chứng thư số ký điện tử</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Chữ ký số USB Token VNPT-CA còn hạn sử dụng đến năm 2028, sẵn sàng ký duyệt trực tiếp file XML nộp lên eTax.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Banner */}
      <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="text-xs">
            <p className="font-bold text-slate-800">Tự động mã hóa chuẩn XML Thuế &amp; BHXH Việt Nam</p>
            <p className="text-[11px] text-slate-500">Tương thích phần mềm HTKK, eTax thuedientu.gdt.gov.vn và cổng Dịch vụ công BHXH baohiemxahoi.gov.vn</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate?.('copilot')}
            className="flex items-center gap-1.5 px-3.5 py-2 border border-purple-200 bg-purple-50/60 hover:bg-purple-100 text-purple-700 text-xs font-bold rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-600" />
            <span>Gửi số liệu sang Trợ lý AI Copilot phân tích thêm</span>
          </button>

          <button
            type="button"
            onClick={() => alert('Đang mở bản xem trước PDF chuẩn Mẫu 01/GTGT theo Thông tư 80...')}
            className="flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg shadow-xs transition-colors"
          >
            <Printer className="w-3.5 h-3.5 text-slate-500" />
            <span>Xem bản in PDF Mẫu 01/GTGT</span>
          </button>

          <button
            type="button"
            onClick={() => alert('Đã tạo thành công file XML tờ khai thuế Quý 4 chuẩn nộp Tổng cục Thuế!')}
            className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm shadow-blue-500/20 transition-all"
          >
            <Download className="w-4 h-4" />
            <span>Xuất file XML nộp eTax</span>
          </button>
        </div>
      </div>

      <TaxCalendarModals
        showInsuranceModal={showInsuranceModal}
        onCloseInsuranceModal={onCloseInsuranceModal}
        insuranceConfig={insuranceConfig}
        onChangeInsuranceConfig={onChangeInsuranceConfig}
        totalInsuranceAmount={totalInsuranceAmount}
        insuranceHistory={insuranceHistory}
        showPaymentModal={showPaymentModal}
        onClosePaymentModal={onClosePaymentModal}
        onMarkAsPaid={onMarkAsPaid}
        showHistoryModal={showHistoryModal}
        onCloseHistoryModal={onCloseHistoryModal}
        filingHistory={filingHistory}
      />
    </div>
  );
};
