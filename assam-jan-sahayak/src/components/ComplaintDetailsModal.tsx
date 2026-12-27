import { ReactNode, useEffect, useRef, useState } from "react";
import {
  Check,
  Clock,
  Globe,
  Hash,
  MapPin,
  MessageSquare,
  ShieldAlert,
  Trash2,
  Truck,
  User,
  X,
} from "lucide-react";
import { LANGUAGE_OPTIONS, TranslationBundle } from "../data/translations";
import { loadRecording } from "../services/recordingStore";
import { ComplaintRecord, ThemeMode } from "../types";
import { getCategoryIconBg, ServiceIcon } from "./ServiceIcon";

/** Same colours as the panels behind the popup */
const STYLES = {
  sky: {
    dialog:
      "border-white/95 bg-gradient-to-b from-white to-[#EAF4FF] text-[#0E2668] shadow-[0_30px_80px_-20px_rgba(14,38,104,0.45)] backdrop:bg-[#0E2668]/35",
    scroll: "chat-scroll",
    line: "border-[#0E2668]/10",
    id: "text-[#155EEF]",
    category: "bg-[#155EEF]/10 text-[#155EEF]",
    status: "bg-[#10B981]/14 text-[#047857]",
    muted: "text-[#0E2668]/65",
    summary: "text-[#0E2668]/80",
    field: "border-[#DCEBFF] bg-white",
    fieldIcon: "text-[#155EEF]",
    round: "border-[#0E2668]/12 bg-white hover:bg-[#E8F2FF]",
    stepOpen: "border border-[#0E2668]/25 text-[#0E2668]/45",
    userLine: "border border-[#93C5FD]/55 bg-[#CCE3FF]",
    botLine: "border border-[#DCEBFF] bg-white",
    primary: "bg-gradient-to-r from-[#1D4ED8] to-[#4F46E5] text-white",
    remove: "text-[#0E2668]/65 hover:bg-rose-50 hover:text-rose-600",
    audio: "[color-scheme:light]",
  },
  heritage: {
    dialog:
      "border-white bg-white text-[#12382B] shadow-[0_30px_80px_-20px_rgba(18,56,43,0.6)] backdrop:bg-[#12382B]/40",
    scroll: "garden-scroll bg-[#F4FAF3]",
    line: "border-[#D9E8DC]",
    id: "text-[#1B7F4E]",
    category: "bg-[#FFE29A] text-[#5C4508]",
    status: "bg-[#D3EAD8] text-[#14623B]",
    muted: "text-[#4B6B5D]",
    summary: "text-[#2F5445]",
    field: "border-[#D9E8DC] bg-white",
    fieldIcon: "text-[#1B7F4E]",
    round: "border-[#D9E8DC] bg-white hover:bg-[#EAF5EC]",
    stepOpen: "border border-[#12382B]/30 text-[#4B6B5D]",
    userLine: "bg-[#FFE29A]",
    botLine: "border border-[#D9E8DC] bg-white",
    primary: "bg-[#1B7F4E] text-white",
    remove: "text-[#4B6B5D] hover:bg-[#FFEDEF] hover:text-[#B01B30]",
    audio: "[color-scheme:light]",
  },
  town: {
    dialog:
      "border-white bg-white text-[#1D2547] shadow-[0_30px_80px_-20px_rgba(29,37,71,0.7)] backdrop:bg-[#1D2547]/35",
    scroll: "town-scroll",
    line: "border-[#E3E5EF]",
    id: "text-[#1D2547]",
    category: "bg-[#FFE08A] text-[#5C4300]",
    status: "bg-[#1D2547] text-white",
    muted: "text-[#5A6180]",
    summary: "text-[#3A4266]",
    field: "border-[#E3E5EF] bg-[#F8F9FC]",
    fieldIcon: "text-[#D93A20]",
    round: "border-[#E3E5EF] bg-white hover:bg-[#FFF1CC]",
    stepOpen: "border border-[#1D2547]/30 text-[#5A6180]",
    userLine: "bg-[#FFE08A]",
    botLine: "bg-[#EEF0F7]",
    primary: "bg-[#D93A20] text-white",
    remove: "text-[#5A6180] hover:bg-[#FFECE8] hover:text-[#B82D16]",
    audio: "[color-scheme:light]",
  },
} satisfies Record<ThemeMode, Record<string, string>>;

type Styles = (typeof STYLES)[ThemeMode];

interface ComplaintDetailsModalProps {
  record: ComplaintRecord;
  theme: ThemeMode;
  t: TranslationBundle;
  onClose: () => void;
  onFollowUp: (record: ComplaintRecord) => void;
  onDelete: (id: string) => void;
  /** Shown only where given: demo control to move the complaint forward */
  onAdvance?: (id: string) => void;
}

function SectionTitle({ styles, children }: { styles: Styles; children: ReactNode }) {
  return (
    <h3 className={`mb-2 mt-6 text-xs font-bold ${styles.muted}`}>
      {children}
    </h3>
  );
}

interface FieldProps {
  styles: Styles;
  icon: ReactNode;
  label: string;
  value: ReactNode;
  wide?: boolean;
}

function Field({ styles, icon, label, value, wide }: FieldProps) {
  return (
    <div className={`rounded-2xl border px-4 py-3 ${styles.field} ${wide ? "sm:col-span-2" : ""}`}>
      <dt className={`flex items-center gap-1.5 text-xs font-bold ${styles.muted}`}>
        <span className={styles.fieldIcon}>{icon}</span>
        {label}
      </dt>
      <dd className="mt-1.5 break-words text-[15px] font-semibold">{value}</dd>
    </div>
  );
}

function formatLength(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} min`;
}

export function ComplaintDetailsModal({
  record,
  theme,
  t,
  onClose,
  onFollowUp,
  onDelete,
  onAdvance,
}: ComplaintDetailsModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [audioUrl, setAudioUrl] = useState("");
  const details = record.details;
  const styles = STYLES[theme];

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  useEffect(() => {
    let url = "";
    let closed = false;
    loadRecording(record.id)
      .then((blob) => {
        if (!blob || closed) return;
        url = URL.createObjectURL(blob);
        setAudioUrl(url);
      })
      .catch((err) => console.error("Could not load the recording:", err));
    return () => {
      closed = true;
      setAudioUrl("");
      if (url) URL.revokeObjectURL(url);
    };
  }, [record.id]);

  const missing = <span className={styles.muted}>{t.notGiven}</span>;
  const address = [details?.address, record.location, record.district].filter(Boolean).join(", ");
  const language = LANGUAGE_OPTIONS.find((opt) => opt.code === details?.language)?.native;
  const icon = "h-3.5 w-3.5 shrink-0";

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && dialogRef.current?.close()}
      aria-labelledby="complaint-details-title"
      className={`m-auto max-h-[88dvh] w-[min(760px,calc(100vw-24px))] overflow-hidden rounded-[28px] border p-0 backdrop:backdrop-blur-md ${styles.dialog}`}
    >
      <div className="flex max-h-[88dvh] flex-col">
        <header className={`flex items-start gap-4 border-b px-5 py-5 sm:px-6 ${styles.line}`}>
          <span className={`flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl ${getCategoryIconBg(record.category)}`}>
            <ServiceIcon category={record.category} sizeClass="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap gap-2 text-[11px] font-bold">
              <span className={`rounded-full px-2.5 py-0.5 ${styles.category}`}>
                {record.category}
              </span>
              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 ${styles.status}`}>
                <Check className="h-3 w-3" />
                {record.status}
              </span>
            </div>
            <h2
              id="complaint-details-title"
              className={`mt-1 text-xl font-extrabold tabular-nums sm:text-[26px] ${styles.id}`}
            >
              {record.id}
            </h2>
            <p className={`text-[13px] font-medium ${styles.muted}`}>{record.timeline[0]?.date || record.createdAt}</p>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label={t.closeLabel}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition ${styles.round}`}
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 sm:px-6 ${styles.scroll}`}>
          <SectionTitle styles={styles}>{t.complaintWordsLabel}</SectionTitle>
          {details?.originalWords && (
            <p className="text-lg font-medium leading-snug">{details.originalWords}</p>
          )}
          <p className={`mt-1.5 text-[15px] ${styles.summary}`}>{record.summary}</p>

          <dl className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Field
              styles={styles}
              icon={<User className={icon} />}
              label={t.callerLabel}
              value={details?.citizenName || missing}
            />
            <Field styles={styles} icon={<Globe className={icon} />} label={t.languageLabel} value={language || missing} />
            <Field
              wide
              styles={styles}
              icon={<MapPin className={icon} />}
              label={t.addressLabel}
              value={address || missing}
            />
            <Field
              styles={styles}
              icon={<Hash className={icon} />}
              label={t.pincodeLabel}
              value={details?.pincode || missing}
            />
            <Field
              styles={styles}
              icon={<Clock className={icon} />}
              label={t.callLengthLabel}
              value={details ? formatLength(details.durationSec) : missing}
            />
          </dl>

          {audioUrl && (
            <>
              <SectionTitle styles={styles}>{t.recordingLabel}</SectionTitle>
              <audio controls src={audioUrl} className={`w-full ${styles.audio}`} />
            </>
          )}

          <SectionTitle styles={styles}>{t.progressLabel}</SectionTitle>
          <ol className="space-y-2.5">
            {record.timeline.map((step) => (
              <li key={step.label} className="flex items-start gap-2.5 text-[13px]">
                <span
                  className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full ${
                    step.completed ? "bg-[#10B981] text-white" : styles.stepOpen
                  }`}
                >
                  {step.completed ? <Check className="h-3 w-3" /> : <Clock className="h-2.5 w-2.5" />}
                </span>
                <span className={`flex-1 font-semibold ${step.completed ? "" : styles.muted}`}>
                  {step.label}
                </span>
                <span className={`shrink-0 tabular-nums ${styles.muted}`}>{step.date}</span>
              </li>
            ))}
          </ol>

          {details && details.transcript.length > 0 && (
            <>
              <SectionTitle styles={styles}>{t.conversationLabel}</SectionTitle>
              <ul className="space-y-2">
                {details.transcript.map((line, idx) => (
                  <li
                    key={idx}
                    className={`w-fit max-w-[82%] rounded-2xl px-4 py-2.5 text-[14px] leading-snug ${
                      line.role === "user" ? `ml-auto ${styles.userLine}` : styles.botLine
                    }`}
                  >
                    {line.text}
                  </li>
                ))}
              </ul>
            </>
          )}

          <p className={`mt-6 flex items-start gap-1.5 text-xs leading-snug ${styles.muted}`}>
            <ShieldAlert className="mt-px h-3.5 w-3.5 shrink-0 text-amber-600" />
            {t.complaintFootNote}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onFollowUp(record)}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold transition hover:brightness-110 ${styles.primary}`}
            >
              <MessageSquare className="h-4 w-4" />
              {t.followUpInChat}
            </button>
            {onAdvance && record.status !== "Resolved (Demo)" && (
              <button
                type="button"
                onClick={() => onAdvance(record.id)}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-bold transition ${styles.round}`}
              >
                <Truck className="h-4 w-4" />
                {t.nextStepDemo}
              </button>
            )}
            <button
              type="button"
              onClick={() => onDelete(record.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[13px] font-semibold transition ${styles.remove}`}
            >
              <Trash2 className="h-4 w-4" />
              {t.removeDemo}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
