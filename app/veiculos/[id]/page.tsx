import type { Metadata } from 'next'
import { Suspense } from 'react'
import { EsqueletoContas } from '@/components/EsqueletoContas'
import { VeiculoDetalhe } from '@/components/VeiculoDetalhe'

export const metadata: Metadata = { title: 'Veículo | Lev' }

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ abastecer?: string; km?: string; gasto?: string; servico?: string }> }

export default function PaginaVeiculo({ params, searchParams }: Props) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-lev-fundo">
      <Suspense fallback={<EsqueletoContas />}>
        <VeiculoDaRota params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

// `?abastecer=1`, `?servico=1`, `?gasto=1` e `?km=1` (vêm do ⋮) abrem a tela com o formulário já aberto.
async function VeiculoDaRota({ params, searchParams }: Props) {
  const [{ id }, { abastecer, km, gasto, servico }] = await Promise.all([params, searchParams])
  return <VeiculoDetalhe id={id} abrir={abastecer === '1' ? 'abastecer' : km === '1' ? 'km' : gasto === '1' ? 'gasto' : servico === '1' ? 'servico' : undefined} />
}
