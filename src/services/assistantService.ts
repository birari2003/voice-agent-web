import { LANGUAGE_OPTIONS } from "../data/translations";
import { AssistantApiResponse, Citizen, ComplaintDraft, ComplaintRecord, LanguageCode } from "../types";

export interface AssistantHistoryItem {
  role: "user" | "assistant";
  text: string;
}

export interface SendMessageParams {
  message: string;
  language: LanguageCode;
  /** What Gargee is speaking now, and whether the citizen asked for it */
  spoken?: LanguageCode;
  spokenOnRequest: boolean;
  history: AssistantHistoryItem[];
  pendingComplaint?: Partial<ComplaintDraft> | null;
  /** Known from an earlier complaint, so not asked again */
  citizen: Citizen | null;
  complaints: ComplaintRecord[];
  /** Ids of the complaints registered in this conversation */
  registeredNow: string[];
  signal?: AbortSignal;
}

export class AssistantServiceError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 500, code = "ASSISTANT_ERROR") {
    super(message);
    this.name = "AssistantServiceError";
    this.status = status;
    this.code = code;
  }
}

export async function sendAssistantMessage(params: SendMessageParams): Promise<AssistantApiResponse> {
  let response: Response;
  try {
    response = await fetch("/api/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: params.message,
        speak: true,
        language: params.language,
        spoken: params.spoken,
        spokenOnRequest: params.spokenOnRequest,
        history: params.history.slice(-12),
        pendingComplaint: params.pendingComplaint || null,
        citizen: params.citizen,
        complaints: params.complaints
          .slice(0, 50)
          .map(({ id, category, location, district, summary, status, createdAt, details }) => ({
            id,
            category,
            location,
            district,
            summary,
            status,
            createdAt,
            registeredNow: params.registeredNow.includes(id),
            citizenName: details?.citizenName,
            pincode: details?.pincode,
          })),
      }),
      signal: params.signal,
    });
  } catch (err) {
    if ((err as Error)?.name === "AbortError") {
      throw err;
    }
    throw new AssistantServiceError(
      "Could not connect to the assistant server. Please check your connection and try again.",
      0,
      "NETWORK_ERROR",
    );
  }

  let data: Record<string, unknown> = {};
  try {
    data = await response.json();
  } catch {
    throw new AssistantServiceError(
      "Received an unexpected response from the server.",
      response.status,
      "INVALID_RESPONSE",
    );
  }

  if (!response.ok) {
    const errMsg =
      typeof data.error === "string" && data.error
        ? data.error
        : "Unable to complete your request right now.";
    const code = typeof data.code === "string" ? data.code : "SERVER_ERROR";
    throw new AssistantServiceError(errMsg, response.status, code);
  }

  const citizen = data.citizen as Partial<Citizen> | undefined;
  const rawDraft = (data.complaintDraft || {}) as Record<string, unknown>;

  return {
    reply: typeof data.reply === "string" ? data.reply : "",
    audio: typeof data.audio === "string" ? data.audio : undefined,
    intent: (typeof data.intent === "string" ? data.intent : "general_info") as AssistantApiResponse["intent"],
    language: LANGUAGE_OPTIONS.find((opt) => opt.code === data.language)?.code,
    languageRequested: Boolean(data.languageRequested),
    conversationDone: Boolean(data.conversationDone),
    needsOfficialVerification: Boolean(data.needsOfficialVerification),
    trackingQueryId: typeof data.trackingQueryId === "string" ? data.trackingQueryId : "",
    citizen: citizen && {
      citizenName: citizen.citizenName ?? "",
      locality: citizen.locality ?? "",
      pincode: citizen.pincode ?? "",
    },
    complaintDraft: {
      category: typeof rawDraft.category === "string" ? rawDraft.category : "",
      locality: typeof rawDraft.locality === "string" ? rawDraft.locality : "",
      district: typeof rawDraft.district === "string" ? rawDraft.district : "",
      summary: typeof rawDraft.summary === "string" ? rawDraft.summary : "",
      citizenName: typeof rawDraft.citizenName === "string" ? rawDraft.citizenName : "",
      address: typeof rawDraft.address === "string" ? rawDraft.address : "",
      pincode: typeof rawDraft.pincode === "string" ? rawDraft.pincode : "",
      readyToConfirm: Boolean(rawDraft.readyToConfirm),
      shouldRegisterDemo: Boolean(rawDraft.shouldRegisterDemo),
    },
    suggestedFollowUps: Array.isArray(data.suggestedFollowUps)
      ? data.suggestedFollowUps.filter((s): s is string => typeof s === "string")
      : [],
  };
}
