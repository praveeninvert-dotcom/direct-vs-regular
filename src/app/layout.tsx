import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Direct vs Regular — Mutual Fund Cost Calculator',
  description:
    'See how much you would have saved in a Direct plan over time. Compare NAV history and rupee cost for any mutual fund.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  )
}
