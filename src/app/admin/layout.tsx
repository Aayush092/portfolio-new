import type { Metadata } from "next";
import { Geist_Mono, Onest } from "next/font/google";
import { Toaster } from "@/components/admin/Toaster";
import "./admin.css";

const sans = Onest({ subsets: ["latin"], variable: "--font-admin", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-admin-mono", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | Admin" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`adm adm-root ${sans.variable} ${mono.variable}`}>
      <Toaster>{children}</Toaster>
    </div>
  );
}
