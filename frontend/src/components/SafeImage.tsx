"use client";

import { useState } from "react";
import Image, { type ImageProps } from "next/image";

interface SafeImageProps extends Omit<ImageProps, "onError"> {
  fallbackClassName?: string;
  fallbackLabel?: string;
}

export function BrandShieldFallback({
  className = "h-12 w-12",
  label = "PRIME",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <span
      role="img"
      aria-label="Prime IELTS College emblem"
      className={`inline-flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#c41e2e] to-[#7f121d] text-white shadow-xs select-none ${className}`}
    >
      <svg
        viewBox="0 0 40 40"
        className="h-[72%] w-[72%]"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M20 4L33 9.5V19.5C33 27.2 27.4 33.9 20 36C12.6 33.9 7 27.2 7 19.5V9.5L20 4Z"
          fill="#FFFFFF"
          fillOpacity="0.16"
          stroke="#FFFFFF"
          strokeWidth="2"
        />
        <text
          x="20"
          y="23.5"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="8.5"
          fontWeight="800"
          fontFamily="serif"
          letterSpacing="0.5"
        >
          {label.slice(0, 5)}
        </text>
      </svg>
    </span>
  );
}

export function SafeImage({
  src,
  alt,
  className,
  fallbackClassName,
  fallbackLabel = "PRIME",
  ...rest
}: SafeImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <BrandShieldFallback
        className={fallbackClassName || className}
        label={fallbackLabel}
      />
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      className={className}
      onError={() => setHasError(true)}
      {...rest}
    />
  );
}
