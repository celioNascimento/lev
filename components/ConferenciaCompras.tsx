'use client'

import { colocarCompraNaFaturaAcao, voltarCompraAoPadraoAcao } from '@/app/contas/acoes'
import { useAcaoRapida } from '@/hooks/useAcaoRapida'
import { formatarReais } from '@/lib/financas/formatar'
import type { ItemFatura } from '@/lib/financas/fatura-exata'
import { deslocarMes, rotuloMes } from '@/lib/financas/periodo'

type Resposta = { ok: true } | { ok: false; erro: string }
export type AcoesCompras = {
  colocar: (d: { transacaoId: string; mes: string }) => Promise<Resposta>
  voltar: (d: { transacaoId: string }) => Promise<Resposta>
}
type Props = { mes: string; compras: ItemFatura[]; vizinhas: ItemFatura[]; acoes?: AcoesCompras }

const ACOES_REAIS: AcoesCompras = { colocar: colocarCompraNaFaturaAcao, voltar: voltarCompraAoPadraoAcao }
const nomeDoMes = (m: string) => rotuloMes(m).split(' de ')[0]
const dataCurta = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`
const link = 'min-h-9 text-sm text-lev-destaque underline decoration-lev-azul/30 underline-offset-4 disabled:opacity-60'

function Linha({ item, aqui, mes, acoes }: { item: ItemFatura; aqui: boolean; mes: string; acoes: AcoesCompras }) {
  const a = useAcaoRapida()
  const colocar = (destino: string) => void a.executar(() => acoes.colocar({ transacaoId: item.id, mes: destino }))
  return (
    <li className="py-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate text-base text-zinc-900">{dataCurta(item.dia)}{item.hora ? ` ${item.hora}` : ''} · {item.descricao}</span>
        <span className="shrink-0 text-base font-semibold text-zinc-900">{item.estimada ? '≈ ' : ''}{formatarReais(item.valor)}</span>
      </div>
      <p className="flex flex-wrap items-center gap-x-3 text-sm text-zinc-600">
        {item.fechaDiferenca && <span className="font-medium text-lev-verde">Fecha a diferença</span>}
        {item.ajustada && <span>Escolhida por você</span>}
        {aqui ? (
          <>
            <button type="button" disabled={a.enviando} onClick={() => colocar(deslocarMes(mes, -1))} className={link}>Mandar para {nomeDoMes(deslocarMes(mes, -1))}</button>
            <button type="button" disabled={a.enviando} onClick={() => colocar(deslocarMes(mes, 1))} className={link}>Mandar para {nomeDoMes(deslocarMes(mes, 1))}</button>
          </>
        ) : (
          <button type="button" disabled={a.enviando} onClick={() => colocar(mes)} className={link}>Trazer para {nomeDoMes(mes)}</button>
        )}
        {item.ajustada && (
          <button type="button" disabled={a.enviando} onClick={() => void a.executar(() => acoes.voltar({ transacaoId: item.id }))} className={link}>Voltar ao padrão</button>
        )}
      </p>
      {a.erro && <p role="alert" className="mt-1 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{a.erro}</p>}
    </li>
  )
}

const card = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'

// Quais compras estão nesta fatura e quais, de faturas ao lado, podem ser trazidas: dois cards, um para cada lista. Cada toque grava e recarrega.
export function ConferenciaCompras({ mes, compras, vizinhas, acoes = ACOES_REAIS }: Props) {
  return (
    <>
      <section aria-label="Compras desta fatura" className={card}>
        <h2 className="text-xl font-medium text-zinc-900">Nesta fatura ({compras.length})</h2>
        {compras.length === 0 ? (
          <p className="mt-1 text-base text-zinc-600">Nenhuma compra foi lida para esta fatura.</p>
        ) : (
          <ul className="mt-1 divide-y divide-zinc-100">{compras.map((i) => <Linha key={i.id} item={i} aqui mes={mes} acoes={acoes} />)}</ul>
        )}
      </section>
      <section aria-label="Compras de faturas ao lado" className={card}>
        <h2 className="text-xl font-medium text-zinc-900">Perto do fechamento</h2>
        <p className="text-sm text-zinc-600">Compras de outras faturas que podem ser trazidas para esta.</p>
        {vizinhas.length === 0 ? (
          <p className="mt-2 text-base text-zinc-600">Nenhuma compra em faturas ao lado.</p>
        ) : (
          <ul className="mt-1 divide-y divide-zinc-100">{vizinhas.map((i) => <Linha key={i.id} item={i} aqui={false} mes={mes} acoes={acoes} />)}</ul>
        )}
      </section>
    </>
  )
}
