import type { Metadata, Viewport } from "next";
import BottomTabBar from "./components/BottomTabBar";
import ServiceWorkerRegister from "./components/ServiceWorkerRegister";
import SiteHeader from "./components/SiteHeader";
import "./globals.css";

// Icons come from the file conventions: app/icon.svg, app/favicon.ico, app/apple-icon.png.
// The installable-app manifest is app/manifest.ts.
export const metadata: Metadata = {
  title: "Linewatch",
  description: "MLB odds across sportsbooks, results, and season-long bet performance",
  applicationName: "Linewatch",
  appleWebApp: {
    capable: true,
    title: "Linewatch",
    statusBarStyle: "default",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  // Let the page draw under notches / home indicators when installed; globals.css pads with safe-area insets
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f9f9f7" },
    { media: "(prefers-color-scheme: dark)", color: "#0d0d0d" },
  ],
};

// Runs before first paint so a saved Light/Dark choice never flashes the other theme.
const themeScript = `try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <SiteHeader />
        {children}
        <BottomTabBar />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
