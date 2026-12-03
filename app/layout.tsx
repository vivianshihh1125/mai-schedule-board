import type { Metadata } from 'next'
import '../src/index.css'

export const metadata: Metadata = {
  title: '麦悠悠 · 养生师排钟看板',
  description: '麦悠悠养生师排钟甘特看板（今日/明日）',
  icons: { icon: '/favicon.svg' },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  )
}
