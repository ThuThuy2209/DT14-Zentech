// src/components/web/customers/ContractsTab.tsx
import React from 'react';
import {
  FileText,
  CheckCircle2,
  Search,
  Calendar,
  ShieldCheck,
  Sparkles,
  FileSignature,
  Edit,
} from 'lucide-react';
import type { ContractItem } from '../../../pages/customers/customers.types';
import { formatVND } from '../../../utils/format';
import './ContractsTab.css';

interface ContractsTabProps {
  contracts: ContractItem[];
  filteredContracts: ContractItem[];
  activeTab: string;
  onChangeTab: (tab: string) => void;
  searchTerm: string;
  onChangeSearchTerm: (value: string) => void;
  onSelectForSign: (contract: ContractItem) => void;
  onOpenEdit: (contract: ContractItem) => void;
}

export const ContractsTab: React.FC<ContractsTabProps> = ({
  contracts,
  filteredContracts,
  activeTab,
  onChangeTab,
  searchTerm,
  onChangeSearchTerm,
  onSelectForSign,
  onOpenEdit,
}) => {
  return (
    <div className="space-y-6">
      <div className="bg-amber-50/60 border border-amber-200/80 rounded-lg p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-200/60 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm">
              <FileSignature className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900">Hợp đồng chờ Anh Minh phê duyệt &amp; Ký số</h2>
                <span className="px-2 py-0.5 bg-amber-200 text-amber-800 text-[10px] font-bold rounded-md">
                  3 cần xử lý
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Tích hợp thẩm định điều khoản tự động bởi AI Copilot &amp; Chứng thư số VNPT-CA Sandbox
              </p>
            </div>
          </div>
          <button className="flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all self-start sm:self-auto">
            <span>⚡ Ký duyệt hàng loạt</span>
          </button>
        </div>

        <div className="space-y-3">
          {contracts[0] && (
            <div className="bg-white rounded-lg p-4 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-blue-700">HĐ-04/2026/MS-VNPT</span>
                    <span className="text-xs font-bold text-slate-900">• Công ty TNHH Dịch vụ An Khang</span>
                    <span className="text-[10px] bg-amber-50 text-amber-700 px-2 py-0.5 rounded font-semibold border border-amber-200">
                      Chờ duyệt điều khoản &amp; Ký số
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    Dịch vụ: Bảo trì hệ thống phần mềm • Giá trị: <span className="font-bold text-slate-900">6.600.000 đ</span> • Ngày tạo: 03/11/2026
                  </p>
                  <div className="mt-2 flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-lg border border-emerald-100">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>AI Copilot soát xét: ✓ Điều khoản phạt hợp đồng phù hợp, cam kết SLA 99.9% hợp chuẩn, chưa phát hiện rủi ro pháp lý.</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                <button
                  onClick={() => onSelectForSign(contracts[0]!)}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-sm transition-all"
                >
                  <span>⚡ Duyệt &amp; Ký số VNPT-CA</span>
                </button>
                <button
                  onClick={() => onOpenEdit(contracts[0]!)}
                  className="px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1"
                >
                  <Edit className="w-3.5 h-3.5 text-slate-500" />
                  <span>Yêu cầu sửa đổi</span>
                </button>
              </div>
            </div>
          )}

          {contracts[1] && (
            <div className="bg-white rounded-lg p-4 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shrink-0 mt-0.5">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-blue-700">HĐ-22/2026/MS-FPT</span>
                    <span className="text-xs font-bold text-slate-900">• Công ty TNHH Giải pháp Số Việt</span>
                    <span className="text-[10px] bg-blue-50 text-blue-700 px-2 py-0.5 rounded font-semibold border border-blue-200">
                      Chờ duyệt nghiệm thu Giai đoạn 1
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    Dịch vụ: Tư vấn chuyển đổi số • Giá trị: <span className="font-bold text-slate-900">22.000.000 đ</span> • Ngày tạo: 12/11/2026
                  </p>
                  <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-600 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200">
                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>Hồ sơ kèm theo: Biên bản bàn giao kỹ thuật đợt 1 đã có chữ ký số khách hàng, sẵn sàng ký đối soát.</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                <button
                  onClick={() => onSelectForSign(contracts[1]!)}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-sm transition-all"
                >
                  <span>⚡ Duyệt &amp; Ký số VNPT-CA</span>
                </button>
                <button
                  onClick={() => onOpenEdit(contracts[1]!)}
                  className="px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1"
                >
                  <Edit className="w-3.5 h-3.5 text-slate-500" />
                  <span>Xem chi tiết</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-1 shadow-sm overflow-x-auto">
          {[
            { key: 'tat_ca', label: 'Tất cả trạng thái', count: 18 },
            { key: 'cho_duyet', label: 'Chờ duyệt', count: 3, alert: true },
            { key: 'dang_thuc_hien', label: 'Đang thực hiện', count: 5 },
            { key: 'hoan_tat', label: 'Đã hoàn tất', count: 10 },
            { key: 'cho_nghiem_thu', label: 'Chờ nghiệm thu', count: 3 },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => onChangeTab(tab.key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                activeTab === tab.key
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                  activeTab === tab.key
                    ? 'bg-white/20 text-white'
                    : tab.alert
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-slate-100 text-slate-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm theo tên KH, mã HĐ..."
              value={searchTerm}
              onChange={(e) => onChangeSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>
          <button className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span>Thời gian</span>
          </button>
          <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            Ký số Sandbox
          </span>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">MÃ HĐ</th>
                <th className="py-3 px-4">KHÁCH HÀNG &amp; DỊCH VỤ</th>
                <th className="py-3 px-4 text-right">GIÁ TRỊ (VNĐ)</th>
                <th className="py-3 px-4">MỐC NGHIỆM THU</th>
                <th className="py-3 px-4 text-center">THAO TÁC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredContracts.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3.5 px-4 font-mono font-bold text-blue-700 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-slate-400" />
                      <div>
                        <span>{c.code}</span>
                        <p className="text-[10px] font-normal text-slate-400">Lập: {c.createdAt}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="font-bold text-slate-900">{c.customerName}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[11px] text-slate-500">MST: {c.taxId}</span>
                      <span className="text-[11px] text-slate-400">• {c.service}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <span className="font-extrabold text-slate-900 text-sm">{formatVND(c.value)}</span>
                    <div className="text-[11px] mt-0.5">
                      {c.debt > 0 ? (
                        <span className="text-rose-600 font-semibold">Còn nợ: {formatVND(c.debt)} ⚠</span>
                      ) : (
                        <span className="text-emerald-600 font-semibold">Đã thu: 100% ✓</span>
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 min-w-[220px]">
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="font-semibold text-slate-800">{c.milestone.name}</span>
                      <span className="font-bold text-blue-600">{c.milestone.percent}%</span>
                    </div>
                    <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-md ${c.milestone.percent === 100 ? 'bg-emerald-500' : 'bg-blue-600'}`}
                        style={{ width: `${c.milestone.percent}%` }}
                      ></div>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1">{c.milestone.subtext}</p>
                  </td>
                  <td className="py-3.5 px-4 text-center whitespace-nowrap">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={() => onOpenEdit(c)}
                        className="px-2.5 py-1.5 border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1"
                      >
                        <Edit className="w-3 h-3 text-slate-400" />
                        <span>Sửa</span>
                      </button>
                      {c.status === 'cho_duyet' ? (
                        <button
                          onClick={() => onSelectForSign(c)}
                          className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
                        >
                          Ký số
                        </button>
                      ) : (
                        <button className="px-2.5 py-1.5 border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold transition-colors">
                          Chi tiết
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>Hiển thị 1 - {filteredContracts.length} trên 24 hợp đồng kinh tế</span>
          <div className="flex items-center gap-1">
            <button className="px-2.5 py-1 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">Trước</button>
            <button className="px-2.5 py-1 bg-blue-600 text-white rounded-lg font-bold">1</button>
            <button className="px-2.5 py-1 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">2</button>
            <button className="px-2.5 py-1 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">3</button>
            <button className="px-2.5 py-1 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">Tiếp</button>
          </div>
        </div>
      </div>
    </div>
  );
};
