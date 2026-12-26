"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  Clock,
  ExternalLink,
  ImagePlus,
  Loader2,
  MessageSquareWarning,
  Send,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { FormMessage } from "@/components/form-message";
import { useLanguage } from "@/components/language-provider";
import { formatDate } from "@/lib/format";
import {
  countReportWords,
  getCategoryLabel,
  ISSUE_CATEGORIES,
  REPORT_STATUS_MAP,
} from "@/lib/support-reports";
import type { SupportReport } from "@/lib/types";
import { submitReportAction, type ReportActionState } from "./actions";

type FlowStep = "ai-gate" | "ai-helped" | "pick-category" | "form";

export function ReportIssueClient({
  defaultPhone,
  pastReports,
}: {
  defaultPhone: string;
  pastReports: SupportReport[];
}) {
  const { lang } = useLanguage();
  const isEn = lang === "en";

  const [step, setStep] = useState<FlowStep>("ai-gate");
  const [category, setCategory] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [screenshots, setScreenshots] = useState<(string | null)[]>([null, null, null]);
  const [uploadingSlot, setUploadingSlot] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | undefined>();

  const [state, formAction, pending] = useActionState<ReportActionState, FormData>(
    submitReportAction,
    null,
  );

  const wordCount = countReportWords(description);
  const overLimit = wordCount >= 400;
  const uploadedCount = screenshots.filter(Boolean).length;

  async function handleFileUpload(slotIdx: number, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(undefined);
    setUploadingSlot(slotIdx);

    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/images/upload", { method: "POST", body: form });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        setUploadError(json.error ?? (isEn ? "Failed to upload screenshot." : "Imeshindikana kupakia screenshot."));
      } else {
        setScreenshots((prev) => {
          const next = [...prev];
          next[slotIdx] = json.url ?? null;
          return next;
        });
      }
    } catch {
      setUploadError(isEn ? "Network error while uploading image." : "Tatizo la mtandao wakati wa kupakia picha.");
    } finally {
      setUploadingSlot(null);
      e.target.value = "";
    }
  }

  function removeScreenshot(slotIdx: number) {
    setScreenshots((prev) => {
      const next = [...prev];
      next[slotIdx] = null;
      return next;
    });
  }

  function resetForNewReport() {
    setCategory("");
    setDescription("");
    setScreenshots([null, null, null]);
    setUploadError(undefined);
    setStep("ai-gate");
  }

  const submittedSuccessfully = Boolean(state?.ok);

  return (
    <div className="space-y-8">
      {/* Submitted Confirmation Screen */}
      {submittedSuccessfully ? (
        <div className="card space-y-5 border border-emerald-300 bg-emerald-50/70">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-600 text-white shadow-sm">
              <CheckCircle2 className="h-6 w-6" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-slate-950">
                {isEn
                  ? `Report #${state?.reportId ?? ""} Received Successfully`
                  : `Ripoti #${state?.reportId ?? ""} Imepokelewa Kikamilifu`}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-700">
                {isEn ? (
                  <>
                    Please <strong>wait 24 to 48 hours</strong> for our support team to review your
                    screenshots and reply. Patience is important because we serve many customers and{" "}
                    <strong>every report with respectful language is answered</strong>.
                  </>
                ) : (
                  <>
                    Tafadhali <strong>subiri ndani ya masaa 24 hadi 48</strong> wakati timu yetu
                    inakagua maelezo na screenshots zako. Subira ni muhimu kwani wateja wanaohudumiwa
                    ni wengi na <strong>wote wanajibiwa</strong>.
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white/80 p-4 text-xs text-slate-700">
            <Clock className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              {isEn
                ? "You can return to this page anytime to track your report status and read the Admin reply below."
                : "Unaweza kurudi kwenye ukurasa huu muda wowote kuona hali ya ripoti yako na majibu ya Admin hapa chini."}
            </span>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link href="/dashboard" className="btn-primary !px-5 !py-2.5 !text-xs">
              {isEn ? "Back to Dashboard" : "Rudi Dashibodi"}
            </Link>
            <button
              type="button"
              onClick={resetForNewReport}
              className="btn-ghost !px-5 !py-2.5 !text-xs"
            >
              {isEn ? "Submit Another Report" : "Tuma Ripoti Nyingine"}
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Step 0: Pre-Report AI Check Gate */}
          {step === "ai-gate" && (
            <div className="card space-y-5 border border-slate-300/70">
              <div className="flex items-start gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-slate-950 text-emerald-400">
                  <Bot className="h-6 w-6" />
                </span>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-950">
                    {isEn
                      ? "Have you asked Kuzafasta AI first?"
                      : "Je, umejaribu kumuuliza Kuzafasta AI kwanza?"}
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">
                    {isEn
                      ? "Kuzafasta AI has strong capabilities to solve most challenges instantly (verifying pending USSD deposits, checking orders, pricing, and account help) — asking AI first saves you waiting 24–48 hours and avoids unnecessary queues for Admin."
                      : "Kuzafasta AI ana uwezo mkubwa wa kutatua changamoto nyingi papo hapo (kama kukagua malipo yaliyokwama, kufafanua oda, bei na akaunti). Kumuuliza AI kwanza kutakusaidia haraka bila kusubiri na kupunguza msongamano kwa Admin."}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-[#e5ebf2]/80 p-4">
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event("kuzafasta:open-ai"))}
                  className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-4 py-2 text-xs font-bold text-emerald-400 shadow-sm transition hover:bg-slate-800"
                >
                  <Bot className="h-4 w-4" />
                  {isEn ? "Open Kuzafasta AI Now" : "Fungua Kuzafasta AI Sasa"}
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setStep("ai-helped")}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50/80 p-4 text-left transition hover:bg-emerald-100/80"
                >
                  <div>
                    <div className="text-sm font-extrabold text-emerald-950">
                      {isEn ? "I asked AI & I'm helped" : "Nimejaribu AI, Nimesaidika"}
                    </div>
                    <div className="mt-0.5 text-xs text-emerald-800">
                      {isEn ? "My issue is already solved." : "Changamoto yangu imetatuliwa."}
                    </div>
                  </div>
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                </button>

                <button
                  type="button"
                  onClick={() => setStep("pick-category")}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-300 bg-white/80 p-4 text-left transition hover:border-slate-950"
                >
                  <div>
                    <div className="text-sm font-extrabold text-slate-950">
                      {isEn ? "I asked AI, Still Not Helped" : "Nimeuliza AI, Bado Sijasaidika"}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-600">
                      {isEn ? "Proceed to choose my problem & report." : "Endelea kuchagua tatizo na kuripoti."}
                    </div>
                  </div>
                  <ArrowRight className="h-5 w-5 shrink-0 text-slate-700" />
                </button>
              </div>
            </div>
          )}

          {/* Choice A: Helped by AI */}
          {step === "ai-helped" && (
            <div className="card space-y-4 border border-emerald-300 bg-emerald-50/70">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />
                <div>
                  <h2 className="text-base font-extrabold text-slate-950">
                    {isEn ? "Glad Kuzafasta AI helped!" : "Tunafurahi Kuzafasta AI imekusaidia!"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-700">
                    {isEn
                      ? "You can continue using Kuzafasta services right away. If you still need human support later, you can come back here anytime."
                      : "Unaweza kuendelea kutumia huduma za Kuzafasta moja kwa moja. Ukiwa na tatizo lingine baadaye, unaweza kurudi hapa muda wowote."}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link href="/dashboard" className="btn-primary !px-5 !py-2.5 !text-xs">
                  {isEn ? "Back to Dashboard" : "Rudi Dashibodi"}
                </Link>
                <button
                  type="button"
                  onClick={() => setStep("pick-category")}
                  className="btn-ghost !px-4 !py-2.5 !text-xs"
                >
                  {isEn ? "Actually, I still need help" : "Bado nahitaji msaada wa Admin"}
                </button>
              </div>
            </div>
          )}

          {/* Step 1: Problem List */}
          {step === "pick-category" && (
            <div className="card space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-950">
                    {isEn ? "1. Select Your Problem" : "1. Chagua Aina ya Tatizo Lako"}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {isEn
                      ? "Pick the challenge closest to what you experienced on Kuzafasta."
                      : "Bonyeza tatizo linaloendana na changamoto unayokutana nayo kwenye Kuzafasta."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep("ai-gate")}
                  className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-300"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> {isEn ? "Back" : "Rudi"}
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {ISSUE_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setCategory(cat.id);
                      setStep("form");
                    }}
                    className="neu-sm flex items-start justify-between gap-3 rounded-2xl p-4 text-left transition hover:-translate-y-0.5 hover:border hover:border-emerald-500/40"
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-950">
                        {isEn ? cat.titleEn : cat.titleSw}
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        {isEn ? cat.hintEn : cat.hintSw}
                      </p>
                    </div>
                    <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Step 2: Report Form (< 400 words + Respect Warning + 3 Screenshots) */}
          {step === "form" && (
            <form action={formAction} className="card space-y-5">
              <input type="hidden" name="category" value={category} />
              <input type="hidden" name="screenshot_1" value={screenshots[0] ?? ""} />
              <input type="hidden" name="screenshot_2" value={screenshots[1] ?? ""} />
              <input type="hidden" name="screenshot_3" value={screenshots[2] ?? ""} />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    {isEn ? "Selected Issue" : "Tatizo Ulilochagua"}
                  </div>
                  <h2 className="text-lg font-extrabold text-slate-950">
                    {getCategoryLabel(category, isEn ? "en" : "sw")}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setStep("pick-category")}
                  className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-300"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> {isEn ? "Change Issue" : "Badili Tatizo"}
                </button>
              </div>

              {/* Strong Tanzanian Respect & Etiquette Warning */}
              <div className="flex items-start gap-3 rounded-2xl border border-rose-300 bg-rose-50/90 p-4 text-xs leading-relaxed text-rose-950 sm:text-sm">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                <div>
                  <strong className="font-extrabold">
                    {isEn ? "IMPORTANT CONDUCT NOTICE: " : "MSISITIZO MUHIMU: "}
                  </strong>
                  {isEn ? (
                    <>
                      Using abusive, insulting, disrespectful, or offensive language that violates
                      Tanzanian ethics and human respect may result in your report{" "}
                      <strong>not being answered at all</strong>. Please use clean, polite, and
                      clear language so our team can assist you smoothly.
                    </>
                  ) : (
                    <>
                      Matumizi ya lugha ya matusi, kejeli au maneno yanayokiuka maadili ya
                      Kitanzania, utii na heshima ya mtu yanaweza kupelekea ripoti yako{" "}
                      <strong>kutojibiwa kabisa</strong>. Tumia lugha safi na inayoeleweka ili
                      usaidiwe kwa urahisi.
                    </>
                  )}
                </div>
              </div>

              <div>
                <label className="label" htmlFor="contact_phone">
                  {isEn ? "Phone Number (Optional)" : "Namba ya Simu ya Mawasiliano (Hiari)"}
                </label>
                <input
                  id="contact_phone"
                  name="contact_phone"
                  type="tel"
                  defaultValue={defaultPhone}
                  placeholder="0712345678"
                  className="input sm:max-w-xs"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="label !mb-0" htmlFor="description">
                    {isEn
                      ? "Describe Your Issue (Strictly under 400 words)"
                      : "Eleza Tatizo Lako (Chini ya maneno 400)"}
                  </label>
                  <span
                    className={`text-xs font-bold tabular-nums ${
                      overLimit ? "text-rose-600" : "text-slate-500"
                    }`}
                  >
                    {wordCount} / 399 {isEn ? "words" : "maneno"}
                  </span>
                </div>
                <textarea
                  id="description"
                  name="description"
                  rows={5}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    isEn
                      ? "Explain clearly what happened, including any order # or Transaction ID..."
                      : "Eleza kwa uwazi na heshima kilichotokea, mfano namba ya oda (#) au Transaction ID..."
                  }
                  className={`input ${overLimit ? "!border-rose-500" : ""}`}
                />
                {overLimit && (
                  <p className="mt-1 text-xs font-semibold text-rose-600">
                    {isEn
                      ? "Your description must be under 400 words. Please shorten it."
                      : "Maelezo yako yamezidi ukomo — lazima yawe chini ya maneno 400."}
                  </p>
                )}
              </div>

              {/* 3 Screenshot Slots (at least 1 required) */}
              <div className="space-y-3">
                <div>
                  <div className="label !mb-0.5">
                    {isEn
                      ? "Attach Screenshots (Minimum 1 required, up to 3)"
                      : "Ambatanisha Screenshots (Angalau 1 ni lazima, hadi picha 3)"}
                  </div>
                  <p className="text-xs text-slate-500">
                    {isEn
                      ? "Uploading 1, 2, or all 3 screenshots helps Admin solve your issue faster."
                      : "Unaweza kuweka screenshot 1, 2 au zote 3 — hii humsaidia Admin kutatua changamoto yako kwa urahisi."}
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  {[0, 1, 2].map((idx) => {
                    const url = screenshots[idx];
                    const isUploading = uploadingSlot === idx;
                    const requiredSlot = idx === 0;
                    return (
                      <div
                        key={idx}
                        className="flex flex-col justify-between gap-3 rounded-2xl border border-dashed border-slate-300 bg-[#e5ebf2]/50 p-3.5"
                      >
                        <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                          <span>
                            Screenshot {idx + 1}{" "}
                            <span
                              className={
                                requiredSlot ? "text-rose-600" : "font-normal text-slate-500"
                              }
                            >
                              {requiredSlot
                                ? isEn
                                  ? "(Required)"
                                  : "(Lazima *)"
                                : isEn
                                  ? "(Optional)"
                                  : "(Hiari)"}
                            </span>
                          </span>
                          {url && (
                            <button
                              type="button"
                              onClick={() => removeScreenshot(idx)}
                              aria-label="Remove screenshot"
                              className="rounded-full p-1 text-rose-600 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>

                        {url ? (
                          <div className="relative h-28 w-full overflow-hidden rounded-xl border border-white shadow-sm">
                            <Image
                              src={url}
                              alt={`Screenshot ${idx + 1}`}
                              fill
                              className="object-cover"
                              sizes="200px"
                            />
                          </div>
                        ) : (
                          <label className="flex h-28 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl bg-white/70 px-2 text-center text-xs font-semibold text-slate-600 transition hover:bg-white hover:text-emerald-700">
                            {isUploading ? (
                              <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
                            ) : (
                              <ImagePlus className="h-5 w-5 text-emerald-600" />
                            )}
                            <span>
                              {isUploading
                                ? isEn
                                  ? "Uploading..."
                                  : "Inapakia..."
                                : isEn
                                  ? "Choose Screenshot"
                                  : "Chagua Screenshot"}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              disabled={uploadingSlot !== null}
                              onChange={(e) => handleFileUpload(idx, e)}
                              className="hidden"
                            />
                          </label>
                        )}
                      </div>
                    );
                  })}
                </div>

                <FormMessage error={uploadError} />
              </div>

              <FormMessage error={state?.error} />

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-4">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                  {uploadedCount === 0
                    ? isEn
                      ? "Upload at least 1 screenshot before submitting."
                      : "Pakia angalau screenshot 1 kabla ya kutuma."
                    : isEn
                      ? `${uploadedCount} screenshot(s) attached. Response takes 24–48 hours.`
                      : `Picha ${uploadedCount} zimeambatanishwa. Majibu ni ndani ya saa 24–48.`}
                </div>
                <button
                  type="submit"
                  disabled={
                    pending ||
                    uploadingSlot !== null ||
                    uploadedCount < 1 ||
                    wordCount < 3 ||
                    overLimit
                  }
                  className="btn-primary"
                >
                  {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {isEn ? "Submit Report" : "Tuma Ripoti"}
                </button>
              </div>
            </form>
          )}
        </>
      )}

      {/* User's Past Reports & Admin Replies */}
      {pastReports.length > 0 && (
        <div className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-950">
            <MessageSquareWarning className="h-5 w-5 text-emerald-600" />
            {isEn ? "My Submitted Reports" : "Ripoti Zangu za Awali"}
          </h2>

          <div className="space-y-3">
            {pastReports.map((r) => {
              const st = REPORT_STATUS_MAP[r.status] ?? REPORT_STATUS_MAP.pending;
              return (
                <div key={r.id} className="card space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-slate-950 px-2 py-0.5 font-mono text-xs font-bold text-emerald-400">
                        #{r.id}
                      </span>
                      <span className="text-sm font-bold text-slate-950">
                        {getCategoryLabel(r.category, isEn ? "en" : "sw")}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ring-inset ${st.className}`}
                      >
                        {isEn ? st.en : st.sw}
                      </span>
                      <span className="text-xs text-slate-500">{formatDate(r.created_at)}</span>
                    </div>
                  </div>

                  <p className="whitespace-pre-line text-sm text-slate-700">{r.description}</p>

                  {r.screenshots.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {r.screenshots.map((url, idx) => (
                        <a
                          key={url + idx}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full bg-[#e5ebf2] px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-300"
                        >
                          Screenshot {idx + 1} <ExternalLink className="h-3 w-3" />
                        </a>
                      ))}
                    </div>
                  )}

                  {r.admin_reply && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 text-xs text-slate-800">
                      <div className="font-bold text-emerald-900">
                        {isEn ? "Admin Reply:" : "Jibu la Admin:"}
                      </div>
                      <p className="mt-1 whitespace-pre-line">{r.admin_reply}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
