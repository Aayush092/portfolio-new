import type { Viewport } from "next";
import Script from "next/script";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

// Runs before the first paint: restores the visitor's light/dark choice and the admin's own theme,
// and marks that scripts run so scroll reveals may start hidden. If the motion layer has not
// started within five seconds, the mark comes off and everything shows.
const boot = `(function(){try{var d=document.documentElement;d.classList.add("js");if(/Mac|iP(hone|ad|od)/.test(navigator.platform))d.classList.add("apple");setTimeout(function(){if(!document.querySelector(".site[data-motion-ready]"))d.classList.remove("js")},5000);var s=localStorage.getItem("pf-theme");if(s==="light"||s==="dark"){d.setAttribute("data-theme",s)}var a=localStorage.getItem("pf-admin-theme");if(a!=="light"&&a!=="dark"){a=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}d.setAttribute("data-admin-theme",a)}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Script id="pf-boot" strategy="beforeInteractive">
          {boot}
        </Script>
        {children}
      </body>
    </html>
  );
}
