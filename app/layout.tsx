import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Vodou Media Studio",
  description: "Generate and edit photorealistic images with Google Gemini.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
