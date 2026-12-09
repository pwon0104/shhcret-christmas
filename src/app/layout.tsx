import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '쉿크릿 크리스마스 | 비밀 친구 마니또',
  description: '따뜻한 겨울 밤 모닥불 앞에서 시작되는 우리만의 비밀 성탄 마니또',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Dongle:wght@400;700&family=Gaegu:wght@400;700&family=Gowun+Batang:wght@400;700&family=Hi+Melody&family=Jua&family=Nanum+Brush+Script&family=Nanum+Pen+Script&family=Noto+Serif+KR:wght@400;700&family=Single+Day&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased selection:bg-amber-300 selection:text-slate-900">
        {children}
      </body>
    </html>
  );
}
