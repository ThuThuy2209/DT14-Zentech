// src/components/common/Skeleton/Skeleton.tsx
import React from 'react';
import './Skeleton.css';

interface SkeletonProps {
  width?: number | string;
  height?: number | string;
  circle?: boolean;
  block?: boolean;
  className?: string;
}

/**
 * Khối shimmer skeleton cơ bản (bo góc tối đa 8px, hỗ trợ prefers-reduced-motion).
 */
export const Skeleton: React.FC<SkeletonProps> = ({
  width = '100%',
  height = 14,
  circle = false,
  block = false,
  className = '',
}) => (
  <span
    aria-hidden="true"
    className={`opc-skel ${block ? 'opc-skel--block' : ''} ${circle ? 'opc-skel--circle' : ''} ${className}`.trim()}
    style={{ width, height }}
  />
);

/** Hàng thẻ KPI shimmer (3 hoặc 4 cột responsive). */
export const SkeletonKpiGrid: React.FC<{ count?: 3 | 4 }> = ({ count = 4 }) => (
  <div
    className={`opc-skel-kpi-grid opc-skel-kpi-grid--cols-${count}`}
    role="status"
    aria-label="Đang tải chỉ số..."
  >
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="opc-skel-kpi-card">
        <div className="opc-skel-kpi-top">
          <Skeleton width="52%" height={11} />
          <Skeleton width={52} height={18} />
        </div>
        <Skeleton width="68%" height={26} />
        <Skeleton width="78%" height={12} />
      </div>
    ))}
  </div>
);

/** Các dòng bảng shimmer dùng trực tiếp bên trong <tbody> để chống nhảy layout. */
export const SkeletonTableRows: React.FC<{ rows?: number; cols: number }> = ({
  rows = 5,
  cols,
}) => (
  <>
    {Array.from({ length: rows }).map((_, rowIdx) => (
      <tr key={`skel-row-${rowIdx}`} aria-hidden="true">
        {Array.from({ length: cols }).map((__, colIdx) => {
          const isPrimary = colIdx === 1 || (cols <= 4 && colIdx === 0);
          const width = colIdx === 0 ? '60%' : isPrimary ? '85%' : '70%';
          return (
            <td key={`skel-cell-${rowIdx}-${colIdx}`} className="opc-skel-td">
              {isPrimary ? (
                <div className="opc-skel-cell-stack">
                  <Skeleton width={width} height={13} block />
                  <Skeleton width="55%" height={10} block />
                </div>
              ) : (
                <Skeleton width={width} height={13} block />
              )}
            </td>
          );
        })}
      </tr>
    ))}
  </>
);

/** Danh sách thẻ shimmer (Tài khoản NH, Đối chiếu, Nghĩa vụ pháp lý, Hợp đồng...). */
export const SkeletonCardList: React.FC<{ count?: number; cols?: 1 | 2 }> = ({
  count = 3,
  cols = 1,
}) => (
  <div
    className={`opc-skel-card-list ${cols === 2 ? 'opc-skel-card-list--cols-2' : ''}`}
    role="status"
    aria-label="Đang tải danh sách..."
  >
    {Array.from({ length: count }).map((_, idx) => (
      <div key={idx} className="opc-skel-card">
        <div className="opc-skel-card-row">
          <div className="opc-skel-card-left">
            <Skeleton width={36} height={36} />
            <div className="opc-skel-cell-stack" style={{ flex: 1 }}>
              <Skeleton width="60%" height={14} block />
              <Skeleton width="42%" height={11} block />
            </div>
          </div>
          <Skeleton width={76} height={22} />
        </div>
        <Skeleton width="90%" height={11} block />
        <div className="opc-skel-card-row">
          <Skeleton width="35%" height={12} />
          <Skeleton width={88} height={28} />
        </div>
      </div>
    ))}
  </div>
);

/** Khối biểu đồ shimmer cho Tổng quan & Báo cáo. */
export const SkeletonChartGrid: React.FC<{ count?: 1 | 2 }> = ({ count = 2 }) => {
  const barHeights = ['48%', '76%', '62%', '90%', '54%', '72%'];
  return (
    <div
      className={`opc-skel-chart-grid ${count === 2 ? 'opc-skel-chart-grid--cols-2' : ''}`}
      role="status"
      aria-label="Đang tải biểu đồ..."
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="opc-skel-chart-card">
          <div className="opc-skel-card-row">
            <div className="opc-skel-cell-stack" style={{ flex: 1 }}>
              <Skeleton width="46%" height={15} block />
              <Skeleton width="66%" height={11} block />
            </div>
            <Skeleton width={70} height={24} />
          </div>
          <div className="opc-skel-bars">
            {barHeights.map((h, bi) => (
              <Skeleton key={bi} width="11%" height={h} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

/** Skeleton Split-view 2 cột cho Hóa đơn mua vào (chứng từ trái + dữ liệu trích xuất phải). */
export const SkeletonSplitView: React.FC = () => (
  <div className="opc-skel-split" role="status" aria-label="Đang tải hóa đơn...">
    <div className="opc-skel-pane">
      <div className="opc-skel-card-row">
        <Skeleton width={140} height={24} />
        <Skeleton width={160} height={24} />
      </div>
      <Skeleton width="100%" height={360} block />
    </div>
    <div className="opc-skel-pane">
      <Skeleton width="55%" height={18} block />
      <Skeleton width="80%" height={12} block />
      <Skeleton width="100%" height={56} block />
      <Skeleton width="100%" height={56} block />
      <Skeleton width="100%" height={56} block />
      <div className="opc-skel-card-row" style={{ marginTop: 8 }}>
        <Skeleton width="48%" height={36} />
        <Skeleton width="48%" height={36} />
      </div>
    </div>
  </div>
);

/** Skeleton toàn trang Hồ sơ doanh nghiệp. */
export const SkeletonProfile: React.FC = () => (
  <div className="opc-skel-profile" role="status" aria-label="Đang tải hồ sơ doanh nghiệp...">
    <div className="opc-skel-profile-banner">
      <div className="opc-skel-card-left">
        <Skeleton width={64} height={64} circle />
        <div className="opc-skel-cell-stack" style={{ flex: 1 }}>
          <Skeleton width={200} height={22} block />
          <Skeleton width={280} height={13} block />
          <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
            <Skeleton width={150} height={22} />
            <Skeleton width={170} height={22} />
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 10 }}>
        <Skeleton width={140} height={34} />
        <Skeleton width={180} height={34} />
      </div>
    </div>

    <div className="opc-skel-profile-grid">
      <div className="opc-skel-pane">
        <Skeleton width="45%" height={16} block />
        <Skeleton width="100%" height={56} block />
        <Skeleton width="100%" height={56} block />
        <Skeleton width="100%" height={56} block />
        <Skeleton width="100%" height={56} block />
      </div>
      <div className="opc-skel-pane">
        <Skeleton width="55%" height={14} block />
        <Skeleton width="60%" height={38} block />
        <Skeleton width="100%" height={14} block />
        <Skeleton width="100%" height={90} block />
      </div>
    </div>
  </div>
);
