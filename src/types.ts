export type LanguageCode = "en" | "as" | "bn" | "hi";

export type ThemeMode = "sky" | "heritage" | "town";

export type PageRoute = "home" | "about" | "schemes" | "track";

export type VoiceState = "idle" | "listening" | "processing" | "speaking";

export type AssistantIntent =
  | "greeting"
  | "general_info"
  | "scheme_enquiry"
  | "civic_complaint"
  | "track_complaint"
  | "emergency";

export interface ComplaintDraft {
  category: string;
  locality: string;
  district: string;
  summary: string;
  citizenName: string;
  /** House number, street or landmark */
  address: string;
  pincode: string;
  readyToConfirm: boolean;
  shouldRegisterDemo: boolean;
}

export type DemoComplaintStatus =
  | "Demo Submitted"
  | "Under Review (Demo)"
  | "Assigned (Demo)"
  | "Resolved (Demo)";

export interface ComplaintTimelineStep {
  label: string;
  date: string;
  completed: boolean;
  current?: boolean;
  note?: string;
}

export interface ComplaintDetails {
  /** The citizen's first message about this problem, unchanged */
  originalWords: string;
  citizenName: string;
  address: string;
  pincode: string;
  language: LanguageCode;
  durationSec: number;
  transcript: Array<{ role: "user" | "assistant"; text: string }>;
}

export interface ComplaintRecord {
  id: string;
  category: string;
  location: string;
  district: string;
  summary: string;
  status: DemoComplaintStatus;
  createdAt: string;
  isDemo: true;
  /** Missing on sample records and complaints registered before this was collected */
  details?: ComplaintDetails;
  timeline: ComplaintTimelineStep[];
}

export interface ChatMessageItem {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
  viaVoice?: boolean;
  intent?: AssistantIntent;
  needsOfficialVerification?: boolean;
  complaintCard?: ComplaintRecord;
  trackingQueryId?: string;
  isError?: boolean;
  retryPrompt?: string;
  /** Tells the voice apart for Assamese and Bengali */
  language?: LanguageCode;
  suggestedFollowUps?: string[];
}

/** What the caller need not say again for another complaint */
export type Citizen = Pick<ComplaintDraft, "citizenName" | "locality" | "pincode">;

export interface AssistantApiResponse {
  reply: string;
  /** The start of the reply as base64 MP3; missing when the voice was slow or failed */
  audio?: string;
  intent: AssistantIntent;
  language?: LanguageCode;
  /** The citizen asked Gargee to speak this language */
  languageRequested: boolean;
  /** The citizen needs nothing more */
  conversationDone: boolean;
  needsOfficialVerification: boolean;
  trackingQueryId: string;
  /** Who registered the complaint that was just mentioned: taken to be the caller */
  citizen?: Citizen;
  complaintDraft: ComplaintDraft;
  suggestedFollowUps: string[];
}

export interface QuickServiceItem {
  id: string;
  labelKey:
    | "serviceGarbage"
    | "serviceElectricity"
    | "serviceRoad"
    | "serviceWater"
    | "serviceSchemes"
    | "serviceMore";
  prefillKey:
    | "prefillGarbage"
    | "prefillElectricity"
    | "prefillRoad"
    | "prefillWater"
    | "prefillSchemes"
    | "prefillMore";
  iconBg: string;
  iconColor: string;
}

export interface SchemeItem {
  id: string;
  name: string;
  category: "Agriculture" | "Women & Family" | "Youth & Education" | "Health" | "Housing";
  level: "State Reference" | "Central Reference";
  shortDescription: string;
  keyFocus: string;
  officialPortalLabel: string;
  sampleQuestion: string;
}
