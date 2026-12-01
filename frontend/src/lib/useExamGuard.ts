"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/apiClient";

export type ExamSecurityEventType =
  | "tab_switch"
  | "window_blur"
  | "fullscreen_exit"
  | "copy_attempt";

export function useExamGuard({
  testSlug,
  module,
  active,
}: {
  testSlug: string;
  module: "reading" | "writing";
  active: boolean;
}) {
  const [warnings, setWarnings] = useState(0);
  const [maxWarnings, setMaxWarnings] = useState(5);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const isFullscreenRef = useRef(false);
  const [lastWarning, setLastWarning] = useState("");

  const reportEvent = useCallback(
    (eventType: ExamSecurityEventType, message: string) => {
      if (!active || !testSlug) return;
      setLastWarning(message);
      apiFetch<{ warning_count: number; max_warnings: number }>(
        "/tests/security-event/",
        {
          method: "POST",
          body: JSON.stringify({
            test_slug: testSlug,
            module,
            event_type: eventType,
          }),
        }
      )
        .then((res) => {
          setWarnings(res.warning_count);
          setMaxWarnings(res.max_warnings);
        })
        .catch(() => {
          setWarnings((prev) => prev + 1);
        });
    },
    [active, module, testSlug]
  );

  useEffect(() => {
    if (!active) return;

    const onVisibilityChange = () => {
      if (document.hidden) {
        reportEvent("tab_switch", "Tab switch detected. Stay on the exam tab.");
      }
    };
    const onFullscreenChange = () => {
      const fs = Boolean(document.fullscreenElement);
      const wasFs = isFullscreenRef.current;
      isFullscreenRef.current = fs;
      setIsFullscreen(fs);
      if (wasFs && !fs) {
        reportEvent("fullscreen_exit", "Fullscreen mode exited during active test.");
      }
    };
    const onCopyOrCut = (e: ClipboardEvent) => {
      e.preventDefault();
      reportEvent("copy_attempt", "Copy/cut is disabled during active exam.");
    };
    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("copy", onCopyOrCut);
    document.addEventListener("cut", onCopyOrCut);
    document.addEventListener("contextmenu", onContextMenu);

    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("copy", onCopyOrCut);
      document.removeEventListener("cut", onCopyOrCut);
      document.removeEventListener("contextmenu", onContextMenu);
    };
  }, [active, reportEvent]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen permission errors
    }
  }, []);

  return { warnings, maxWarnings, isFullscreen, lastWarning, toggleFullscreen };
}
