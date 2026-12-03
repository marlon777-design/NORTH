'use client'

import dynamic from 'next/dynamic'

const AplicacionNorth = dynamic(() => import('../App'), { ssr: false })

export default function PaginaPrincipal() {
  return <AplicacionNorth />
}
