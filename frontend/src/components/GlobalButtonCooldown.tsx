"use client";

import { useEffect } from "react";

interface ClickState {
  count: number;
  lastClick: number;
  tier: 0 | 1 | 2;
  active: boolean;
  resetTimer?: number;
}

const BURST_WINDOW_MS = 1800;
const TIER1_CLICKS = 5;
const TIER1_DURATION_MS = 10_000;
const TIER2_CLICKS = 8;
const TIER2_DURATION_MS = 30_000;

function startCooldownOverlay(
  btn: HTMLButtonElement,
  durationMs: number,
  onComplete: () => void,
) {
  const computedPos = window.getComputedStyle(btn).position;
  const prevInlinePos = btn.style.position;
  const prevDisabled = btn.disabled;

  if (computedPos === "static") {
    btn.style.position = "relative";
  }
  btn.disabled = true;
  btn.dataset.cooldownActive = "true";

  const overlay = document.createElement("span");
  overlay.setAttribute("aria-live", "polite");
  overlay.style.cssText =
    "position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;" +
    "border-radius:inherit;background:rgba(255,255,255,0.92);backdrop-filter:blur(2px);" +
    "pointer-events:none;color:#991623;font-weight:700;font-size:12px;";

  const radius = 10;
  const circumference = 2 * Math.PI * radius;
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("width", "26");
  svg.setAttribute("height", "26");
  svg.setAttribute("viewBox", "0 0 26 26");
  svg.style.cssText = "transform:rotate(-90deg);flex-shrink:0;";

  const track = document.createElementNS(svgNS, "circle");
  track.setAttribute("cx", "13");
  track.setAttribute("cy", "13");
  track.setAttribute("r", String(radius));
  track.setAttribute("fill", "none");
  track.setAttribute("stroke", "#fecdd3");
  track.setAttribute("stroke-width", "2.5");

  const ring = document.createElementNS(svgNS, "circle");
  ring.setAttribute("cx", "13");
  ring.setAttribute("cy", "13");
  ring.setAttribute("r", String(radius));
  ring.setAttribute("fill", "none");
  ring.setAttribute("stroke", "#c41e2e");
  ring.setAttribute("stroke-width", "2.5");
  ring.setAttribute("stroke-linecap", "round");
  ring.setAttribute("stroke-dasharray", String(circumference));
  ring.setAttribute("stroke-dashoffset", "0");

  svg.appendChild(track);
  svg.appendChild(ring);

  const label = document.createElement("span");
  label.style.cssText = "margin-left:5px;font-variant-numeric:tabular-nums;";
  label.textContent = `${Math.ceil(durationMs / 1000)}s`;

  overlay.appendChild(svg);
  overlay.appendChild(label);
  btn.appendChild(overlay);

  const start = performance.now();
  let rafId = 0;

  const tick = (now: number) => {
    const elapsed = now - start;
    const remaining = Math.max(0, durationMs - elapsed);
    const progress = Math.min(1, elapsed / durationMs);
    ring.setAttribute("stroke-dashoffset", String(circumference * progress));
    label.textContent = `${Math.max(1, Math.ceil(remaining / 1000))}s`;

    if (remaining > 0 && btn.isConnected) {
      rafId = window.requestAnimationFrame(tick);
    } else {
      if (rafId) window.cancelAnimationFrame(rafId);
      overlay.remove();
      delete btn.dataset.cooldownActive;
      btn.disabled = prevDisabled;
      btn.style.position = prevInlinePos;
      onComplete();
    }
  };

  rafId = window.requestAnimationFrame(tick);
}

export function GlobalButtonCooldown() {
  useEffect(() => {
    const states = new WeakMap<HTMLButtonElement, ClickState>();

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest("button");
      if (!btn) return;
      if (btn.disabled || btn.dataset.cooldownActive === "true") {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (btn.dataset.cooldownExempt === "true") return;
      if (btn.closest("nav, aside, [role='menu']")) return;

      const now = Date.now();
      const state: ClickState = states.get(btn) ?? {
        count: 0,
        lastClick: 0,
        tier: 0,
        active: false,
      };
      if (state.resetTimer) {
        window.clearTimeout(state.resetTimer);
      }

      if (now - state.lastClick <= BURST_WINDOW_MS) {
        state.count += 1;
      } else {
        state.count = 1;
        state.tier = 0;
      }
      state.lastClick = now;

      const scheduleReset = () => {
        state.resetTimer = window.setTimeout(() => {
          const cur = states.get(btn);
          if (cur && !cur.active) {
            cur.count = 0;
            cur.tier = 0;
          }
        }, BURST_WINDOW_MS + 400);
      };

      if (state.count >= TIER2_CLICKS) {
        e.preventDefault();
        e.stopPropagation();
        state.tier = 2;
        state.active = true;
        states.set(btn, state);
        startCooldownOverlay(btn, TIER2_DURATION_MS, () => {
          state.active = false;
          state.count = 0;
          state.tier = 0;
        });
        return;
      }

      if (state.count >= TIER1_CLICKS && state.tier === 0) {
        e.preventDefault();
        e.stopPropagation();
        state.tier = 1;
        state.active = true;
        states.set(btn, state);
        startCooldownOverlay(btn, TIER1_DURATION_MS, () => {
          state.active = false;
          state.lastClick = Date.now();
          scheduleReset();
        });
        return;
      }

      states.set(btn, state);
      scheduleReset();
    };

    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, []);

  return null;
}
