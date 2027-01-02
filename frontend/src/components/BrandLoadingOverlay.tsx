"use client";

import { useEffect, useSyncExternalStore } from "react";
import { SafeImage } from "./SafeImage";

const activeKeys = new Set<string>();
const listeners = new Set<() => void>();

function notify() {
  for (const fn of listeners) fn();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return activeKeys.size > 0;
}

export function setGlobalLoading(key: string, active: boolean) {
  const had = activeKeys.has(key);
  if (active && !had) {
    activeKeys.add(key);
    notify();
  } else if (!active && had) {
    activeKeys.delete(key);
    notify();
  }
}

/**
 * Registers a scoped loading key with the global centered logo overlay.
 * Always cleans up on unmount so errors or route changes never leave it stuck.
 */
export function useGlobalLoading(key: string, active: boolean) {
  useEffect(() => {
    setGlobalLoading(key, active);
    return () => setGlobalLoading(key, false);
  }, [key, active]);
}

export function BrandLoadingOverlay({ visible = true }: { visible?: boolean }) {
  if (!visible) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-white/75 backdrop-blur-[2px]"
    >
      <div className="relative flex h-28 w-28 items-center justify-center rounded-3xl bg-white p-3 shadow-lg">
        <svg
          viewBox="0 0 112 112"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <rect
            x="4"
            y="4"
            width="104"
            height="104"
            rx="24"
            stroke="#E2E8F0"
            strokeWidth="2.5"
          />
          <rect
            x="4"
            y="4"
            width="104"
            height="104"
            rx="24"
            stroke="#0F172A"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray="110 210"
            className="animate-logo-trace"
          />
        </svg>
        <SafeImage
          src="/images/logo.png"
          alt="PRIME IELTS COLLEGE loading"
          width={80}
          height={80}
          priority
          className="relative z-10 h-20 w-20 object-contain"
        />
      </div>
    </div>
  );
}

export function GlobalLoadingHost() {
  const visible = useSyncExternalStore(subscribe, getSnapshot, () => false);
  return <BrandLoadingOverlay visible={visible} />;
}
