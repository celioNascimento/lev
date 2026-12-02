import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ContasInstituicaoInvestimentos } from '@/components/ContasInstituicaoInvestimentos'
import { EsqueletoContas } from '@/components/EsqueletoContas'

export const metadata: Metadata = { title: 'Investimentos | Lev' }

export default function PaginaInstituicaoInvestimentos({ params }: { params: Promise<{ instituicao: string }> }) {
  return (
    <Suspense fallback={<EsqueletoContas variante="investimentos" />}>
      <InstituicaoDaRota params={params} />
    </Suspense>
  )
}

async function InstituicaoDaRota({ params }: { params: Promise<{ instituicao: string }> }) {
  const { instituicao } = await params
  return <ContasInstituicaoInvestimentos slug={instituicao} />
}
