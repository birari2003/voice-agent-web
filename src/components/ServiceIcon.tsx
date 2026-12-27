interface ServiceIconProps {
  category: string;
  sizeClass?: string;
}

export function normalizeCategoryKey(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes("garbage") || lower.includes("waste") || lower.includes("sanitation")) return "garbage";
  if (lower.includes("electric") || lower.includes("power") || lower.includes("light")) return "electricity";
  if (lower.includes("road") || lower.includes("pothole") || lower.includes("street")) return "road";
  if (lower.includes("water") || lower.includes("drain")) return "water";
  if (lower.includes("scheme") || lower.includes("welfare") || lower.includes("home")) return "schemes";
  return "more";
}

export function getCategoryIconBg(category: string): string {
  switch (normalizeCategoryKey(category)) {
    case "garbage":
      return "bg-[#DCFCE7]";
    case "electricity":
      return "bg-[#FEF3C7]";
    case "road":
      return "bg-[#E2E8F0]";
    case "water":
      return "bg-[#E0F2FE]";
    case "schemes":
      return "bg-[#FEE2E2]";
    default:
      return "bg-[#E0E7FF]";
  }
}

export function ServiceIcon({ category, sizeClass = "h-5 w-5" }: ServiceIconProps) {
  const key = normalizeCategoryKey(category);

  switch (key) {
    case "garbage":
      return (
        <svg viewBox="0 0 28 28" className={sizeClass} fill="none" aria-hidden="true">
          <rect x="7" y="9" width="14" height="15" rx="2.5" fill="#10B981" />
          <path d="M5.5 7.5H22.5" stroke="#059669" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="11" y="4" width="6" height="3.2" rx="1.2" fill="#059669" />
          <path d="M11 12.5V20.5M14 12.5V20.5M17 12.5V20.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case "electricity":
      return (
        <svg viewBox="0 0 28 28" className={sizeClass} fill="none" aria-hidden="true">
          <path
            d="M16 3L6.5 15.5H13.5L12 25L21.5 12.5H14.5L16 3Z"
            fill="#F59E0B"
            stroke="#D97706"
            strokeWidth="0.6"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "road":
      return (
        <svg viewBox="0 0 28 28" className={sizeClass} fill="none" aria-hidden="true">
          <path d="M9 5L4 23H24L19 5H9Z" fill="#0E2668" />
          <path d="M14 7.5V10.5M14 13.5V16.8M14 19.6V22" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "water":
      return (
        <svg viewBox="0 0 28 28" className={sizeClass} fill="none" aria-hidden="true">
          <path d="M6 12H16.5C19 12 21 14 21 16.5V17.5H17.5V16.5C17.5 15.9 17.1 15.5 16.5 15.5H6V12Z" fill="#2563EB" />
          <rect x="9" y="7" width="6" height="2.4" rx="1.2" fill="#1D4ED8" />
          <rect x="11" y="9" width="2.2" height="3.5" fill="#1D4ED8" />
          <rect x="4.5" y="10.5" width="3" height="6.5" rx="1.2" fill="#3B82F6" />
          <path d="M19.3 19C19.3 19 22 22.1 22 23.6C22 25.1 20.8 26.2 19.3 26.2C17.8 26.2 16.6 25.1 16.6 23.6C16.6 22.1 19.3 19 19.3 19Z" fill="#38BDF8" />
        </svg>
      );
    case "schemes":
      return (
        <svg viewBox="0 0 28 28" className={sizeClass} fill="none" aria-hidden="true">
          <path d="M14 4.5L4.5 12.8V23.5H23.5V12.8L14 4.5Z" fill="#EF4444" />
          <path d="M3 13.5L14 3.8L25 13.5" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M11.5 23.5V17.5H16.5V23.5H11.5Z" fill="#FFFFFF" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 28 28" className={sizeClass} fill="none" aria-hidden="true">
          <circle cx="8" cy="14" r="2.6" fill="#1D4ED8" />
          <circle cx="14" cy="14" r="2.6" fill="#2563EB" />
          <circle cx="20" cy="14" r="2.6" fill="#3B82F6" />
        </svg>
      );
  }
}
