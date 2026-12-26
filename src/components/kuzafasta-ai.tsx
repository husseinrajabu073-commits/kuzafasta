"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Bot,
  ExternalLink,
  ImagePlus,
  Loader2,
  Mic,
  Send,
  Square,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import { useLanguage } from "@/components/language-provider";
import { cn } from "@/lib/format";

type Msg = {
  role: "user" | "assistant";
  text: string;
  imagePreview?: string;
  voiceLabel?: string;
  replyImageUrl?: string;
};

type PendingMedia =
  | { kind: "image"; mimeType: string; data: string; previewUrl: string }
  | { kind: "audio"; mimeType: string; data: string; previewUrl: string; seconds: number };

async function compressImageToBase64(file: File): Promise<{ mimeType: string; data: string }> {
  const readAsDataUrl = (blob: Blob) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ""));
      reader.onerror = () => reject(new Error("Read failed"));
      reader.readAsDataURL(blob);
    });

  if (file.size <= 350_000 && (file.type === "image/jpeg" || file.type === "image/png" || file.type === "image/webp")) {
    const dataUrl = await readAsDataUrl(file);
    const [, b64 = ""] = dataUrl.split(",");
    return { mimeType: file.type, data: b64 };
  }

  try {
    const imgUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Decode failed"));
      el.src = imgUrl;
    });
    URL.revokeObjectURL(imgUrl);

    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No canvas");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const jpegDataUrl = canvas.toDataURL("image/jpeg", 0.82);
    const [, b64 = ""] = jpegDataUrl.split(",");
    if (b64) return { mimeType: "image/jpeg", data: b64 };
  } catch {
    // Fallback to raw image
  }

  const fallbackUrl = await readAsDataUrl(file);
  const [, b64 = ""] = fallbackUrl.split(",");
  return { mimeType: file.type || "image/jpeg", data: b64 };
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const str = String(reader.result ?? "");
      resolve(str.split(",")[1] ?? "");
    };
    reader.onerror = () => reject(new Error("Audio read failed"));
    reader.readAsDataURL(blob);
  });
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function KuzafastaAI() {
  const router = useRouter();
  const { lang, t } = useLanguage();
  const isEn = lang === "en";

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [extraMessages, setExtraMessages] = useState<Msg[]>([]);
  const [media, setMedia] = useState<PendingMedia | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);

  const endRef = useRef<HTMLDivElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordSecRef = useRef(0);

  const messages: Msg[] = [{ role: "assistant", text: t.ai.greeting }, ...extraMessages];

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener("kuzafasta:open-ai", onOpen);
    return () => window.removeEventListener("kuzafasta:open-ai", onOpen);
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [extraMessages.length, loading, open, media]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  function clearMedia() {
    if (media?.previewUrl) URL.revokeObjectURL(media.previewUrl);
    setMedia(null);
    setMediaError(null);
  }

  async function onPickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setMediaError(null);

    if (!file.type.startsWith("image/")) {
      setMediaError(isEn ? "Please select a valid image file." : "Chagua faili la picha halali.");
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setMediaError(isEn ? "Image is too large (max 6MB)." : "Picha ni kubwa mno (ukomo 6MB).");
      return;
    }

    try {
      const { mimeType, data } = await compressImageToBase64(file);
      const previewUrl = URL.createObjectURL(file);
      if (media?.previewUrl) URL.revokeObjectURL(media.previewUrl);
      setMedia({ kind: "image", mimeType, data, previewUrl });
    } catch {
      setMediaError(isEn ? "Could not read image." : "Imeshindikana kusoma picha.");
    }
  }

  async function startRecording() {
    setMediaError(null);
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setMediaError(
        isEn
          ? "Voice recording is not supported on this browser."
          : "Kurekodi sauti hakutumiki kwenye kivinjari hiki.",
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredTypes = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
      const chosenType = preferredTypes.find((tp) => MediaRecorder.isTypeSupported(tp));
      const recorder = chosenType ? new MediaRecorder(stream, { mimeType: chosenType }) : new MediaRecorder(stream);

      chunksRef.current = [];
      recorderRef.current = recorder;
      recordSecRef.current = 0;
      setRecordSec(0);
      setRecording(true);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        setRecording(false);
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stream.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;

        const mime = (recorder.mimeType || chosenType || "audio/webm").split(";")[0];
        const blob = new Blob(chunksRef.current, { type: mime });
        chunksRef.current = [];

        if (blob.size < 200) return;
        try {
          const data = await blobToBase64(blob);
          const previewUrl = URL.createObjectURL(blob);
          setMedia({
            kind: "audio",
            mimeType: mime,
            data,
            previewUrl,
            seconds: Math.max(1, recordSecRef.current),
          });
        } catch {
          setMediaError(isEn ? "Failed to process voice note." : "Imeshindikana kuhifadhi voice note.");
        }
      };

      recorder.start(250);
      timerRef.current = setInterval(() => {
        recordSecRef.current += 1;
        setRecordSec(recordSecRef.current);
        if (recordSecRef.current >= 60) {
          recorder.stop();
        }
      }, 1000);
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setMediaError(
          isEn
            ? "No microphone was found on this device."
            : "Hakuna maikrofoni iliyopatikana kwenye kifaa hiki.",
        );
      } else if (name === "NotReadableError" || name === "TrackStartError") {
        setMediaError(
          isEn
            ? "Microphone is busy in another app. Close other apps using the mic and try again."
            : "Maikrofoni inatumika na programu nyingine. Funga programu hiyo kisha jaribu tena.",
        );
      } else {
        setMediaError(
          isEn
            ? "Allow microphone access in your browser to record voice notes."
            : "Ruhusu maikrofoni kwenye kivinjari chako ili urekodi voice note.",
        );
      }
    }
  }

  function stopRecording() {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }

  function speakText(text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text.replace(/[*_`#]/g, ""));
    utter.lang = isEn ? "en-US" : "sw-TZ";
    window.speechSynthesis.speak(utter);
  }

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if ((!trimmed && !media) || loading || recording) return;

    const currentMedia = media;
    const userDisplayText =
      trimmed ||
      (currentMedia?.kind === "image"
        ? isEn
          ? "Sent an image"
          : "Nimetuma picha"
        : isEn
          ? `Voice note (${formatTimer(currentMedia?.seconds ?? 1)})`
          : `Voice note (${formatTimer(currentMedia?.seconds ?? 1)})`);

    const userMsg: Msg = {
      role: "user",
      text: userDisplayText,
      imagePreview: currentMedia?.kind === "image" ? currentMedia.previewUrl : undefined,
      voiceLabel:
        currentMedia?.kind === "audio" ? `Voice Note (${formatTimer(currentMedia.seconds)})` : undefined,
    };

    const nextExtra: Msg[] = [...extraMessages, userMsg];
    setExtraMessages(nextExtra);
    setInput("");
    setMedia(null);
    setMediaError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "assistant", text: t.ai.greeting }, ...nextExtra].map((m) => ({
            role: m.role,
            text: m.text,
          })),
          attachment: currentMedia
            ? {
                kind: currentMedia.kind,
                mimeType: currentMedia.mimeType,
                data: currentMedia.data,
              }
            : undefined,
        }),
      });
      const json = (await res.json()) as {
        reply?: string;
        imageUrl?: string | null;
        error?: string;
      };
      setExtraMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: json.reply || json.error || t.ai.retryError,
          replyImageUrl: json.imageUrl ?? undefined,
        },
      ]);
      router.refresh();
    } catch {
      setExtraMessages((prev) => [
        ...prev,
        { role: "assistant", text: t.ai.networkError },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Fungua Kuzafasta AI"
          className="fixed bottom-5 right-5 z-50 grid h-14 w-14 place-items-center rounded-full bg-[#00e676] text-slate-950 shadow-[0_8px_28px_rgba(0,230,118,0.55),-4px_-4px_12px_#ffffff] transition hover:scale-105 active:scale-95"
        >
          <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
            <path
              d="M9.5 8.5c-3.3 0-6 2.3-6 5.2 0 1.3.5 2.5 1.5 3.4L4.2 20l3-1c.7.2 1.5.4 2.3.4 3.3 0 6-2.3 6-5.2s-2.7-5.7-6-5.7Z"
              className="fill-slate-950"
            />
            <path
              d="M14.5 4.2c3.5 0 6.3 2.5 6.3 5.5 0 1.4-.6 2.7-1.6 3.7l.7 2.8-3-1c-.8.3-1.6.4-2.4.4-3.5 0-6.3-2.5-6.3-5.5s2.8-5.9 6.3-5.9Z"
              className="fill-slate-950 stroke-[#00e676]"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
          <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#00e676] opacity-75" />
            <span className="relative inline-flex h-4 w-4 rounded-full border-2 border-slate-950 bg-[#00e676]" />
          </span>
        </button>
      )}

      {open && (
        <div className="fixed bottom-4 right-4 z-50 flex h-[560px] max-h-[84vh] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-3xl border border-white/80 bg-[#eef2f6] shadow-[14px_14px_32px_#bec7d5,-8px_-8px_20px_#ffffff]">
          {/* Header */}
          <div className="flex items-center justify-between bg-slate-950 px-4 py-3.5 text-white">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500 text-slate-950">
                <Bot className="h-5 w-5" />
              </span>
              <div>
                <div className="text-sm font-extrabold">Kuzafasta AI</div>
                <div className="flex items-center gap-1.5 text-[11px] text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> {t.ai.supportSub}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Funga Kuzafasta AI"
              className="rounded-full bg-white/10 p-2 text-slate-300 transition hover:bg-white/20 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={cn(
                  "flex",
                  m.role === "user" ? "justify-end" : "justify-start",
                )}
              >
                <div
                  className={cn(
                    "max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
                    m.role === "user"
                      ? "rounded-br-sm bg-slate-950 text-white shadow-sm"
                      : "neu-sm rounded-bl-sm text-slate-800",
                  )}
                >
                  {m.imagePreview && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={m.imagePreview}
                      alt="Picha"
                      className="mb-2 max-h-36 w-full rounded-xl object-cover"
                    />
                  )}
                  {m.voiceLabel && (
                    <div className="mb-1 inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                      <Mic className="h-3 w-3" /> {m.voiceLabel}
                    </div>
                  )}
                  <div>{m.text}</div>
                  {m.replyImageUrl && (
                    <a
                      href={m.replyImageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 block overflow-hidden rounded-xl border border-slate-200 bg-white"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={m.replyImageUrl}
                        alt="Mwongozo"
                        className="max-h-40 w-full object-cover"
                      />
                      <span className="flex items-center justify-center gap-1 py-1 text-[11px] font-semibold text-emerald-700">
                        {isEn ? "Open guide image" : "Fungua picha ya mwongozo"} <ExternalLink className="h-3 w-3" />
                      </span>
                    </a>
                  )}
                  {m.role === "assistant" && idx > 0 && (
                    <button
                      type="button"
                      onClick={() => speakText(m.text)}
                      className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 hover:text-emerald-700"
                    >
                      <Volume2 className="h-3 w-3" /> {isEn ? "Listen" : "Sikiliza"}
                    </button>
                  )}
                </div>
              </div>
            ))}

            {extraMessages.length === 0 && !loading && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {t.ai.starters.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void sendMessage(s)}
                    className="neu-sm !rounded-full px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:text-emerald-800"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="neu-sm flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-medium text-slate-600">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                  {isEn ? "Processing..." : "Inachakata..."}
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Pending Image / Voice Preview or Recording Bar */}
          {(media || recording || mediaError) && (
            <div className="space-y-1.5 border-t border-slate-300/60 bg-white/70 px-3 py-2 text-xs">
              {mediaError && <div className="font-semibold text-rose-600">{mediaError}</div>}
              {recording && (
                <div className="flex items-center justify-between gap-2 text-rose-700">
                  <span className="flex items-center gap-1.5 font-bold">
                    <span className="h-2 w-2 animate-ping rounded-full bg-rose-600" />
                    {isEn ? "Recording" : "Inarekodi"}: {formatTimer(recordSec)} / 1:00
                  </span>
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1 font-bold text-white hover:bg-rose-500"
                  >
                    <Square className="h-3 w-3" /> {isEn ? "Stop" : "Simamisha"}
                  </button>
                </div>
              )}
              {media?.kind === "image" && (
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={media.previewUrl}
                      alt="Preview"
                      className="h-10 w-10 rounded-lg border border-slate-200 object-cover"
                    />
                    <span className="font-semibold text-slate-700">
                      {isEn ? "Image ready to send" : "Picha iko tayari kutumwa"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={clearMedia}
                    className="rounded-full p-1.5 text-slate-500 hover:bg-rose-100 hover:text-rose-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
              {media?.kind === "audio" && (
                <div className="flex items-center justify-between gap-2">
                  <audio src={media.previewUrl} controls className="h-8 flex-1" />
                  <button
                    type="button"
                    onClick={clearMedia}
                    className="rounded-full p-1.5 text-slate-500 hover:bg-rose-100 hover:text-rose-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="flex items-center gap-1.5 border-t border-slate-300/60 bg-[#eef2f6] p-3"
          >
            <label
              title={isEn ? "Upload screenshot/image" : "Pakia picha / screenshot"}
              className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full bg-white text-slate-700 shadow-xs transition hover:text-emerald-700"
            >
              <ImagePlus className="h-4 w-4" />
              <input
                type="file"
                accept="image/*"
                disabled={loading || recording}
                onChange={onPickImage}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={() => (recording ? stopRecording() : void startRecording())}
              disabled={loading}
              title={isEn ? "Record voice note" : "Rekodi voice note"}
              className={cn(
                "grid h-9 w-9 shrink-0 place-items-center rounded-full shadow-xs transition",
                recording
                  ? "bg-rose-600 text-white"
                  : "bg-white text-slate-700 hover:text-emerald-700",
              )}
            >
              {recording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-4 w-4" />}
            </button>

            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                media?.kind === "image"
                  ? isEn
                    ? "Add note about image (optional)..."
                    : "Eleza kidogo kuhusu picha (hiari)..."
                  : t.ai.placeholder
              }
              className="input min-w-0 flex-1 !rounded-full !py-2 !text-xs"
            />
            <button
              type="submit"
              disabled={loading || recording || (!input.trim() && !media)}
              aria-label="Tuma ujumbe"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-600 text-white shadow-md transition hover:bg-emerald-500 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
