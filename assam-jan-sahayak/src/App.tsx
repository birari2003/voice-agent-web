import { useCallback, useEffect, useRef, useState } from "react";
import { MotionConfig } from "framer-motion";
import { ComplaintDetailsModal } from "./components/ComplaintDetailsModal";
import { ConversationPanel } from "./components/ConversationPanel";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
import { HeritageLayout } from "./components/HeritageLayout";
import { HeroSection } from "./components/HeroSection";
import { RegisteredComplaintsPanel } from "./components/RegisteredComplaintsPanel";
import { TownLayout } from "./components/TownLayout";
import { LANGUAGE_OPTIONS, TRANSLATIONS } from "./data/translations";
import { sendAssistantMessage } from "./services/assistantService";
import {
  advanceDemoComplaint,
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
  RecognitionSession,
  speakAssistantText,
  startVoiceRecognition,
  stopAssistantSpeech,
  unlockAudio,
} from "./services/voiceService";
import {
  ChatMessageItem,
  ComplaintDraft,
  ComplaintRecord,
  LanguageCode,
  ThemeMode,
  VoiceState,
} from "./types";

function makeMessageId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

/** The Theme button goes through these in order */
const THEMES: ThemeMode[] = ["sky", "heritage", "town"];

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
  for (const field of DRAFT_FIELDS) merged[field] = heard[field] || known?.[field] || "";
  return merged;
}

function languageOf(text: string): LanguageCode {
  if (/[\u0980-\u09FF]/.test(text)) return "as";
  return /[\u0900-\u097F]/.test(text) ? "hi" : "en";
}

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
  const [interimTranscript, setInterimTranscript] = useState("");
  const [volumeLevel, setVolumeLevel] = useState(0);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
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
  const inputRef = useRef<HTMLInputElement | null>(null);
  const rightPanelRef = useRef<HTMLDivElement | null>(null);
  // True during a hands-free conversation: after each spoken reply, listen again
  const handsFreeRef = useRef(false);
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
    async (msg: ChatMessageItem, record = false): Promise<boolean> => {
      setSpeakingMessageId(msg.id);
      setVoiceState("speaking");
      let finished = false;
      try {
        finished = await speakAssistantText(msg.text, record);
        // Stopped by the user: whoever stopped it has already set the next state
        if (!finished) return false;
      } catch (err) {
        console.error("Could not speak the reply:", err);
        showVoiceError(t.voiceFailed);
      }
      setSpeakingMessageId(null);
      setVoiceState("idle");
      return finished;
    },
    [showVoiceError, t],
  );

  const handleReplayMessage = useCallback(
    (msg: ChatMessageItem) => {
      stopAllAudio();
      abortRef.current?.abort();
      void speakMessage(msg);
    },
    [speakMessage, stopAllAudio],
  );

  const handleStopSpeaking = useCallback(() => {
    handsFreeRef.current = false;
    stopAssistantSpeech();
    setSpeakingMessageId(null);
    setVoiceState((prev) => (prev === "speaking" ? "idle" : prev));
  }, []);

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

  const handleSendMessage = useCallback(
    async (rawText: string, viaVoice = false) => {
      const text = rawText.trim();
      if (!text) return;

      stopAllAudio();
      handsFreeRef.current = viaVoice;
      abortRef.current?.abort();
      const controller = new AbortController();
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

      const history = messages
        .filter((m) => !m.isError)
        .map((m) => ({ role: m.role, text: m.text }));

      setMessages((prev) => [...prev, userMsg]);
      setVoiceState("processing");

      try {
        const result = await sendAssistantMessage({
          message: text,
          language,
          history,
          pendingComplaint,
          complaints,
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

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
              language: languageOf(originalWords || text),
              durationSec: Math.round((Date.now() - (callStartRef.current ?? Date.now())) / 1000),
              transcript: [
                ...messages.slice(lastCard + 1).filter((m) => !m.isError),
                userMsg,
                { role: "assistant" as const, text: result.reply },
              ].map((m) => ({ role: m.role, text: m.text })),
            },
          );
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

        const assistantMsg: ChatMessageItem = {
          id: makeMessageId("a"),
          role: "assistant",
          text: result.reply,
          timestamp: nowTime(),
          intent: result.intent,
          needsOfficialVerification: result.needsOfficialVerification,
          trackingQueryId: result.trackingQueryId || undefined,
          complaintCard,
          suggestedFollowUps: result.suggestedFollowUps,
        };

        setMessages((prev) => [...prev, assistantMsg]);
        if (result.trackingQueryId) focusComplaintInList(result.trackingQueryId);

        if (viaVoice) {
          const finished = await speakMessage(assistantMsg, true);
          if (complaintCard) {
            if (currentRecording() === recording) resetRecording();
            saveRecording(complaintCard.id, recording).catch((err) =>
              console.error("Could not save the recording:", err),
            );
          }
          if (finished && handsFreeRef.current) startListeningRef.current();
        } else {
          setVoiceState("idle");
        }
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
      complaints,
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
      onInterim: setInterimTranscript,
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
  }, [showVoiceError, stopAllAudio, t]);

  // The conversation loop outlives single renders, so it always calls the latest handlers
  const sendMessageRef = useRef(handleSendMessage);
  const startListeningRef = useRef(startListening);
  useEffect(() => {
    sendMessageRef.current = handleSendMessage;
    startListeningRef.current = startListening;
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
    startListening();
  }, [startListening, voiceState, voiceSupported]);

  const handleEndConversation = useCallback(() => {
    stopAllAudio();
    abortRef.current?.abort();
    setVoiceState("idle");
    setSessionEnded(true);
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

  const handleLanguageChange = useCallback(
    (nextLang: LanguageCode) => {
      stopAllAudio();
      abortRef.current?.abort();
      setLanguage(nextLang);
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

  const handleAdvanceDemo = useCallback(
    (id: string) => {
      setComplaints(advanceDemoComplaint(id));
      // Close the popup so the repair is visible in the town
      setOpenComplaintId("");
      focusComplaintInList(id);
    },
    [focusComplaintInList],
  );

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
      onAdvance={theme === "town" ? handleAdvanceDemo : undefined}
    />
  );

  if (theme !== "sky") {
    const ThemeLayout = theme === "town" ? TownLayout : HeritageLayout;
    return (
      <MotionConfig reducedMotion="user">
        <ThemeLayout
          language={language}
          onLanguageChange={handleLanguageChange}
          onToggleTheme={handleToggleTheme}
          onSelectPrefill={handlePrefillQuestion}
          messages={messages}
          inputValue={inputValue}
          onInputChange={setInputValue}
          onSendMessage={handleSendMessage}
          voiceState={voiceState}
          interimTranscript={interimTranscript}
          volumeLevel={volumeLevel}
          voiceSupported={voiceSupported}
          speakingMessageId={speakingMessageId}
          sessionEnded={sessionEnded}
          onMicClick={handleMicClick}
          onEndConversation={handleEndConversation}
          onReplayMessage={handleReplayMessage}
          onStopSpeaking={handleStopSpeaking}
          complaints={complaints}
          highlightedComplaintId={highlightedComplaintId}
          onSelectComplaintId={setOpenComplaintId}
          onTrackComplaint={focusComplaintInList}
          t={t}
          inputRef={inputRef}
          rightPanelRef={rightPanelRef}
        />
        {detailsModal}
      </MotionConfig>
    );
  }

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
          onSelectPrefill={handlePrefillQuestion}
          onToggleTheme={handleToggleTheme}
          t={t}
        />

        {/* Balanced Two-Column Main Workspace: LEFT = Mascot + Spacious Voice Assistant, RIGHT = Registered Complaints */}
        <main className="relative z-10 flex flex-1 flex-col justify-center">
          <div className="mx-auto w-full max-w-[1480px] px-4 pb-3 pt-1.5 sm:px-5 lg:px-6 lg:pb-5 lg:pt-2">
            <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12 lg:gap-6">
              {/* LEFT SIDE: Clear Hero Title + External mascot fully visible beside the Conversation Box */}
              <div className="flex flex-col gap-2.5 lg:col-span-7">
                <HeroSection t={t} />

                <div className="relative flex min-h-0 flex-1 flex-col lg:pl-[164px] xl:pl-[204px]">
                  {/* External Assamese Mascot standing prominently to the left of the assistant box */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-2 z-10 hidden w-[180px] flex-col items-center lg:-left-5 lg:flex xl:w-[220px]"
                  >
                    {/* Reactive ambient aura behind mascot */}
                    <div
                      className={`absolute bottom-12 left-1/2 h-52 w-52 -translate-x-1/2 rounded-full blur-3xl transition-colors duration-500 ${
                        voiceState === "listening"
                          ? "bg-[#7C3AED]/40"
                          : voiceState === "speaking"
                            ? "bg-[#2563EB]/45"
                            : voiceState === "processing"
                              ? "bg-[#0E2668]/30"
                              : "bg-[#38BDF8]/42"
                      }`}
                    />

                    {/* Compact speech bubble floating cleanly above mascot head, clear of box edge */}
                    <div className="relative z-20 mb-1.5 ml-2 max-w-[136px] self-start rounded-[16px] rounded-bl-sm border border-white/95 bg-white/94 px-2.5 py-1.5 text-center text-[10.5px] font-semibold italic leading-[1.25] text-[#0E2668] shadow-[0_8px_18px_-8px_rgba(14,38,104,0.2)]">
                      {voiceState === "listening"
                        ? t.statusListening
                        : voiceState === "processing"
                          ? t.statusProcessing
                          : voiceState === "speaking"
                            ? t.statusSpeaking
                            : t.mascotBubble}
                      <span className="absolute -bottom-1.5 left-11 h-2.5 w-2.5 rotate-45 border-b border-r border-white/95 bg-white/94" />
                    </div>

                    <div
                      className={`relative z-10 w-full ${
                        voiceState === "speaking" ? "animate-float-speaking" : "animate-float-soft"
                      }`}
                    >
                      <img
                        src="/assets/aistudio/Friendly_Assamese_Robot_Mascot_f96ec44e.png"
                        alt="Gargee, the robot assistant, wearing a traditional Assamese Gamosa"
                        referrerPolicy="no-referrer"
                        className="h-auto w-full object-contain drop-shadow-[0_18px_28px_rgba(14,38,104,0.26)]"
                      />
                    </div>
                  </div>

                  {/* Full-width Conversation Glass Panel beside the mascot */}
                  <div className="relative z-20 flex min-h-0 flex-1 flex-col">
                    <ConversationPanel
                      messages={messages}
                      inputValue={inputValue}
                      onInputChange={setInputValue}
                      onSendMessage={handleSendMessage}
                      voiceState={voiceState}
                      interimTranscript={interimTranscript}
                      volumeLevel={volumeLevel}
                      voiceSupported={voiceSupported}
                      speakingMessageId={speakingMessageId}
                      sessionEnded={sessionEnded}
                      onMicClick={handleMicClick}
                      onEndConversation={handleEndConversation}
                      onReplayMessage={handleReplayMessage}
                      onStopSpeaking={handleStopSpeaking}
                      onTrackComplaint={focusComplaintInList}
                      t={t}
                      inputRef={inputRef}
                    />
                  </div>
                </div>
              </div>

              {/* RIGHT SIDE: Spacious Registered Complaints Panel */}
              <div ref={rightPanelRef} className="flex flex-col lg:col-span-5">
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
