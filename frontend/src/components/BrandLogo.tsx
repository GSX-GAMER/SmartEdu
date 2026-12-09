import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'md' }) => {
  const boxClasses =
    size === 'sm'
      ? 'w-8 h-8 rounded-sm'
      : size === 'lg'
        ? 'w-14 h-14 rounded-md shadow-sm'
        : 'w-9 h-9 rounded-sm';
  const iconSize = size === 'sm' ? 16 : size === 'lg' ? 28 : 20;

  return (
    <div className={`${boxClasses} bg-primary flex items-center justify-center shrink-0`}>
      <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M12 3L2 8.5L12 14L22 8.5L12 3Z"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M6 11V16.5C6 18.5 8.7 20 12 20C15.3 20 18 18.5 18 16.5V11"
          stroke="#20BCEB"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};
