import "./globals.css";
import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "FairMate · 스스로 찾는 답, 함께 만드는 신뢰",
  description: "문서 근거와 함께 배우는 AI 수행평가 학습 코치",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
