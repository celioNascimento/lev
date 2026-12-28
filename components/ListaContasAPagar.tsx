'use client'

import Link from 'next/link'
import { useState } from 'react'
import { AvisoCorrespondencia } from '@/components/AvisoCorrespondencia'
import { FolhaGerirConta } from '@/components/FolhaGerirConta'
import { FolhaPagarConta } from '@/components/FolhaPagarConta'
import { FolhaVincularConta } from '@/components/FolhaVincularConta'
import { Folha } from '@/components/Folha'
import { FormContaAPagar } from '@/components/FormContaAPagar'
import type { AcoesContasAPagar } from '@/hooks/useContasAPagar'
import type { Candidata, Correspondencia } from '@/lib/financas/contas-a-pagar-extrato'
import { rotuloDaSituacao, type LinhaPagar, type OcorrenciaConta, type SituacaoConta } from '@/lib/financas/contas-a-pagar'
import { formatarReais } from '@/lib/financas/formatar'

type Props = {
  doMes: LinhaPagar[]
  atrasadas: OcorrenciaConta[]
  grupos: string[]
  manuais: { id: string; nome: string }[]
  hoje: string
  // O que o extrato trouxe de parecido com contas desta lista (sugestão de "paga" ou possível pagamento duplicado).
  correspondencias?: Correspondencia[]
  // Saídas do extrato para escolher à mão, por conta e mês (chave `${contaId}|${competencia}`). Só tem chave quando dá para vincular.
  candidatas?: Record<string, Candidata[]>
  acoes?: AcoesContasAPagar
}

type Aberta = { tipo: 'pagar' | 'gerir' | 'vincular'; conta: OcorrenciaConta } | { tipo: 'nova' } | null

const COR: Record<SituacaoConta, string> = {
  paga: 'text-lev-verde',
  atrasada: 'font-semibold text-lev-vermelho',
  hoje: 'font-semibold text-lev-vermelho',
  em_breve: 'font-medium text-amber-700',
  a_vencer: 'text-zinc-600',
  no_cartao: 'text-zinc-600',
}

function Linha({ l, hoje, abrir, aviso, acoes }: { l: LinhaPagar; hoje: string; abrir: (tipo: 'pagar' | 'gerir', conta: OcorrenciaConta) => void; aviso?: Correspondencia; acoes?: AcoesContasAPagar }) {
  const valor = l.pagamento ? l.pagamento.valorReal : l.valorEstimado
  const corpo = (
    <>
      <span className="min-w-0 flex-1 text-left">
        <span className={`block truncate text-base ${l.pagamento ? 'text-zinc-600 line-through' : 'text-zinc-900'}`}>{l.nome}</span>
        <span className={`block text-sm ${COR[l.situacao]}`}>
          {rotuloDaSituacao(l, hoje)}
          {l.tipo === 'conta' && l.ajustadoNoMes && !l.pagamento && <span className="text-zinc-600"> · valor do mês</span>}
        </span>
      </span>
      <span className="shrink-0 text-base tabular-nums text-zinc-900">{l.pagamento || (l.tipo === 'conta' && l.ajustadoNoMes) ? '' : '~'}{formatarReais(valor)}</span>
    </>
  )
  if (l.tipo === 'fatura') {
    return (
      <li>
        <Link href={`/contas/cartao/${l.cartaoId}?mes=${l.competencia}`} className="flex min-h-14 items-center gap-3 px-4 py-2">{corpo}</Link>
      </li>
    )
  }
  return (
    <li>
      <div className="flex min-h-14 items-center gap-2 pr-3">
        <button type="button" aria-label={`Opções de ${l.nome}`} onClick={() => abrir('gerir', l)} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 pl-4">
          {corpo}
        </button>
        {l.pagamento ? (
          <span aria-label="Paga" className="flex size-11 shrink-0 items-center justify-center text-lg text-lev-verde">✓</span>
        ) : l.situacao === 'no_cartao' ? (
          <span className="shrink-0 rounded-full bg-zinc-100 px-3 py-1 text-sm font-medium text-zinc-700">No cartão</span>
        ) : (
          <button type="button" aria-label={`Pagar ${l.nome}`} onClick={() => abrir('pagar', l)} className="min-h-11 shrink-0 rounded-full bg-lev-azul px-4 text-base font-semibold text-white">
            Pagar
          </button>
        )}
      </div>
      {aviso && <AvisoCorrespondencia c={aviso} acoes={acoes} />}
    </li>
  )
}

// A lista do mês, com as atrasadas de meses anteriores no topo e o botão de nova conta. As faturas dos cartões abrem o cartão.
export function ListaContasAPagar({ doMes, atrasadas, grupos, manuais, hoje, correspondencias = [], candidatas = {}, acoes }: Props) {
  const [aberta, setAberta] = useState<Aberta>(null)
  const fechar = () => setAberta(null)
  const abrir = (tipo: 'pagar' | 'gerir', conta: OcorrenciaConta) => setAberta({ tipo, conta })
  const candidatasDe = (c: OcorrenciaConta) => candidatas[`${c.contaId}|${c.competencia}`]
  const cartao = 'overflow-hidden rounded-2xl bg-lev-card shadow-sm ring-1 ring-zinc-200'
  const lista = 'divide-y divide-zinc-100'
  const avisoDe = (l: LinhaPagar) => (l.tipo === 'conta' ? correspondencias.find((c) => c.contaId === l.contaId && c.competencia === l.competencia) : undefined)

  return (
    <>
      {atrasadas.length > 0 && (
        <section aria-labelledby="atrasadas">
          <h2 id="atrasadas" className="px-1 pb-2 text-base font-semibold text-lev-vermelho">Atrasadas de meses anteriores</h2>
          <div className={cartao}>
            <ul className={lista}>{atrasadas.map((l) => <Linha key={`${l.contaId}-${l.competencia}`} l={l} hoje={hoje} abrir={abrir} aviso={avisoDe(l)} acoes={acoes} />)}</ul>
          </div>
        </section>
      )}
      <section aria-labelledby="do-mes">
        <h2 id="do-mes" className="px-1 pb-2 text-base font-medium text-zinc-700">Neste mês</h2>
        {doMes.length === 0 ? (
          <p className="rounded-2xl bg-lev-card p-4 text-base text-zinc-700 shadow-sm ring-1 ring-zinc-200">Nenhuma conta para este mês. Toque em Nova conta para cadastrar a primeira.</p>
        ) : (
          <div className={cartao}>
            <ul className={lista}>{doMes.map((l) => <Linha key={l.tipo === 'fatura' ? `f-${l.cartaoId}` : `${l.contaId}-${l.competencia}`} l={l} hoje={hoje} abrir={abrir} aviso={avisoDe(l)} acoes={acoes} />)}</ul>
          </div>
        )}
      </section>
      <button type="button" onClick={() => setAberta({ tipo: 'nova' })} className="min-h-12 rounded-full bg-lev-azul px-5 text-base font-semibold text-white">
        Nova conta
      </button>

      {aberta?.tipo === 'pagar' && <FolhaPagarConta conta={aberta.conta} manuais={manuais} hoje={hoje} fechar={fechar} acoes={acoes} />}
      {aberta?.tipo === 'gerir' && (
        <FolhaGerirConta
          conta={aberta.conta}
          grupos={grupos}
          fechar={fechar}
          aoVincular={candidatasDe(aberta.conta) ? () => setAberta({ tipo: 'vincular', conta: aberta.conta }) : undefined}
          acoes={acoes}
        />
      )}
      {aberta?.tipo === 'vincular' && <FolhaVincularConta conta={aberta.conta} candidatas={candidatasDe(aberta.conta) ?? []} fechar={fechar} acoes={acoes} />}
      {aberta?.tipo === 'nova' && (
        <Folha titulo="Nova conta" fechar={fechar}>
          <FormContaAPagar grupos={grupos} aoConcluir={fechar} acoes={acoes} />
        </Folha>
      )}
    </>
  )
}
