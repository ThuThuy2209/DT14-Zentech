import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { WeeklyFinancialSummaryResult } from '../../../services/reportService';
import { formatVND } from '../../../utils/format';
import { Button, SkeletonCardList } from '../../common';
import './ReportsContent.css';

interface WeeklyAiSummaryCardProps {
  summary: WeeklyFinancialSummaryResult | null;
  isLoading: boolean;
  onRefresh: () => void;
  compact?: boolean;
}

export const WeeklyAiSummaryCard: React.FC<WeeklyAiSummaryCardProps> = ({
  summary,
  isLoading,
  onRefresh,
  compact = false,
}) => {
  return (
    <div className="rep-card rep-cfo-card">
      <div className="rep-card-head rep-cfo-head">
        <div className="rep-cfo-title-wrap">
          <div className="rep-cfo-icon">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="rep-cfo-title-row">
              <h2 className="rep-card-title">Bản tin Giám đốc Tài chính AI (Virtual CFO)</h2>
              {summary && (
                <span
                  className={`rep-badge ${
                    summary.source === 'AI_SERVICE' ? 'rep-badge--green' : 'rep-badge--amber'
                  }`}
                >
                  {summary.source === 'AI_SERVICE' ? 'AI Gemini' : 'Tổng hợp dự phòng'}
                </span>
              )}
            </div>
            {summary?.period && (
              <p className="rep-cfo-sub">Kỳ phân tích: {summary.period}</p>
            )}
          </div>
        </div>

        <Button
          variant="secondary"
          onClick={onRefresh}
          isLoading={isLoading}
        >
          {!isLoading && <RefreshCw className="w-3.5 h-3.5" />}
          <span>{isLoading ? 'Đang phân tích...' : 'Phân tích lại'}</span>
        </Button>
      </div>

      {isLoading && !summary ? (
        <div className="p-4">
          <SkeletonCardList count={2} cols={2} />
        </div>
      ) : !summary ? (
        <div className="rep-cfo-empty">
          <p>Chưa có bản tóm tắt tài chính AI cho kỳ lọc này.</p>
          <Button variant="primary" onClick={onRefresh} isLoading={isLoading}>
            <span>Tạo phân tích tuần bằng AI</span>
          </Button>
        </div>
      ) : (
        <div className="rep-cfo-body">
          <div className="rep-cfo-exec">{summary.executiveSummary}</div>

          {!compact && (
            <div className="rep-cfo-metrics">
              <div className="rep-cfo-metric">
                <span className="rep-cfo-metric-label">Dòng tiền ròng kỳ</span>
                <span
                  className={`rep-cfo-metric-val ${
                    summary.keyMetrics.netCashflow >= 0 ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {formatVND(summary.keyMetrics.netCashflow)}
                </span>
              </div>
              <div className="rep-cfo-metric">
                <span className="rep-cfo-metric-label">Biên lợi nhuận</span>
                <span className="rep-cfo-metric-val text-slate-800">
                  {summary.keyMetrics.profitMargin}
                </span>
              </div>
              <div className="rep-cfo-metric">
                <span className="rep-cfo-metric-label">Công nợ quá hạn</span>
                <span className="rep-cfo-metric-val text-rose-600">
                  {summary.keyMetrics.overdueCount} khoản (
                  {formatVND(summary.keyMetrics.overdueTotalAmount)})
                </span>
              </div>
              <div className="rep-cfo-metric">
                <span className="rep-cfo-metric-label">Nghĩa vụ sắp tới</span>
                <span className="rep-cfo-metric-val text-amber-700">
                  {summary.keyMetrics.upcomingObligationsCount} kỳ
                </span>
              </div>
            </div>
          )}

          <div className="rep-cfo-columns">
            <div className="rep-cfo-box rep-cfo-box--risk">
              <div className="rep-cfo-box-title">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <span>Rủi ro &amp; Cảnh báo cần chú ý</span>
              </div>
              {summary.risksAndAlerts.length === 0 ? (
                <p className="rep-cfo-none">Không ghi nhận rủi ro tài chính bất thường.</p>
              ) : (
                <ul className="rep-cfo-list">
                  {summary.risksAndAlerts.map((item, idx) => (
                    <li key={idx}>
                      <ShieldAlert className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rep-cfo-box rep-cfo-box--action">
              <div className="rep-cfo-box-title">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                <span>Đề xuất hành động ưu tiên</span>
              </div>
              {summary.actionRecommendations.length === 0 ? (
                <p className="rep-cfo-none">Chưa có khuyến nghị hành động bổ sung.</p>
              ) : (
                <ul className="rep-cfo-list">
                  {summary.actionRecommendations.map((item, idx) => (
                    <li key={idx}>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="rep-cfo-foot">
            <span>{summary.auditExplanation}</span>
            <span className="rep-cfo-disclaimer">{summary.disclaimer}</span>
          </div>
        </div>
      )}
    </div>
  );
};
