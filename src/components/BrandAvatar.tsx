import { useState } from 'react';
import { BRAND_NAME, BRAND_PFP_URL } from '../config/brand';

interface BrandAvatarProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'w-9 h-9',
  md: 'w-11 h-11',
  lg: 'w-14 h-14',
};

export function BrandAvatar({ size = 'md', className = '' }: BrandAvatarProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <div
      className={`relative shrink-0 rounded-full overflow-hidden bg-black ring-1 ring-white/10 ${SIZE_CLASSES[size]} ${className}`}
    >
      {!imgError ? (
        <img
          src={BRAND_PFP_URL}
          alt={`${BRAND_NAME} emblem`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <svg viewBox="0 0 100 100" className="w-full h-full" aria-label={BRAND_NAME}>
          <circle cx="50" cy="50" r="46" fill="#000000" stroke="#EF0000" strokeWidth="8" />
          <path
            d="M32 32 L68 68 M68 32 L32 68"
            stroke="#FFFFFF"
            strokeWidth="14"
            strokeLinecap="square"
          />
        </svg>
      )}
    </div>
  );
}

export function TelegramCircleIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-white text-[#09090B] ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="w-[62%] h-[62%] -translate-x-[0.5px] fill-current">
        <path d="M20.665 3.717l-17.73 6.837c-1.21.486-1.203 1.161-.222 1.462l4.552 1.42 10.532-6.645c.498-.303.953-.14.579.192l-8.533 7.701h-.002l.002.001-.314 4.692c.46 0 .663-.211.921-.46l2.211-2.15 4.599 3.397c.848.467 1.457.227 1.668-.785l3.019-14.228c.309-1.239-.473-1.8-1.282-1.434z" />
      </svg>
    </span>
  );
}

export function TelegramPlaneIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M22 2L11 13" />
      <path d="M22 2L15 22L11 13L2 9L22 2Z" />
    </svg>
  );
}

export function OguBadgeIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center justify-center font-display font-extrabold tracking-tighter text-[11px] text-[#71717A] ${className}`}
      aria-hidden="true"
    >
      OG
    </span>
  );
}
