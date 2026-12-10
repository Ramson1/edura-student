import Script from "next/script";
import "react-toastify/dist/ReactToastify.css";
import "../src/styles/StudentPortal.css";

export const metadata = {
  title: "EDURA Student Portal",
  description: "Lessons, assignments, attendance and results for EDURA students.",
  icons: { icon: "/favicon.ico?v=5", apple: "/apple-touch-icon.png" },
};

// Proper mobile scaling: width follows the device, allow pinch-zoom, and let
// content extend into safe areas (notch / gesture bars). interactive-widget
// keeps the bottom navigation above the on-screen keyboard.
export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        {children}
        {/* Theme init (before paint): applies the saved dark/light choice,
            seeding the OS preference when nothing was chosen yet. */}
        <Script id="theme-init" strategy="beforeInteractive">
          {`(function(){try{var t=localStorage.getItem('jmis-theme');if(t!=='dark'&&t!=='light'){t=(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light';}document.documentElement.setAttribute('data-theme',t);}catch(e){}})();`}
        </Script>
      </body>
    </html>
  );
}
