import { useState } from 'react';

type LogoSize = 'sm' | 'md' | 'lg';

type BachatBoxLogoProps = {
  size?: LogoSize;
  /** 'image' renders /logo.png (text fallback if missing); 'wordmark' always renders text. */
  variant?: 'image' | 'wordmark';
  /** Show "Shop Smart • Save More" under the text wordmark. */
  showTagline?: boolean;
  className?: string;
};

const IMAGE_HEIGHT: Record<LogoSize, string> = {
  sm: 'h-8',
  md: 'h-20',
  lg: 'h-44',
};

const TEXT_SIZE: Record<LogoSize, string> = {
  sm: 'text-xl',
  md: 'text-3xl',
  lg: 'text-5xl',
};

const TAGLINE_SIZE: Record<LogoSize, string> = {
  sm: 'text-[10px]',
  md: 'text-xs',
  lg: 'text-base',
};

/**
 * BachatBox brand mark. The image variant renders /logo.png (drop the file into
 * public/logo.png) and falls back to the text wordmark if the file is missing.
 */
export default function BachatBoxLogo({
  size = 'md',
  variant = 'image',
  showTagline = false,
  className = '',
}: BachatBoxLogoProps) {
  const [imageFailed, setImageFailed] = useState(false);

  if (variant === 'image' && !imageFailed) {
    return (
      <img
        src="/logo.png"
        alt="BachatBox"
        className={`${IMAGE_HEIGHT[size]} w-auto select-none object-contain ${className}`}
        draggable={false}
        onError={() => setImageFailed(true)}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label="BachatBox"
      className={`inline-flex flex-col items-center leading-none select-none ${className}`}
    >
      <span className={`${TEXT_SIZE[size]} font-extrabold tracking-tight`}>
        <span className="text-navy">Bachat</span>
        <span className="text-emerald-600">Box</span>
      </span>
      {showTagline && (
        <span className={`mt-1.5 ${TAGLINE_SIZE[size]} font-semibold italic text-slate-700`}>
          Shop Smart <span className="text-amber-500">•</span> Save More
        </span>
      )}
    </div>
  );
}
