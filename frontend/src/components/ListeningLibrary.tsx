"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Headphones,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  XCircle,
} from "lucide-react";
import {
  LISTENING_PARTS,
  LISTENING_TRACKS,
  type ListeningPartId,
} from "@/data/listeningTests";

export function ListeningLibrary() {
  const [activePart, setActivePart] = useState<ListeningPartId>("part1");
  const track =
    LISTENING_TRACKS.find((t) => t.part === activePart) ?? LISTENING_TRACKS[0];

  const [playing, setPlaying] = useState(false);
  const [currentLineIdx, setCurrentLineIdx] = useState<number>(-1);
  const [speed, setSpeed] = useState<number>(1);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [showTranscript, setShowTranscript] = useState(false);

  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [checked, setChecked] = useState(false);

  const cancelledRef = useRef(false);

  useEffect(() => {
    if (typeof window !== "undefined" && !("speechSynthesis" in window)) {
      setSpeechSupported(false);
    }
    return () => {
      cancelledRef.current = true;
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function stopAudio() {
    cancelledRef.current = true;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setPlaying(false);
    setCurrentLineIdx(-1);
  }

  function selectPart(part: ListeningPartId) {
    stopAudio();
    setActivePart(part);
    setAnswers({});
    setChecked(false);
    setShowTranscript(false);
  }

  function playFromLine(startIdx: number, rateOverride?: number) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setSpeechSupported(false);
      return;
    }
    const synth = window.speechSynthesis;
    synth.cancel();
    cancelledRef.current = false;
    setPlaying(true);

    const rate = rateOverride ?? speed;

    const speakNext = (idx: number) => {
      if (cancelledRef.current || idx >= track.script.length) {
        setPlaying(false);
        setCurrentLineIdx(-1);
        return;
      }
      setCurrentLineIdx(idx);
      const line = track.script[idx];
      const utter = new SpeechSynthesisUtterance(`${line.text}`);
      utter.rate = rate;
      utter.lang = "en-GB";
      utter.onend = () => {
        if (!cancelledRef.current) speakNext(idx + 1);
      };
      utter.onerror = () => {
        setPlaying(false);
        setCurrentLineIdx(-1);
      };
      synth.speak(utter);
    };

    speakNext(startIdx);
  }

  function handleTogglePlay() {
    if (playing) {
      stopAudio();
    } else {
      playFromLine(currentLineIdx >= 0 ? currentLineIdx : 0);
    }
  }

  function isQuestionCorrect(qNumber: number): boolean {
    const q = track.questions.find((item) => item.number === qNumber);
    if (!q) return false;
    const raw = (answers[qNumber] ?? "").trim().toLowerCase();
    if (!raw) return false;
    if (q.acceptedAnswers && q.acceptedAnswers.length > 0) {
      return q.acceptedAnswers.includes(raw);
    }
    return raw === q.answer.trim().toLowerCase();
  }

  const correctCount = checked
    ? track.questions.filter((q) => isQuestionCorrect(q.number)).length
    : 0;

  return (
    <section className="site-container pt-8 pb-12 sm:pt-10">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-forest">
            <Headphones className="h-4 w-4" />
            IELTS Listening Studio
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Listening Practice &amp; Audio Tasks
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
            Train across all 4 IELTS Listening parts with exam-style audio playback,
            adjustable speed, note completion, and instant answer checking.
          </p>
        </div>
      </div>

      {/* 4 Part Tabs */}
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {LISTENING_PARTS.map((part) => {
          const isActive = activePart === part.id;
          return (
            <button
              key={part.id}
              type="button"
              onClick={() => selectPart(part.id)}
              className={`rounded-2xl border p-4 text-left transition-all ${
                isActive
                  ? "border-forest bg-forest text-white shadow-sm"
                  : "border-border bg-surface text-ink hover:border-forest/40 hover:bg-cream"
              }`}
            >
              <p className="font-serif text-lg font-semibold">{part.label}</p>
              <p
                className={`mt-1 text-xs leading-relaxed sm:text-sm ${
                  isActive ? "text-white/90" : "text-muted"
                }`}
              >
                {part.summary}
              </p>
            </button>
          );
        })}
      </div>

      {/* Split Studio: Audio Player + Transcript (Left) | Questions (Right) */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left: Audio Player & Optional Transcript */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-3xl border border-border bg-surface p-6">
            <div className="flex items-center justify-between gap-2 border-b border-border pb-4">
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-forest">
                {track.accentNote}
              </span>
              <span className="text-xs font-semibold text-muted">
                {track.script.length} audio segments
              </span>
            </div>

            <h2 className="mt-4 font-serif text-2xl font-semibold text-ink">
              {track.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {track.context}
            </p>

            {!speechSupported && (
              <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
                Browser speech synthesis is unavailable here. Use the Transcript
                toggle below to read and practice.
              </p>
            )}

            {/* Player Controls */}
            <div className="mt-5 rounded-2xl border border-border bg-cream/60 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-forest px-5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-forest-dark"
                  >
                    {playing ? (
                      <>
                        <Pause className="h-4 w-4" />
                        Stop Audio
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4 fill-white" />
                        Play Audio
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => playFromLine(0)}
                    aria-label="Replay from start"
                    title="Replay from start"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface text-ink hover:bg-cream-dark"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                </div>

                {/* Speed Controls */}
                <div className="inline-flex items-center gap-1 rounded-full border border-border bg-surface p-1">
                  {[0.85, 1, 1.15].map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => {
                        setSpeed(rate);
                        if (playing) {
                          playFromLine(Math.max(0, currentLineIdx), rate);
                        }
                      }}
                      className={`rounded-full px-2.5 py-1 text-xs font-bold transition-colors ${
                        speed === rate
                          ? "bg-forest text-white"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      {rate}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between text-xs font-medium text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Volume2 className="h-4 w-4 text-forest" />
                  {playing && currentLineIdx >= 0
                    ? `Playing segment ${currentLineIdx + 1} of ${track.script.length} (${track.script[currentLineIdx]?.speaker})`
                    : "Ready to play exam audio"}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowTranscript((v) => !v)}
              className="mt-4 inline-flex h-10 items-center gap-2 rounded-full border border-border bg-cream/70 px-4 text-sm font-semibold text-ink transition-colors hover:bg-cream-dark hover:text-forest"
            >
              {showTranscript ? (
                <>
                  <EyeOff className="h-4 w-4" />
                  Hide Transcript
                </>
              ) : (
                <>
                  <Eye className="h-4 w-4" />
                  Show Transcript
                </>
              )}
            </button>

            {showTranscript && (
              <div className="mt-4 max-h-72 space-y-2.5 overflow-y-auto rounded-2xl border border-border bg-cream/40 p-4 text-sm">
                {track.script.map((line, idx) => (
                  <p
                    key={idx}
                    className={`rounded-xl px-3 py-2 leading-relaxed transition-colors ${
                      currentLineIdx === idx
                        ? "bg-amber-100/80 text-ink"
                        : "text-ink"
                    }`}
                  >
                    <strong className="mr-2 text-forest">{line.speaker}:</strong>
                    {line.text}
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Listening Questions */}
        <div className="lg:col-span-7 rounded-3xl border border-border bg-surface p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <h3 className="font-serif text-xl font-semibold text-ink">
                Questions 1–{track.questions.length}
              </h3>
              <p className="text-xs text-muted sm:text-sm">
                Listen carefully and complete each answer before checking.
              </p>
            </div>
            {checked && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3.5 py-1.5 text-sm font-bold text-forest">
                <CheckCircle2 className="h-4 w-4" />
                Score: {correctCount} / {track.questions.length}
              </span>
            )}
          </div>

          <div className="space-y-3.5">
            {track.questions.map((q) => {
              const val = answers[q.number] ?? "";
              const right = checked && isQuestionCorrect(q.number);
              const wrong = checked && !right;

              return (
                <div
                  key={q.number}
                  className={`rounded-2xl border p-4 space-y-2.5 ${
                    wrong
                      ? "border-rose-300 bg-rose-50/70"
                      : right
                        ? "border-emerald-300 bg-emerald-50/60"
                        : "border-border bg-cream/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-ink sm:text-base">
                      <span className="mr-2 text-forest">Q{q.number}.</span>
                      {q.prompt}
                    </p>
                    {checked && (
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          right
                            ? "bg-emerald-600 text-white"
                            : "bg-rose-600 text-white"
                        }`}
                      >
                        {right ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Correct
                          </>
                        ) : (
                          <>
                            <XCircle className="h-3.5 w-3.5" />
                            Wrong
                          </>
                        )}
                      </span>
                    )}
                  </div>

                  {q.wordLimit && (
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                      Write {q.wordLimit}
                    </p>
                  )}

                  {q.type === "mcq" && q.options ? (
                    <div className="flex flex-wrap gap-2">
                      {q.options.map((opt) => {
                        const selected = val === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={checked}
                            onClick={() =>
                              setAnswers((prev) => ({ ...prev, [q.number]: opt }))
                            }
                            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                              checked && opt === q.answer
                                ? "border-emerald-500 bg-emerald-500 text-white"
                                : selected
                                  ? "border-forest bg-forest text-white"
                                  : "border-border bg-surface text-ink hover:border-forest/40"
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <input
                      type="text"
                      disabled={checked}
                      value={val}
                      onChange={(e) =>
                        setAnswers((prev) => ({
                          ...prev,
                          [q.number]: e.target.value,
                        }))
                      }
                      placeholder="Type your answer..."
                      className="h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm font-medium text-ink focus:border-forest focus:outline-none disabled:bg-cream"
                    />
                  )}

                  {wrong && (
                    <p className="inline-flex rounded-lg bg-amber-100 px-3 py-1 text-xs font-bold text-amber-950">
                      Correct Answer: {q.answer}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {!checked ? (
              <button
                type="button"
                onClick={() => setChecked(true)}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-forest px-6 text-sm font-bold text-white shadow-xs transition-colors hover:bg-forest-dark"
              >
                <CheckCircle2 className="h-4 w-4" />
                Check Answers
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAnswers({});
                  setChecked(false);
                }}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-cream px-6 text-sm font-semibold text-ink hover:bg-cream-dark"
              >
                <RotateCcw className="h-4 w-4" />
                Try Again
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
