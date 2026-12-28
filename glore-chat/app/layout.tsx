import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Glore Chat",
  description:
    "Личные сообщения, голосовые и групповые чаты с друзьями в Glore Chat.",
  icons: { icon: "/favicon.svg", apple: "/favicon.svg" },
  appleWebApp: {
    capable: true,
    title: "Glore Chat",
    statusBarStyle: "default",
  },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
