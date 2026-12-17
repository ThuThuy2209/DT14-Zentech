// src/components/common/BrandLogo/BrandLogo.tsx
import React, { useId } from 'react';
import './BrandLogo.css';

interface BrandMarkProps {
  variant?: 'light' | 'dark';
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  variant = 'light',
  className = 'brand-logo-svg',
}) => {
  const clipId = useId();
  const isDark = variant === 'dark';

  return (
    <svg
      className={className}
      viewBox={isDark ? '0 0 32 32' : '0 0 40 40'}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <rect width="32" height="32" rx="3.5" />
        </clipPath>
      </defs>
      {!isDark && <rect width="40" height="40" rx="8" fill="#145A32" />}
      <g transform={isDark ? undefined : 'translate(4, 4)'} clipPath={`url(#${clipId})`}>
        <polygon points="0,0 16.4,0 6,6.2 6,13.8 0,17.4" fill="#FFFFFF" />
        <polygon points="22.8,0 32,0 32,18.2 26,14.6 26,8 17.8,3.1" fill="#50D07D" />
        <polygon points="16.6,3.8 8.8,8.5 8.8,12.8 16.6,17.4" fill="#FFFFFF" />
        <polygon points="0,20.6 6,17 6,32 0,32" fill="#FFFFFF" />
        <polygon points="8.8,16 14.6,19.4 14.6,32 8.8,32" fill="#50D07D" />
        <polygon points="17.4,21.2 23.2,17.7 23.2,32 17.4,32" fill="#FFFFFF" />
        <polygon points="26,18.4 32,22 32,32 26,32" fill="#50D07D" />
      </g>
    </svg>
  );
};

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  subtitle?: string;
  badge?: string;
  theme?: 'light' | 'dark';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  subtitle,
  badge,
  theme = 'light',
}) => {
  return (
    <div className={`brand-logo brand-logo--${size} brand-logo--${theme}`}>
      <div className={`brand-logo-icon brand-logo-icon--${size}`}>
        <BrandMark variant={theme} />
      </div>
      <div className="brand-logo-text">
        <div className="brand-logo-title-row">
          <span className="brand-logo-opc">OPC</span>
          <span className="brand-logo-smart">SmartOffice</span>
          {badge && <span className="brand-logo-badge">{badge}</span>}
        </div>
        {subtitle && <p className="brand-logo-sub">{subtitle}</p>}
      </div>
    </div>
  );
};
