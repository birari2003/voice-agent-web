import type { Language } from "./groq.ts";

/**
 * What Gargee knows about Assam's schemes. The AI makes up names and amounts, so it may only use
 * this list. Checked on 30 December 2026 against news reports and government pages; amounts on
 * which the sources disagree are left out. Update it when a scheme changes.
 */
const SCHEMES: Array<{ name: Record<Language, string>; group: string; gives: string }> = [
  {
    name: { en: "Orunodoi", as: "অৰুণোদই", bn: "অরুণোদয়", hi: "ओरुनोदोई" },
    group: "women, poor families",
    gives: "1,250 rupees a month to a woman of the family; family income below 2 lakh a year",
  },
  {
    name: { en: "Ayushman Asom", as: "আয়ুষ্মান অসম", bn: "আয়ুষ্মান অসম", hi: "आयुष्मान असम" },
    group: "health, families",
    gives: "free hospital treatment up to 5 lakh rupees per family a year; needs ration card and Aadhaar",
  },
  {
    name: { en: "Nijut Moina", as: "নিযুত মইনা", bn: "নিযুত মইনা", hi: "निजुत मोइना" },
    group: "students, girls",
    gives: "monthly money for girls studying in higher secondary, college and university",
  },
  {
    name: { en: "Nijut Babu", as: "নিযুত বাবু", bn: "নিযুত বাবু", hi: "निजुत बाबू" },
    group: "students, boys",
    gives: "monthly money for boys studying in college and university",
  },
  {
    name: { en: "Jibon Prerana", as: "জীৱন প্ৰেৰণা", bn: "জীবন প্রেরণা", hi: "जीवन प्रेरणा" },
    group: "youth, new graduates",
    gives: "2,500 rupees a month for one year to new graduates",
  },
  {
    name: { en: "Mahila Udyamita Abhiyan", as: "মহিলা উদ্যমিতা অভিযান", bn: "মহিলা উদ্যমিতা অভিযান", hi: "महिला उद्यमिता अभियान" },
    group: "women, business",
    gives: "10,000 rupees to start a business, for women in self-help groups",
  },
  {
    name: { en: "Atmanirbhar Asom Abhijan", as: "আত্মনিৰ্ভৰশীল অসম অভিযান", bn: "আত্মনির্ভর অসম অভিযান", hi: "आत्मनिर्भर असम अभियान" },
    group: "youth, unemployed, business",
    gives: "up to 2 lakh rupees for unemployed youth to start a business",
  },
  {
    name: { en: "tractor scheme", as: "ট্ৰেক্টৰ আঁচনি", bn: "ট্রাক্টর প্রকল্প", hi: "ट्रैक्टर योजना" },
    group: "farmers",
    gives: "70 percent off a tractor, up to 5.5 lakh rupees, for groups of 8 to 10 farmers of a village",
  },
  {
    name: { en: "paddy bonus", as: "ধানৰ বোনাচ", bn: "ধানের বোনাস", hi: "धान बोनस" },
    group: "farmers",
    gives: "state bonus on top of the support price for paddy",
  },
  {
    name: { en: "milk subsidy", as: "গাখীৰৰ ৰাজসাহায্য", bn: "দুধের ভর্তুকি", hi: "दूध सब्सिडी" },
    group: "farmers, dairy",
    gives: "5 rupees per litre for milk given to cooperative societies",
  },
];

const ABOUT_SCHEMES =
  /scheme|yojana|yojna|subsid|benefit|welfare|orunodoi|arunodoi|ayushman|nijut|moina|jibon|prerana|udyamita|atmanirbhar|financial (help|aid|assistance)|योजना|स्कीम|सब्सिडी|सरकारी (मदद|सहायता|लाभ)|आर्थिक|अरुणोद|ओरुनोद|आयुष्मान|निजुत|आत्मनिर्भर|আঁচনি|আচনি|যোজনা|স্কিম|স্কীম|প্রকল্প|ৰাজসাহায্য|ভর্তুকি|চৰকাৰী (সাহায্য|সুবিধা)|সরকারি (সাহায্য|সুবিধা)|অৰুণোদ|অরুণোদ|আয়ুষ্মান|নিযুত|আত্মনি/iu;

/** The schemes, when the citizen asks about them or about the answer just given. */
export function schemeFacts(texts: string[], language: Language): string | undefined {
  if (!texts.some((text) => ABOUT_SCHEMES.test(text.normalize("NFC")))) return undefined;
  return [
    "Assam government schemes (name | for | gives). Only these exist for you, use the names as written:",
    ...SCHEMES.map(({ name, group, gives }) => `${name[language]} | ${group} | ${gives}`),
    "If asked which schemes there are: name 3 or 4 that fit the citizen. If asked about one: what it gives and who gets it. If the answer is not here, say you do not know that detail.",
  ].join("\n");
}

export const ABOUT_ASSAM =
  /assam|asom|guwahati|minister|capital|\bcm\b|असम|आसाम|गुवाहाटी|मंत्री|राजधानी|অসম|আসাম|গুৱাহাটী|গুয়াহাটি|মন্ত্ৰী|মন্ত্রী|ৰাজধানী|রাজধানী/iu;
export const ASSAM_FACTS =
  "Facts: Chief Minister of Assam: Himanta Biswa Sarma (हिमंत बिस्वा सरमा, হিমন্ত বিশ্ব শৰ্মা). Capital: Dispur, in Guwahati. Guwahati: Kamakhya Temple, Umananda Temple on an island in the Brahmaputra, Assam State Museum, Fancy Bazaar. Assam: Kaziranga (one-horned rhino), Majuli (river island), Bihu festival, tea, muga silk.";
