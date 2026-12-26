import { ArrowRight, CheckCircle2, MapPin, ShieldAlert } from "lucide-react";
import { motion } from "framer-motion";
import { TranslationBundle } from "../data/translations";
import { ComplaintRecord } from "../types";

interface ComplaintConfirmationProps {
  record: ComplaintRecord;
  t: TranslationBundle;
  onTrackComplaint: (id: string) => void;
}

export function ComplaintConfirmation({
  record,
  t,
  onTrackComplaint,
}: ComplaintConfirmationProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="mt-3 overflow-hidden rounded-2xl border border-[#16B981]/35 bg-gradient-to-br from-[#ECFDF5] via-white to-[#F0FDF9] p-4 shadow-md shadow-[#16B981]/10"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#16B981] text-white shadow-sm shadow-[#16B981]/30">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#047857]">
              {t.demoSubmissionLabel}
            </p>
            <h4 className="text-sm font-extrabold text-[#102A72] sm:text-[15px]">
              {t.complaintRegisteredTitle}
            </h4>
          </div>
        </div>
      </div>

      <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-2 border-y border-[#16B981]/20 py-3 text-xs sm:grid-cols-2 sm:text-[13px]">
        <div>
          <dt className="text-[#102A72]/60">{t.complaintIdLabel}</dt>
          <dd className="font-bold tabular-nums text-[#155EEF]">{record.id}</dd>
        </div>
        <div>
          <dt className="text-[#102A72]/60">{t.categoryLabel}</dt>
          <dd className="font-semibold text-[#102A72]">{record.category}</dd>
        </div>
        <div>
          <dt className="text-[#102A72]/60">{t.statusLabel}</dt>
          <dd className="font-semibold text-[#047857]">{record.status}</dd>
        </div>
        <div>
          <dt className="text-[#102A72]/60">{t.locationLabel}</dt>
          <dd className="flex items-center gap-1 font-semibold text-[#102A72]">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#155EEF]" />
            <span className="truncate">
              {record.location}
              {record.district ? `, ${record.district}` : ""}
            </span>
          </dd>
        </div>
      </dl>

      <p className="mt-2.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-[#102A72]/70">
        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
        <span>{t.complaintFootNote}</span>
      </p>

      <button
        type="button"
        onClick={() => onTrackComplaint(record.id)}
        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#16B981] to-[#059669] px-4 py-2.5 text-xs font-bold text-white shadow-sm shadow-[#16B981]/25 transition hover:brightness-105 active:scale-[0.99] sm:w-auto sm:text-sm"
      >
        <span>{t.trackMyComplaint}</span>
        <ArrowRight className="h-4 w-4" />
      </button>
    </motion.div>
  );
}
