import { LanguageCode } from "../types";

export interface TranslationBundle {
  brandName: string;
  heroLine1: string;
  heroLine2Lead: string;
  heroLine2Accent: string;
  heroSubtitle: string;
  heroSupport: string;
  mascotBubble: string;
  quickHeadingShort: string;
  serviceGarbageShort: string;
  serviceElectricityShort: string;
  serviceRoadShort: string;
  serviceWaterShort: string;
  serviceSchemesShort: string;
  serviceMoreShort: string;
  prefillGarbage: string;
  prefillElectricity: string;
  prefillRoad: string;
  prefillWater: string;
  prefillSchemes: string;
  prefillMore: string;
  statusActive: string;
  statusListening: string;
  statusProcessing: string;
  statusSpeaking: string;
  statusEnded: string;
  tapToSpeakLine1: string;
  tapToSpeakLine2: string;
  endConversation: string;
  typePlaceholder: string;
  sendLabel: string;
  voiceUnavailable: string;
  micBlocked: string;
  voiceFailed: string;
  replayAudio: string;
  stopAudio: string;
  verifyNotice: string;
  demoSubmissionLabel: string;
  complaintRegisteredTitle: string;
  complaintIdLabel: string;
  categoryLabel: string;
  statusLabel: string;
  locationLabel: string;
  complaintFootNote: string;
  trackMyComplaint: string;
  footerLine: string;
  footerDemoNote: string;
  footerTaglineTop: string;
  footerTaglineBottom: string;
  emergencyTitle: string;
  emergencySubtitle: string;
  resetNotice: string;
  retryLabel: string;
  complaintsHeading: string;
  complaintsSub: string;
  complaintsSearchPlaceholder: string;
  filterAll: string;
  filterSubmitted: string;
  filterProgress: string;
  filterResolved: string;
  noComplaintsMatch: string;
  followUpInChat: string;
  removeDemo: string;
  complaintWordsLabel: string;
  callerLabel: string;
  addressLabel: string;
  pincodeLabel: string;
  languageLabel: string;
  callLengthLabel: string;
  recordingLabel: string;
  conversationLabel: string;
  progressLabel: string;
  notGiven: string;
  closeLabel: string;
  recordingNote: string;
  townHint: string;
  stepReview: string;
  stepAssigned: string;
  nextStepDemo: string;
}

export const LANGUAGE_OPTIONS: Array<{ code: LanguageCode; label: string; native: string; bcp47: string }> = [
  { code: "en", label: "English", native: "English", bcp47: "en-IN" },
  { code: "as", label: "Assamese", native: "অসমীয়া", bcp47: "as-IN" },
  { code: "bn", label: "Bengali", native: "বাংলা", bcp47: "bn-IN" },
  { code: "hi", label: "Hindi", native: "हिन्दी", bcp47: "hi-IN" },
];

export const TRANSLATIONS: Record<LanguageCode, TranslationBundle> = {
  en: {
    brandName: "Guwahati Jan Sahayak",
    heroLine1: "Your Voice,",
    heroLine2Lead: "Our",
    heroLine2Accent: "Action",
    heroSubtitle: "Ask. Report. Get Help.",
    heroSupport: "A Smart AI Assistant for Every Citizen of Guwahati",
    mascotBubble: "Hi! I am Gargee. How can I assist you?",
    quickHeadingShort: "Ask about:",
    serviceGarbageShort: "Garbage",
    serviceElectricityShort: "Electricity",
    serviceRoadShort: "Roads",
    serviceWaterShort: "Water",
    serviceSchemesShort: "Schemes",
    serviceMoreShort: "More",
    prefillGarbage: "Garbage has not been collected from our street recently. Can you help me report this?",
    prefillElectricity: "I am facing an electricity problem in my area. Can you help me?",
    prefillRoad: "There is a road issue with potholes in my locality. Can you help me report it?",
    prefillWater: "We are facing a water supply issue in our area. Can you help me?",
    prefillSchemes: "What welfare schemes are available for farmers and families in Guwahati?",
    prefillMore: "What other civic services and questions can you help me with?",
    statusActive: "Gargee is Active",
    statusListening: "Listening...",
    statusProcessing: "Understanding your request...",
    statusSpeaking: "Gargee is speaking...",
    statusEnded: "Session Ready",
    tapToSpeakLine1: "Tap to Speak",
    tapToSpeakLine2: "or Click to Start",
    endConversation: "End Conversation",
    typePlaceholder: "Type your message or ask in your own words...",
    sendLabel: "Send",
    voiceUnavailable: "Voice input is not supported in this browser. You can type your message below.",
    micBlocked: "Please allow microphone access in your browser, then tap the microphone again.",
    voiceFailed: "The voice service is not responding. Please try again, or type your message.",
    replayAudio: "Listen to response",
    stopAudio: "Stop speaking",
    verifyNotice: "Verify exact eligibility, amounts, and deadlines on the official portal.",
    demoSubmissionLabel: "Demo Submission",
    complaintRegisteredTitle: "Complaint Registered (Demo)",
    complaintIdLabel: "Complaint ID",
    categoryLabel: "Category",
    statusLabel: "Status",
    locationLabel: "Location",
    complaintFootNote: "Simulated locally for demonstration only — not filed with any government department.",
    trackMyComplaint: "View in List",
    footerLine: "Digital Guwahati  •  Smart Governance  •  Citizen First",
    footerDemoNote: "Citizen-assistance prototype using demo complaint records.",
    footerTaglineTop: "Guwahati",
    footerTaglineBottom: "Progressing Together",
    emergencyTitle: "Urgent Safety Numbers",
    emergencySubtitle: "For immediate danger, please call directly:",
    resetNotice: "Conversation cleared. Tap the microphone or type below to start again.",
    retryLabel: "Try again",
    complaintsHeading: "Registered Complaints",
    complaintsSub: "Demo records saved in this browser",
    complaintsSearchPlaceholder: "Search by ID, area, or category...",
    filterAll: "All",
    filterSubmitted: "Submitted",
    filterProgress: "In Progress",
    filterResolved: "Resolved",
    noComplaintsMatch: "No demo complaints match this filter.",
    followUpInChat: "Ask Gargee",
    removeDemo: "Remove demo",
    complaintWordsLabel: "Complaint, in the citizen's words",
    callerLabel: "Name",
    addressLabel: "Address",
    pincodeLabel: "Pincode",
    languageLabel: "Language",
    callLengthLabel: "Conversation length",
    recordingLabel: "Call recording",
    conversationLabel: "The conversation",
    progressLabel: "Status progress",
    notGiven: "Not given",
    closeLabel: "Close",
    recordingNote: "Voice conversations are recorded and saved in this browser with your complaint.",
    townHint: "Tap a problem in the town to report it",
    stepReview: "Under review",
    stepAssigned: "Team assigned",
    nextStepDemo: "Move to next step (demo)",
  },
  as: {
    brandName: "গুৱাহাটী জন সহায়ক",
    heroLine1: "আপোনাৰ কণ্ঠ,",
    heroLine2Lead: "আমাৰ",
    heroLine2Accent: "পদক্ষেপ",
    heroSubtitle: "সোধক। জনাওক। সহায় লওক।",
    heroSupport: "গুৱাহাটীৰ প্ৰতিজন নাগৰিকৰ বাবে স্মাৰ্ট এআই সহায়ক",
    mascotBubble: "নমস্কাৰ! মই গাৰ্গী। আপোনাক কেনেকৈ সহায় কৰিব পাৰোঁ?",
    quickHeadingShort: "সোধক:",
    serviceGarbageShort: "জাৱৰ",
    serviceElectricityShort: "বিদ্যুৎ",
    serviceRoadShort: "পথ",
    serviceWaterShort: "পানী",
    serviceSchemesShort: "আঁচনি",
    serviceMoreShort: "অধিক",
    prefillGarbage: "আমাৰ অঞ্চলত কেইবাদিনো জাৱৰ সংগ্ৰহ কৰা হোৱা নাই। মই এইটো কেনেকৈ জনাওঁ?",
    prefillElectricity: "আমাৰ এলেকাত বিদ্যুৎ সমস্যা হৈ আছে। আপুনি সহায় কৰিব পাৰিবনে?",
    prefillRoad: "আমাৰ অঞ্চলৰ পথত ডাঙৰ গাঁত হৈছে। অনুগ্ৰহ কৰি সহায় কৰক।",
    prefillWater: "আমাৰ এলেকাত পানী যোগানৰ সমস্যা হৈ আছে। আপুনি সহায় কৰিব পাৰিবনে?",
    prefillSchemes: "গুৱাহাটীৰ কৃষক আৰু পৰিয়ালৰ বাবে কি কি চৰকাৰী কল্যাণ আঁচনি আছে?",
    prefillMore: "আপুনি আন কি কি নাগৰিক সেৱাত সহায় কৰিব পাৰে?",
    statusActive: "গাৰ্গী সক্ৰিয়",
    statusListening: "শুনি আছোঁ...",
    statusProcessing: "আপোনাৰ অনুৰোধ বুজি আছোঁ...",
    statusSpeaking: "গাৰ্গীয়ে কৈ আছে...",
    statusEnded: "প্ৰস্তুত আছে",
    tapToSpeakLine1: "কথা ক’বলৈ টিপক",
    tapToSpeakLine2: "বা আৰম্ভ কৰিবলৈ ক্লিক কৰক",
    endConversation: "কথা-বতৰা শেষ কৰক",
    typePlaceholder: "ইয়াত লিখক বা নিজৰ ভাষাত সোধক...",
    sendLabel: "পঠিয়াওক",
    voiceUnavailable: "এই ব্ৰাউজাৰত ভইচ ইনপুট উপলব্ধ নহয়। অনুগ্ৰহ কৰি তলত লিখক।",
    micBlocked: "অনুগ্ৰহ কৰি ব্ৰাউজাৰত মাইক্ৰ’ফ’নৰ অনুমতি দিয়ক, তাৰ পিছত পুনৰ মাইকত টিপক।",
    voiceFailed: "ভইচ সেৱাই সঁহাৰি দিয়া নাই। অনুগ্ৰহ কৰি পুনৰ চেষ্টা কৰক বা লিখি পঠিয়াওক।",
    replayAudio: "উত্তৰ পুনৰ শুনক",
    stopAudio: "কথা বন্ধ কৰক",
    verifyNotice: "সঠিক যোগ্যতা আৰু নিয়ম চৰকাৰী প’ৰ্টেলত যাচাই কৰক।",
    demoSubmissionLabel: "ডেম’ দাখিল",
    complaintRegisteredTitle: "অভিযোগ নথিভুক্ত হ’ল (ডেম’)",
    complaintIdLabel: "অভিযোগ নম্বৰ",
    categoryLabel: "শ্ৰেণী",
    statusLabel: "স্থিতি",
    locationLabel: "স্থান",
    complaintFootNote: "এইটো কেৱল প্ৰদৰ্শনৰ বাবে স্থানীয়ভাৱে সংৰক্ষিত ডেম’ দাখিল — কোনো চৰকাৰী বিভাগলৈ পঠিওৱা হোৱা নাই।",
    trackMyComplaint: "তালিকাত চাওক",
    footerLine: "ডিজিটেল গুৱাহাটী  •  স্মাৰ্ট শাসন  •  নাগৰিক প্ৰথম",
    footerDemoNote: "ডেম’ অভিযোগৰ সৈতে নাগৰিক সহায়তা প্ৰ’ট’টাইপ।",
    footerTaglineTop: "গুৱাহাটী",
    footerTaglineBottom: "একেলগে আগবাঢ়িছে",
    emergencyTitle: "জৰুৰীকালীন নম্বৰসমূহ",
    emergencySubtitle: "তৎক্ষণাত বিপদৰ বাবে পোনপটীয়াকৈ ফোন কৰক:",
    resetNotice: "কথা-বতৰা মচি পেলোৱা হ’ল। পুনৰ আৰম্ভ কৰিবলৈ মাইক টিপক বা তলত লিখক।",
    retryLabel: "পুনৰ চেষ্টা কৰক",
    complaintsHeading: "নথিভুক্ত অভিযোগসমূহ",
    complaintsSub: "এই ব্ৰাউজাৰত সংৰক্ষিত ডেম’ অভিযোগ",
    complaintsSearchPlaceholder: "আইডি, এলেকা বা শ্ৰেণীৰে বিচাৰক...",
    filterAll: "সকলো",
    filterSubmitted: "দাখিল",
    filterProgress: "চলমান",
    filterResolved: "সমাধান",
    noComplaintsMatch: "এই ফিল্টাৰত কোনো ডেম’ অভিযোগ পোৱা নগ’ল।",
    followUpInChat: "গাৰ্গীক সোধক",
    removeDemo: "আঁতৰাওক",
    complaintWordsLabel: "নাগৰিকৰ নিজৰ কথাত অভিযোগ",
    callerLabel: "নাম",
    addressLabel: "ঠিকনা",
    pincodeLabel: "পিনক’ড",
    languageLabel: "ভাষা",
    callLengthLabel: "কথা-বতৰাৰ সময়",
    recordingLabel: "কথা-বতৰাৰ ৰেকৰ্ডিং",
    conversationLabel: "কথা-বতৰা",
    progressLabel: "অভিযোগৰ অগ্ৰগতি",
    notGiven: "দিয়া হোৱা নাই",
    closeLabel: "বন্ধ কৰক",
    recordingNote: "কথা-বতৰা ৰেকৰ্ড কৰি অভিযোগৰ সৈতে এই ব্ৰাউজাৰত সংৰক্ষণ কৰা হয়।",
    townHint: "অভিযোগ জনাবলৈ চহৰখনৰ সমস্যাটোত টিপক",
    stepReview: "পৰীক্ষা চলি আছে",
    stepAssigned: "দলক দিয়া হ’ল",
    nextStepDemo: "পৰৱৰ্তী পৰ্যায়লৈ নিয়ক (ডেম’)",
  },
  bn: {
    brandName: "গুয়াহাটি জন সহায়ক",
    heroLine1: "আপনার কণ্ঠ,",
    heroLine2Lead: "আমাদের",
    heroLine2Accent: "পদক্ষেপ",
    heroSubtitle: "জিজ্ঞাসা করুন। জানান। সাহায্য নিন।",
    heroSupport: "গুয়াহাটির প্রতিটি নাগরিকের জন্য স্মার্ট এআই সহায়ক",
    mascotBubble: "নমস্কার! আমি গার্গী। আপনাকে কীভাবে সাহায্য করতে পারি?",
    quickHeadingShort: "জিজ্ঞাসা করুন:",
    serviceGarbageShort: "আবর্জনা",
    serviceElectricityShort: "বিদ্যুৎ",
    serviceRoadShort: "রাস্তা",
    serviceWaterShort: "জল",
    serviceSchemesShort: "প্রকল্প",
    serviceMoreShort: "আরও",
    prefillGarbage: "আমাদের এলাকায় কয়েক দিন ধরে আবর্জনা তোলা হয়নি। আমি কীভাবে জানাব?",
    prefillElectricity: "আমাদের এলাকায় বিদ্যুতের সমস্যা হচ্ছে। আপনি কি সাহায্য করতে পারেন?",
    prefillRoad: "আমাদের এলাকার রাস্তায় বড় গর্ত হয়েছে। অনুগ্রহ করে সাহায্য করুন।",
    prefillWater: "আমাদের এলাকায় জল সরবরাহের সমস্যা হচ্ছে। আপনি কি সাহায্য করতে পারেন?",
    prefillSchemes: "গুয়াহাটির কৃষক ও পরিবারের জন্য কী কী সরকারি প্রকল্প আছে?",
    prefillMore: "আপনি আর কোন কোন নাগরিক পরিষেবায় সাহায্য করতে পারেন?",
    statusActive: "গার্গী সক্রিয়",
    statusListening: "শুনছি...",
    statusProcessing: "আপনার অনুরোধ বুঝছি...",
    statusSpeaking: "গার্গী বলছে...",
    statusEnded: "প্রস্তুত",
    tapToSpeakLine1: "কথা বলতে ট্যাপ করুন",
    tapToSpeakLine2: "বা শুরু করতে ক্লিক করুন",
    endConversation: "কথোপকথন শেষ করুন",
    typePlaceholder: "এখানে লিখুন বা নিজের ভাষায় জিজ্ঞাসা করুন...",
    sendLabel: "পাঠান",
    voiceUnavailable: "এই ব্রাউজারে ভয়েস ইনপুট নেই। অনুগ্রহ করে নিচে লিখুন।",
    micBlocked: "অনুগ্রহ করে ব্রাউজারে মাইক্রোফোনের অনুমতি দিন, তারপর আবার মাইকে ট্যাপ করুন।",
    voiceFailed: "ভয়েস পরিষেবা সাড়া দিচ্ছে না। আবার চেষ্টা করুন বা লিখে পাঠান।",
    replayAudio: "উত্তর আবার শুনুন",
    stopAudio: "কথা থামান",
    verifyNotice: "সঠিক যোগ্যতা ও নিয়ম সরকারি পোর্টালে যাচাই করুন।",
    demoSubmissionLabel: "ডেমো জমা",
    complaintRegisteredTitle: "অভিযোগ নথিভুক্ত হয়েছে (ডেমো)",
    complaintIdLabel: "অভিযোগ নম্বর",
    categoryLabel: "বিভাগ",
    statusLabel: "অবস্থা",
    locationLabel: "স্থান",
    complaintFootNote: "এটি শুধু প্রদর্শনের জন্য এই ব্রাউজারে রাখা ডেমো — কোনো সরকারি দপ্তরে পাঠানো হয়নি।",
    trackMyComplaint: "তালিকায় দেখুন",
    footerLine: "ডিজিটাল গুয়াহাটি  •  স্মার্ট শাসন  •  নাগরিক প্রথম",
    footerDemoNote: "ডেমো অভিযোগসহ নাগরিক সহায়তার প্রোটোটাইপ।",
    footerTaglineTop: "গুয়াহাটি",
    footerTaglineBottom: "একসঙ্গে এগিয়ে চলেছে",
    emergencyTitle: "জরুরি নম্বর",
    emergencySubtitle: "তাৎক্ষণিক বিপদে সরাসরি ফোন করুন:",
    resetNotice: "কথোপকথন মুছে ফেলা হয়েছে। আবার শুরু করতে মাইকে ট্যাপ করুন বা নিচে লিখুন।",
    retryLabel: "আবার চেষ্টা করুন",
    complaintsHeading: "নথিভুক্ত অভিযোগ",
    complaintsSub: "এই ব্রাউজারে রাখা ডেমো অভিযোগ",
    complaintsSearchPlaceholder: "আইডি, এলাকা বা বিভাগ দিয়ে খুঁজুন...",
    filterAll: "সব",
    filterSubmitted: "জমা",
    filterProgress: "চলমান",
    filterResolved: "সমাধান",
    noComplaintsMatch: "এই ফিল্টারে কোনো ডেমো অভিযোগ নেই।",
    followUpInChat: "গার্গীকে জিজ্ঞাসা করুন",
    removeDemo: "সরিয়ে দিন",
    complaintWordsLabel: "নাগরিকের নিজের কথায় অভিযোগ",
    callerLabel: "নাম",
    addressLabel: "ঠিকানা",
    pincodeLabel: "পিনকোড",
    languageLabel: "ভাষা",
    callLengthLabel: "কথোপকথনের সময়",
    recordingLabel: "কথোপকথনের রেকর্ডিং",
    conversationLabel: "কথোপকথন",
    progressLabel: "অভিযোগের অগ্রগতি",
    notGiven: "দেওয়া হয়নি",
    closeLabel: "বন্ধ করুন",
    recordingNote: "কথোপকথন রেকর্ড করে অভিযোগের সঙ্গে এই ব্রাউজারে রাখা হয়।",
    townHint: "অভিযোগ জানাতে শহরের সমস্যাটিতে ট্যাপ করুন",
    stepReview: "যাচাই চলছে",
    stepAssigned: "দলকে দেওয়া হয়েছে",
    nextStepDemo: "পরের ধাপে নিন (ডেমো)",
  },
  hi: {
    brandName: "गुवाहाटी जन सहायक",
    heroLine1: "आपकी आवाज़,",
    heroLine2Lead: "हमारी",
    heroLine2Accent: "पहल",
    heroSubtitle: "पूछें। बताएं। सहायता पाएं।",
    heroSupport: "गुवाहाटी के हर नागरिक के लिए स्मार्ट एआई सहायक",
    mascotBubble: "नमस्ते! मैं गार्गी हूँ। मैं आपकी क्या मदद कर सकती हूँ?",
    quickHeadingShort: "पूछें:",
    serviceGarbageShort: "कचरा",
    serviceElectricityShort: "बिजली",
    serviceRoadShort: "सड़कें",
    serviceWaterShort: "पानी",
    serviceSchemesShort: "योजनाएँ",
    serviceMoreShort: "अधिक",
    prefillGarbage: "हमारे क्षेत्र से कई दिनों से कचरा नहीं उठाया गया है। क्या आप सहायता कर सकते हैं?",
    prefillElectricity: "मेरे इलाके में बिजली की समस्या है। क्या आप मदद कर सकते हैं?",
    prefillRoad: "हमारे क्षेत्र की सड़क पर गड्ढे हैं। इसे दर्ज करने में मदद करें।",
    prefillWater: "हमारे इलाके में पानी की आपूर्ति बाधित है। क्या आप सहायता कर सकते हैं?",
    prefillSchemes: "गुवाहाटी में किसानों और परिवारों के लिए कौन-सी कल्याण योजनाएँ उपलब्ध हैं?",
    prefillMore: "आप किन अन्य नागरिक सेवाओं और प्रश्नों में सहायता कर सकते हैं?",
    statusActive: "गार्गी सक्रिय",
    statusListening: "सुन रही हूँ...",
    statusProcessing: "आपका अनुरोध समझ रही हूँ...",
    statusSpeaking: "गार्गी बोल रही है...",
    statusEnded: "तैयार है",
    tapToSpeakLine1: "बोलने के लिए टैप करें",
    tapToSpeakLine2: "या शुरू करने के लिए क्लिक करें",
    endConversation: "बातचीत समाप्त करें",
    typePlaceholder: "अपना संदेश लिखें या अपने शब्दों में पूछें...",
    sendLabel: "भेजें",
    voiceUnavailable: "इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है। कृपया नीचे लिखकर पूछें।",
    micBlocked: "कृपया ब्राउज़र में माइक्रोफ़ोन की अनुमति दें, फिर माइक दोबारा दबाएं।",
    voiceFailed: "वॉइस सेवा जवाब नहीं दे रही है। कृपया फिर कोशिश करें या लिखकर भेजें।",
    replayAudio: "जवाब दोबारा सुनें",
    stopAudio: "बोलना रोकें",
    verifyNotice: "सटीक पात्रता, राशि और अंतिम तिथि आधिकारिक पोर्टल पर सत्यापित करें।",
    demoSubmissionLabel: "डेमो प्रविष्टि",
    complaintRegisteredTitle: "शिकायत दर्ज (डेमो)",
    complaintIdLabel: "शिकायत आईडी",
    categoryLabel: "श्रेणी",
    statusLabel: "स्थिति",
    locationLabel: "स्थान",
    complaintFootNote: "यह केवल प्रदर्शन के लिए स्थानीय रूप से सहेजी गई डेमो प्रविष्टि है — किसी सरकारी विभाग में भेजी नहीं गई।",
    trackMyComplaint: "सूची में देखें",
    footerLine: "डिजिटल गुवाहाटी  •  स्मार्ट शासन  •  नागरिक प्रथम",
    footerDemoNote: "डेमो शिकायत रिकॉर्ड के साथ नागरिक सहायता प्रोटोटाइप।",
    footerTaglineTop: "गुवाहाटी",
    footerTaglineBottom: "साथ बढ़ता हुआ",
    emergencyTitle: "आपातकालीन नंबर",
    emergencySubtitle: "तुरंत खतरे की स्थिति में सीधे कॉल करें:",
    resetNotice: "बातचीत साफ़ हो गई। फिर से शुरू करने के लिए माइक दबाएं या नीचे लिखें।",
    retryLabel: "फिर से कोशिश करें",
    complaintsHeading: "दर्ज शिकायतें",
    complaintsSub: "इस ब्राउज़र में सहेजे गए डेमो रिकॉर्ड",
    complaintsSearchPlaceholder: "आईडी, इलाका या श्रेणी खोजें...",
    filterAll: "सभी",
    filterSubmitted: "दर्ज",
    filterProgress: "प्रगति पर",
    filterResolved: "हल हुई",
    noComplaintsMatch: "इस फ़िल्टर से कोई डेमो शिकायत नहीं मिली।",
    followUpInChat: "गार्गी से पूछें",
    removeDemo: "हटाएं",
    complaintWordsLabel: "नागरिक के शब्दों में शिकायत",
    callerLabel: "नाम",
    addressLabel: "पता",
    pincodeLabel: "पिनकोड",
    languageLabel: "भाषा",
    callLengthLabel: "बातचीत की अवधि",
    recordingLabel: "बातचीत की रिकॉर्डिंग",
    conversationLabel: "बातचीत",
    progressLabel: "शिकायत की प्रगति",
    notGiven: "नहीं दिया गया",
    closeLabel: "बंद करें",
    recordingNote: "बातचीत रिकॉर्ड करके शिकायत के साथ इसी ब्राउज़र में सहेजी जाती है।",
    townHint: "शिकायत बताने के लिए शहर की समस्या पर टैप करें",
    stepReview: "जाँच जारी",
    stepAssigned: "टीम को सौंपी",
    nextStepDemo: "अगले चरण पर ले जाएँ (डेमो)",
  },
};
