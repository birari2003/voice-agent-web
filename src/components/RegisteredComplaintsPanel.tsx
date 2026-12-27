import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  MapPin,
  Search,
  ShieldAlert,
} from "lucide-react";
import { motion } from "framer-motion";
import { TranslationBundle } from "../data/translations";
import { ComplaintRecord } from "../types";
import { getCategoryIconBg, ServiceIcon } from "./ServiceIcon";

type FilterBucket = "all" | "submitted" | "progress" | "resolved";

interface RegisteredComplaintsPanelProps {
  complaints: ComplaintRecord[];
  highlightedId: string;
  onSelectId: (id: string) => void;
  t: TranslationBundle;
}

function getBucket(status: ComplaintRecord["status"]): Exclude<FilterBucket, "all"> {
  if (status === "Resolved (Demo)") return "resolved";
  if (status === "Demo Submitted") return "submitted";
  return "progress";
}

function getStatusMeta(status: ComplaintRecord["status"]) {
  if (status === "Resolved (Demo)") {
    return { textClass: "text-[#047857]", Icon: CheckCircle2 };
  }
  if (status === "Demo Submitted") {
    return { textClass: "text-[#155EEF]", Icon: FileText };
  }
  return { textClass: "text-[#5B21F6]", Icon: Clock };
}

export function RegisteredComplaintsPanel({
  complaints,
  highlightedId,
  onSelectId,
  t,
}: RegisteredComplaintsPanelProps) {
  const [filter, setFilter] = useState<FilterBucket>("all");
  const [query, setQuery] = useState("");

  const counts = useMemo(() => {
    const out = { all: complaints.length, submitted: 0, progress: 0, resolved: 0 };
    for (const c of complaints) {
      out[getBucket(c.status)] += 1;
    }
    return out;
  }, [complaints]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return complaints.filter((item) => {
      const bucketOk = filter === "all" || getBucket(item.status) === filter;
      const textOk =
        !q ||
        item.id.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.district.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q);
      return bucketOk && textOk;
    });
  }, [complaints, filter, query]);

  const filterTabs: Array<{ id: FilterBucket; label: string; count: number }> = [
    { id: "all", label: t.filterAll, count: counts.all },
    { id: "submitted", label: t.filterSubmitted, count: counts.submitted },
    { id: "progress", label: t.filterProgress, count: counts.progress },
    { id: "resolved", label: t.filterResolved, count: counts.resolved },
  ];

  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.12, ease: "easeOut" }}
      aria-label={t.complaintsHeading}
      className="glass-panel flex h-full max-h-[710px] flex-col rounded-[32px] p-4 sm:p-5"
    >
      {/* Panel Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-[#0E2668] sm:text-xl">
            {t.complaintsHeading}
          </h2>
          <p className="mt-0.5 text-xs font-medium text-[#0E2668]/60">
            {counts.all} {t.complaintsSub.toLowerCase()}
          </p>
        </div>
        <span className="shrink-0 text-right text-xs font-bold tabular-nums text-[#155EEF]">
          {counts.resolved}/{counts.all} {t.filterResolved}
        </span>
      </div>

      {/* Search Bar */}
      <div className="relative mt-4">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0E2668]/45"
          aria-hidden="true"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.complaintsSearchPlaceholder}
          className="h-10 w-full rounded-full border border-white/95 bg-white/85 pl-10 pr-4 text-[13px] font-medium text-[#0E2668] placeholder-[#0E2668]/45 shadow-inner shadow-[#0E2668]/5 transition focus:border-[#155EEF]/55 focus:bg-white focus:outline-none"
        />
      </div>

      {/* Interactive Segmented Filter Tabs */}
      <div className="mt-3 flex items-center gap-1 overflow-x-auto rounded-xl bg-[#DCEBFF]/65 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {filterTabs.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`flex flex-1 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${
                active
                  ? "bg-white text-[#155EEF] shadow-sm shadow-[#155EEF]/10"
                  : "text-[#0E2668]/70 hover:text-[#0E2668]"
              }`}
            >
              <span>{tab.label}</span>
              <span className="tabular-nums opacity-65">{tab.count}</span>
            </button>
          );
        })}
      </div>

      {/* Scrollable Complaints List */}
      <div className="chat-scroll mt-3.5 flex-1 space-y-2.5 overflow-y-auto pr-1">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#155EEF]/25 bg-white/60 px-4 py-10 text-center">
            <FileText className="h-7 w-7 text-[#155EEF]/45" />
            <p className="mt-2 text-xs font-semibold text-[#0E2668]/65">
              {t.noComplaintsMatch}
            </p>
          </div>
        ) : (
          filtered.map((item) => {
            const isHighlighted = highlightedId === item.id;
            const { textClass, Icon: StatusIcon } = getStatusMeta(item.status);

            return (
              <div
                key={item.id}
                id={`complaint-${item.id}`}
                className={`overflow-hidden rounded-2xl border transition-all duration-200 ${
                  isHighlighted
                    ? "border-[#10B981]/65 bg-gradient-to-br from-[#ECFDF5] to-white shadow-md shadow-[#10B981]/15"
                    : "border-white/90 bg-white/78 hover:border-[#93C5FD]/70 hover:bg-white/94"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectId(item.id)}
                  aria-haspopup="dialog"
                  className="flex w-full items-start gap-3 p-3.5 text-left"
                >
                  <span
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${getCategoryIconBg(item.category)}`}
                  >
                    <ServiceIcon category={item.category} sizeClass="h-5 w-5" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13px] font-extrabold tabular-nums text-[#155EEF]">
                        {item.id}
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-[#0E2668]/45" />
                    </div>

                    <p className="mt-0.5 truncate text-[13.5px] font-bold text-[#0E2668]">
                      {item.category}
                    </p>

                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-[#0E2668]/65">
                      <span className={`inline-flex items-center gap-1 font-bold ${textClass}`}>
                        <StatusIcon className="h-3 w-3 shrink-0" />
                        <span>{item.status}</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{item.createdAt}</span>
                    </div>

                    <p className="mt-1 flex items-center gap-1 truncate text-[11.5px] font-medium text-[#0E2668]/70">
                      <MapPin className="h-3 w-3 shrink-0 text-[#155EEF]/80" />
                      <span className="truncate">
                        {item.location}
                        {item.district ? `, ${item.district}` : ""}
                      </span>
                    </p>
                  </div>
                </button>

              </div>
            );
          })
        )}
      </div>

      {/* Transparency Note */}
      <p className="mt-3 flex items-start gap-1.5 border-t border-[#0E2668]/8 pt-2.5 text-[10.5px] leading-snug text-[#0E2668]/60">
        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
        <span>{t.complaintFootNote}</span>
      </p>
    </motion.section>
  );
}
