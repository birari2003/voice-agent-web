/** Which day a citizen means: "yesterday's complaints", "complaints of 29 December". */

const DAY_MS = 24 * 60 * 60 * 1000;

/** Month names by their first letters, in English, Hindi, Assamese and Bengali. */
const MONTHS = [
  "jan|जनवरी|জানুৱাৰী|জানুয়ারি",
  "feb|फ़रवरी|फरवरी|ফেব্ৰুৱাৰী|ফেব্রুয়ারি",
  "mar|मार्च|মাৰ্চ|মার্চ",
  "apr|अप्रैल|এপ্ৰিল|এপ্রিল",
  "may|मई|মে",
  "jun|जून|জুন",
  "jul|जुलाई|জুলাই",
  "aug|अगस्त|আগষ্ট|আগস্ট",
  "sep|सितंबर|सितम्बर|ছেপ্টেম্বৰ|সেপ্টেম্বর",
  "oct|अक्टूबर|अक्तूबर|অক্টোবৰ|অক্টোবর",
  "nov|नवंबर|नवम्बर|নৱেম্বৰ|নভেম্বর",
  "dec|दिसंबर|दिसम्बर|ডিচেম্বৰ|ডিসেম্বৰ|ডিসেম্বর",
].map((names) => names.normalize("NFC"));

const monthOf = (word: string) =>
  MONTHS.findIndex((names) => names.split("|").some((name) => word.startsWith(name)));

const DAY_BEFORE_YESTERDAY =
  /day before yesterday|\bparso\b|परसों|पहले वाले कल|পৰহি|পৰশু|পরশু|গত পরশু/iu;
const YESTERDAY = /yesterday|\bkal\b|(^|[^\p{L}\p{M}])कल(?![\p{L}\p{M}])|কালি|গতকাল|গতকালের|কালকে|কালকের/iu;
const TODAY = /\btoday|\baaj\b|(^|[^\p{L}\p{M}])आज(?![\p{L}\p{M}])|আজি|আজ(?!ৰা)/iu;
const DAYS_AGO =
  /(\d+|two|three|four|five|दो|तीन|चार|पांच|पाँच|দুদিন|দুই|তিনি|তিন|চাৰি|চার|পাঁচ) ?(days? (ago|back|before)|दिन (पहले|पुरान)|দিনৰ? (আগত|আগৰ|আগে)|দিন (আগে|আগের|আগত|আগৰ))/iu;
const NUMBERS: Record<string, number> = {
  two: 2, three: 3, four: 4, five: 5, दो: 2, तीन: 3, चार: 4, पांच: 5, पाँच: 5,
  দুদিন: 2, দুই: 2, তিনি: 3, তিন: 3, চাৰি: 4, চার: 4, পাঁচ: 5,
};

const key = (date: Date) => date.toISOString().slice(0, 10);

/** Today in Assam, wherever the server runs. */
const today = () => new Date(Date.now() + 5.5 * 60 * 60 * 1000);

/** The day a complaint was registered, from "31 Dec 2026", as "2026-12-31". */
export function dayOfComplaint(registeredOn: string): string {
  const [, day, month, year] = registeredOn.match(/^(\d{1,2}) (\p{L}+)\.? (\d{4})/u) ?? [];
  const index = month ? monthOf(month.toLowerCase()) : -1;
  return index < 0 ? "" : key(new Date(Date.UTC(Number(year), index, Number(day))));
}

export interface AskedDay {
  day: string;
  /** How many days ago, to say "yesterday" instead of the date. */
  daysAgo: number;
}

/** `text` must have its digits as 0-9. */
export function askedDay(text: string): AskedDay | undefined {
  const now = today();
  const ago = (days: number): AskedDay => ({ day: key(new Date(now.getTime() - days * DAY_MS)), daysAgo: days });
  const said = text.normalize("NFC").toLowerCase();

  const count = said.match(DAYS_AGO)?.[1];
  if (count) return ago(Number(count) || NUMBERS[count] || 0);
  if (DAY_BEFORE_YESTERDAY.test(said)) return ago(2);
  if (YESTERDAY.test(said)) return ago(1);
  if (TODAY.test(said)) return ago(0);

  // "29 December", "29th of Dec 2026" or "December 29"
  const words = said.match(/\d+|[\p{L}\p{M}]+/gu) ?? [];
  const at = words.findIndex((word) => word !== "mark" && monthOf(word) >= 0);
  if (at < 0) return undefined;
  const near = [...words.slice(Math.max(0, at - 3), at).reverse(), ...words.slice(at + 1, at + 2)];
  const date = Number(near.find((word) => /^\d{1,2}$/.test(word)));
  if (!date || date > 31) return undefined;
  const month = monthOf(words[at]);
  const saidYear = words.find((word) => /^20\d\d$/.test(word));
  let year = saidYear ? Number(saidYear) : now.getUTCFullYear();
  // Without a year the last such day is meant: in January, "29 December" was last year
  if (!saidYear && Date.UTC(year, month, date) > now.getTime()) year -= 1;
  const day = key(new Date(Date.UTC(year, month, date)));
  return { day, daysAgo: Math.round((Date.parse(key(now)) - Date.parse(day)) / DAY_MS) };
}
