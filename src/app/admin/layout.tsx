import type { Metadata, Viewport } from "next";
import "../globals.css";
import { Toaster } from "sonner";
import { fontVariables } from "@/lib/fonts";

export const instant = false;

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#06211a", width: "device-width", initialScale: 1 };

/** Root layout for the private administration application. */
export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return (
    <html lang="en" className={`${fontVariables} admin-fonts`}>
      <body className="min-h-dvh bg-sand-50 text-[0.9375rem]">
        {children}
        <Toaster position="top-center" richColors closeButton toastOptions={{ duration: 4000 }} />
      </body>
    </html>
  );
}
