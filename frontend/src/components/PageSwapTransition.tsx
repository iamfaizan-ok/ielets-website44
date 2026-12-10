"use client";

import { Suspense, type ReactNode } from "react";
import { usePathname } from "next/navigation";

function PageSwapInner({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="animate-page-swap-in flex flex-1 flex-col">
      {children}
    </div>
  );
}

export function PageSwapTransition({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="flex flex-1 flex-col">{children}</div>}>
      <PageSwapInner>{children}</PageSwapInner>
    </Suspense>
  );
}
