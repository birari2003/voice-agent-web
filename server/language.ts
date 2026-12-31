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

const wordsOf = (text: string) =>
  text.normalize("NFC").toLowerCase().split(/[\s,.?!।]+/).filter(Boolean);
const wordList = (words: string) => new Set(words.normalize("NFC").split(" "));

/** Everyday Hindi words; without any of them, Hindi letters may just be misheard English. */
const HINDI_WORDS = wordList(
  "है हैं हूँ हूं हो था थी थे का की के को में से पर ने मैं मेरा मेरी मेरे मुझे मुझसे हम हमारा हमारे हमारी आप आपका आपकी आपके तुम यह ये वह वो और या नहीं नही हाँ हां जी क्या क्यों कैसे कब कहाँ कहां कितने पास घर नाम पता पानी बिजली कचरा कूड़ा सड़क शिकायत समस्या रहा रही रहे गया गई करो करें करना कर दर्ज चाहिए बताओ बताइए नमस्ते नमस्कार धन्यवाद",
);
/** Hindi typed in English letters. */
const ROMAN_HINDI_WORDS = wordList(
  "hai hain hoon hun mein mera meri mere mujhe hum hamara hamare aap aapka tum yeh aur nahi nahin haan kya kyun kyon kaise kab kahan ghar naam pata pani paani bijli kachra kooda sadak shikayat raha rahi rahe gaya karo karna chahiye batao",
);
/** English that speech recognition wrote in Hindi, Assamese or Bengali letters. */
const ENGLISH_IN_OTHER_LETTERS = wordList(
  "माय माई मई नेम इज़ इज आई एम यू यौर योर द दी देयर देर इट वी आवर माइन कैन कुड वुड प्लीज प्लीज़ हाउस नियर नॉट वर्किंग वर्क्स वॉन्ट वांट नीड फ्रॉम विद गार्बेज स्ट्रीट ब्रोकन रजिस्टर कंप्लेंट मी " +
    "মাই নেম ইজ আই এম ইউ ইয়োর দ্য দেয়ার দেয়াৰ ইট উই আওয়ার ক্যান প্লিজ প্লীজ হাউস হাউচ নিয়ার নিয়াৰ নট ওয়ার্কিং ওয়ান্ট নিড ফ্রম উইথ গার্বেজ গাৰ্বেজ স্ট্রিট ব্রোকেন রেজিস্টার কমপ্লেন কমপ্লেইন্ট",
);
/** Said in every language, so they do not tell which one is spoken. */
const NEUTRAL_WORDS = wordList(
  "हेलो हैलो हेल्लो हाय ओके ओ यस नो थैंक्यू थैंक यू सॉरी হেল্লো হ্যালো হেলো হাই ওকে ইয়েস নো থ্যাংক ইউ সরি",
);
/** Words of an English sentence, which names and addresses do not have. */
const ENGLISH_WORDS = wordList(
  "i i'm my me we our you your it there this that is isn't are am was has have do does don't can could want need please what when how why",
);

/**
 * The language a text is clearly in, or undefined when it does not tell: a name, an address,
 * "ok", or words that speech recognition wrote in the wrong letters.
 */
export function clearLanguage(
  text: string,
  selected: SpokenLanguage,
  current?: SpokenLanguage,
): SpokenLanguage | undefined {
  const words = wordsOf(text);
  const count = (list: Set<string>) => words.filter((word) => list.has(word)).length;
  if (count(NEUTRAL_WORDS) === words.length) return undefined;
  const eastern = [current, selected].find(isEastern);
  const script = languageFromScript(text, eastern);
  if (script === "en") {
    if (count(ROMAN_HINDI_WORDS) >= 2) return "hi";
    return words.length >= 3 ? "en" : undefined;
  }
  if (script === "hi" && count(HINDI_WORDS)) return "hi";
  const told = script === "hi" ? undefined : assameseOrBengali(text);
  if (told) return told;
  if (count(ENGLISH_IN_OTHER_LETTERS)) return words.length >= 3 ? "en" : undefined;
  // Nothing in it proves the language: that must not change a conversation
  if (current) return isEastern(current) && isEastern(script) ? current : undefined;
  return script;
}

/** True for a whole sentence, not just a word, a name or an address. */
export function isSentence(text: string, language: SpokenLanguage): boolean {
  const words = wordsOf(text);
  if (words.length < 3) return false;
  if (language !== "en") return true;
  return words.some((word) => ENGLISH_WORDS.has(word) || ENGLISH_IN_OTHER_LETTERS.has(word));
}

/** The AI sometimes answers in another language than it was told to. */
export const isWrittenIn = (text: string, language: SpokenLanguage) =>
  /[\u0900-\u0963\u0966-\u09E5\u09F0-\u09FF]/.test(text) === (language !== "en");
