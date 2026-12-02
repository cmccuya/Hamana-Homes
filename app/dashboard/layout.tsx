import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  appleWebApp: { capable: true, title: "Hamana", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#234237",
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  return (
    <>
      <link rel="manifest" href={`${base}/portal.webmanifest`} />
      <link rel="apple-touch-icon" href={`${base}/map/icon-180.png`} />
      {children}
    </>
  );
}
