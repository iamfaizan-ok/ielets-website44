"use client";

import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  Lightbulb,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Square,
  Volume2,
} from "lucide-react";
import {
  SPEAKING_PARTS,
  SPEAKING_TOPICS,
  type SpeakingPartId,
} from "@/data/speakingTopics";

function formatClock(totalSeconds: number) {
  const m = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const s = String(totalSeconds % 60).padStart(2, "0");
  return `${m}:${s}`;
}

export function SpeakingLibrary() {
  const [activePart, setActivePart] = useState<SpeakingPartId>("part2");
  const partTopics = SPEAKING_TOPICS.filter((t) => t.part === activePart);
  const [selectedTopicId, setSelectedTopicId] = useState<string>("p2-skill-learned");
  const activeTopic =
    partTopics.find((t) => t.id === selectedTopicId) ?? partTopics[0];

  // Prep & Speaking countdown timers
  const [prepLeft, setPrepLeft] = useState<number>(activeTopic.prepSeconds);
  const [prepRunning, setPrepRunning] = useState(false);
  const [speakElapsed, setSpeakElapsed] = useState(0);

  // Microphone recording state
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [showTips, setShowTips] = useState(true);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  // Reset timers and clear active recording when switching topics/parts
  function selectPart(part: SpeakingPartId) {
    stopRecordingCleanup();
    setActivePart(part);
    const first = SPEAKING_TOPICS.find((t) => t.part === part);
    if (first) {
      setSelectedTopicId(first.id);
      setPrepLeft(first.prepSeconds);
    }
    setPrepRunning(false);
    setSpeakElapsed(0);
    setAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setMicError(null);
  }

  function selectTopic(topicId: string) {
    stopRecordingCleanup();
    setSelectedTopicId(topicId);
    const found = SPEAKING_TOPICS.find((t) => t.id === topicId);
    setPrepLeft(found?.prepSeconds ?? 0);
    setPrepRunning(false);
    setSpeakElapsed(0);
    setAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setMicError(null);
  }

  function stopRecordingCleanup() {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    setRecording(false);
    setPaused(false);
  }

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  // Prep countdown effect
  useEffect(() => {
    if (!prepRunning || prepLeft <= 0) {
      if (prepLeft <= 0 && prepRunning) setPrepRunning(false);
      return;
    }
    const id = window.setInterval(() => {
      setPrepLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [prepRunning, prepLeft]);

  // Speaking elapsed timer while recording
  useEffect(() => {
    if (!recording || paused) return;
    const id = window.setInterval(() => {
      setSpeakElapsed((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [recording, paused]);

  async function startRecording() {
    setMicError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setMicError("Microphone recording is not supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        const nextUrl = URL.createObjectURL(blob);
        setAudioUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return nextUrl;
        });
        stream.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;
      };

      setAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setSpeakElapsed(0);
      setPrepRunning(false);
      recorder.start();
      setRecording(true);
      setPaused(false);
    } catch {
      setMicError(
        "Microphone permission was denied. Please allow mic access in your browser settings and try again."
      );
    }
  }

  function togglePauseRecording() {
    const rec = mediaRecorderRef.current;
    if (!rec) return;
    if (rec.state === "recording") {
      rec.pause();
      setPaused(true);
    } else if (rec.state === "paused") {
      rec.resume();
      setPaused(false);
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
    setPaused(false);
  }

  return (
    <section className="site-container pt-8 pb-12 sm:pt-10">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-forest">
            <Mic className="h-4 w-4" />
            IELTS Speaking Studio
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Speaking Practice &amp; Cue Cards
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
            Practice authentic Part 1 interviews, Part 2 cue cards with a 1-minute prep
            timer, and Part 3 discussions—record your voice and review fluency criteria.
          </p>
        </div>
      </div>

      {/* Part Tabs */}
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {SPEAKING_PARTS.map((part) => {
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
              <div className="flex items-center justify-between gap-2">
                <span className="font-serif text-lg font-semibold">{part.label}</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    isActive ? "bg-white/20 text-white" : "bg-cream-dark text-muted"
                  }`}
                >
                  {part.duration}
                </span>
              </div>
              <p
                className={`mt-1.5 text-xs leading-relaxed sm:text-sm ${
                  isActive ? "text-white/90" : "text-muted"
                }`}
              >
                {part.summary}
              </p>
            </button>
          );
        })}
      </div>

      {/* Topic Pills */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {partTopics.map((topic) => {
          const selected = topic.id === activeTopic.id;
          return (
            <button
              key={topic.id}
              type="button"
              onClick={() => selectTopic(topic.id)}
              className={`h-10 rounded-full px-4 text-sm font-semibold transition-colors ${
                selected
                  ? "bg-forest text-white shadow-xs"
                  : "border border-border bg-surface text-ink hover:border-forest/40 hover:text-forest"
              }`}
            >
              {topic.title}
            </button>
          );
        })}
      </div>

      {/* Main Split Studio: Prompt Card (Left) & Recorder / Examiner Tips (Right) */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left: Cue Card / Prompt */}
        <div className="lg:col-span-7 rounded-3xl border border-border bg-surface p-6 sm:p-7 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
              <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-forest">
                {activeTopic.category}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted sm:text-sm">
                <Clock className="h-4 w-4 text-forest" />
                Target Speaking: {formatClock(activeTopic.speakSeconds)}
              </span>
            </div>

            <h2 className="mt-5 font-serif text-2xl font-semibold text-ink sm:text-3xl">
              {activeTopic.title}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-muted sm:text-base">
              {activeTopic.promptIntro}
            </p>

            <ul className="mt-5 space-y-3">
              {activeTopic.questions.map((q, idx) => (
                <li
                  key={q}
                  className="flex items-start gap-3 rounded-2xl border border-border bg-cream/55 px-4 py-3 text-sm font-medium text-ink sm:text-base"
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-forest/15 text-xs font-bold text-forest">
                    {idx + 1}
                  </span>
                  <span>{q}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Useful Vocabulary Chips */}
          <div className="mt-6 border-t border-border pt-5">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted">
              <BookOpen className="h-4 w-4 text-forest" />
              Band 7.5+ Useful Expressions
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {activeTopic.usefulPhrases.map((phrase) => (
                <span
                  key={phrase}
                  className="rounded-full border border-forest/20 bg-rose-50/70 px-3.5 py-1 text-xs font-semibold text-forest sm:text-sm"
                >
                  {phrase}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Prep Timer + Voice Recorder + Examiner Tips */}
        <div className="lg:col-span-5 space-y-5">
          {/* Part 2 Prep Timer (when applicable) */}
          {activeTopic.prepSeconds > 0 && (
            <div className="rounded-3xl border border-amber-200 bg-amber-50/60 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-amber-900">
                    1-Minute Preparation Timer
                  </p>
                  <p className="mt-1 font-serif text-3xl font-bold tabular-nums text-ink">
                    {formatClock(prepLeft)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPrepRunning((p) => !p)}
                    disabled={prepLeft <= 0 || recording}
                    className="inline-flex h-10 items-center gap-1.5 rounded-full bg-amber px-4 text-sm font-bold text-white transition-colors hover:bg-amber-hover disabled:opacity-50"
                  >
                    {prepRunning ? (
                      <>
                        <Pause className="h-4 w-4" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4 fill-white" />
                        Start Prep
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPrepRunning(false);
                      setPrepLeft(activeTopic.prepSeconds);
                    }}
                    aria-label="Reset prep timer"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-ink hover:bg-cream-dark"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Voice Recorder Card */}
          <div className="rounded-3xl border border-border bg-surface p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-forest">
                  Voice Practice Recorder
                </p>
                <p className="mt-1 font-serif text-3xl font-bold tabular-nums text-ink">
                  {formatClock(speakElapsed)}
                </p>
              </div>
              {recording && (
                <span className="inline-flex items-center gap-2 rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-forest">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-forest" />
                  {paused ? "Paused" : "Recording"}
                </span>
              )}
            </div>

            {micError && (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 sm:text-sm"
              >
                {micError}
              </p>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              {!recording ? (
                <button
                  type="button"
                  onClick={() => void startRecording()}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-forest px-5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-forest-dark"
                >
                  <Mic className="h-4 w-4" />
                  {audioUrl ? "Record Again" : "Start Speaking"}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={togglePauseRecording}
                    className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-cream px-5 text-sm font-semibold text-ink hover:bg-cream-dark"
                  >
                    {paused ? (
                      <>
                        <Play className="h-4 w-4" />
                        Resume
                      </>
                    ) : (
                      <>
                        <Pause className="h-4 w-4" />
                        Pause
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-forest px-5 text-sm font-bold text-white hover:bg-forest-dark"
                  >
                    <Square className="h-4 w-4 fill-white" />
                    Stop &amp; Review
                  </button>
                </>
              )}
            </div>

            {audioUrl && (
              <div className="mt-5 space-y-3 rounded-2xl border border-border bg-cream/60 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-forest">
                    <Volume2 className="h-4 w-4" />
                    Your Recording Playback
                  </span>
                  <a
                    href={audioUrl}
                    download={`${activeTopic.id}.webm`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-forest hover:underline"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </a>
                </div>
                <audio controls src={audioUrl} className="w-full" />
              </div>
            )}
          </div>

          {/* Examiner Tips Card */}
          <div className="rounded-3xl border border-border bg-surface p-5 sm:p-6">
            <button
              type="button"
              onClick={() => setShowTips((v) => !v)}
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              <span className="inline-flex items-center gap-2 font-serif text-lg font-semibold text-ink">
                <Lightbulb className="h-5 w-5 text-amber-600" />
                Examiner Band Tips
              </span>
              <span className="text-xs font-semibold text-forest">
                {showTips ? "Hide" : "Show"}
              </span>
            </button>
            {showTips && (
              <ul className="mt-4 space-y-2.5">
                {activeTopic.bandTips.map((tip) => (
                  <li
                    key={tip}
                    className="flex items-start gap-2.5 text-sm leading-relaxed text-muted"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-forest" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
