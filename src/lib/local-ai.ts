import { getActiveAiKnowledge, matchKnowledgeEntry } from "@/lib/ai-knowledge";
import { executeAiTool } from "@/lib/ai-tools";
import { calcBulkDiscount } from "@/lib/discounts";
import { formatNumber, formatTZS } from "@/lib/format";

export type ChatMessage = { role: "user" | "assistant"; text: string };
export type LocalAiMatch = { reply: string; matchedKbId?: number; imageUrl?: string };

type ServiceRow = {
  id: number;
  platform: string;
  name: string;
  description?: string | null;
  rate_per_1000: number;
  min_quantity: number;
  max_quantity: number;
  maxSafeDiscountPct?: number;
};

type AccountSnapshot = {
  ok: boolean;
  loggedIn?: boolean;
  error?: string;
  profile?: {
    full_name?: string | null;
    phone?: string | null;
    balance?: number;
    affiliate_balance?: number;
    referral_code?: string | null;
    referredCount?: number;
  };
  specificOrder?: {
    id: number;
    service_name: string;
    quantity: number;
    remains: number | null;
    cost: number;
    status: string;
  } | null;
  recentOrders?: { id: number; service_name: string; quantity: number; cost: number; status: string }[];
  recentDeposits?: { amount: number; method: string; status: string; reference?: string | null }[];
};

const PLATFORM_KEYWORDS: { platform: string; label: string; keys: string[] }[] = [
  { platform: "instagram", label: "Instagram", keys: ["instagram", "insta", "ig"] },
  { platform: "tiktok", label: "TikTok", keys: ["tiktok", "tik tok", "fyp"] },
  { platform: "youtube", label: "YouTube", keys: ["youtube", "yt", "you tube"] },
  { platform: "facebook", label: "Facebook", keys: ["facebook", "fb"] },
  { platform: "x", label: "X (Twitter)", keys: ["twitter", "tweet", " x "] },
  { platform: "telegram", label: "Telegram", keys: ["telegram", "tg", "channel"] },
  { platform: "website", label: "Website Traffic", keys: ["website", "tovuti", "traffic", "visitor", "visitors"] },
];

const SERVICE_TYPE_KEYWORDS: { type: string; keys: string[] }[] = [
  { type: "watch", keys: ["watch time", "watchtime", "whatchtime", "watch hour", "masaa", "monetiz"] },
  { type: "traffic", keys: ["website traffic", "traffic", "visitor", "visitors", "wageni"] },
  { type: "visit", keys: ["profile visit", "profile view", "visits", "impressions", "reach"] },
  { type: "story", keys: ["story", "stories", "story view"] },
  { type: "subscriber", keys: ["subscriber", "subscribers", "subs"] },
  { type: "member", keys: ["member", "members", "wanachama"] },
  { type: "comment", keys: ["comment", "comments", "maoni"] },
  { type: "follower", keys: ["follower", "followers", "wafuatiliaji", "follow"] },
  { type: "like", keys: ["like", "likes", "reaction"] },
  { type: "view", keys: ["view", "views", "watazamaji"] },
];

function normalizeText(input: string): string {
  return ` ${input.toLowerCase().replace(/\s+/g, " ").trim()} `;
}

function detectPlatform(text: string): string | undefined {
  const norm = normalizeText(text);
  for (const p of PLATFORM_KEYWORDS) {
    if (p.keys.some((k) => norm.includes(k))) return p.platform;
  }
  if (/\bx\b/.test(norm) && /(follower|like|view|twitter|x)/.test(norm)) {
    return "x";
  }
  return undefined;
}

function detectServiceType(text: string): string | undefined {
  const norm = normalizeText(text);
  for (const t of SERVICE_TYPE_KEYWORDS) {
    if (t.keys.some((k) => norm.includes(k))) return t.type;
  }
  return undefined;
}

function extractUrl(text: string): string | null {
  const m = text.match(/https?:\/\/[^\s"'<>]+/i);
  return m ? m[0].replace(/[),.;!?]+$/, "") : null;
}

function extractReference(text: string): string {
  const m = text.match(/\b(KF-[A-Z0-9]{4,}|HP[A-Z0-9]{4,}|[A-Z]{2,4}\d[A-Z0-9]{5,})\b/i);
  return m ? m[1].toUpperCase() : "";
}

function extractBudgetTzs(text: string): number | null {
  const cleaned = text.replace(/,/g, "");
  const m1 = cleaned.match(/(?:tsh|tzs|sh)\s*[:.]?\s*(\d{3,8})\b/i);
  if (m1) return Number(m1[1]);
  const m2 = cleaned.match(/\b(\d{3,8})\s*(?:tsh|tzs|shilingi)\b/i);
  if (m2) return Number(m2[1]);
  const m3 = cleaned.match(/(?:kwa|bajeti(?:\s+ya)?|na)\s+(\d{4,8})\b/i);
  if (m3) return Number(m3[1]);
  return null;
}

function extractQuantity(text: string): number | null {
  const cleaned = text.replace(/,/g, "");
  const kMatch = cleaned.match(/\b(\d+(?:\.\d+)?)\s*k\b/i);
  if (kMatch) {
    const val = Math.round(Number(kMatch[1]) * 1000);
    if (val > 0) return val;
  }
  const withoutUrls = cleaned.replace(/https?:\/\/\S+/gi, " ");
  const withoutBudget = withoutUrls.replace(/(?:tsh|tzs|sh)\s*[:.]?\s*\d+|\d+\s*(?:tsh|tzs|shilingi)/gi, " ");
  const nums = [...withoutBudget.matchAll(/\b(\d{2,8})\b/g)].map((m) => Number(m[1]));
  return nums.find((n) => n >= 10) ?? null;
}

function findBestService(
  services: ServiceRow[],
  platform?: string,
  serviceType?: string,
): ServiceRow | null {
  let pool = platform ? services.filter((s) => s.platform === platform) : services;
  if (pool.length === 0) pool = services;

  if (serviceType) {
    const typed = pool.filter((s) => s.name.toLowerCase().includes(serviceType));
    if (typed.length > 0) return typed[0];
  }

  return platform && pool.length === 1 ? pool[0] : platform && serviceType ? pool[0] : null;
}

function isSimpleGreeting(norm: string): boolean {
  const trimmed = norm.trim();
  const words = trimmed.split(" ");
  if (words.length > 4) return false;
  return /^(habari|mambo|salam|niaje|vipi|shikamoo|hi|hello|hey|msaada|help|asante|shukran)\b/.test(trimmed);
}

function matchFaq(norm: string): string | null {
  if (/(kuzafasta ni nini|kuhusu kuzafasta|mnauza nini|munafanya nini|what is kuzafasta|about kuzafasta)/.test(norm)) {
    return "Kuzafasta ni jukwaa la SMM la Tanzania linalokupa followers, likes, views, comments, subscribers, story views na website traffic visitors kwenye Instagram, TikTok, YouTube, Facebook, X, Telegram na Website kwa bei nafuu za TZS.";
  }
  if (/(affiliate|alika|kamisheni|referral|mwaliko|pata 5%|earn 5%)/.test(norm)) {
    return "Kwenye kipengele cha Alika & Pata 5% (/dashboard/affiliate), unapata kamisheni ya 5% maisha yote kwa kila oda iliyokamilika inayowekwa na wateja uliowaalika kupitia link yako. Salio la affiliate linaweza kuhamishiwa kwenye wallet yako (kuanzia TZS 500) au kutolewa kwenda kwenye simu kupitia Admin (kuanzia TZS 10,000).";
  }
  if (/(reseller|api\/v2|api key|funguo ya api|panel yangu|muuzaji)/.test(norm)) {
    return "Ndiyo! Kwenye /dashboard/api unaweza kutengeneza Reseller API Key na kuunganisha website au SMM panel yako na endpoint yetu ya /api/v2 (balance, services, add, status). Resellers wanapata bei za jumla zenye punguzo huku mfumo ukilinda faida pande zote.";
  }
  if (/(password|nenosiri|siri|usalama|kuibiwa|fungiwa|ban|safe)/.test(norm)) {
    return "Ni salama 100%! Hatuombi password ya akaunti yako kamwe — tunahitaji link tu na akaunti iwe Public wakati wa oda. Kuingia Kuzafasta kunatumia PIN ya tarakimu 4 au Continue with Google.";
  }
  if (/(nitawezaje|jinsi ya|namna ya|how to|how do i).*(weka salio|lipa|malipo|deposit|add funds|top up)/.test(norm) || /(njia za malipo|mnakubali m-pesa|airtel|halopesa|mixx|payment method)/.test(norm)) {
    return "Unaweza kuweka salio moja kwa moja kwenye /dashboard/add-funds kupitia simu yako (USSD Push) kwa M-Pesa, Airtel Money, Mixx by Yas au HaloPesa (kuanzia TZS 1,000), na salio linaingia papo hapo.";
  }
  if (/(muda gani|inaanza lini|linachukua muda|haraka gani|how long|delivery time)/.test(norm)) {
    return "Oda nyingi zinaanza ndani ya dakika 0 hadi saa 2 baada ya kuwekwa, na hali yake inasasishwa live kwenye /dashboard/orders.";
  }
  if (/(ikishindikana|refund|rejesha|kurudishwa|cancelled|partial|withdraw|kutoa pesa|kutoa salio|cash out)/.test(norm)) {
    return "Oda ikighairiwa (Cancelled) au kukamilika sehemu (Partial), salio linarudishwa kwenye wallet yako ndani ya mfumo ili utumie kuagiza huduma nyingine. Kumbuka: baada ya kuweka salio kwenye wallet, hatuna huduma ya kurudisha pesa taslimu (No Refund) wala kutoa pesa (No Withdraw) — salio ni kwa ajili ya huduma zilizopo kwenye mfumo pekee (isipokuwa salio la kamisheni za Affiliate /dashboard/affiliate).";
  }
  if (/(ripoti tatizo|report issue|msaada wa picha|screenshot|24|48)/.test(norm)) {
    return "Kama umejaribu Kuzafasta AI na bado tatizo halijatatulika, fungua ukurasa wa Ripoti Tatizo (/dashboard/report), chagua tatizo lako, andika maelezo safi chini ya maneno 400 na uambatanishe angalau screenshot 1 hadi 3 — timu itakujibu ndani ya masaa 24 hadi 48.";
  }
  if (/(punguzo|discount|10k|oda kubwa|jumla|bulk)/.test(norm)) {
    return "Ndiyo! Oda kuanzia 10,000+ zinapata punguzo kiotomatiki kwenye /dashboard/new-order: 10K+ (hadi 5%), 25K+ (hadi 10%), 50K+ (hadi 15%), na 100K+ (hadi 20%) kadiri huduma inavyoruhusu.";
  }
  if (/(jisajili|fungua akaunti|ingia|login|register|google|pin|sign up)/.test(norm) && !/(nimeweka|oda|salio)/.test(norm)) {
    return "Kujisajili ni bure kwenye /register (unaweka jina, namba ya simu na PIN ya tarakimu 4, au bofya Continue with Google). Kama tayari una akaunti, ingia kupitia /login.";
  }
  return null;
}

async function handleDepositCheck(userText: string): Promise<string> {
  const reference = extractReference(userText);
  const res = (await executeAiTool("check_and_credit_deposit", reference ? { reference } : {})) as {
    ok?: boolean;
    loggedIn?: boolean;
    error?: string;
    checkedCount?: number;
    creditedAmount?: number;
    balance?: number;
    details?: { reference?: string; txStatus?: string; gatewayStatus?: string; amount?: number }[];
  };

  if (res.loggedIn === false) {
    return "Ili nikague malipo yako, tafadhali ingia kwanza kwenye akaunti yako kupitia /login (kwa namba yako ya simu), kisha niulize tena hapa.";
  }
  if (!res.ok) {
    return res.error || "Samahani, imeshindikana kukagua malipo kwa sasa. Jaribu tena muda mfupi ujao.";
  }
  if (Number(res.creditedAmount ?? 0) > 0) {
    return `Hongera! Malipo yako yamehakikiwa na ${formatTZS(res.creditedAmount)} imeongezwa kwenye wallet yako. Salio lako jipya ni ${formatTZS(res.balance ?? 0)}.`;
  }
  if ((res.checkedCount ?? 0) === 0) {
    return `Sijaona muamala wowote unaosubiri (pending) kwenye akaunti yako. Salio lako la sasa ni ${formatTZS(res.balance ?? 0)}. Kama umelipa hivi punde, subiri sekunde chache kisha nitumie reference yake.`;
  }

  const first = res.details?.[0];
  return `Nimekagua muamala ${first?.reference ?? ""} (${formatTZS(first?.amount ?? 0)}), bado unaonyesha hali ya kusubiri (${first?.gatewayStatus ?? "PENDING"}). Hakikisha umethibitisha PIN kwenye simu yako, kisha niambie nikague tena baada ya sekunde chache.`;
}

async function handleAccountSummary(asksOrders: boolean, specificOrderId?: number): Promise<string> {
  const res = (await executeAiTool(
    "get_my_account",
    specificOrderId ? { order_id: specificOrderId } : {},
  )) as AccountSnapshot;
  if (res.loggedIn === false) {
    return "Hujaingia kwenye akaunti bado. Ingia kupitia /login ili uone salio na oda zako.";
  }
  if (!res.ok || !res.profile) {
    return res.error || "Imeshindikana kupata taarifa za akaunti kwa sasa.";
  }

  if (specificOrderId && res.specificOrder) {
    const o = res.specificOrder;
    const remNote = o.remains !== null ? ` · Zilizobaki: ${formatNumber(o.remains)}` : "";
    return `Oda #${o.id} (${o.service_name}): Hali ya sasa ni **${o.status.toUpperCase()}** (${formatNumber(o.quantity)} · ${formatTZS(o.cost)}${remNote}).`;
  }

  const orders = res.recentOrders ?? [];
  if (asksOrders && orders.length > 0) {
    const lines = orders
      .slice(0, 4)
      .map((o) => `• Oda #${o.id}: ${o.service_name} (${formatNumber(o.quantity)}) — ${o.status.toUpperCase()} (${formatTZS(o.cost)})`);
    return `Salio lako ni ${formatTZS(res.profile.balance ?? 0)}.\n\nOda zako za hivi karibuni:\n${lines.join("\n")}`;
  }

  const affPart =
    Number(res.profile.affiliate_balance ?? 0) > 0
      ? ` Salio la Affiliate (5%): ${formatTZS(res.profile.affiliate_balance)}.`
      : "";
  return `Habari ${res.profile.full_name || "mteja"}! Salio lako la wallet ni ${formatTZS(res.profile.balance ?? 0)}.${affPart} Una jumla ya oda ${orders.length} za hivi karibuni (/dashboard/orders).`;
}

async function handleServiceList(platform?: string, serviceType?: string): Promise<string> {
  const res = (await executeAiTool("list_services", platform ? { platform } : {})) as {
    ok?: boolean;
    services?: ServiceRow[];
    error?: string;
  };
  if (!res.ok || !res.services) {
    return res.error || "Imeshindikana kupata orodha ya huduma kwa sasa.";
  }

  let rows = res.services;
  if (serviceType) {
    const typed = rows.filter((s) => s.name.toLowerCase().includes(serviceType));
    if (typed.length > 0) rows = typed;
  }

  if (rows.length === 0) {
    return "Kwa sasa hakuna huduma inayolingana na ulichochagua. Angalia huduma zote kwenye /dashboard/new-order.";
  }

  const shown = rows.slice(0, platform ? 8 : 6);
  const lines = shown.map((s) => {
    const minCost = Math.round(((Number(s.rate_per_1000) * s.min_quantity) / 1000) * 100) / 100;
    return `• ${s.name}: anza na ${formatTZS(minCost)} (${formatNumber(s.min_quantity)}) • ${formatTZS(s.rate_per_1000)} kwa 1,000`;
  });

  const extra =
    rows.length > shown.length
      ? `\n\nKuna jumla ya huduma ${rows.length}. Taja mtandao (mfano "bei za Instagram" au "bei za TikTok") au fungua /dashboard/new-order kuona zote.`
      : `\n\nOda kuanzia 10,000+ zinapata punguzo hadi 20%! Niambie huduma unayotaka na link yako nikuwekee oda.`;

  return `Hizi ni bei za sasa za Kuzafasta:\n${lines.join("\n")}${extra}`;
}

async function handleOrderAssistant(history: ChatMessage[]): Promise<string | null> {
  const lastText = history[history.length - 1]?.text ?? "";
  const contextText = history.slice(-6).map((m) => m.text).join(" ");

  const listRes = (await executeAiTool("list_services", {})) as {
    ok?: boolean;
    services?: ServiceRow[];
  };
  const services = listRes.services ?? [];
  if (!listRes.ok || services.length === 0) return null;

  const platform = detectPlatform(lastText) ?? detectPlatform(contextText);
  const serviceType = detectServiceType(lastText) ?? detectServiceType(contextText);
  const url = extractUrl(lastText) ?? extractUrl(contextText);
  const budget = extractBudgetTzs(lastText) ?? extractBudgetTzs(contextText);
  const explicitQty = extractQuantity(lastText) ?? extractQuantity(contextText);

  const matched = findBestService(services, platform, serviceType);

  if (!matched) {
    return (
      "Nitafurahi kukuwekea oda! Niambie:\n" +
      "1. Mtandao na huduma (mfano: Instagram Followers, TikTok Views, YouTube Subscribers)\n" +
      "2. Idadi au bajeti yako ya TZS (mfano: 1,000 au TZS 5,000)\n" +
      "3. Link ya profile/post/video (https://...)"
    );
  }

  let quantity = explicitQty ?? 0;
  if (!quantity && budget && budget > 0) {
    quantity = Math.floor((budget * 1000) / Number(matched.rate_per_1000));
  }

  if (!quantity) {
    const minCost = Math.round(((Number(matched.rate_per_1000) * matched.min_quantity) / 1000) * 100) / 100;
    return `Nimepata **${matched.name}** (anza na ${formatTZS(minCost)} kwa ${formatNumber(matched.min_quantity)}, au ${formatTZS(matched.rate_per_1000)} kwa 1,000). Unahitaji idadi gani au una bajeti ya TZS ngapi?`;
  }

  if (quantity < matched.min_quantity || quantity > matched.max_quantity) {
    return `Kwa **${matched.name}**, idadi inapaswa kuwa kati ya ${formatNumber(matched.min_quantity)} na ${formatNumber(matched.max_quantity)}. Rekebisha idadi au bajeti yako nikuwekee oda.`;
  }

  const quote = calcBulkDiscount(
    Number(matched.rate_per_1000),
    quantity,
    matched.maxSafeDiscountPct ?? 0,
  );

  if (!url) {
    const discountNote =
      quote.discountPct > 0
        ? ` (tayari ina punguzo la -${quote.discountPct}%, umeokoa ${formatTZS(quote.savedTzs)})`
        : "";
    return `Muhtasari wa oda yako:\n• Huduma: ${matched.name}\n• Idadi: ${formatNumber(quantity)}\n• Gharama: ${formatTZS(quote.finalCost)}${discountNote}\n\nTafadhali nitumie **link** sahihi (inayoanza na https://...) ili nikamilishe oda yako sasa hivi!`;
  }

  const normLast = normalizeText(lastText);
  const confirmedOrReady =
    Boolean(extractUrl(lastText)) ||
    /(weka|agiza|ndiyo|ndio|sawa|fanya|thibitisha|kamilisha|confirm|yes)/.test(normLast) ||
    (platform !== undefined && quantity >= matched.min_quantity);

  if (!confirmedOrReady) {
    return `Je, nikamilishe oda hii sasa?\n• Huduma: ${matched.name}\n• Idadi: ${formatNumber(quantity)}\n• Link: ${url}\n• Gharama: ${formatTZS(quote.finalCost)}\n\nJibu "Ndiyo weka" au tuma marekebisho.`;
  }

  const placed = (await executeAiTool("place_order_for_user", {
    service_id: matched.id,
    link: url,
    quantity,
  })) as {
    ok?: boolean;
    loggedIn?: boolean;
    error?: string;
    order?: { id: number; cost: number };
    discountPct?: number;
    savedTzs?: number;
    newBalance?: number;
  };

  if (placed.loggedIn === false) {
    return "Ili nikuwekee oda na kukata salio lako, tafadhali ingia kwanza kwenye /login kisha nitumie ujumbe huo tena.";
  }
  if (!placed.ok || !placed.order) {
    return placed.error || "Imeshindikana kuweka oda. Hakikisha salio linatosha (/dashboard/add-funds) na link ni sahihi.";
  }

  const savedPart =
    Number(placed.savedTzs ?? 0) > 0
      ? ` Umeokoa ${formatTZS(placed.savedTzs)} (-${placed.discountPct}%).`
      : "";
  return `Oda #${placed.order.id} imewekwa kikamilifu! ${formatTZS(placed.order.cost)} imekatwa.${savedPart} Salio lililobaki ni ${formatTZS(placed.newBalance ?? 0)}.`;
}

/**
 * AI wa ndani ya mfumo (bila gharama ya credit za nje).
 * Hushughulikia majukumu yote ya msingi ya Kuzafasta kabla ya kuhitaji AI ya nje.
 * Hurejesha `null` pekee kama swali linahitaji ufafanuzi mpana/mpangilio wa nje.
 */
export async function tryLocalAiResponse(history: ChatMessage[]): Promise<LocalAiMatch | null> {
  const lastText = history[history.length - 1]?.text?.trim() ?? "";
  if (!lastText) return null;

  const norm = normalizeText(lastText);

  if (isSimpleGreeting(norm)) {
    return {
      reply:
        "Habari! Karibu Kuzafasta AI. Unaweza kuandika, kupakia **picha/screenshot**, au kurekodi **voice note**. Naweza kukusaidia:\n• Kuona bei za huduma zote\n• Kukagua malipo na kusoma screenshot ya muamala\n• Kukagua salio, oda, Affiliate (5%) na Reseller API\n• Kukuwekea oda papo hapo",
    };
  }

  // 1. Kagua malipo ya Add Funds
  if (
    /(haijaingia|haijafika|haijakubali|nimeweka pesa|nimefanya malipo|kagua malipo|kagua muamala|add funds|muamala wangu|nimelipa|missing deposit|check payment)/.test(
      norm,
    ) ||
    Boolean(extractReference(lastText))
  ) {
    return { reply: await handleDepositCheck(lastText) };
  }

  // 2. Kagua oda mahususi (#12) au salio / oda za mtumiaji
  const orderIdMatch = lastText.match(/\boda\s*#?(\d{1,7})\b|\border\s*#?(\d{1,7})\b/i);
  const specificOrderId = orderIdMatch ? Number(orderIdMatch[1] || orderIdMatch[2]) : undefined;
  if (
    specificOrderId ||
    /(salio langu|salio ni|my balance|akaunti yangu|oda zangu|my orders|historia ya oda)/.test(norm)
  ) {
    const asksOrders = /(oda|order|historia|status)/.test(norm);
    return { reply: await handleAccountSummary(asksOrders, specificOrderId) };
  }

  // 3. Mafunzo Rasmi ya Admin (Knowledge Base - 0 Gemini cost)
  const kbEntries = await getActiveAiKnowledge();
  const kbHit = matchKnowledgeEntry(lastText, kbEntries);
  if (kbHit && !/(niwekee|agiza|weka oda|nataka kuweka)/.test(norm)) {
    return {
      reply: kbHit.answer,
      matchedKbId: kbHit.id,
      imageUrl: kbHit.image_url ?? undefined,
    };
  }

  // 4. Maswali ya moja kwa moja ya FAQ (SW + EN)
  const faq = matchFaq(norm);
  if (faq && !/(niwekee|agiza|weka oda|nataka kuweka)/.test(norm)) {
    return { reply: faq };
  }

  // 5. Ombi la kuweka oda (au mwendelezo wa oda iliyoanzishwa kwenye chat)
  const prevAssistant = history.length >= 2 ? history[history.length - 2]?.text ?? "" : "";
  const inOrderFlow =
    /link.*nikamilishe|nikamilishe oda|bajeti ya tzs ngapi|idadi gani/i.test(prevAssistant) &&
    (Boolean(extractUrl(lastText)) ||
      Boolean(extractBudgetTzs(lastText)) ||
      Boolean(extractQuantity(lastText)) ||
      /^(ndiyo|ndio|sawa|weka|agiza|fanya)\b/i.test(norm.trim()));

  const hasOrderVerb =
    /(weka oda|niwekee|nisaidie kuweka oda|nataka kuagiza|agiza|nunua|place order|buy |nataka (?:followers|likes|views|subscribers|comments|members|watch\s*time|watchtime|visitors|traffic))/.test(
      norm,
    ) || Boolean(extractUrl(lastText));

  if (hasOrderFlowOrDetails(hasOrderVerb, inOrderFlow)) {
    const orderReply = await handleOrderAssistant(history);
    if (orderReply) return { reply: orderReply };
  }

  // 6. Orodha ya huduma na bei
  const platform = detectPlatform(lastText);
  const serviceType = detectServiceType(lastText);
  if (
    /(bei|huduma|gharama|kiasi gani|ngapi|orodha|list|prices|cost|how much)/.test(norm) &&
    (platform !== undefined || serviceType !== undefined || /(huduma|bei za huduma|bei zikoje|services)/.test(norm))
  ) {
    return { reply: await handleServiceList(platform, serviceType) };
  }

  return null;
}

function hasOrderFlowOrDetails(hasOrderVerb: boolean, inOrderFlow: boolean) {
  return hasOrderVerb || inOrderFlow;
}

/**
 * Jibu la akiba kama AI ya nje haina kifurushi / haipatikani.
 */
export async function buildLocalFallbackReply(lastUserText: string): Promise<string> {
  const platform = detectPlatform(lastUserText);
  const serviceType = detectServiceType(lastUserText);
  if (platform || serviceType) {
    return handleServiceList(platform, serviceType);
  }

  return (
    "Samahani, sijapata swali lako moja kwa moja, lakini niko tayari kukusaidia!\n\n" +
    "Unaweza kuniandikia mfano:\n" +
    "• \"Bei za Instagram followers\"\n" +
    "• \"Nimeweka pesa haijaingia\"\n" +
    "• \"Salio langu ni ngapi?\"\n" +
    "• \"Niwekee TikTok views 10,000 https://...\"\n\n" +
    "Au fungua moja kwa moja /dashboard/new-order kuweka oda yako."
  );
}
