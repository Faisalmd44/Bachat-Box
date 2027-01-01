import { useState } from 'react';

type LogoSize = 'sm' | 'md' | 'lg';

type BachatBoxLogoProps = {
  size?: LogoSize;
  /** Show "Shop Smart • Save More" under the text fallback. */
  showTagline?: boolean;
  className?: string;
};

const IMAGE_HEIGHT: Record<LogoSize, string> = {
  sm: 'h-8',
  md: 'h-14',
  lg: 'h-40',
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
 * BachatBox brand mark. Renders /logo.png (drop the file into public/logo.png).
 * If the image is missing or fails to load, falls back to the styled wordmark.
 */
export default function BachatBoxLogo({ size = 'md', showTagline = false, className = '' }: BachatBoxLogoProps) {
  const [imageFailed, setImageFailed] = useState(false);

  if (!imageFailed) {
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
        <span className="text-white">Bachat</span>
        <span className="text-orange-500">Box</span>
      </span>
      {showTagline && (
        <span className={`mt-1.5 ${TAGLINE_SIZE[size]} font-semibold italic text-amber-400`}>
          Shop Smart • Save More
        </span>
      )}
    </div>
  );
}
