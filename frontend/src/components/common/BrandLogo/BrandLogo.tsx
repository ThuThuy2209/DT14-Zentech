// src/components/common/BrandLogo/BrandLogo.tsx
import React from 'react';
import { ShieldCheck } from 'lucide-react';
import './BrandLogo.css';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  subtitle?: string;
  badge?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  subtitle,
  badge,
}) => {
  const iconClass =
    size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-5 h-5' : 'w-5 h-5';

  return (
    <div className={`brand-logo brand-logo--${size}`}>
      <div className={`brand-logo-icon brand-logo-icon--${size}`}>
        <ShieldCheck className={iconClass} />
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
