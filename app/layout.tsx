import type { Metadata } from "next";
import "./globals.css";
import { CharacterProvider } from "./components/CharacterContext";
import { WorldProvider } from "./components/WorldContext";
import { MediaProvider } from "./components/MediaContext";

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
      <body>
        <CharacterProvider>
          <WorldProvider>
            <MediaProvider>{children}</MediaProvider>
          </WorldProvider>
        </CharacterProvider>
      </body>
    </html>
  );
}
