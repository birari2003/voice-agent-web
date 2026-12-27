import { INITIAL_DEMO_COMPLAINTS } from "../data/demoData";
import { ComplaintDetails, ComplaintDraft, ComplaintRecord } from "../types";

const STORAGE_KEY = "assam_jan_sahayak_demo_complaints_v1";

function formatShortDate(date: Date): string {
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(date: Date): string {
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function loadDemoComplaints(): ComplaintRecord[] {
  if (typeof window === "undefined") return INITIAL_DEMO_COMPLAINTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_DEMO_COMPLAINTS));
      return INITIAL_DEMO_COMPLAINTS;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return INITIAL_DEMO_COMPLAINTS;
    }
    return parsed as ComplaintRecord[];
  } catch {
    return INITIAL_DEMO_COMPLAINTS;
  }
}

export function saveDemoComplaints(records: ComplaintRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

export function createDemoComplaintRecord(
  draft: ComplaintDraft,
  call: Pick<ComplaintDetails, "originalWords" | "language" | "durationSec" | "transcript">,
): ComplaintRecord {
  const existing = loadDemoComplaints();
  const serial = Math.floor(1100 + Math.random() * 8800);
  const id = `DEMO-AS-2026-${serial}`;
  const now = new Date();
  const category = draft.category.trim() || "General Civic Issue";
  const location = draft.locality.trim() || "Provided locality";
  const district = draft.district.trim() || "Guwahati";
  const summary =
    draft.summary.trim() || `Demo ${category.toLowerCase()} issue reported in ${location}.`;

  const record: ComplaintRecord = {
    id,
    category,
    location,
    district,
    summary,
    status: "Demo Submitted",
    createdAt: formatShortDate(now),
    isDemo: true,
    details: {
      citizenName: draft.citizenName,
      address: draft.address,
      pincode: draft.pincode,
      ...call,
    },
    timeline: [
      {
        label: "Demo Submitted",
        date: formatDateTime(now),
        completed: true,
        current: true,
        note: "Simulated locally for prototype demonstration only — not filed with any government office.",
      },
      {
        label: "Under Review (Demo)",
        date: "Pending",
        completed: false,
      },
      {
        label: "Assigned (Demo)",
        date: "Pending",
        completed: false,
      },
      {
        label: "Resolved (Demo)",
        date: "Pending",
        completed: false,
      },
    ],
  };

  const next = [record, ...existing];
  saveDemoComplaints(next);
  return record;
}

/** Demo only: moves a complaint one step closer to resolved. */
export function advanceDemoComplaint(id: string): ComplaintRecord[] {
  const next = loadDemoComplaints().map((item) => {
    const step = item.timeline.findIndex((entry) => !entry.completed);
    if (item.id !== id || step < 0) return item;
    return {
      ...item,
      status: item.timeline[step].label as ComplaintRecord["status"],
      timeline: item.timeline.map((entry, idx) =>
        idx === step
          ? { ...entry, completed: true, current: true, date: formatDateTime(new Date()) }
          : { ...entry, current: false },
      ),
    };
  });
  saveDemoComplaints(next);
  return next;
}

export function findDemoComplaintById(idQuery: string): ComplaintRecord | undefined {
  const normalized = idQuery.trim().toUpperCase();
  if (!normalized) return undefined;
  return loadDemoComplaints().find((item) => item.id.toUpperCase() === normalized);
}

export function deleteDemoComplaintRecord(id: string): ComplaintRecord[] {
  const next = loadDemoComplaints().filter((item) => item.id !== id);
  saveDemoComplaints(next);
  return next;
}
