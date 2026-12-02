import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "House finder",
  description: "A private map for finding houses on the Hamana Homes site plan. Details stay on this phone.",
  robots: { index: false, follow: false },
  appleWebApp: {
    capable: true,
    title: "Houses",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: "#1c1915",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function MapLayout({ children }: { children: React.ReactNode }) {
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  return (
    <>
      <link rel="manifest" href={`${base}/map/manifest.webmanifest`} />
      <link rel="apple-touch-icon" href={`${base}/map/icon-180.png`} />
      {children}
    </>
  );
}
