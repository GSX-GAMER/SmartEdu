import React, { useState } from 'react';

interface AvatarImageProps {
  src: string;
  alt: string;
  className?: string;
}

export const AvatarImage: React.FC<AvatarImageProps> = ({ src, alt, className = '' }) => {
  const [failed, setFailed] = useState(false);
  const initials = alt
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  if (failed || !src) {
    return (
      <div
        aria-label={alt}
        className={`w-full h-full bg-primary-container text-on-primary-container flex items-center justify-center font-headline text-label-lg select-none ${className}`}
      >
        {initials || 'RV'}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
};
