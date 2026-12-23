import { Amiri, Hind_Siliguri, Inter, Noto_Serif_Bengali, Source_Serif_4 } from "next/font/google";

// Body: Inter for Latin, Hind Siliguri for Bengali (per-glyph fallback keeps
// mixed Bangla/English text in the right typeface). Display: Source Serif 4
// with Noto Serif Bengali for an editorial, institutional voice.
export const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
export const hind = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-hind",
  display: "swap",
});
export const sourceSerif = Source_Serif_4({ subsets: ["latin"], variable: "--font-source-serif", display: "swap" });
export const notoSerifBengali = Noto_Serif_Bengali({
  subsets: ["bengali"],
  variable: "--font-noto-serif-bengali",
  display: "swap",
  preload: false,
});
export const amiri = Amiri({ subsets: ["arabic"], weight: ["400", "700"], variable: "--font-amiri", display: "swap", preload: false });

export const fontVariables = [inter.variable, hind.variable, sourceSerif.variable, notoSerifBengali.variable, amiri.variable].join(" ");
