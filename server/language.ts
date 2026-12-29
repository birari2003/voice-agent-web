export type SpokenLanguage = "en" | "as" | "bn" | "hi";

/** Assamese and Bengali share a script; only these letters tell them apart. */
const ASSAMESE_LETTERS = /[\u09F0\u09F1]/; // ৰ ৱ
const BENGALI_LETTERS = /\u09B0/; // র
const isEastern = (language?: string) => language === "as" || language === "bn";

/** The language of a text by its script. `selected` decides where Assamese and Bengali look the same. */
export function languageFromScript(text: string, selected?: SpokenLanguage): SpokenLanguage {
  const eastern = text.match(/[\u0980-\u09FF]/g)?.length ?? 0;
  const devanagari = text.match(/[\u0900-\u0963\u0966-\u097F]/g)?.length ?? 0;
  if (!eastern && !devanagari) return "en";
  if (devanagari > eastern) return "hi";
  if (ASSAMESE_LETTERS.test(text)) return "as";
  // Speech recognition often writes Assamese with Bengali letters
  if (isEastern(selected)) return selected!;
  return BENGALI_LETTERS.test(text) ? "bn" : "as";
}

/** Everyday words that only one of the two has. Assamese ones also as written with Bengali letters. */
const ASSAMESE_WORDS = new Set(
  "মই মোৰ মোর মোক আমাৰ আৰু আরু আপুনি আপোনাৰ আপোনার হৈ হৈছে নাই ওচৰত ওচরত ঘৰৰ ঘরর ঘৰত এটা কৰক করক কৰিব কিয় নহয় নাম্বাৰ যোৱা পোৱা থকা ৰাস্তাত রাস্তাত".split(" "),
);
const BENGALI_WORDS = new Set(
  "আমি আমার আমাকে আমাদের আপনি আপনার এবং আর নেই একটা একটি হয়েছে হচ্ছে হয়ে করুন করতে করছি কাছে থেকে জন্য বাড়ি বাড়ির বাড়িতে রাস্তায় রাস্তার এখানে কেন কবে চাই ঠিকানা".normalize("NFC").split(" "),
);

/** Assamese or Bengali, or undefined when the text (a place name, "হয়") does not tell. */
export function assameseOrBengali(text: string): "as" | "bn" | undefined {
  if (ASSAMESE_LETTERS.test(text)) return "as";
  const words = text.normalize("NFC").split(/[\s,.?!।]+/);
  const assamese = words.filter((word) => ASSAMESE_WORDS.has(word)).length;
  const bengali = words.filter((word) => BENGALI_WORDS.has(word)).length;
  if (assamese === bengali) return undefined;
  return assamese > bengali ? "as" : "bn";
}

/** How citizens (and speech recognition) name the languages, in all four of them. */
const LANGUAGE_MENTIONS: Array<[SpokenLanguage, RegExp]> = [
  // Also "talk in Assam" and "असम में बात करो", but not Assam in an address
  ["as", /\b(ass?am(ese|is|i|ee|iya|iyan?)|as+ami[sy]e?|a sami|ass?omiya|[ao][sxkh]h?[ao]miya|[oa]h?omiya)\b|\b(talk|speak|ask|reply|answer|questions?)\b.{0,20}\bin assam\b|\bassam('?s)? language\b|अस+[ाा]?म[िी]([सजय]\S*)?|आसाम[िी]\S*|[एऐ]सम[िी]\S*|अस्समी|अ[सहख]ो?मिया|(अ|आ)सा?म (में|की भाषा)( \S+){0,2} (बात|बोल|पूछ|सवाल|जवाब)|অসমীয়া|অসমিয়া|অসমী|অহমীয়া|অহমিয়া|অসমীয়|আসাম[িী]|(আসামে|অসমে|অসমত) (কথা|বল|প্রশ্ন|প্ৰশ্ন|সোধ|সুধ|কওক)|আসামের ভাষা|অসমৰ ভাষা|এচামিজ|আসামিজ|অ্যাসামিজ/iu],
  ["bn", /\b(bengal (language|bhasha)|bangla|bengali|bangali|bengla|bangala)\b|बं?[ाे]?[ंँ]?ग[्]?ला|बांग्ला|बाङ्ला|बंगाली|बंगाल की भाषा|बेंगॉली|बेंगाली|বাংলা|বাঙলা|বাঙ্গালি|বাঙালি|বঙালী|বঙলা|বাংলাত|বেঙ্গলি|বেংগলী/iu],
  ["hi", /\b(hindi|hindee)\b|हिं?न?्?दी|हिन्दी|हिंदी|হিন্দি|হিন্দী/iu],
  ["en", /\b(english|angrezi|inglish)\b|अं?ग्रे[जज़]\S*|अंग्रे\S*|इंग्लिश|इंगलिश|ইংরেজি|ইংরাজি|ইংৰাজী|ইংলিশ|ইংলিছ/iu],
];
/** Words that make a language name a request; "बंगला" alone may also be a house. */
const SPEAKING =
  /\b(talk\w*|speak\w*|ask\w*|say|tell|repl(y|ies)|answer\w*|respond\w*|questions?|switch|change|languages?|continu\w*|convers\w*|chat|use|please|bolo|boliye|baat|puch\w*|pooch\w*)\b|बात|बोल|पूछ|पुछ|सवाल|जवाब|भाषा|बता|कह|कथा|প্ৰশ্ন|প্রশ্ন|ভাষা|কথা|বল|বোল|ক[’']?ব|কওক|কোৱা|সোধ|সুধ|জিজ্ঞ|জিজ্ঞাসা|উত্তৰ|উত্তর/iu;

/** The language the citizen asks Gargee to speak: "can you talk in Assamese?" */
export function requestedLanguage(
  text: string,
  current: SpokenLanguage,
): SpokenLanguage | undefined {
  const plain = text.normalize("NFC");
  const short = plain.trim().split(/\s+/).length <= 2;
  if (!short && !SPEAKING.test(plain)) return undefined;
  const mentioned = LANGUAGE_MENTIONS.map(([language, names]) => ({
    language,
    at: plain.search(new RegExp(names.source.normalize("NFC"), names.flags)),
  }))
    .filter(({ at }) => at >= 0)
    .sort((a, b) => a.at - b.at)
    .map(({ language }) => language);
  // "You are still speaking Hindi, talk in Assamese": the other one is meant
  return mentioned.find((language) => language !== current) ?? mentioned[0];
}

/** Gargee is a woman, but the AI sometimes lets her say "मैं कर सकता हूँ". Only "I" forms change. */
export const feminineHindi = (text: string) =>
  text
    .replace(/ता(?= (?:हूँ|हूं))/g, "ती")
    .replace(/(रह|गय|आय|समझ|चुक)ा(?= (?:हूँ|हूं))/g, (_, verb: string) =>
      verb === "गय" ? "गई" : verb === "आय" ? "आई" : `${verb}ी`,
    )
    .replace(/(ूँ|ूं|ऊँ|ऊं)गा(?![\u0900-\u0963])/g, "$1गी");
