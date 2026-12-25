"use client";

import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type MouseEvent,
} from "react";

const BURST_WINDOW_MS = 1800;
const TIER1_CLICKS = 5;
const TIER1_DURATION_MS = 10_000;
const TIER2_CLICKS = 8;
const TIER2_DURATION_MS = 30_000;

export interface CooldownButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  enableCooldown?: boolean;
}

export function CooldownButton({
  enableCooldown = true,
  onClick,
  disabled,
  className = "",
  children,
  ...rest
}: CooldownButtonProps) {
  const [cooldownMs, setCooldownMs] = useState(0);
  const [totalMs, setTotalMs] = useState(TIER1_DURATION_MS);

  const clickCountRef = useRef(0);
  const lastClickRef = useRef(0);
  const tierRef = useRef<0 | 1 | 2>(0);
  const resetTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const startTimer = (durationMs: number, onDone: () => void) => {
    if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    setTotalMs(durationMs);
    setCooldownMs(durationMs);
    const start = performance.now();

    const tick = (now: number) => {
      const remaining = Math.max(0, durationMs - (now - start));
      setCooldownMs(remaining);
      if (remaining > 0) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        onDone();
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);
  };

  const scheduleBurstReset = () => {
    if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    resetTimerRef.current = window.setTimeout(() => {
      clickCountRef.current = 0;
      tierRef.current = 0;
    }, BURST_WINDOW_MS + 400);
  };

  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (cooldownMs > 0) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    if (enableCooldown) {
      const now = Date.now();
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);

      if (now - lastClickRef.current <= BURST_WINDOW_MS) {
        clickCountRef.current += 1;
      } else {
        clickCountRef.current = 1;
        tierRef.current = 0;
      }
      lastClickRef.current = now;

      if (clickCountRef.current >= TIER2_CLICKS) {
        e.preventDefault();
        e.stopPropagation();
        tierRef.current = 2;
        startTimer(TIER2_DURATION_MS, () => {
          clickCountRef.current = 0;
          tierRef.current = 0;
        });
        return;
      }

      if (clickCountRef.current >= TIER1_CLICKS && tierRef.current === 0) {
        e.preventDefault();
        e.stopPropagation();
        tierRef.current = 1;
        startTimer(TIER1_DURATION_MS, () => {
          lastClickRef.current = Date.now();
          scheduleBurstReset();
        });
        return;
      }

      scheduleBurstReset();
    }

    onClick?.(e);
  };

  const isCoolingDown = cooldownMs > 0;
  const radius = 10;
  const circumference = 2 * Math.PI * radius;
  const progress = isCoolingDown ? 1 - cooldownMs / totalMs : 0;
  const remainingSec = Math.max(1, Math.ceil(cooldownMs / 1000));

  return (
    <button
      {...rest}
      disabled={disabled || isCoolingDown}
      onClick={handleClick}
      className={`relative ${className}`}
    >
      {children}
      {isCoolingDown && (
        <span
          aria-live="polite"
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-[inherit] bg-white/92 text-xs font-bold text-[#991623] backdrop-blur-[2px]"
        >
          <svg
            width="26"
            height="26"
            viewBox="0 0 26 26"
            className="shrink-0 -rotate-90"
          >
            <circle
              cx="13"
              cy="13"
              r={radius}
              fill="none"
              stroke="#fecdd3"
              strokeWidth="2.5"
            />
            <circle
              cx="13"
              cy="13"
              r={radius}
              fill="none"
              stroke="#c41e2e"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * progress}
            />
          </svg>
          <span className="ml-1.5 tabular-nums">{remainingSec}s</span>
        </span>
      )}
    </button>
  );
}
