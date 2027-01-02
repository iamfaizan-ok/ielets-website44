import { useState, type ImgHTMLAttributes } from "react";

interface SafeImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, "onError"> {
  fallbackClassName?: string;
  fallbackLabel?: string;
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
      <span
        role="img"
        aria-label={alt || "Prime IELTS College emblem"}
        className={`inline-flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#c41e2e] to-[#7f121d] text-white select-none ${
          fallbackClassName || className || "h-10 w-10"
        }`}
      >
        <svg viewBox="0 0 40 40" className="h-[74%] w-[74%]" fill="none" aria-hidden="true">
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
          >
            {fallbackLabel.slice(0, 5)}
          </text>
        </svg>
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => setHasError(true)}
      {...rest}
    />
  );
}
