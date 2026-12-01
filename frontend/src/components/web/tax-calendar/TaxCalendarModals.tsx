// src/components/web/tax-calendar/TaxCalendarModals.tsx
import React from 'react';
import { HeartPulse, Settings, CreditCard, QrCode, Check } from 'lucide-react';
import type { FilingHistoryItem, InsuranceConfig, InsuranceHistoryItem } from '../../../pages/tax-calendar/tax.types';
import './TaxCalendarModals.css';

interface TaxCalendarModalsProps {
  showInsuranceModal: boolean;
  onCloseInsuranceModal: () => void;
  insuranceConfig: InsuranceConfig;
  onChangeInsuranceConfig: React.Dispatch<React.SetStateAction<InsuranceConfig>>;
  totalInsuranceAmount: number;
  insuranceHistory: InsuranceHistoryItem[];

  showPaymentModal: boolean;
  onClosePaymentModal: () => void;
  onMarkAsPaid: () => void;

  showHistoryModal: boolean;
  onCloseHistoryModal: () => void;
  filingHistory: FilingHistoryItem[];
}

export const TaxCalendarModals: React.FC<TaxCalendarModalsProps> = ({
  showInsuranceModal,
  onCloseInsuranceModal,
  insuranceConfig,
  onChangeInsuranceConfig,
  totalInsuranceAmount,
  insuranceHistory,
  showPaymentModal,
  onClosePaymentModal,
  onMarkAsPaid,
  showHistoryModal,
  onCloseHistoryModal,
  filingHistory,
}) => {
  return (
    <>
      {showInsuranceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg shadow-2xl border border-slate-200 max-w-2xl w-full p-6 animate-in fade-in zoom-in-95 duration-150 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <span className="p-2 bg-amber-50 text-amber-700 rounded-lg">
                  <HeartPulse className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-bold text-base text-slate-900">Quản lý &amp; Cài đặt Nhắc đóng Bảo hiểm (BHXH)</h3>
                  <p className="text-[11px] text-slate-500">Thiết lập tự động cảnh báo trước hạn từ 3 ngày cho Minh Software</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseInsuranceModal}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-4 bg-slate-50 rounded-lg border border-slate-200/80 space-y-3.5">
              <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <Settings className="w-3.5 h-3.5 text-amber-600" />
                <span>Cấu hình quy tắc nhắc nhở thông minh</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">Ngày hạn chót đóng BHXH hàng tháng:</label>
                  <select
                    value={insuranceConfig.deadlineDay}
                    onChange={(e) => onChangeInsuranceConfig((prev) => ({ ...prev, deadlineDay: Number(e.target.value) }))}
                    className="w-full p-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800"
                  >
                    <option value={20}>Ngày 20 hàng tháng (Cùng kỳ thuế TNCN &amp; Lương)</option>
                    <option value={25}>Ngày 25 hàng tháng</option>
                    <option value={30}>Ngày cuối cùng của tháng (30/31 hàng tháng)</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">Khoảng thời gian nhắc nhở trước hạn:</label>
                  <select
                    value={insuranceConfig.remindDaysBefore}
                    onChange={(e) => onChangeInsuranceConfig((prev) => ({ ...prev, remindDaysBefore: Number(e.target.value) }))}
                    className="w-full p-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800"
                  >
                    <option value={3}>Nhắc trước từ 3 ngày cho đến ngày hạn (Mặc định chuẩn)</option>
                    <option value={5}>Nhắc trước từ 5 ngày cho đến ngày hạn</option>
                    <option value={7}>Nhắc trước từ 7 ngày cho đến ngày hạn</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">Mức lương căn cứ đóng BHXH (VND):</label>
                  <input
                    type="number"
                    step={500000}
                    value={insuranceConfig.baseSalary}
                    onChange={(e) => onChangeInsuranceConfig((prev) => ({ ...prev, baseSalary: Number(e.target.value) }))}
                    className="w-full p-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    Lương cơ sở hiện tại: {insuranceConfig.baseSalary.toLocaleString('vi-VN')} đ
                  </span>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">Số lao động đóng bảo hiểm:</label>
                  <input
                    type="number"
                    min={1}
                    value={insuranceConfig.employeesCount}
                    onChange={(e) => onChangeInsuranceConfig((prev) => ({ ...prev, employeesCount: Number(e.target.value) }))}
                    className="w-full p-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    Tổng nộp hàng tháng: {totalInsuranceAmount.toLocaleString('vi-VN')} đ
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center gap-4 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={insuranceConfig.autoRemindEnabled}
                    onChange={(e) => onChangeInsuranceConfig((prev) => ({ ...prev, autoRemindEnabled: e.target.checked }))}
                    className="rounded text-amber-600 focus:ring-amber-500"
                  />
                  <span className="font-medium text-slate-700">Kích hoạt banner cảnh báo tự động trên hệ thống</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={insuranceConfig.notifyEmail}
                    onChange={(e) => onChangeInsuranceConfig((prev) => ({ ...prev, notifyEmail: e.target.checked }))}
                    className="rounded text-amber-600 focus:ring-amber-500"
                  />
                  <span className="font-medium text-slate-700">Gửi email nhắc nhở cho Giám đốc Minh</span>
                </label>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-900 flex items-center justify-between">
                <span>Lịch sử đóng BHXH các kỳ gần nhất</span>
                <span className="text-[11px] font-normal text-slate-400">Đã đối soát cổng Dịch vụ công BHXH</span>
              </h4>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase border-b border-slate-200">
                      <th className="py-2.5 px-3">Kỳ đóng</th>
                      <th className="py-2.5 px-3">Mã GD / Ngày nộp</th>
                      <th className="py-2.5 px-3 text-right">Số tiền nộp</th>
                      <th className="py-2.5 px-3 text-center">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {insuranceHistory.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 px-3">
                          <span className="font-bold text-slate-800">{item.period}</span>
                          <span className="text-[10px] text-slate-400 block">{item.agency}</span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-mono text-slate-700 block font-semibold">{item.bankRef}</span>
                          <span className="text-[10px] text-slate-400">{item.payDate}</span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold font-mono text-slate-900">{item.amount}</td>
                        <td className="py-2.5 px-3 text-center">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {item.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
              <span className="text-[11px] text-slate-500">
                Mã đơn vị: {insuranceConfig.unitCode} • Quản lý bởi BHXH TP. Hồ Chí Minh
              </span>
              <button
                type="button"
                onClick={() => {
                  onCloseInsuranceModal();
                  alert('Đã lưu cấu hình nhắc nhở đóng bảo hiểm thành công!');
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer"
              >
                Lưu cấu hình
              </button>
            </div>
          </div>
        </div>
      )}

      {showPaymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg shadow-2xl border border-slate-200 max-w-lg w-full p-6 animate-in fade-in zoom-in-95 duration-150 space-y-4">
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="p-2 bg-amber-50 text-amber-700 rounded-lg">
                  <CreditCard className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-bold text-base text-slate-900">Lệnh chuyển khoản đóng tiền BHXH</h3>
                  <p className="text-[11px] text-slate-500">Ủy nhiệm chi ngân hàng về Kho bạc Nhà nước / BHXH TP.HCM</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClosePaymentModal}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Đơn vị nộp:</span>
                <span className="font-bold text-slate-800">Công ty TNHH MTV Minh Software</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Mã số thuế &amp; Mã đơn vị BHXH:</span>
                <span className="font-mono font-bold text-slate-800">0319002001 - {insuranceConfig.unitCode}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Đơn vị nhận:</span>
                <span className="font-semibold text-slate-800">{insuranceConfig.agencyName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Số tài khoản thụ hưởng:</span>
                <span className="font-mono font-bold text-blue-700">0071000998877</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Ngân hàng:</span>
                <span className="font-semibold text-slate-800">Vietcombank - CN TP. Hồ Chí Minh</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2">
                <span className="text-slate-500">Nội dung chuyển khoản (Cú pháp chuẩn BHXH):</span>
                <span className="font-mono font-bold text-amber-900 text-right">
                  NOP BHXH 11/2026 - MST 0319002001 - MADV {insuranceConfig.unitCode}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 items-baseline">
                <span className="font-bold text-slate-700">Tổng số tiền thanh toán:</span>
                <span className="text-xl font-black text-amber-600 font-mono">
                  {totalInsuranceAmount.toLocaleString('vi-VN')} đ
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 p-3 bg-blue-50 border border-blue-200 rounded-lg text-[11px] text-blue-800">
              <QrCode className="w-4 h-4 shrink-0 text-blue-600" />
              <span>Hệ thống tự động đồng bộ hạch toán sổ quỹ TK 3383 (Phải nộp BHXH) ngay sau khi bạn xác nhận.</span>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClosePaymentModal}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={onMarkAsPaid}
                className="px-4 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-sm transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>Xác nhận đã nộp tiền</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {showHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg shadow-2xl border border-slate-200 max-w-2xl w-full p-6 animate-in fade-in zoom-in-95 duration-150 space-y-4">
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="p-2 bg-blue-50 text-blue-600 rounded-lg">🕒</span>
                <div>
                  <h3 className="font-bold text-base text-slate-900">Lịch sử nộp tờ khai điện tử (eTax)</h3>
                  <p className="text-[11px] text-slate-500">Tra cứu các kỳ khai thuế đã gửi lên Tổng cục Thuế của Minh Software</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseHistoryModal}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase border-b border-slate-200">
                    <th className="py-2.5 px-3">Tờ khai &amp; Kỳ kê khai</th>
                    <th className="py-2.5 px-3">Mã GD / Ngày nộp</th>
                    <th className="py-2.5 px-3 text-right">Thuế phát sinh</th>
                    <th className="py-2.5 px-3 text-center">Trạng thái CQT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filingHistory.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-3">
                        <span className="font-bold text-slate-800 block">{item.formName}</span>
                        <span className="text-[11px] text-blue-600 font-semibold">{item.period}</span>
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-mono text-slate-700 block font-medium">{item.txnCode}</span>
                        <span className="text-[10px] text-slate-400">{item.submitDate}</span>
                      </td>
                      <td className="py-3 px-3 text-right font-bold font-mono text-slate-900">{item.payableAmount}</td>
                      <td className="py-3 px-3 text-center">
                        <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold border ${item.statusColor}`}>
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
              <span className="text-[11px] text-slate-500">Dữ liệu đồng bộ trực tiếp từ cổng thuedientu.gdt.gov.vn</span>
              <button
                type="button"
                onClick={onCloseHistoryModal}
                className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
