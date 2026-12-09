import React from 'react';

/**
 * 原创脱敏品牌图形标志（06 海岸编辑部配色版）：
 * #1A3E65 深邃奶源海蓝 × #FFFBEE 纯净鲜奶滴 × #F0D393 麦穗金光弧
 */
export const BrandMark: React.FC<{ className?: string }> = ({ className = 'h-9 w-9' }) => (
  <svg
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="coastBadgeGrad" x1="2" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#265485" />
        <stop offset="100%" stopColor="#143150" />
      </linearGradient>
      <linearGradient id="ivoryDropGrad" x1="20" y1="8" x2="20" y2="32" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fffbee" />
        <stop offset="100%" stopColor="#f5e1ae" />
      </linearGradient>
    </defs>
    <rect x="1" y="1" width="38" height="38" rx="11" fill="url(#coastBadgeGrad)" />
    <rect
      x="1.5"
      y="1.5"
      width="37"
      height="37"
      rx="10.5"
      stroke="#f0d393"
      strokeOpacity="0.45"
      strokeWidth="1"
    />
    {/* 纯净鲜奶滴轮廓 */}
    <path
      d="M20 8.2C20 8.2 11.6 17.6 11.6 23.3C11.6 28 15.3 31.8 20 31.8C24.7 31.8 28.4 28 28.4 23.3C28.4 17.6 20 8.2 20 8.2Z"
      fill="url(#ivoryDropGrad)"
    />
    {/* 内部海蓝品质切面与麦穗金曲线 */}
    <path
      d="M20 16.4C17.4 19.1 16.5 22.3 17.4 25.5C20.5 25.7 23.1 23.8 23.8 20.6C24.2 18.8 22.4 17 20 16.4Z"
      fill="#1a3e65"
    />
    <path
      d="M17.4 25.6C19 23.3 20.6 21.2 22.4 19.6"
      stroke="#f0d393"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    {/* 麦穗暖金晨星点缀 */}
    <circle cx="29.6" cy="11.2" r="2.4" fill="#f0d393" />
  </svg>
);

/**
 * 决策总览卡片右上角「海岸编辑部」海浪与麦穗金几何底纹
 */
export const EditorialWaveAccent: React.FC = () => (
  <svg
    viewBox="0 0 420 140"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="pointer-events-none absolute right-0 top-0 h-full w-[380px] opacity-90"
    aria-hidden="true"
  >
    <path
      d="M110 0C165 48 230 62 308 38C354 24 392 30 420 48V0H110Z"
      fill="#faf0d2"
      fillOpacity="0.65"
    />
    <path
      d="M190 0C230 34 292 44 356 22C384 12 404 16 420 24V0H190Z"
      fill="#eef4fa"
      fillOpacity="0.85"
    />
    <circle cx="362" cy="36" r="22" stroke="#1a3e65" strokeOpacity="0.1" strokeWidth="1.4" />
    <circle cx="362" cy="36" r="10" fill="#f0d393" fillOpacity="0.45" />
  </svg>
);
