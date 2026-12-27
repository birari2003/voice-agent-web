import { ComplaintRecord } from "../types";

export const INITIAL_DEMO_COMPLAINTS: ComplaintRecord[] = [
  {
    id: "DEMO-AS-2026-1042",
    category: "Electricity",
    location: "Beltola Tiniali",
    district: "Kamrup Metropolitan",
    summary: "Intermittent power outage affecting residential lanes for the past 4 days (sample demo record).",
    status: "Under Review (Demo)",
    createdAt: "19 Dec 2026",
    isDemo: true,
    timeline: [
      {
        label: "Demo Submitted",
        date: "19 Dec 2026, 09:40 AM",
        completed: true,
        note: "Recorded in prototype demo list.",
      },
      {
        label: "Under Review (Demo)",
        date: "20 Dec 2026, 11:15 AM",
        completed: true,
        current: true,
        note: "Sample stage for interface demonstration.",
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
  },
  {
    id: "DEMO-AS-2026-1018",
    category: "Garbage Collection",
    location: "Uzan Bazar",
    district: "Kamrup Metropolitan",
    summary: "Delayed street waste collection near the market junction (sample demo record).",
    status: "Assigned (Demo)",
    createdAt: "17 Dec 2026",
    isDemo: true,
    timeline: [
      { label: "Demo Submitted", date: "17 Dec 2026, 08:20 AM", completed: true },
      { label: "Under Review (Demo)", date: "17 Dec 2026, 02:10 PM", completed: true },
      {
        label: "Assigned (Demo)",
        date: "18 Dec 2026, 10:05 AM",
        completed: true,
        current: true,
        note: "Sample field-assignment stage shown in demo mode.",
      },
      { label: "Resolved (Demo)", date: "Pending", completed: false },
    ],
  },
  {
    id: "DEMO-AS-2026-0987",
    category: "Road Issue",
    location: "AT Road, Ward 14",
    district: "Dibrugarh",
    summary: "Deep pothole near bus stop causing traffic slowdown (sample demo record).",
    status: "Resolved (Demo)",
    createdAt: "12 Dec 2026",
    isDemo: true,
    timeline: [
      { label: "Demo Submitted", date: "12 Dec 2026, 04:05 PM", completed: true },
      { label: "Under Review (Demo)", date: "13 Dec 2026, 10:00 AM", completed: true },
      { label: "Assigned (Demo)", date: "14 Dec 2026, 09:30 AM", completed: true },
      {
        label: "Resolved (Demo)",
        date: "16 Dec 2026, 05:45 PM",
        completed: true,
        current: true,
        note: "Sample completed state for demonstration.",
      },
    ],
  },
];

export const EMERGENCY_NUMBERS = [
  { number: "112", label: "National Emergency" },
  { number: "108", label: "Ambulance" },
  { number: "101", label: "Fire Service" },
  { number: "100", label: "Police" },
];
