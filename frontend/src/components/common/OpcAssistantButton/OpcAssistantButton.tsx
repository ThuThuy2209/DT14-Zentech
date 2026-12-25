// src/components/common/OpcAssistantButton/OpcAssistantButton.tsx
import React from 'react';

interface OpcAssistantButtonProps {
  onClick?: () => void;
  title?: string;
}

/**
 * Bong bóng chat Robot Trợ lý OPC nổi ở góc phải bên dưới, nhấn để mở Trợ lý Gemini.
 */
export const OpcAssistantButton: React.FC<OpcAssistantButtonProps> = ({
  onClick,
  title = 'Mở Trợ lý AI Gemini',
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className="fixed bottom-20 right-3 md:bottom-5 md:right-5 z-40 inline-flex items-center justify-center w-12 h-12 md:w-14 md:h-14 rounded-full bg-[#ECFDF3] border-2 border-[#76E0B2] opacity-95 hover:opacity-100 hover:bg-[#D1ECDC] hover:border-[#197A42] hover:-translate-y-0.5 shadow-md hover:shadow-lg transition-all cursor-pointer"
    >
      <svg className="w-7 h-7 md:w-9 md:h-9" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        {/* Ăng-ten trợ lý */}
        <path d="M13 3.5V6.5" stroke="#145A32" strokeWidth="2" strokeLinecap="round" />
        <circle cx="13" cy="2.8" r="1.6" fill="#197A42" />

        {/* Tai nghe hai bên */}
        <rect x="2" y="12" width="2.6" height="6" rx="1.3" fill="#197A42" />
        <rect x="21.4" y="12" width="2.6" height="6" rx="1.3" fill="#197A42" />

        {/* Đầu trợ lý */}
        <rect x="4.5" y="6.8" width="17" height="14.8" rx="4.5" fill="#145A32" />

        {/* Kính visor */}
        <rect x="6.8" y="9.6" width="12.4" height="6.6" rx="2.6" fill="#ECFDF3" />

        {/* Đôi mắt thân thiện */}
        <circle cx="10.3" cy="12.9" r="1.35" fill="#145A32" />
        <circle cx="15.7" cy="12.9" r="1.35" fill="#145A32" />

        {/* Nụ cười */}
        <path
          d="M10.5 18.4C11.3 19.2 14.7 19.2 15.5 18.4"
          stroke="#76E0B2"
          strokeWidth="1.6"
          strokeLinecap="round"
        />

        {/* Ngôi sao AI */}
        <path
          d="M23.5 2L24.35 4.45L26.8 5.3L24.35 6.15L23.5 8.6L22.65 6.15L20.2 5.3L22.65 4.45L23.5 2Z"
          fill="#F59E0B"
        />
      </svg>
      <span
        className="absolute bottom-0.5 right-0.5 w-3 h-3 md:w-3.5 md:h-3.5 rounded-full bg-emerald-500 border-2 border-white"
        aria-hidden="true"
      />
    </button>
  );
};
