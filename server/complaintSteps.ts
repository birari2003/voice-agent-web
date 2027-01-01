import type { AssistantReply, AssistantRequest, Citizen, Draft, Language } from "./groq.ts";
import { askedDay, type AskedDay, dayOfComplaint } from "./complaintDays.ts";

/**
 * Everything Gargee can say without the AI. Groq only works out what the citizen means;
 * the questions, the confirmation and the status come from here. That keeps replies short,
 * saves tokens, and no complaint is registered without a name and an address.
 *
 * The place is one single answer: the draft keeps the whole address in `locality`.
 */

type Texts = Record<Language, string>;

const ASK_PROBLEM: Texts = {
  en: "What is the problem?",
  as: "সমস্যাটো কি?",
  bn: "সমস্যাটা কী?",
  hi: "समस्या क्या है?",
};
const ASK_DETAIL: Record<Language, (what: string) => string> = {
  en: (what) => `Please tell me your ${what}.`,
  as: (what) => `আপোনাৰ ${what} কওক।`,
  bn: (what) => `আপনার ${what} বলুন।`,
  hi: (what) => `अपना ${what} बताइए।`,
};
const DETAIL_NAMES: Record<"name" | "address" | "pincode", Texts> = {
  name: { en: "name", as: "নাম", bn: "নাম", hi: "नाम" },
  address: { en: "full address", as: "সম্পূৰ্ণ ঠিকনা", bn: "পুরো ঠিকানা", hi: "पूरा पता" },
  pincode: { en: "pincode", as: "পিনকোড", bn: "পিনকোড", hi: "पिनकोड" },
};
const ASK_REGISTER: Texts = {
  en: "Shall I register it?",
  as: "পঞ্জীয়ন কৰিমনে?",
  bn: "নথিভুক্ত করব?",
  hi: "दर्ज करूँ?",
};
/** Without a number: the app creates it afterwards. */
const REGISTERED: Texts = {
  en: "Registered in this demo app.",
  as: "এই ডেমো এপত পঞ্জীয়ন হ’ল।",
  bn: "এই ডেমো অ্যাপে নথিভুক্ত হয়েছে।",
  hi: "इस डेमो ऐप में दर्ज हो गई।",
};
/** Said right after a complaint is registered. */
const ANYTHING_ELSE: Texts = {
  en: "Can I help you with anything else?",
  as: "আন কিবা সহায় কৰিব পাৰোঁ নেকি?",
  bn: "আর কোনো সাহায্য করতে পারি?",
  hi: "क्या मैं आपकी और कोई मदद कर सकती हूँ?",
};
const GOODBYE: Texts = {
  en: "Okay, thank you! Have a nice day.",
  as: "ঠিক আছে, ধন্যবাদ! আপোনাৰ দিনটো শুভ হওক।",
  bn: "ঠিক আছে, ধন্যবাদ! আপনার দিন শুভ হোক।",
  hi: "ठीक है, धन्यवाद! आपका दिन शुभ हो।",
};
const ASK_CORRECTION: Texts = {
  en: "What should I correct?",
  as: "কি শুধৰাম?",
  bn: "কী ঠিক করব?",
  hi: "क्या सुधारूँ?",
};
const CANCELLED: Texts = {
  en: "Okay, cancelled.",
  as: "ঠিক আছে, বাতিল কৰিলোঁ।",
  bn: "ঠিক আছে, বাতিল করলাম।",
  hi: "ठीक है, रद्द कर दिया।",
};
const GREETING: Texts = {
  en: "Hello! What is the problem?",
  as: "নমস্কাৰ! সমস্যাটো কি?",
  bn: "নমস্কার! সমস্যাটা কী?",
  hi: "नमस्ते! समस्या क्या है?",
};
const EMERGENCY: Texts = {
  en: "This is dangerous. Stay safe and call 112 now.",
  as: "এয়া বিপদজনক। নিৰাপদে থাকক আৰু এতিয়াই ১১২ নম্বৰত ফোন কৰক।",
  bn: "এটা বিপজ্জনক। নিরাপদে থাকুন আর এখনই ১১২ নম্বরে ফোন করুন।",
  hi: "यह खतरनाक है। सुरक्षित रहें और अभी 112 पर फ़ोन करें।",
};
const NOT_UNDERSTOOD: Texts = {
  en: "Sorry, please say that again.",
  as: "অনুগ্ৰহ কৰি আকৌ কওক।",
  bn: "অনুগ্রহ করে আবার বলুন।",
  hi: "कृपया फिर से कहिए।",
};
const DAY_NAMES: Record<number, Texts> = {
  0: { en: "Today", as: "আজি", bn: "আজ", hi: "आज" },
  1: { en: "Yesterday", as: "যোৱাকালি", bn: "গতকাল", hi: "कल" },
  2: { en: "Day before yesterday", as: "পৰহি", bn: "পরশু", hi: "परसों" },
};
const NO_COMPLAINTS: Texts = {
  en: "no complaints were registered.",
  as: "কোনো অভিযোগ পঞ্জীয়ন হোৱা নাছিল।",
  bn: "কোনো অভিযোগ নথিভুক্ত হয়নি।",
  hi: "कोई शिकायत दर्ज नहीं हुई।",
};
/** Statuses as Gargee should say them; the app stores the English labels. */
const IN_PROGRESS: Texts = { en: "work is in progress", as: "কাম চলি আছে", bn: "কাজ চলছে", hi: "काम जारी है" };
export const SPOKEN_STATUS: Record<string, Texts> = {
  "Demo Submitted": {
    en: "registered, work has not started",
    as: "পঞ্জীয়ন হৈছে, কাম আৰম্ভ হোৱা নাই",
    bn: "নথিভুক্ত, কাজ শুরু হয়নি",
    hi: "दर्ज है, काम शुरू नहीं हुआ",
  },
  "Under Review (Demo)": IN_PROGRESS,
  "Assigned (Demo)": IN_PROGRESS,
  "Resolved (Demo)": { en: "resolved", as: "সমাধান হৈছে", bn: "সমাধান হয়েছে", hi: "हल हो गई है" },
};
/** What citizens are told when they ask how long it takes. */
const RESOLUTION_TIME: Texts = {
  en: "It will be resolved within 48 hours.",
  as: "৪৮ ঘণ্টাৰ ভিতৰত সমাধান হ’ব।",
  bn: "৪৮ ঘণ্টার মধ্যে সমাধান হবে।",
  hi: "48 घंटे के अंदर हल हो जाएगी।",
};
const ALREADY_RESOLVED: Texts = {
  en: "It is already resolved.",
  as: "ইতিমধ্যে সমাধান হৈছে।",
  bn: "আগেই সমাধান হয়ে গেছে।",
  hi: "यह पहले ही हल हो चुकी है।",
};
const PROBLEM_NAMES: Record<string, Texts> = {
  Electricity: { en: "electricity problem", as: "বিদ্যুতৰ সমস্যা", bn: "বিদ্যুতের সমস্যা", hi: "बिजली की समस्या" },
  "Garbage Collection": { en: "garbage problem", as: "জাৱৰৰ সমস্যা", bn: "আবর্জনার সমস্যা", hi: "कचरे की समस्या" },
  "Road Issue": { en: "road problem", as: "পথৰ সমস্যা", bn: "রাস্তার সমস্যা", hi: "सड़क की समस्या" },
  "Water Supply": { en: "water problem", as: "পানীৰ সমস্যা", bn: "জলের সমস্যা", hi: "पानी की समस्या" },
  Streetlight: { en: "streetlight problem", as: "পথৰ লাইটৰ সমস্যা", bn: "রাস্তার আলোর সমস্যা", hi: "स्ट्रीट लाइट की समस्या" },
  Drainage: { en: "drainage problem", as: "নলা-নৰ্দমাৰ সমস্যা", bn: "ড্রেনেজের সমস্যা", hi: "ड्रेनेज की समस्या" },
};
const OTHER_PROBLEM: Texts = { en: "other problem", as: "অন্য সমস্যা", bn: "অন্য সমস্যা", hi: "अन्य समस्या" };
const COMPLAINT_NUMBER: Texts = {
  en: "Complaint number",
  as: "অভিযোগ নম্বৰ",
  bn: "অভিযোগ নম্বর",
  hi: "शिकायत नंबर",
};

/** Sounds and words that are not a place, a name or an address, even together. */
const FILLER_WORDS = new Set(
  ("uh um umm hmm ah er my our the in area locality place here home house name address " +
    "अ आ अं उम हम्म मेरे मेरा मेरी हमारे हमारा इलाके इलाका इलाक़े इलाक़ा में यहाँ यहां घर नाम पता " +
    "অ আ উম মোৰ আমাৰ এলেকা এলেকাত ইয়াত ঘৰ নাম ঠিকনা আমার আমাদের এলাকা এলাকায় এখানে বাড়ি ঠিকানা assam असम आसाम অসম").split(" "),
);
const NOT_GIVEN =
  /not (given|provided|known|available|specified)|unknown|^n\/?a$|^none$|नहीं (दिया|बताया|पता|मालूम)|अज्ञात|দিয়া নাই|দিয়া হোৱা নাই|কোৱা নাই|দেওয়া হয়নি|বলা হয়নি|জানা নেই|অজ্ঞাত/i;

/** Empties a value that does not really tell anything, such as "अ" or "not given". */
export function cleanDetail(value: string): string {
  const text = value.trim().normalize("NFC");
  const words = text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const useful = words.some((word) => !FILLER_WORDS.has(word) && (word.length > 1 || /\p{N}/u.test(word)));
  return useful && !NOT_GIVEN.test(text) ? text : "";
}

/** True when the place was copied from an older complaint instead of said by the citizen. */
function isFromOldComplaint(locality: string, req: AssistantRequest): boolean {
  const place = locality.toLowerCase();
  const said = [req.message, ...req.history.filter((h) => h.role === "user").map((h) => h.content)];
  return (
    req.complaints.some((item) => item.location?.trim().toLowerCase() === place) &&
    !said.some((text) => text.toLowerCase().includes(place))
  );
}

/** What Groq found in the latest message. Empty when the citizen did not say it. */
export interface Understood {
  intent: "complaint" | "status" | "time" | "cancel" | "emergency" | "other";
  reply: string;
  lang: Language;
  category: string;
  problem: string;
  name: string;
  address: string;
  pincode: string;
  id: string;
  agrees: boolean;
}

const EMPTY_DRAFT: Draft = {
  category: "",
  locality: "",
  district: "",
  summary: "",
  citizenName: "",
  address: "",
  pincode: "",
};

function answer(
  language: Language,
  reply: string,
  intent: AssistantReply["intent"],
  draft: Draft | null,
  extra: { register?: boolean; done?: boolean; ready?: boolean; trackingId?: string } = {},
): AssistantReply {
  return {
    language,
    reply,
    intent,
    conversationDone: Boolean(extra.done),
    needsOfficialVerification: false,
    trackingQueryId: extra.trackingId ?? "",
    complaintDraft: {
      ...(draft ?? EMPTY_DRAFT),
      readyToConfirm: Boolean(extra.ready),
      shouldRegisterDemo: Boolean(extra.register),
    },
    suggestedFollowUps: [],
  };
}

const lastReply = (req: AssistantRequest) =>
  req.history.filter((h) => h.role === "assistant").at(-1)?.content.trim() ?? "";
/** The language of the confirmation question, when that was the last thing said. */
const askedToConfirmIn = (req: AssistantRequest) =>
  (Object.keys(ASK_REGISTER) as Language[]).find((lang) => lastReply(req).endsWith(ASK_REGISTER[lang]));
/** The language of "anything else?", when that was the last thing said. */
const askedForMoreIn = (req: AssistantRequest) =>
  (Object.keys(ANYTHING_ELSE) as Language[]).find((lang) => lastReply(req).endsWith(ANYTHING_ELSE[lang]));
const register = (lang: Language, draft: Draft | null) =>
  answer(lang, `${REGISTERED[lang]} ${ANYTHING_ELSE[lang]}`, "civic_complaint", draft, { register: true });
const sayGoodbye = (lang: Language) => answer(lang, GOODBYE[lang], "general_info", null, { done: true });
const isComplete = (d: Draft | null) =>
  Boolean(d?.category && d.locality && d.citizenName);

/** The detail Gargee's last question asked for. */
export const askedDetail = (req: AssistantRequest) =>
  (Object.keys(DETAIL_NAMES) as Array<keyof typeof DETAIL_NAMES>).find((detail) =>
    (Object.keys(ASK_PROBLEM) as Language[]).some((lang) =>
      lastReply(req).endsWith(ASK_DETAIL[lang](DETAIL_NAMES[detail][lang])),
    ),
  );

const wasAskedFor = (detail: keyof typeof DETAIL_NAMES, req: AssistantRequest) =>
  req.history.some(
    (h) =>
      h.role === "assistant" &&
      Object.values(DETAIL_NAMES[detail]).some((words) => h.content.includes(words)),
  );

/** "Beltola" alone is only an area; it is accepted once the full address has been asked for. */
function isAddressEnough(address: string, req: AssistantRequest): boolean {
  if (!address) return false;
  if (address === req.citizen?.locality) return true;
  return wasAskedFor("address", req) || /\p{N}/u.test(address) || address.split(/\s+/).length >= 3;
}

/** The next short question, or the confirmation once everything is known. */
function continueComplaint(draft: Draft, req: AssistantRequest, lang: Language): AssistantReply {
  if (!draft.category) return answer(lang, ASK_PROBLEM[lang], "civic_complaint", draft);

  // One short question at a time; the citizen may still say everything at once
  const missing = [
    !draft.citizenName && DETAIL_NAMES.name[lang],
    !isAddressEnough(draft.locality, req) && DETAIL_NAMES.address[lang],
    // Asked once only: a complaint is accepted without it
    !draft.pincode &&
      !wasAskedFor("pincode", req) &&
      draft.locality !== req.citizen?.locality &&
      DETAIL_NAMES.pincode[lang],
  ].find(Boolean);
  if (missing) return answer(lang, ASK_DETAIL[lang](missing), "civic_complaint", draft);

  const details = [draft.citizenName, draft.locality, draft.pincode.split("").join(" ")]
    .filter(Boolean)
    .join(", ");
  const stop = lang === "en" ? "." : "।";
  return answer(lang, `${details}${stop} ${ASK_REGISTER[lang]}`, "civic_complaint", draft, { ready: true });
}

/** Adds the exact address to an area given earlier; a correction replaces the old address. */
function mergeAddress(heard: string, req: AssistantRequest): string {
  const before = req.pendingComplaint?.locality ?? "";
  const correcting =
    before === req.citizen?.locality ||
    askedToConfirmIn(req) ||
    Object.values(ASK_CORRECTION).includes(lastReply(req));
  if (!heard || !before || correcting || heard.includes(before)) return heard || before;
  return before.includes(heard) ? before : `${heard}, ${before}`;
}

/** Only the number, the problem and its status. The last four digits are read one by one. */
function tellStatus(item: Record<string, string>, req: AssistantRequest, lang: Language): AssistantReply {
  const number = item.id.slice(-4).split("").join(" ");
  const problem = (PROBLEM_NAMES[item.category] ?? OTHER_PROBLEM)[lang];
  const status = SPOKEN_STATUS[item.status]?.[lang] ?? item.status;
  const stop = lang === "en" ? "." : "।";
  const registrant = citizenOf(item);
  const name = registrant ? `${registrant.citizenName}, ` : "";
  // A caller who is known stays the same, with the address they gave last, unless they say a number
  const isMeant = !req.citizen || complaintByNumber(plainDigits(req.message), req) === item;
  const citizen = isMeant ? registrant : undefined;
  const told = `${name}${COMPLAINT_NUMBER[lang]} ${number}, ${problem}, ${status}${stop}`;
  const extra = { trackingId: item.id };
  if (!req.pendingComplaint?.category) {
    return { ...answer(lang, told, "track_complaint", req.pendingComplaint, extra), citizen };
  }
  // In the middle of a new complaint: go on with it, now knowing who is calling
  const caller = citizen ?? req.citizen;
  const next = askAgain(withCitizen(req.pendingComplaint, caller), { ...req, citizen: caller }, lang);
  return { ...next, reply: `${told} ${next.reply}`, trackingQueryId: item.id, citizen };
}

/** The open question of the complaint once more, after the citizen asked something else. */
function askAgain(draft: Draft, req: AssistantRequest, lang: Language): AssistantReply {
  // Without her last question, or she would count its details as already asked for
  const last = req.history.findLastIndex((h) => h.role === "assistant");
  return continueComplaint(draft, { ...req, history: req.history.filter((_, i) => i !== last) }, lang);
}

/** Who registered a complaint. Sample complaints do not tell. */
function citizenOf(item: Record<string, string>): Citizen | undefined {
  if (!item.citizenName || !item.location) return undefined;
  return { citizenName: item.citizenName, locality: item.location, pincode: item.pincode };
}

/** Fills in what the citizen has not said for this complaint. */
function withCitizen(draft: Draft | null, citizen?: Citizen | null): Draft {
  const known = draft ?? EMPTY_DRAFT;
  if (!citizen) return known;
  const locality = known.locality || citizen.locality;
  // A pincode belongs to its address
  const pincode = known.pincode || (locality === citizen.locality ? citizen.pincode : "");
  return { ...known, citizenName: known.citizenName || citizen.citizenName, locality, pincode };
}

/** "4 4 1 7" and "4417" are both the number; a longer one, such as a pincode, is not. */
function complaintByNumber(said: string, req: AssistantRequest) {
  const digits = said.replace(/(?<=\d)[\s-]+(?=\d)/g, "");
  return req.complaints.find((c) =>
    new RegExp(`(^|\\D|2026)${c.id.slice(-4)}(?!\\d)`).test(digits),
  );
}

/** "Use the same details", "my previous complaint": about the person, not "the road broke last week". */
const SAME_DETAILS =
  /\b(same|previous|earlier|last|old) (name|address|details?|information|complaints?|person)\b|(पिछल|पुरान|वही)\S* (नाम|पता|जानकारी|डिटेल|शिकायत)|(আগৰ|আগের|একেই|একই|পুৰণি|পুরনো|পুরোনো) (নাম|ঠিকনা|ঠিকানা|তথ্য|অভিযোগ)/iu;

/** Words that say which problem an earlier complaint was about. */
const NAMES_A_PROBLEM =
  /garbage|waste|trash|electric|power|light|water|road|pothole|drain|kachra|bijli|paani|sadak|कचर|कूड़|बिजली|लाइट|पानी|सड़क|नाली|ड्रेनेज|জাৱৰ|আৱৰ্জনা|আবর্জনা|বিদ্যু|কাৰেণ্ট|কারেন্ট|লাইট|আলো|পানী|পানি|জল|পথ|ৰাস্তা|রাস্তা|নলা|নর্দমা|ড্রেন/iu;

/** The complaint whose name and address a new one should use: by its number, else the newest. */
function mentionedForDetails(req: AssistantRequest) {
  const said = plainDigits(req.message.normalize("NFC"));
  const byNumber = complaintByNumber(said, req);
  if (byNumber) return byNumber;
  // They have already said who they are, or "the same problem as before" without meaning a person
  if (req.citizen || !SAME_DETAILS.test(said)) return undefined;
  return req.complaints.find((c) => c.citizenName);
}

const COMPLAINT_WORD =
  /complain|status|शिकायत|कंप्लेंट|कम्प्लेंट|कंप्लेन|स्टेटस|स्थिति|shikayat|অভিযোগ|কমপ্লেইন|কমপ্লেন|ষ্টেটাছ|স্ট্যাটাস|অবস্থা|স্থিতি/iu;
const PREVIOUS =
  /\b(previous|earlier|last|old|older|before|pichhl\w*|pichl\w*|purani)\b|पिछल|पुरान|पहले|আগৰ|আগের|পূৰ্বৰ|পূর্বের|পুৰণি|পুরনো|পুরোনো|গত (অভিযোগ|কমপ্লে)/iu;

/** Names are heard differently each time, so one equal word or the same pincode is enough. */
function isFromCaller(item: Record<string, string>, { citizen }: AssistantRequest): boolean {
  if (!citizen || !item.citizenName) return false;
  const words = (name: string) => name.toLowerCase().split(/\s+/);
  return (
    words(item.citizenName).some((word) => words(citizen.citizenName).includes(word)) ||
    Boolean(item.pincode && item.pincode === citizen.pincode)
  );
}

/** The earlier complaint the citizen means: by its number, by problem or name, else by its age. */
function mentionedComplaint(heard: Understood, req: AssistantRequest) {
  const said = plainDigits(req.message.normalize("NFC"));
  const byNumber = complaintByNumber(said, req);
  if (byNumber) return byNumber;

  const isPrevious = PREVIOUS.test(said);
  // "My previous complaint" right after registering one is the one before it
  const current = req.complaints[0]?.registeredNow ? req.complaints[0] : undefined;
  const earlier = isPrevious && current ? req.complaints.slice(1) : req.complaints;

  const id = heard.id.replace(/\D/g, "").slice(-4);
  const guess = id ? req.complaints.find((c) => c.id.endsWith(id)) : undefined;
  const isNamed = req.complaints.some(
    (c) => c.citizenName && said.toLowerCase().includes(c.citizenName.toLowerCase()),
  );
  if (/\d/.test(said) || isNamed || NAMES_A_PROBLEM.test(said)) {
    if (!guess || earlier.includes(guess)) return guess;
    return earlier.find((c) => c.category === guess.category);
  }
  // The AI does not reliably take the right one for "my previous complaint"
  if (!guess && !isPrevious) return undefined;
  return earlier.find((c) => isFromCaller(c, req)) ?? earlier[0];
}

/** "Yesterday's complaints": all of that day, only with their number and status. */
function tellDay({ day, daysAgo }: AskedDay, req: AssistantRequest, lang: Language): AssistantReply {
  const ofDay = req.complaints.filter((c) => dayOfComplaint(c.registeredOn) === day);
  const own = ofDay.filter((c) => isFromCaller(c, req));
  const items = own.length ? own : ofDay;
  const when =
    DAY_NAMES[daysAgo]?.[lang] ??
    new Date(day).toLocaleDateString(`${lang}-IN`, { day: "numeric", month: "long", timeZone: "UTC" });
  const stop = lang === "en" ? "." : "।";
  const told = items.length
    ? `${when}: ${items
        .map((c) => `${c.id.slice(-4).split("").join(" ")}, ${SPOKEN_STATUS[c.status]?.[lang] ?? c.status}${stop}`)
        .join(" ")}`
    : `${when}: ${NO_COMPLAINTS[lang]}`;

  // One person's complaints: that is who is calling. Otherwise it stays unknown
  const names = new Set(items.map((c) => c.citizenName));
  const citizen = req.citizen || names.size !== 1 ? undefined : citizenOf(items[0]);
  const trackingQueryId = items.length === 1 ? items[0].id : "";
  const known = req.pendingComplaint;
  if (!known?.category) {
    return { ...answer(lang, told, "track_complaint", known), trackingQueryId, citizen };
  }
  const caller = citizen ?? req.citizen;
  const next = askAgain(withCitizen(known, caller), { ...req, citizen: caller }, lang);
  return { ...next, reply: `${told} ${next.reply}`, trackingQueryId, citizen };
}

/** "In how many days?", but not "for how many days has it been like this". */
const ASKS_TIME =
  /how (many|much) (more )?(days|hours|time)(?! (has|have|since))|how long (will|would|does|to|until|till)|(by when|when will|when would)|(कितने|कितना) (दिन(?!ों)|दिनों|घंटे|घंटों|समय|टाइम|वक्त)(?!\s*से)|कब (तक|ठीक|हल|होग|सुलझ)|kitne (din|dino|ghante)(?! se)\b|kab (tak|theek|thik|hal|hoga|hogi)\b|কিমান (দিনত|দিনৰ ভিতৰত|সময় লাগিব|ঘণ্টা)|কেতিয়ালৈ|কেতিয়া (সমাধান|ঠিক|হব|হ['’]ব)|কত (দিনে|দিনের মধ্যে|দিন লাগবে|সময় লাগবে|ঘণ্টা)|কবে (সমাধান|ঠিক|হবে)|কতক্ষণ/iu;

function tellTime(req: AssistantRequest, lang: Language): AssistantReply {
  const resolved = Object.values(SPOKEN_STATUS["Resolved (Demo)"]).some((status) =>
    lastReply(req).includes(`, ${status}`),
  );
  const reply = resolved ? ALREADY_RESOLVED[lang] : RESOLUTION_TIME[lang];
  return answer(lang, reply, "track_complaint", req.pendingComplaint);
}

const wordSet = (words: string) => new Set(words.normalize("NFC").split(" "));
const YES = wordSet(
  "yes yeah yep ok okay sure correct right confirm register हाँ हां हा जी ठीक सही बिल्कुल दर्ज হয় হব ঠিক অঁ বাৰু পঞ্জীয়ন হ্যাঁ হ্যা আচ্ছা করুন নথিভুক্ত",
);
const YES_EXTRA = wordSet("please do it that is है कर करो करें कीजिए दो दीजिए दीजिये আছে কৰক কৰি দিয়ক করে দিন হবে");
const NO = wordSet("no nope नहीं नही ना নহয় না নালাগে নয় নাহ");
/** Nothing more is needed: "no", "thanks" and the like, and otherwise only filler. */
const FINISHED = wordSet(
  "nothing thanks thank thats bas nahi बस धन्यवाद शुक्रिया थैंक्यू ধন্যবাদ একো নাই নেই",
);
/** Only "okay": she asks once more whether anything else is needed before saying goodbye. */
const OKAY = wordSet("ok okay fine theek thik ठीक ओके अच्छा ঠিক বাৰু আচ্ছা");
const FINISHED_EXTRA = wordSet(
  "you all that is its else more very much hai ji kuch aur कुछ और कोई है जी हो गया इतना ही मदद चाहिए बहुत সেইটোৱেই আৰু আন কিবা লাগে আছে আর কিছু কোনো লাগবে এটুকুই",
);
/** A clear yes. "Okay" is not one here. */
const WANTS_MORE = wordSet("yes yeah yep हाँ हां हा হয় অঁ হ্যাঁ হ্যা");
const HELLO = wordSet("hello hi hey namaste namaskar good morning afternoon evening नमस्ते नमस्कार हेलो हैलो নমস্কাৰ হেল্লো হেল্ল নমস্কার হ্যালো gargee गार्गी গাৰ্গী গার্গী");

const SURE: Texts = { en: "Sure!", as: "নিশ্চয়!", bn: "নিশ্চয়ই!", hi: "ज़रूर!" };
/** The message also has something for the complaint, so the AI must read it. */
const HAS_DETAILS =
  /\p{N}|\b(garbage|waste|trash|electric\w*|power|light|water|road|pothole|drain\w*|street\w*|name|address|status|near|house)\b|कचरा|कूड़ा|बिजली|पानी|सड़क|नाली|नाम|घर|पास|আৱৰ্জনা|আবর্জনা|বিদ্যুৎ|কাৰেণ্ট|কারেন্ট|পানী|পানি|জল|ৰাস্তা|রাস্তা|নলা|নালা|নাম|ঘৰ|ঘর|বাড়ি/iu;

/** "Can you talk in Assamese?": agrees and asks the current question again, in that language. */
export function answerLanguageRequest(
  req: AssistantRequest,
  lang: Language,
): AssistantReply | undefined {
  if (HAS_DETAILS.test(req.message.normalize("NFC"))) return undefined;
  const known = req.pendingComplaint;
  if (known) {
    const next = askAgain(known, req, lang);
    return { ...next, reply: `${SURE[lang]} ${next.reply}` };
  }
  const question = askedForMoreIn(req) ? ANYTHING_ELSE[lang] : ASK_PROBLEM[lang];
  return answer(lang, `${SURE[lang]} ${question}`, "general_info", null);
}

/** Assamese, Bengali and Hindi digits as 0-9. */
export const plainDigits = (text: string) =>
  text
    .replace(/[\u09E6-\u09EF]/g, (d) => String(d.charCodeAt(0) - 0x09e6))
    .replace(/[\u0966-\u096F]/g, (d) => String(d.charCodeAt(0) - 0x0966));

/** Answers simple messages without calling Groq at all. */
export function answerWithoutAi(req: AssistantRequest, lang: Language): AssistantReply | undefined {
  const words =
    req.message.toLowerCase().normalize("NFC").replace(/['’]/g, "").match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  if (!words.length) return undefined;
  const known = req.pendingComplaint;

  const spoken = askedToConfirmIn(req);
  if (isComplete(known) && spoken) {
    if (words.some((w) => YES.has(w)) && words.every((w) => YES.has(w) || YES_EXTRA.has(w))) {
      return register(spoken, known);
    }
    if (words.every((w) => NO.has(w))) return answer(spoken, ASK_CORRECTION[spoken], "civic_complaint", known);
  }
  const moreIn = askedForMoreIn(req);
  const last = lastReply(req);
  if (!known && last) {
    const finished = (w: string) => NO.has(w) || FINISHED.has(w);
    const isClosing =
      words.some((w) => finished(w) || OKAY.has(w)) &&
      words.every((w) => finished(w) || OKAY.has(w) || FINISHED_EXTRA.has(w));
    if (isClosing && moreIn) {
      // A second "okay" to the same question ends it too, or she would ask forever
      const askedAgain = last === ANYTHING_ELSE[moreIn];
      return words.some(finished) || askedAgain
        ? sayGoodbye(moreIn)
        : answer(moreIn, ANYTHING_ELSE[moreIn], "general_info", null);
    }
    // After an answer, such as a status; but not when she has just asked something else
    if (isClosing && !last.endsWith("?")) return answer(lang, ANYTHING_ELSE[lang], "general_info", null);
    if (moreIn && words.some((w) => WANTS_MORE.has(w)) && words.every((w) => YES.has(w) || YES_EXTRA.has(w))) {
      return answer(moreIn, ASK_PROBLEM[moreIn], "civic_complaint", null);
    }
  }
  if (ASKS_TIME.test(req.message.normalize("NFC"))) return tellTime(req, lang);
  if (known && askedDetail(req) === "pincode") {
    const pincode = plainDigits(req.message).replace(/[\s,.।-]/g, "");
    if (/^\d{6}$/.test(pincode)) return continueComplaint({ ...known, pincode }, req, lang);
  }
  if (known) return undefined;

  if (words.every((w) => HELLO.has(w))) return answer(lang, GREETING[lang], "greeting", null);

  const id = req.message.match(/DEMO-AS-\d{4}-\d+/i)?.[0].toUpperCase();
  const item = id && req.complaints.find((c) => c.id === id);
  return item ? tellStatus(item, req, lang) : undefined;
}

/** Words that show real danger, in English, Hindi, Assamese, Bengali and Hindi typed in English letters. */
const DANGER =
  /\b(fire|burning|smoke|live wire|wire fell|fallen wire|shock|electrocut\w*|accident|injur\w*|bleeding|blood|ambulance|flood\w*|drown\w*|gas leak|collaps\w*|dying|attack\w*|emergency|danger\w*|help me|aag|current lag\w*|khatra)\b|आग(?!े)|करंट|झटका|तार (गिर|टूट)|धुआँ|धुआं|दुर्घटना|एक्सीडेंट|घायल|खून|एम्बुलेंस|एंबुलेंस|बाढ़|डूब|गैस|हमला|मर (रह|गय)|बचाओ|खतर|ख़तर|इमरजेंसी|জুই|কাৰেণ্ট|তাঁৰ (ছিঙ|পৰ)|ধোঁৱা|দুৰ্ঘটনা|আঘাত|আহত|এম্বুলেন্স|বানপানী|ডুব|গেছ|আক্ৰমণ|বচাওক|বিপদ|আগুন|কারেন্ট|শক (লাগ|খে)|তার (ছিঁ|পড়)|ধোঁয়া|দুর্ঘটনা|রক্ত|অ্যাম্বুলেন্স|বন্যা|গ্যাস|আক্রমণ|বাঁচা/iu;

/**
 * The AI sometimes takes a plain answer, such as an address, for an emergency. In the middle
 * of a complaint that is believed only when the citizen mentions danger.
 */
function withoutFalseAlarm(heard: Understood, req: AssistantRequest): Understood {
  if (heard.intent !== "emergency" || !req.pendingComplaint || DANGER.test(req.message.normalize("NFC"))) {
    return heard;
  }
  const gaveNothing = !heard.address && !heard.name && !heard.pincode;
  return {
    ...heard,
    intent: "complaint",
    address: gaveNothing ? req.message.replace(/[\s.।]+$/, "").slice(0, 200) : heard.address,
  };
}

/** "Near my house" says nothing about where that is. */
const VAGUE_PLACE = new RegExp(
  [
    "((near|outside|behind|in front of|at|in|around|next to) )?(my|our) (house|home|place|area|street|road)",
    "(मेरे|हमारे|अपने) (घर|इलाके|मोहल्ले|गली)( (के|में))?( (पास|सामने|बाहर|पीछे))?",
    "(মোৰ|আমাৰ) ঘৰ(ৰ|ত)?( (ওচৰত|আগত|সন্মুখত|পিছফালে))?",
    "(আমার|আমাদের) (বাড়ি|বাড়ির|ঘরের|বাসার)( (কাছে|সামনে|পাশে|পিছনে))?",
  ]
    .map((place) => `^${place.normalize("NFC")}$`)
    .join("|"),
  "iu",
);

/** "I don't know", "why?" and the like: not a name or an address. */
const NOT_A_DETAIL =
  /\?|\b(no|not|dont|don't|why|what|how|know|later|skip|sorry|repeat|hello)\b|नहीं|नही|क्यों|क्या|कैसे|बाद में|मत|নাই|নাজান|নহয়|কিয়|কি |পিছত|না(?=$|\s)|নেই|কেন|কী|পরে/iu;

/** A short answer such as only a name is sometimes not recognised as the answer. */
function withPlainAnswer(heard: Understood, req: AssistantRequest): Understood {
  const asked = askedDetail(req);
  if (heard.intent !== "other" || !req.pendingComplaint) return heard;
  // Details given in the middle of a complaint belong to it
  if (heard.name || heard.address || heard.pincode) return { ...heard, intent: "complaint" };
  if (!asked) return heard;
  const said = req.message.normalize("NFC").replace(/[\s.।,]+$/, "");
  const words = said.split(/\s+/).length;
  if (NOT_A_DETAIL.test(said)) return heard;
  if (asked === "name" && words <= 3) return { ...heard, intent: "complaint", name: said };
  if (asked === "address" && words <= 12) return { ...heard, intent: "complaint", address: said };
  return heard;
}

/** Turns what Groq understood into Gargee's reply. */
export function answerFrom(understood: Understood, req: AssistantRequest): AssistantReply {
  const heard = withPlainAnswer(withoutFalseAlarm(understood, req), req);
  const { lang } = heard;
  const known = req.pendingComplaint;

  const said = plainDigits(req.message.normalize("NFC"));
  const asksAboutOld =
    heard.intent === "status" ||
    (heard.intent === "other" && COMPLAINT_WORD.test(said) && (PREVIOUS.test(said) || Boolean(askedDay(said))));
  if (asksAboutOld) {
    const day = complaintByNumber(said, req) ? undefined : askedDay(said);
    if (day) return tellDay(day, req, lang);
    const item = mentionedComplaint(heard, req);
    if (item) return tellStatus(item, req, lang);
  }

  switch (heard.intent) {
    case "emergency":
      return answer(lang, EMERGENCY[lang], "emergency", known);
    case "cancel":
      if (!known && askedForMoreIn(req)) return sayGoodbye(lang);
      return answer(lang, CANCELLED[lang], "general_info", null);
    case "time":
      return tellTime(req, lang);
    case "status":
      return answer(lang, heard.reply.trim() || NOT_UNDERSTOOD[lang], "track_complaint", known);
    case "complaint": {
      let address = cleanDetail(heard.address);
      if (isFromOldComplaint(address, req) || VAGUE_PLACE.test(address.normalize("NFC"))) address = "";
      const found: Partial<Draft> = {
        category: heard.category,
        summary: heard.problem.trim(),
        locality: mergeAddress(address, req),
        citizenName: cleanDetail(heard.name),
        pincode: heard.pincode,
      };
      const news = Object.entries(found).filter(([, value]) => value);
      // Another complaint in the same conversation: the citizen has already said who and where
      // A new problem may refer to an earlier complaint: "same details as my previous one"
      const mentioned = mentionedForDetails(req);
      const citizen = mentioned && citizenOf(mentioned);
      const caller = citizen ?? req.citizen;
      const before = withCitizen(known, caller);
      const draft: Draft = { ...before, ...Object.fromEntries(news) };
      // This one is somewhere else, so the remembered pincode does not belong to it
      const movedAway = before.locality === caller?.locality && draft.locality !== before.locality;
      if (movedAway && !heard.pincode) draft.pincode = "";
      const changed = news.some(
        ([field, value]) => field !== "summary" && known?.[field as keyof Draft] !== value,
      );
      if (heard.agrees && !changed && isComplete(known) && askedToConfirmIn(req)) {
        return register(lang, known);
      }
      return { ...continueComplaint(draft, { ...req, citizen: caller }, lang), citizen };
    }
    default: {
      const reply = heard.reply.trim() || NOT_UNDERSTOOD[lang];
      // Something else was asked in the middle of a complaint: answer, then go on with it
      if (known?.category && !reply.endsWith("?")) {
        const next = askAgain(known, req, lang);
        const end = /[.।!]$/.test(reply) ? "" : lang === "en" ? "." : "।";
        return { ...next, reply: `${reply}${end} ${next.reply}` };
      }
      return answer(lang, reply, "general_info", known);
    }
  }
}
