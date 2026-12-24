import { Be_Vietnam_Pro, Inter, Manrope, Lora } from "next/font/google";

const beVietnamPro = Be_Vietnam_Pro({
  variable: "--font-cv-be-vietnam",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  preload: false,
});

const inter = Inter({
  variable: "--font-cv-inter",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  preload: false,
});

const manrope = Manrope({
  variable: "--font-cv-manrope",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  preload: false,
});

const lora = Lora({
  variable: "--font-cv-lora",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  display: "swap",
  preload: false,
});

export default function CvTemplatesLayout({ children }) {
  return (
    <div className={`${beVietnamPro.variable} ${inter.variable} ${manrope.variable} ${lora.variable}`}>
      {children}
    </div>
  );
}
