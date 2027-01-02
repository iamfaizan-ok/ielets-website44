"use client";

import { SafeImage } from "./SafeImage";

const ECOSYSTEM_PLATFORMS = [
  { name: "British Council", icon: "/images/ecosystem/british-council.svg", code: "BC" },
  { name: "IDP IELTS", icon: "/images/ecosystem/idp-ielts.svg", code: "IDP" },
  { name: "IELTS Liz", icon: "/images/ecosystem/ielts-liz.svg", code: "LIZ" },
  { name: "IELTS Advantage", icon: "/images/ecosystem/ielts-advantage.svg", code: "IA" },
  { name: "IELTS Online Tests", icon: "/images/ecosystem/ielts-online-tests.svg", code: "IOT" },
  { name: "IELTS Simon", icon: "/images/ecosystem/ielts-simon.svg", code: "IS" },
  { name: "E2 IELTS", icon: "/images/ecosystem/e2-ielts.svg", code: "E2" },
  { name: "Fastrack IELTS", icon: "/images/ecosystem/fastrack-ielts.svg", code: "FT" },
  { name: "IELTS Jacky", icon: "/images/ecosystem/ielts-jacky.svg", code: "IJ" },
  { name: "IELTS.org", icon: "/images/ecosystem/ielts-org.svg", code: "IO" },
];

export function EcosystemMarquee() {
  return (
    <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
      <p className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
        Ecosystem &amp; study references
      </p>

      <div className="group relative min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_5%,black_95%,transparent)]">
        <div className="ecosystem-marquee-track flex w-max items-center gap-5 py-1">
          {[0, 1].map((dupIdx) => (
            <div
              key={dupIdx}
              aria-hidden={dupIdx === 1}
              className="flex shrink-0 items-center gap-5 pr-5"
            >
              {ECOSYSTEM_PLATFORMS.map((item) => (
                <div
                  key={`${dupIdx}-${item.name}`}
                  className="inline-flex shrink-0 items-center gap-2 rounded-full border border-border/80 bg-surface px-2.5 py-1 shadow-2xs"
                >
                  <SafeImage
                    src={item.icon}
                    alt={dupIdx === 0 ? `${item.name} icon` : ""}
                    width={20}
                    height={20}
                    unoptimized
                    className="h-5 w-5 shrink-0 rounded-full object-contain"
                    fallbackClassName="h-5 w-5 rounded-full text-[8px]"
                    fallbackLabel={item.code}
                  />
                  <span className="whitespace-nowrap text-xs font-semibold text-ink">
                    {item.name}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
