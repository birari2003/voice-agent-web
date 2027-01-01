import { useCallback, useEffect, useRef, useState } from "react";
import { MotionConfig } from "framer-motion";
import { ComplaintDetailsModal } from "./components/ComplaintDetailsModal";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
// import { HeritageLayout } from "./components/HeritageLayout";
import { HeroSection } from "./components/HeroSection";
import { MapStage } from "./components/MapStage";
import { RegisteredComplaintsPanel } from "./components/RegisteredComplaintsPanel";
// import { TownLayout } from "./components/TownLayout";
import { LANGUAGE_OPTIONS, TRANSLATIONS } from "./data/translations";
import { sendAssistantMessage } from "./services/assistantService";
import {
  // advanceDemoComplaint,
  createDemoComplaintRecord,
  deleteDemoComplaintRecord,
  loadDemoComplaints,
} from "./services/complaintStore";
import {
  currentRecording,
  deleteRecording,
  resetRecording,
  saveRecording,
} from "./services/recordingStore";
import {
  isVoiceInputSupported,
  prepareListening,
  RecognitionSession,
  speakAssistantText,
  startVoiceRecognition,
  stopAssistantSpeech,
  unlockAudio,
// } from "./services/voiceService"; // ELEVENLABS
} from "./services/geminiVoiceService"; // GEMINI
import {
  AssistantApiResponse,
  ChatMessageItem,
  Citizen,
  ComplaintDraft,
  ComplaintRecord,
  LanguageCode,
  ThemeMode,
  VoiceState,
} from "./types";

function makeMessageId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * The Theme button goes through these in order, and is hidden when there is only one.
 * Themes 2 and 3 are switched off. To bring them back, uncomment every line in this
 * file marked "THEMES 2 & 3", plus the two layout imports and advanceDemoComplaint.
 */
const THEMES: ThemeMode[] = [
  "sky",
  // "heritage", // THEMES 2 & 3
  // "town", // THEMES 2 & 3
];

const DRAFT_FIELDS = [
  "category",
  "locality",
  "district",
  "summary",
  "citizenName",
  "address",
  "pincode",
] as const;
type DraftFields = Pick<ComplaintDraft, (typeof DRAFT_FIELDS)[number]>;
type PendingComplaint = DraftFields & { originalWords: string };

/** Newly heard details win; anything not repeated is kept. */
function mergeDraft(known: DraftFields | null, heard: DraftFields): DraftFields {
  const merged = { ...heard };
  // With a category it is the whole complaint: what is empty there was removed on purpose
  if (heard.category) return merged;
  for (const field of DRAFT_FIELDS) merged[field] = heard[field] || known?.[field] || "";
  return merged;
}

/** Still asking for the name, address or pincode: people pause while giving those. */
const isGivingDetails = (draft: DraftFields | null) =>
  Boolean(draft && !(draft.citizenName && draft.locality && draft.pincode));

/** The same words, even when the final text has other punctuation or capitals. */
const sameWords = (a: string, b: string) => {
  const words = (text: string) => text.normalize("NFC").toLowerCase().replace(/[\s\p{P}]+/gu, " ").trim();
  return words(a) === words(b);
};

function nowTime(): string {
  return new Date().toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function createInitialMessages(lang: LanguageCode): ChatMessageItem[] {
  return [
    {
      id: "starter_assistant",
      role: "assistant",
      text: TRANSLATIONS[lang].mascotBubble,
      timestamp: nowTime(),
      intent: "greeting",
      language: lang,
    },
  ];
}

export default function App() {
  const [language, setLanguage] = useState<LanguageCode>("en");
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem("ajs_theme");
      return THEMES.find((name) => name === saved) ?? "sky";
    } catch {
      return "sky";
    }
  });
  const [messages, setMessages] = useState<ChatMessageItem[]>(() =>
    createInitialMessages("en"),
  );
  const [inputValue, setInputValue] = useState("");
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [, setInterimTranscript] = useState("");
  const [volumeLevel, setVolumeLevel] = useState(0);
  const [, setSpeakingMessageId] = useState<string | null>(null);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [complaints, setComplaints] = useState<ComplaintRecord[]>(() =>
    loadDemoComplaints(),
  );
  /** The complaint shown in the details popup */
  const [openComplaintId, setOpenComplaintId] = useState("");
  const [highlightedComplaintId, setHighlightedComplaintId] = useState<string>("");
  const [pendingComplaint, setPendingComplaint] = useState<PendingComplaint | null>(null);

  const recognitionRef = useRef<RecognitionSession | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  /** An answer asked for while the citizen has probably, but not surely, finished speaking */
  const earlyRef = useRef<{
    text: string;
    controller: AbortController;
    answer: Promise<AssistantApiResponse>;
  } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const rightPanelRef = useRef<HTMLDivElement | null>(null);
  // True during a hands-free conversation: after each spoken reply, listen again
  const handsFreeRef = useRef(false);
  const endConversationRef = useRef<() => void>(() => {});
  /** Gargee introduces herself once per conversation */
  const greetedRef = useRef(false);
  /** What Gargee is speaking in this conversation, and whether the citizen asked for it */
  const spokenRef = useRef<{ language?: LanguageCode; onRequest: boolean }>({ onRequest: false });
  /** Who is calling, from a complaint they registered or asked about; forgotten when the conversation ends */
  const citizenRef = useRef<Citizen | null>(null);
  /** When the citizen first spoke or typed about the current complaint */
  const callStartRef = useRef<number | null>(null);
  const voiceSupported = isVoiceInputSupported();
  const t = TRANSLATIONS[language];

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      abortRef.current?.abort();
      stopAssistantSpeech();
    };
  }, []);

  const stopAllAudio = useCallback(() => {
    handsFreeRef.current = false;
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    earlyRef.current?.controller.abort();
    earlyRef.current = null;
    stopAssistantSpeech();
    setSpeakingMessageId(null);
    setInterimTranscript("");
    setVolumeLevel(0);
  }, []);

  const showVoiceError = useCallback((text: string) => {
    setMessages((prev) => [
      ...prev,
      {
        id: makeMessageId("err"),
        role: "assistant",
        text,
        timestamp: nowTime(),
        isError: true,
      },
    ]);
  }, []);

  /** Resolves true only when the whole message was spoken. */
  const speakMessage = useCallback(
    async (
      msg: ChatMessageItem,
      record = false,
      firstAudio?: string,
      givingDetails = false,
    ): Promise<boolean> => {
      // In a spoken conversation she listens right after speaking
      if (record) prepareListening(givingDetails);
      setSpeakingMessageId(msg.id);
      setVoiceState("speaking");
      let finished = false;
      try {
        finished = await speakAssistantText(msg.text, record, msg.language, firstAudio);
        // Stopped by the user: whoever stopped it has already set the next state
        if (!finished) return false;
      } catch (err) {
        console.error("Could not speak the reply:", err);
        // Show what could not be spoken, or the reply would be lost
        showVoiceError(`${msg.text}\n\n${t.voiceFailed}`);
      }
      setSpeakingMessageId(null);
      setVoiceState("idle");
      return finished;
    },
    [showVoiceError, t],
  );

  // THEMES 2 & 3: used by their chat (also name interimTranscript and speakingMessageId above)
  // const handleReplayMessage = useCallback(
    // (msg: ChatMessageItem) => {
      // stopAllAudio();
      // abortRef.current?.abort();
      // void speakMessage(msg);
    // },
    // [speakMessage, stopAllAudio],
  // );

  // THEMES 2 & 3
  // const handleStopSpeaking = useCallback(() => {
    // handsFreeRef.current = false;
    // stopAssistantSpeech();
    // setSpeakingMessageId(null);
    // setVoiceState((prev) => (prev === "speaking" ? "idle" : prev));
  // }, []);

  const focusComplaintInList = useCallback((id: string) => {
    if (!id) return;
    setHighlightedComplaintId(id);
    (document.getElementById(`complaint-${id}`) ?? rightPanelRef.current)?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
    window.setTimeout(() => {
      setHighlightedComplaintId((prev) => (prev === id ? "" : prev));
    }, 3200);
  }, []);

  const askAssistant = useCallback(
    (text: string, signal: AbortSignal) => {
      // A registered complaint is finished. The name and address are kept in citizenRef.
      // Only Gargee's "registered, anything else?" stays, so that "no" can be understood.
      const history = messages
        .slice(Math.max(0, messages.findLastIndex((m) => m.complaintCard)))
        .filter((m) => !m.isError)
        .map((m) => ({ role: m.role, text: m.text }));
      return sendAssistantMessage({
        message: text,
        language,
        spoken: spokenRef.current.language,
        spokenOnRequest: spokenRef.current.onRequest,
        history,
        pendingComplaint,
        citizen: citizenRef.current,
        complaints,
        registeredNow: messages.flatMap((m) => m.complaintCard?.id ?? []),
        signal,
      });
    },
    [complaints, language, messages, pendingComplaint],
  );

  /** Nothing changes until the sentence is final, so a wrong guess is simply thrown away. */
  const askEarly = useCallback(
    (text: string) => {
      const controller = new AbortController();
      const answer = askAssistant(text, controller.signal);
      answer.catch(() => {}); // handled if it is used
      earlyRef.current = { text, controller, answer };
    },
    [askAssistant],
  );

  const handleSendMessage = useCallback(
    async (rawText: string, viaVoice = false) => {
      const text = rawText.trim();
      if (!text) return;

      const early = viaVoice && earlyRef.current && sameWords(earlyRef.current.text, text) ? earlyRef.current : null;
      if (early) earlyRef.current = null; // in use now: stopAllAudio must not cancel it
      stopAllAudio();
      if (!viaVoice) unlockAudio();
      handsFreeRef.current = viaVoice;
      abortRef.current?.abort();
      const controller = early?.controller ?? new AbortController();
      abortRef.current = controller;

      callStartRef.current ??= Date.now();
      setSessionEnded(false);
      setInputValue("");
      const userMsg: ChatMessageItem = {
        id: makeMessageId("u"),
        role: "user",
        text,
        timestamp: nowTime(),
        viaVoice,
      };

      setMessages((prev) => [...prev, userMsg]);
      setVoiceState("processing");

      try {
        const result = await (early
          ? early.answer.catch((err) => {
              if (controller.signal.aborted) throw err;
              return askAssistant(text, controller.signal);
            })
          : askAssistant(text, controller.signal));

        if (controller.signal.aborted) return;

        spokenRef.current = {
          language: result.language ?? spokenRef.current.language,
          onRequest: result.languageRequested || spokenRef.current.onRequest,
        };

        // They asked about an earlier complaint: from now on that is who is calling
        if (result.citizen) citizenRef.current = result.citizen;

        let complaintCard: ComplaintRecord | undefined;
        const draft = result.complaintDraft;

        const merged = mergeDraft(pendingComplaint, draft);
        const originalWords = pendingComplaint?.originalWords || (draft.category ? text : "");
        const recording = currentRecording();

        if (draft.shouldRegisterDemo && merged.locality) {
          // Everything said since the previous complaint belongs to this one
          const lastCard = messages.findLastIndex((m) => m.complaintCard);
          complaintCard = createDemoComplaintRecord(
            { ...merged, readyToConfirm: false, shouldRegisterDemo: true },
            {
              originalWords: originalWords || text,
              language: result.language ?? language,
              durationSec: Math.round((Date.now() - (callStartRef.current ?? Date.now())) / 1000),
              transcript: [
                ...messages.slice(lastCard + 1).filter((m) => !m.isError),
                userMsg,
                { role: "assistant" as const, text: result.reply },
              ].map((m) => ({ role: m.role, text: m.text })),
            },
          );
          citizenRef.current = {
            citizenName: merged.citizenName,
            locality: merged.locality,
            pincode: merged.pincode,
          };
          callStartRef.current = null;
          setComplaints(loadDemoComplaints());
          setHighlightedComplaintId(complaintCard.id);
          setPendingComplaint(null);
          window.setTimeout(() => {
            const newId = complaintCard?.id;
            if (newId) {
              setHighlightedComplaintId((prev) => (prev === newId ? "" : prev));
            }
          }, 3600);
        } else if (DRAFT_FIELDS.some((field) => draft[field])) {
          setPendingComplaint({ ...merged, originalWords });
        } else if (result.intent !== "civic_complaint") {
          setPendingComplaint(null);
        }

        // The next one to speak may be someone else, even if the goodbye could not be played
        if (result.conversationDone) citizenRef.current = null;

        const assistantMsg: ChatMessageItem = {
          id: makeMessageId("a"),
          role: "assistant",
          text: result.reply,
          timestamp: nowTime(),
          intent: result.intent,
          language: result.language,
          needsOfficialVerification: result.needsOfficialVerification,
          trackingQueryId: result.trackingQueryId || undefined,
          complaintCard,
          suggestedFollowUps: result.suggestedFollowUps,
        };

        setMessages((prev) => [...prev, assistantMsg]);
        if (result.trackingQueryId) focusComplaintInList(result.trackingQueryId);

        // The conversation is not on screen, so typed messages are answered aloud too
        const hasDraft = DRAFT_FIELDS.some((field) => draft[field]);
        const openDraft = hasDraft ? merged : result.intent === "civic_complaint" ? pendingComplaint : null;
        const finished = await speakMessage(
          assistantMsg,
          viaVoice,
          result.audio,
          !complaintCard && isGivingDetails(openDraft),
        );
        if (viaVoice) {
          if (complaintCard) {
            if (currentRecording() === recording) resetRecording();
            saveRecording(complaintCard.id, recording).catch((err) =>
              console.error("Could not save the recording:", err),
            );
          }
          if (finished && handsFreeRef.current && !result.conversationDone) {
            startListeningRef.current();
          }
        }
        // Ready for the next citizen: the next tap on the mic starts with the greeting
        if (finished && result.conversationDone) endConversationRef.current();
      } catch (err) {
        // Cancelled by a newer message or by ending the conversation
        if (controller.signal.aborted) return;
        handsFreeRef.current = false;
        const errMessage =
          err instanceof Error && err.message
            ? err.message
            : "Unable to reach the assistant service right now.";
        setMessages((prev) => [
          ...prev,
          {
            id: makeMessageId("err"),
            role: "assistant",
            text: errMessage,
            timestamp: nowTime(),
            isError: true,
            retryPrompt: text,
          },
        ]);
        setVoiceState("idle");
      }
    },
    [
      askAssistant,
      focusComplaintInList,
      language,
      messages,
      pendingComplaint,
      speakMessage,
      stopAllAudio,
    ],
  );

  const startListening = useCallback(() => {
    stopAllAudio();
    handsFreeRef.current = true;
    callStartRef.current ??= Date.now();
    setSessionEnded(false);
    setVoiceState("listening");

    const finishListening = () => {
      recognitionRef.current = null;
      setInterimTranscript("");
      setVolumeLevel(0);
    };

    recognitionRef.current = startVoiceRecognition({
      givingDetails: isGivingDetails(pendingComplaint),
      onInterim: setInterimTranscript,
      onLikelyResult: (text) => askEarlyRef.current(text),
      onVolume: setVolumeLevel,
      onResult: (spoken) => {
        finishListening();
        if (spoken) {
          void sendMessageRef.current(spoken, true);
        } else {
          handsFreeRef.current = false;
          setVoiceState("idle");
        }
      },
      onError: (code) => {
        finishListening();
        handsFreeRef.current = false;
        setVoiceState("idle");
        showVoiceError(code === "mic_blocked" ? t.micBlocked : t.voiceFailed);
      },
    });
  }, [pendingComplaint, showVoiceError, stopAllAudio, t]);

  // The conversation loop outlives single renders, so it always calls the latest handlers
  const sendMessageRef = useRef(handleSendMessage);
  const startListeningRef = useRef(startListening);
  const askEarlyRef = useRef(askEarly);
  useEffect(() => {
    sendMessageRef.current = handleSendMessage;
    startListeningRef.current = startListening;
    askEarlyRef.current = askEarly;
  });

  const handleMicClick = useCallback(() => {
    if (voiceState === "processing") return;

    if (voiceState === "listening") {
      recognitionRef.current?.stop();
      return;
    }

    if (!voiceSupported) {
      inputRef.current?.focus();
      return;
    }

    // While the assistant is speaking, this interrupts it and listens
    unlockAudio();

    // A new conversation: Gargee introduces herself first, then listens
    if (voiceState === "idle" && !greetedRef.current && !messages.some((m) => m.role === "user")) {
      greetedRef.current = true;
      stopAllAudio();
      resetRecording();
      handsFreeRef.current = true;
      callStartRef.current = Date.now();
      setSessionEnded(false);
      const greeting = createInitialMessages(language);
      setMessages(greeting);
      void speakMessage(greeting[0], true).then((finished) => {
        if (finished && handsFreeRef.current) startListeningRef.current();
      });
      return;
    }

    startListening();
  }, [language, messages, speakMessage, startListening, stopAllAudio, voiceState, voiceSupported]);

  const handleEndConversation = useCallback(() => {
    stopAllAudio();
    abortRef.current?.abort();
    setVoiceState("idle");
    setSessionEnded(true);
    greetedRef.current = false;
    spokenRef.current = { onRequest: false };
    citizenRef.current = null;
    callStartRef.current = null;
    resetRecording();
    setPendingComplaint(null);
    setMessages([
      {
        id: makeMessageId("reset"),
        role: "assistant",
        text: TRANSLATIONS[language].resetNotice,
        timestamp: nowTime(),
        intent: "greeting",
      },
    ]);
  }, [language, stopAllAudio]);

  useEffect(() => {
    endConversationRef.current = handleEndConversation;
  });

  const handleLanguageChange = useCallback(
    (nextLang: LanguageCode) => {
      stopAllAudio();
      abortRef.current?.abort();
      setLanguage(nextLang);
      // In the middle of a conversation Gargee changes too
      spokenRef.current = {
        language: spokenRef.current.language && nextLang,
        onRequest: false,
      };
      setVoiceState("idle");
      setMessages((prev) => {
        const onlyStarter = prev.every((m) => m.id.startsWith("starter_"));
        return onlyStarter ? createInitialMessages(nextLang) : prev;
      });
    },
    [stopAllAudio],
  );

  // Start in DEFAULT_LANGUAGE from .env
  useEffect(() => {
    fetch("/api/health")
      .then((res) => res.json())
      .then((config: { defaultLanguage?: string }) => {
        const lang = LANGUAGE_OPTIONS.find((opt) => opt.code === config.defaultLanguage)?.code;
        if (!lang) return;
        setLanguage(lang);
        setMessages((prev) =>
          prev.every((m) => m.id.startsWith("starter_")) ? createInitialMessages(lang) : prev,
        );
      })
      .catch(() => {
        // Server not reachable: stay in English
      });
  }, []);

  const handlePrefillQuestion = useCallback((question: string) => {
    setSessionEnded(false);
    setInputValue(question);
    window.setTimeout(() => {
      inputRef.current?.focus();
    }, 100);
  }, []);

  const handleFollowUpComplaint = useCallback(
    (record: ComplaintRecord) => {
      setOpenComplaintId("");
      handlePrefillQuestion(
        `Can you tell me about my demo complaint ${record.id} (${record.category} in ${record.location})?`,
      );
    },
    [handlePrefillQuestion],
  );

  const handleDeleteDemo = useCallback(
    (id: string) => {
      const next = deleteDemoComplaintRecord(id);
      setComplaints(next);
      setOpenComplaintId("");
      deleteRecording(id).catch((err) => console.error("Could not delete the recording:", err));
    },
    [],
  );

  // THEMES 2 & 3: moves a demo complaint to its next step
  // const handleAdvanceDemo = useCallback(
    // (id: string) => {
      // setComplaints(advanceDemoComplaint(id));
      // // Close the popup so the repair is visible in the town
      // setOpenComplaintId("");
      // focusComplaintInList(id);
    // },
    // [focusComplaintInList],
  // );

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = THEMES[(THEMES.indexOf(prev) + 1) % THEMES.length];
      try {
        localStorage.setItem("ajs_theme", next);
      } catch {
        // Ignore storage errors in restricted contexts
      }
      return next;
    });
  }, []);

  const openComplaint = complaints.find((item) => item.id === openComplaintId);
  const detailsModal = openComplaint && (
    <ComplaintDetailsModal
      key={openComplaint.id}
      record={openComplaint}
      theme={theme}
      t={t}
      onClose={() => setOpenComplaintId("")}
      onFollowUp={handleFollowUpComplaint}
      onDelete={handleDeleteDemo}
      // THEMES 2 & 3
      // onAdvance={theme === "town" ? handleAdvanceDemo : undefined}
    />
  );

  // THEMES 2 & 3: their page layouts
  // if (theme !== "sky") {
    // const ThemeLayout = theme === "town" ? TownLayout : HeritageLayout;
    // return (
      // <MotionConfig reducedMotion="user">
        // <ThemeLayout
          // language={language}
          // onLanguageChange={handleLanguageChange}
          // onToggleTheme={handleToggleTheme}
          // onSelectPrefill={handlePrefillQuestion}
          // messages={messages}
          // inputValue={inputValue}
          // onInputChange={setInputValue}
          // onSendMessage={handleSendMessage}
          // voiceState={voiceState}
          // interimTranscript={interimTranscript}
          // volumeLevel={volumeLevel}
          // voiceSupported={voiceSupported}
          // speakingMessageId={speakingMessageId}
          // sessionEnded={sessionEnded}
          // onMicClick={handleMicClick}
          // onEndConversation={handleEndConversation}
          // onReplayMessage={handleReplayMessage}
          // onStopSpeaking={handleStopSpeaking}
          // complaints={complaints}
          // highlightedComplaintId={highlightedComplaintId}
          // onSelectComplaintId={setOpenComplaintId}
          // onTrackComplaint={focusComplaintInList}
          // t={t}
          // inputRef={inputRef}
          // rightPanelRef={rightPanelRef}
        // />
        // {detailsModal}
      // </MotionConfig>
    // );
  // }

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-screen w-full flex-col overflow-x-clip bg-[#DCEEFF]">
        {/* Vivid Layered Assam River Valley Background */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
          <img
            src="/assets/aistudio/Assam_River_Valley_Panorama_74313250.png"
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full scale-[1.03] object-cover object-[58%_55%]"
          />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_62%_95%_at_18%_35%,rgba(244,249,255,0.88)_0%,rgba(232,243,255,0.52)_55%,rgba(220,238,255,0.16)_90%)]" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#CBE5FF]/28 via-transparent to-[#CBE4FF]/26" />
        </div>

        {/* Redesigned Header: Logo + Horizontal Minimized Shortcuts + Segmented Language Navbar */}
        <Header
          language={language}
          onLanguageChange={handleLanguageChange}
          onToggleTheme={THEMES.length > 1 ? handleToggleTheme : undefined}
          t={t}
        />

        {/* LEFT = Guwahati map, Gargee and the mic. RIGHT = Registered Complaints */}
        <main className="relative z-10 flex flex-1 flex-col justify-center">
          <div className="mx-auto w-full max-w-[1480px] px-4 pb-3 pt-1.5 sm:px-5 lg:px-6 lg:pb-5 lg:pt-2">
            {/* On wide screens the right edge stays free, so the temple in the background is visible */}
            <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12 lg:gap-6 xl:grid-cols-[minmax(0,52fr)_minmax(0,34fr)_minmax(0,11fr)]">
              {/* LEFT SIDE */}
              <div className="flex flex-col gap-2.5 lg:col-span-7 xl:col-span-1">
                <HeroSection t={t} />

                <MapStage
                  messages={messages}
                  inputValue={inputValue}
                  onInputChange={setInputValue}
                  onSendMessage={handleSendMessage}
                  voiceState={voiceState}
                  volumeLevel={volumeLevel}
                  voiceSupported={voiceSupported}
                  sessionEnded={sessionEnded}
                  onMicClick={handleMicClick}
                  onEndConversation={handleEndConversation}
                  t={t}
                  inputRef={inputRef}
                />
              </div>

              {/* RIGHT SIDE: Spacious Registered Complaints Panel */}
              <div ref={rightPanelRef} className="flex flex-col lg:col-span-5 xl:col-span-1">
                <RegisteredComplaintsPanel
                  complaints={complaints}
                  highlightedId={highlightedComplaintId}
                  onSelectId={setOpenComplaintId}
                  t={t}
                />
              </div>
            </div>
          </div>
        </main>

        {/* Sweeping Curved White Footer */}
        <Footer t={t} />
      </div>
      {detailsModal}
    </MotionConfig>
  );
}
