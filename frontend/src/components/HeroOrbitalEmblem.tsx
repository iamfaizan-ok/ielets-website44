"use client";

import { SafeImage } from "./SafeImage";

const CX = 300;
const CY = 300;
const R_OUTER = 254;

const RING_SEGMENTS = Array.from({ length: 8 }, (_, idx) => {
  const startDeg = -90 + idx * 45;
  const endDeg = startDeg + 45;
  const midDeg = startDeg + 22.5;
  return {
    idx,
    isNavy: idx % 2 === 0,
    startDeg,
    endDeg,
    midDeg,
  };
});

function polarToCartesian(cx: number, cy: number, r: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startDeg: number, endDeg: number) {
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, endDeg);
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 0 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

const OUTER_ICON_POSITIONS = {
  graduationCap: polarToCartesian(CX, CY, R_OUTER, -138), // Top-Left (~10-11 o'clock)
  globe: polarToCartesian(CX, CY, R_OUTER, -42),          // Top-Right (~1-2 o'clock)
  book: polarToCartesian(CX, CY, R_OUTER, 0),             // Right (3 o'clock)
  chat: polarToCartesian(CX, CY, R_OUTER, 44),            // Bottom-Right (~4-5 o'clock)
  certificate: polarToCartesian(CX, CY, R_OUTER, 136),    // Bottom-Left (~7-8 o'clock)
  diploma: polarToCartesian(CX, CY, R_OUTER, 180),        // Left (9 o'clock)
};

export function HeroOrbitalEmblem() {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[360px] sm:max-w-[410px] lg:max-w-[460px] xl:max-w-[490px] select-none">
      <svg
        viewBox="0 0 600 600"
        preserveAspectRatio="xMidYMid meet"
        fill="none"
        className="h-full w-full overflow-visible"
        role="img"
        aria-label="Prime IELTS College orbital exam emblem covering IELTS, TOEFL, PTE, Oxford ELLT, LanguageCert, Cambridge English, and Duolingo English Test"
      >
        <defs>
          <radialGradient id="orbitNodeGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#EF4444" stopOpacity="0.55" />
            <stop offset="60%" stopColor="#EF4444" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#EF4444" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="ringBeadGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFBEB" stopOpacity="1" />
            <stop offset="50%" stopColor="#FDE68A" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#D4AF37" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Concentric Outer Orbital Arcs, Glowing Nodes & Upright Icons (exact R_OUTER = 254) */}
        <g className="hero-orbit-spin">
          {/* Top arc: dashed navy (left) -> dashed crimson (right) */}
          <path
            d={describeArc(CX, CY, R_OUTER, -124, -98)}
            stroke="#0E2B5C"
            strokeWidth="1.6"
            strokeDasharray="4 5"
            strokeLinecap="round"
            opacity="0.75"
          />
          <path
            d={describeArc(CX, CY, R_OUTER, -98, -56)}
            stroke="#991623"
            strokeWidth="1.6"
            strokeDasharray="4 5"
            strokeLinecap="round"
            opacity="0.75"
          />

          {/* Top-right to right arc: dashed crimson */}
          <path
            d={describeArc(CX, CY, R_OUTER, -28, -14)}
            stroke="#991623"
            strokeWidth="1.6"
            strokeDasharray="4 5"
            strokeLinecap="round"
            opacity="0.7"
          />

          {/* Right to bottom-right arc: solid navy */}
          <path
            d={describeArc(CX, CY, R_OUTER, 14, 30)}
            stroke="#0E2B5C"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.75"
          />

          {/* Bottom arc: dashed crimson (right) + solid navy (left) */}
          <path
            d={describeArc(CX, CY, R_OUTER, 60, 74)}
            stroke="#991623"
            strokeWidth="1.6"
            strokeDasharray="4 5"
            strokeLinecap="round"
            opacity="0.75"
          />
          <path
            d={describeArc(CX, CY, R_OUTER, 74, 120)}
            stroke="#0E2B5C"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.75"
          />

          {/* Bottom-left to left arc: dashed navy */}
          <path
            d={describeArc(CX, CY, R_OUTER, 148, 166)}
            stroke="#0E2B5C"
            strokeWidth="1.6"
            strokeDasharray="4 5"
            strokeLinecap="round"
            opacity="0.7"
          />

          {/* Left to top-left arc: solid crimson */}
          <path
            d={describeArc(CX, CY, R_OUTER, -166, -150)}
            stroke="#991623"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.75"
          />

          {/* Glowing ring nodes directly on R_OUTER */}
          {[
            { deg: -72, halo: 16 },
            { deg: 74, halo: 18 },
            { deg: -158, halo: 17 },
          ].map((node, i) => {
            const pt = polarToCartesian(CX, CY, R_OUTER, node.deg);
            return (
              <g key={`glow-${i}`}>
                <circle cx={pt.x} cy={pt.y} r={node.halo} fill="url(#orbitNodeGlow)" />
                <circle cx={pt.x} cy={pt.y} r="5.5" fill="#F87171" />
                <circle cx={pt.x} cy={pt.y} r="2.5" fill="#FFFFFF" />
              </g>
            );
          })}

          {/* Accent dots directly on R_OUTER */}
          {[
            { deg: -98, color: "#0E2B5C" },
            { deg: -56, color: "#991623" },
            { deg: -14, color: "#991623" },
            { deg: 30, color: "#991623" },
            { deg: 120, color: "#0E2B5C" },
            { deg: -150, color: "#991623" },
          ].map((dot, i) => {
            const pt = polarToCartesian(CX, CY, R_OUTER, dot.deg);
            return <circle key={`dot-${i}`} cx={pt.x} cy={pt.y} r="3.5" fill={dot.color} />;
          })}

          {/* 6 Upright Outer Icons locked to exact clock-face coordinates on R_OUTER */}
          {/* 1. Graduation Cap (Top-Left, ~10-11 o'clock) */}
          <g
            transform={`translate(${OUTER_ICON_POSITIONS.graduationCap.x.toFixed(1)}, ${OUTER_ICON_POSITIONS.graduationCap.y.toFixed(1)})`}
          >
            <g className="hero-orbit-counter">
              <path d="M-18 -2 L0 -11 L18 -2 L0 7 Z" stroke="#991623" strokeWidth="1.8" fill="#FFFFFF" strokeLinejoin="round" />
              <path d="M-11 2 V10 C-11 13 11 13 11 10 V2" stroke="#0E2B5C" strokeWidth="1.7" fill="none" />
              <path d="M15 -1 V10" stroke="#991623" strokeWidth="1.7" strokeLinecap="round" />
              <circle cx="15" cy="11.5" r="2" fill="#991623" />
            </g>
          </g>

          {/* 2. Globe / Earth (Top-Right, ~1-2 o'clock) */}
          <g
            transform={`translate(${OUTER_ICON_POSITIONS.globe.x.toFixed(1)}, ${OUTER_ICON_POSITIONS.globe.y.toFixed(1)})`}
          >
            <g className="hero-orbit-counter">
              <circle cx="0" cy="0" r="15" stroke="#0E2B5C" strokeWidth="1.8" fill="#FFFFFF" />
              <ellipse cx="0" cy="0" rx="7.5" ry="15" stroke="#991623" strokeWidth="1.5" fill="none" />
              <line x1="-15" y1="0" x2="15" y2="0" stroke="#0E2B5C" strokeWidth="1.5" />
              <path d="M-12.5 -7.5 H12.5 M-12.5 7.5 H12.5" stroke="#991623" strokeWidth="1.3" />
            </g>
          </g>

          {/* 3. Open Book (Right, 3 o'clock) */}
          <g
            transform={`translate(${OUTER_ICON_POSITIONS.book.x.toFixed(1)}, ${OUTER_ICON_POSITIONS.book.y.toFixed(1)})`}
          >
            <g className="hero-orbit-counter">
              <path d="M0 -8 C-7 -12 -15 -11 -18 -8 V10 C-13 7 -6 8 0 12 C6 8 13 7 18 10 V-8 C15 -11 7 -12 0 -8 Z" stroke="#0E2B5C" strokeWidth="1.8" fill="#FFFFFF" strokeLinejoin="round" />
              <line x1="0" y1="-8" x2="0" y2="12" stroke="#991623" strokeWidth="1.7" />
              <path d="M-13 -3 H-5 M-13 2 H-5 M5 -3 H13 M5 2 H13" stroke="#991623" strokeWidth="1.3" strokeLinecap="round" />
            </g>
          </g>

          {/* 4. Speech / Chat Bubbles (Bottom-Right, ~4-5 o'clock) */}
          <g
            transform={`translate(${OUTER_ICON_POSITIONS.chat.x.toFixed(1)}, ${OUTER_ICON_POSITIONS.chat.y.toFixed(1)})`}
          >
            <g className="hero-orbit-counter">
              <path d="M-16 -10 H4 C7 -10 9 -8 9 -5 V4 C9 7 7 9 4 9 H-6 L-13 14 V9 H-16 C-18 9 -20 7 -20 4 V-5 C-20 -8 -18 -10 -16 -10 Z" stroke="#0E2B5C" strokeWidth="1.7" fill="#FFFFFF" strokeLinejoin="round" />
              <path d="M-3 -3 H14 C17 -3 19 -1 19 2 V9 C19 12 17 14 14 14 H11 V18 L5 14 H-3 C-6 14 -8 12 -8 9 V2 C-8 -1 -6 -3 -3 -3 Z" stroke="#991623" strokeWidth="1.7" fill="#FFFFFF" strokeLinejoin="round" />
              <line x1="-13" y1="-2" x2="2" y2="-2" stroke="#991623" strokeWidth="1.4" strokeLinecap="round" />
              <line x1="-13" y1="3" x2="-3" y2="3" stroke="#0E2B5C" strokeWidth="1.4" strokeLinecap="round" />
            </g>
          </g>

          {/* 5. Certificate / Document with ribbon seal (Bottom-Left, ~7-8 o'clock) */}
          <g
            transform={`translate(${OUTER_ICON_POSITIONS.certificate.x.toFixed(1)}, ${OUTER_ICON_POSITIONS.certificate.y.toFixed(1)})`}
          >
            <g className="hero-orbit-counter">
              <rect x="-13" y="-15" width="24" height="28" rx="3" stroke="#0E2B5C" strokeWidth="1.8" fill="#FFFFFF" />
              <line x1="-8" y1="-8" x2="6" y2="-8" stroke="#991623" strokeWidth="1.5" strokeLinecap="round" />
              <line x1="-8" y1="-2" x2="6" y2="-2" stroke="#0E2B5C" strokeWidth="1.4" strokeLinecap="round" />
              <line x1="-8" y1="4" x2="0" y2="4" stroke="#0E2B5C" strokeWidth="1.4" strokeLinecap="round" />
              <circle cx="8" cy="9" r="4.5" fill="#991623" stroke="#FFFFFF" strokeWidth="1.2" />
              <path d="M6 13 V19 L8 17 L10 19 V13" stroke="#991623" strokeWidth="1.4" fill="none" />
            </g>
          </g>

          {/* 6. Rolled Diploma / Scroll (Left, 9 o'clock) */}
          <g
            transform={`translate(${OUTER_ICON_POSITIONS.diploma.x.toFixed(1)}, ${OUTER_ICON_POSITIONS.diploma.y.toFixed(1)})`}
          >
            <g className="hero-orbit-counter">
              <g transform="rotate(-32)">
                <rect x="-18" y="-6" width="36" height="12" rx="6" stroke="#0E2B5C" strokeWidth="1.8" fill="#FFFFFF" />
                <rect x="-4" y="-6.5" width="8" height="13" rx="1.5" fill="#991623" />
                <path d="M-2 6 L-6 14 L0 11 L6 14 L2 6" stroke="#991623" strokeWidth="1.5" fill="none" strokeLinejoin="round" />
              </g>
            </g>
          </g>
        </g>

        {/* Static Center Emblem */}
        <g>
          {/* Outer white ring bezel */}
          <circle cx="300" cy="300" r="207" fill="none" stroke="rgba(15,23,42,0.06)" strokeWidth="6" />
          <circle cx="300" cy="300" r="204" fill="#FFFFFF" />
          <circle cx="300" cy="300" r="196" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />

          {/* 8 Alternating Crimson & Navy Segments */}
          {RING_SEGMENTS.map((seg) => (
            <path
              key={seg.idx}
              d={describeArc(300, 300, 181, seg.startDeg + 1.2, seg.endDeg - 1.2)}
              stroke={seg.isNavy ? "#0E2B5C" : "#B91C2C"}
              strokeWidth="17"
              strokeLinecap="butt"
            />
          ))}

          {/* Gold dividers & midpoint glow beads */}
          {RING_SEGMENTS.map((seg) => {
            const innerDiv = polarToCartesian(300, 300, 171, seg.startDeg);
            const outerDiv = polarToCartesian(300, 300, 191, seg.startDeg);
            const bead = polarToCartesian(300, 300, 181, seg.midDeg);
            return (
              <g key={`div-${seg.idx}`}>
                <line
                  x1={innerDiv.x}
                  y1={innerDiv.y}
                  x2={outerDiv.x}
                  y2={outerDiv.y}
                  stroke="#EAB308"
                  strokeWidth="2.5"
                />
                <circle cx={bead.x} cy={bead.y} r="7" fill="url(#ringBeadGlow)" />
                <circle cx={bead.x} cy={bead.y} r="2.2" fill="#FEF9C3" />
              </g>
            );
          })}

          {/* Inner crisp white dial */}
          <circle cx="300" cy="300" r="171" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />

          {/* Static Exam Labels */}
          <text x="300" y="172" textAnchor="middle" fill="#0F172A" fontSize="19" fontWeight="700" fontFamily="var(--font-sans)">
            TOEFL
          </text>
          <text x="398" y="216" textAnchor="middle" fill="#0F172A" fontSize="18" fontWeight="700" fontFamily="var(--font-sans)">
            PTE
          </text>
          <text x="418" y="302" textAnchor="middle" fill="#0F172A" fontSize="13.5" fontWeight="700" fontFamily="var(--font-sans)">
            Oxford ELLT
          </text>
          <text x="378" y="378" textAnchor="middle" fill="#0F172A" fontSize="13" fontWeight="700" fontFamily="var(--font-sans)">
            LanguageCert
          </text>
          <text x="300" y="420" textAnchor="middle" fill="#0F172A" fontSize="13.5" fontWeight="700" fontFamily="var(--font-sans)">
            <tspan x="300" dy="0">Cambridge</tspan>
            <tspan x="300" dy="16">English</tspan>
          </text>
          <text x="218" y="372" textAnchor="middle" fill="#0F172A" fontSize="13" fontWeight="700" fontFamily="var(--font-sans)">
            <tspan x="218" dy="0">Duolingo</tspan>
            <tspan x="218" dy="15">English Test</tspan>
          </text>
          <text x="200" y="216" textAnchor="middle" fill="#0F172A" fontSize="18.5" fontWeight="700" fontFamily="var(--font-sans)">
            IELTS
          </text>
        </g>
      </svg>

      {/* Locally bundled center shield logo with priority & fallback */}
      <div className="pointer-events-none absolute left-1/2 top-[48.7%] flex h-[23.3%] w-[23.3%] -translate-x-1/2 -translate-y-1/2 items-center justify-center">
        <SafeImage
          src="/images/logo.png"
          alt="Prime IELTS College official shield emblem"
          width={140}
          height={140}
          priority
          className="h-full w-full object-contain"
          fallbackClassName="h-full w-full"
        />
      </div>
    </div>
  );
}
