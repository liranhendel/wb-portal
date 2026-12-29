import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "כדורסל גלגלים ישראל ואירופה · פורטל הליגות הרשמי",
  description: "טבלאות, לוחות משחקים, גביע המדינה ושידורים חיים — ישראל, ספרד, איטליה, גרמניה וטורקיה"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
