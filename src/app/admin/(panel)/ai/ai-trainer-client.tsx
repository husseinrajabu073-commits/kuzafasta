"use client";

import Image from "next/image";
import { useActionState, useRef, useState } from "react";
import {
  Bot,
  Check,
  ExternalLink,
  ImagePlus,
  Loader2,
  Mic,
  Pencil,
  Power,
  Sparkles,
  Square,
  Trash2,
} from "lucide-react";
import {
  deleteAiKnowledgeAction,
  markAiLogReviewedAction,
  saveAiKnowledgeAction,
  toggleAiKnowledgeAction,
} from "@/app/admin/actions";
import { FormMessage } from "@/components/form-message";
import { useLanguage } from "@/components/language-provider";
import { formatDate, formatNumber } from "@/lib/format";
import type { ActionState, AiChatLog, AiKnowledge } from "@/lib/types";

export type RecurringCluster = {
  sampleQuestion: string;
  count: number;
  needsReviewCount: number;
  latestAt: string;
  latestLogId: number;
  latestReply: string;
};

const initialState: ActionState = null;

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? "").split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("Audio read failed"));
    reader.readAsDataURL(blob);
  });
}

function fileToBase64(file: File): Promise<{ mimeType: string; data: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      resolve({ mimeType: file.type || "image/jpeg", data: dataUrl.split(",")[1] ?? "" });
    };
    reader.onerror = () => reject(new Error("File read failed"));
    reader.readAsDataURL(file);
  });
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function AiTrainerClient({
  knowledge,
  needsReviewLogs,
  recurringClusters,
}: {
  knowledge: AiKnowledge[];
  needsReviewLogs: AiChatLog[];
  recurringClusters: RecurringCluster[];
}) {
  const { lang } = useLanguage();
  const isEn = lang === "en";
  const formTopRef = useRef<HTMLDivElement>(null);

  const [state, action, saving] = useActionState(saveAiKnowledgeAction, initialState);

  const [editId, setEditId] = useState<number>(0);
  const [linkedLogId, setLinkedLogId] = useState<number>(0);
  const [topic, setTopic] = useState("");
  const [keywords, setKeywords] = useState("");
  const [answer, setAnswer] = useState("");
  const [transcript, setTranscript] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageBase64, setImageBase64] = useState<{ mimeType: string; data: string } | null>(null);

  const [uploadingImage, setUploadingImage] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [audioPreview, setAudioPreview] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [toolError, setToolError] = useState<string | null>(null);
  const [kbQuery, setKbQuery] = useState("");

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordSecRef = useRef(0);

  function resetForm() {
    setEditId(0);
    setLinkedLogId(0);
    setTopic("");
    setKeywords("");
    setAnswer("");
    setTranscript("");
    setImageUrl("");
    setImageBase64(null);
    if (audioPreview) URL.revokeObjectURL(audioPreview);
    setAudioPreview(null);
    setToolError(null);
  }

  function loadForEdit(item: AiKnowledge) {
    setEditId(item.id);
    setLinkedLogId(0);
    setTopic(item.topic);
    setKeywords(item.keywords.join(", "));
    setAnswer(item.answer);
    setTranscript(item.transcript ?? "");
    setImageUrl(item.image_url ?? "");
    setImageBase64(null);
    setToolError(null);
    formTopRef.current?.scrollIntoView({ behavior: "smooth" });
  }

  async function extractWithAi(opts: {
    audio?: { mimeType: string; data: string };
    image?: { mimeType: string; data: string };
    draftQuestion?: string;
    existingAnswer?: string;
    logId?: number;
  }) {
    setToolError(null);
    setExtracting(true);
    try {
      const res = await fetch("/api/admin/ai/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audio: opts.audio,
          image: opts.image,
          draftQuestion: opts.draftQuestion,
          existingAnswer: opts.existingAnswer,
        }),
      });
      const json = (await res.json()) as {
        topic?: string;
        keywords?: string[];
        answer?: string;
        transcript?: string;
        error?: string;
      };
      if (!res.ok) {
        setToolError(json.error ?? "Imeshindikana kutafsiri na AI.");
        return;
      }
      if (opts.logId) setLinkedLogId(opts.logId);
      if (json.topic) setTopic(json.topic);
      if (json.keywords && json.keywords.length > 0) setKeywords(json.keywords.join(", "));
      if (json.answer) setAnswer(json.answer);
      if (json.transcript) setTranscript(json.transcript);
      formTopRef.current?.scrollIntoView({ behavior: "smooth" });
    } catch {
      setToolError("Tatizo la mtandao wakati wa kutafsiri mafunzo.");
    } finally {
      setExtracting(false);
    }
  }

  async function onUploadTrainingImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setToolError(null);
    setUploadingImage(true);
    try {
      const b64 = await fileToBase64(file);
      setImageBase64(b64);

      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/images/upload", { method: "POST", body: form });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        setToolError(json.error ?? "Imeshindikana kupakia picha.");
      } else {
        setImageUrl(json.url);
      }
    } catch {
      setToolError("Tatizo la mtandao wakati wa kupakia picha.");
    } finally {
      setUploadingImage(false);
    }
  }

  async function startVoiceTraining() {
    setToolError(null);
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setToolError("Kurekodi sauti hakutumiki kwenye kivinjari hiki.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferred = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
      const mimeType = preferred.find((tp) => MediaRecorder.isTypeSupported(tp));
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);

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

        const cleanMime = (recorder.mimeType || mimeType || "audio/webm").split(";")[0];
        const blob = new Blob(chunksRef.current, { type: cleanMime });
        chunksRef.current = [];
        if (blob.size < 200) return;

        const url = URL.createObjectURL(blob);
        setAudioPreview((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });

        const data = await blobToBase64(blob);
        await extractWithAi({
          audio: { mimeType: cleanMime, data },
          image: imageBase64 ?? undefined,
          draftQuestion: topic || undefined,
        });
      };

      recorder.start(250);
      timerRef.current = setInterval(() => {
        recordSecRef.current += 1;
        setRecordSec(recordSecRef.current);
        if (recordSecRef.current >= 60) recorder.stop();
      }, 1000);
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setToolError(
          isEn
            ? "No microphone was found on this device."
            : "Hakuna maikrofoni iliyopatikana kwenye kifaa hiki.",
        );
      } else if (name === "NotReadableError" || name === "TrackStartError") {
        setToolError(
          isEn
            ? "Microphone is busy in another app. Close other apps using the mic and try again."
            : "Maikrofoni inatumika na programu nyingine. Funga programu hiyo kisha jaribu tena.",
        );
      } else {
        setToolError(
          isEn
            ? "Allow microphone access in your browser to record training audio."
            : "Ruhusu maikrofoni kwenye kivinjari chako ili urekodi mafunzo.",
        );
      }
    }
  }

  function stopVoiceTraining() {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }

  const filteredKnowledge = kbQuery.trim()
    ? knowledge.filter((k) => {
        const q = kbQuery.trim().toLowerCase();
        return (
          k.topic.toLowerCase().includes(q) ||
          k.answer.toLowerCase().includes(q) ||
          k.keywords.some((kw) => kw.toLowerCase().includes(q))
        );
      })
    : knowledge;

  return (
    <div className="space-y-8">
      {/* 1. Fomu ya Kufundisha AI (Maandishi + Picha + Voice Note) */}
      <div ref={formTopRef} className="card space-y-5 border border-slate-300/70">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-950 text-emerald-400">
              <Bot className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-slate-950">
                {editId > 0
                  ? isEn
                    ? `Edit AI Training #${editId}`
                    : `Hariri Mafunzo ya AI #${editId}`
                  : isEn
                    ? "Train Kuzafasta AI (Text, Image & Voice Note)"
                    : "Fundisha Kuzafasta AI (Maandishi, Picha & Voice Note)"}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                {isEn
                  ? "Record a voice note explaining an answer, upload a guide image, or type rules directly."
                  : "Rekodi voice note ukieleza jibu kwa Kiswahili, pakia picha ya mwongozo au andika moja kwa moja."}
              </p>
            </div>
          </div>

          {(editId > 0 || topic || answer || imageUrl) && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-full bg-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-300"
            >
              {isEn ? "Reset Form" : "Anza Upya"}
            </button>
          )}
        </div>

        {/* Multimodal Controls: Voice Note & Training Image */}
        <div className="grid gap-4 rounded-2xl bg-[#e5ebf2]/70 p-4 sm:grid-cols-2">
          {/* Voice Note Trainer */}
          <div className="space-y-2.5">
            <div className="text-xs font-bold text-slate-800">
              {isEn ? "1. Voice Note Training (Auto-Transcribes)" : "1. Rekodi Voice Note ya Mafunzo"}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={extracting}
                onClick={() => (recording ? stopVoiceTraining() : void startVoiceTraining())}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold shadow-sm transition ${
                  recording
                    ? "bg-rose-600 text-white hover:bg-rose-500"
                    : "bg-slate-950 text-emerald-400 hover:bg-slate-800"
                }`}
              >
                {recording ? (
                  <>
                    <Square className="h-3.5 w-3.5" /> Simamisha ({formatTimer(recordSec)} / 1:00)
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4" /> Rekodi Sauti ya Mafunzo
                  </>
                )}
              </button>
              {extracting && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> AI inachakata...
                </span>
              )}
            </div>
            {audioPreview && <audio src={audioPreview} controls className="h-8 w-full" />}
            <p className="text-[11px] text-slate-500">
              Ongea maelekezo kwa sauti, kisha AI itayaandika yenyewe kwenye fomu hapa chini.
            </p>
          </div>

          {/* Image Trainer */}
          <div className="space-y-2.5">
            <div className="text-xs font-bold text-slate-800">
              {isEn ? "2. Visual Guide / Screenshot (Optional)" : "2. Picha ya Mafunzo / Mwongozo (Hiari)"}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="btn-ghost cursor-pointer !px-3.5 !py-2 !text-xs">
                {uploadingImage ? (
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                ) : (
                  <ImagePlus className="h-4 w-4 text-emerald-600" />
                )}
                {uploadingImage ? "Inapakia..." : "Pakia Picha"}
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingImage}
                  onChange={onUploadTrainingImage}
                  className="hidden"
                />
              </label>

              {imageBase64 && (
                <button
                  type="button"
                  disabled={extracting}
                  onClick={() => void extractWithAi({ image: imageBase64, draftQuestion: topic || undefined })}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-200"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Soma Picha na AI
                </button>
              )}

              {imageUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setImageUrl("");
                    setImageBase64(null);
                  }}
                  className="rounded-full p-1.5 text-rose-600 hover:bg-rose-100"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>

            {imageUrl && (
              <div className="flex items-center gap-3">
                <div className="relative h-16 w-16 overflow-hidden rounded-xl border border-white shadow-sm">
                  <Image src={imageUrl} alt="Picha ya mafunzo" fill className="object-cover" sizes="64px" />
                </div>
                <span className="text-[11px] text-slate-600">
                  Picha hii itahifadhiwa na kuonyeshwa kwa mteja atakapouliza mada hii.
                </span>
              </div>
            )}
          </div>
        </div>

        {toolError && <FormMessage error={toolError} />}

        <form action={action} className="space-y-4">
          <input type="hidden" name="id" value={editId} />
          <input type="hidden" name="log_id" value={linkedLogId} />
          <input type="hidden" name="image_url" value={imageUrl} />
          <input type="hidden" name="transcript" value={transcript} />

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="kb_topic">
                Mada / Swali Kuu
              </label>
              <input
                id="kb_topic"
                name="topic"
                required
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Mfano: Jinsi ya kulipa kwa USSD ikiwa imekataa"
                className="input"
              />
            </div>

            <div>
              <label className="label" htmlFor="kb_keywords">
                Maneno Muhimu (Keywords - tenganisha kwa koma)
              </label>
              <input
                id="kb_keywords"
                name="keywords"
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                placeholder="ussd imekataa, menu haijatokea, malipo yamefeli"
                className="input"
              />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="kb_answer">
              Jibu Rasmi la Kuzafasta AI
            </label>
            <textarea
              id="kb_answer"
              name="answer"
              rows={4}
              required
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Andika jibu sahihi ambalo AI atawapa wateja wote kwa usawa..."
              className="input"
            />
          </div>

          {transcript && (
            <div className="rounded-xl bg-[#e5ebf2]/60 p-3 text-xs text-slate-700">
              <strong className="text-slate-900">Nakala ya Sauti / Picha:</strong> {transcript}
            </div>
          )}

          <FormMessage error={state?.error} message={state?.message} />

          <div className="flex justify-end">
            <button type="submit" disabled={saving || recording} className="btn-primary">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {editId > 0 ? "Hifadhi Mabadiliko" : "Fundisha Kuzafasta AI"}
            </button>
          </div>
        </form>
      </div>

      {/* 2. Maswali Yanayojirudia Mara kwa Mara */}
      {recurringClusters.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-extrabold text-slate-950">
            Maswali Yanayojirudia Zaidi Kwenye Chat
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {recurringClusters.map((c) => (
              <div key={c.sampleQuestion} className="card space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-bold text-slate-950">&ldquo;{c.sampleQuestion}&rdquo;</div>
                  <span className="shrink-0 rounded-full bg-slate-950 px-2.5 py-0.5 text-xs font-extrabold text-emerald-400">
                    {c.count}x
                  </span>
                </div>
                <div className="text-[11px] text-slate-500">
                  Mwisho: {formatDate(c.latestAt)}
                  {c.needsReviewCount > 0 && (
                    <span className="ml-2 font-bold text-amber-700">
                      · {c.needsReviewCount} zinahitaji mafunzo
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={extracting}
                    onClick={() =>
                      void extractWithAi({
                        draftQuestion: c.sampleQuestion,
                        existingAnswer: c.latestReply,
                        logId: c.latestLogId,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Pendekeza Jibu &amp; Fundisha
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditId(0);
                      setLinkedLogId(c.latestLogId);
                      setTopic(c.sampleQuestion.slice(0, 120));
                      setAnswer("");
                      formTopRef.current?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="rounded-full bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-300"
                  >
                    Andika Jibu Mwenyewe
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Mazungumzo Mapya / Yaliyomshinda AI */}
      {needsReviewLogs.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-slate-950">
              Maswali Yanayohitaji Ukaguzi wa Admin ({needsReviewLogs.length})
            </h2>
          </div>
          <div className="space-y-3">
            {needsReviewLogs.map((log) => (
              <div key={log.id} className="card space-y-2.5 border border-amber-200">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-slate-950 px-2 py-0.5 font-mono font-bold text-emerald-400">
                      #{log.id}
                    </span>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-800">
                      {log.engine}
                    </span>
                    {log.has_image && (
                      <span className="rounded-full bg-sky-100 px-2 py-0.5 font-bold text-sky-800">
                        Picha
                      </span>
                    )}
                    {log.has_voice && (
                      <span className="rounded-full bg-purple-100 px-2 py-0.5 font-bold text-purple-800">
                        Voice Note
                      </span>
                    )}
                  </div>
                  <span className="text-slate-500">{formatDate(log.created_at)}</span>
                </div>

                <div className="text-sm font-bold text-slate-950">{log.question}</div>
                <div className="rounded-xl bg-[#e5ebf2]/70 p-2.5 text-xs text-slate-700">
                  <span className="font-bold text-slate-900">Jibu la AI: </span>
                  {log.reply}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={extracting}
                    onClick={() =>
                      void extractWithAi({
                        draftQuestion: log.question,
                        existingAnswer: log.reply,
                        logId: log.id,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Fundisha AI Jibu Sahihi
                  </button>
                  <form action={markAiLogReviewedAction}>
                    <input type="hidden" name="id" value={log.id} />
                    <button className="rounded-full bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-300">
                      Imekaguliwa ✓
                    </button>
                  </form>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Maktaba ya Maarifa Yaliyohifadhiwa */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-slate-950">
            Maktaba ya Maarifa ya AI ({knowledge.length})
          </h2>
          <input
            type="search"
            value={kbQuery}
            onChange={(e) => setKbQuery(e.target.value)}
            placeholder="Tafuta mafunzo..."
            className="input sm:w-64 !py-2 !text-xs"
          />
        </div>

        {filteredKnowledge.length === 0 ? (
          <div className="card py-10 text-center text-sm text-slate-500">
            Hakuna mafunzo yaliyohifadhiwa bado. Tumia fomu hapo juu kumfundisha Kuzafasta AI!
          </div>
        ) : (
          <div className="space-y-3">
            {filteredKnowledge.map((k) => (
              <div key={k.id} className="card space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-950">{k.topic}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          k.is_active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {k.is_active ? "Hai" : "Imezimwa"}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                        Imetumika: {formatNumber(k.hit_count)}x
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Keywords: {k.keywords.join(", ")}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => loadForEdit(k)}
                      className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-300"
                    >
                      <Pencil className="h-3 w-3" /> Hariri
                    </button>
                    <form action={toggleAiKnowledgeAction}>
                      <input type="hidden" name="id" value={k.id} />
                      <input type="hidden" name="next_active" value={k.is_active ? "0" : "1"} />
                      <button className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-200">
                        <Power className="h-3 w-3" /> {k.is_active ? "Zima" : "Washa"}
                      </button>
                    </form>
                    <form action={deleteAiKnowledgeAction}>
                      <input type="hidden" name="id" value={k.id} />
                      <button className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-200">
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </form>
                  </div>
                </div>

                <p className="whitespace-pre-line text-sm text-slate-700">{k.answer}</p>

                {k.image_url && (
                  <a
                    href={k.image_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={k.image_url} alt={k.topic} className="h-10 w-10 rounded-lg object-cover" />
                    Picha ya Mwongozo <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
