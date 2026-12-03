import type { Metadata } from 'next'
import '../index.css'

export const metadata: Metadata = {
  title: 'NORTH — Estudio 3D & Colección',
  description: 'Estudio 3D, catálogo editorial y minijuego interactivo NORTH.',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es" style={{ background: '#08080A' }}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400&family=Inter:wght@300;400;500;600&family=JetBrains+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body style={{ background: '#08080A', margin: 0 }}>{children}</body>
    </html>
  )
}
