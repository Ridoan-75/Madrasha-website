import { Globe, MessageCircle, Send } from "lucide-react";

type Platform = "FACEBOOK" | "YOUTUBE" | "X" | "INSTAGRAM" | "WHATSAPP" | "TELEGRAM" | "LINKEDIN" | "OTHER";

export const socialNames: Record<Platform, string> = {
  FACEBOOK: "Facebook",
  YOUTUBE: "YouTube",
  X: "X",
  INSTAGRAM: "Instagram",
  WHATSAPP: "WhatsApp",
  TELEGRAM: "Telegram",
  LINKEDIN: "LinkedIn",
  OTHER: "Website",
};

// Simple stroke glyphs in the same visual weight as the Lucide set.
const glyphs: Partial<Record<Platform, React.ReactNode>> = {
  FACEBOOK: <path d="M15 3h-2.5A3.5 3.5 0 0 0 9 6.5V9H6.5v3.5H9V21h3.5v-8.5H15l.5-3.5h-3V7a1 1 0 0 1 1-1H15z" />,
  YOUTUBE: (
    <>
      <rect x="2.5" y="5.5" width="19" height="13" rx="3.5" />
      <path d="m10 9.5 4.5 2.5-4.5 2.5z" />
    </>
  ),
  X: <path d="M4 4l16 16M20 4 4 20" />,
  INSTAGRAM: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M17.5 6.5h.01" />
    </>
  ),
  LINKEDIN: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7" />
    </>
  ),
};

export function SocialIcon({ platform, className }: { platform: Platform; className?: string }) {
  if (platform === "WHATSAPP") return <MessageCircle className={className} aria-hidden />;
  if (platform === "TELEGRAM") return <Send className={className} aria-hidden />;
  const glyph = glyphs[platform];
  if (!glyph) return <Globe className={className} aria-hidden />;
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {glyph}
    </svg>
  );
}
