'use client'

import { useState } from 'react'
import { salvarNotaMesAcao } from '@/app/projetos/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import { formatarReais, primeiraMaiuscula } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'
import type { CartaoMes } from '@/lib/projetos/plano'

type Resposta = { ok: true } | { ok: false; erro: string }
export type AcoesPlano = {
  salvarNota: (d: { projetoId: string; mes: string; nota: string }) => Promise<Resposta>
}
const ACOES_REAIS: AcoesPlano = { salvarNota: salvarNotaMesAcao }
const MES = /^\d{4}-(0[1-9]|1[0-2])$/

function Cartao({ projetoId, cartao, atual, acoes }: { projetoId: string; cartao: CartaoMes; atual: boolean; acoes: AcoesPlano }) {
  const [nota, setNota] = useState(cartao.nota)
  const salvar = useEnvioSaude(acoes.salvarNota)
  const rotulo = primeiraMaiuscula(rotuloMes(cartao.mes))
  return (
    <li className={`rounded-xl p-4 ring-1 ${atual ? 'ring-lev-azul bg-blue-50/40' : 'ring-zinc-200'}`}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-medium text-zinc-900">
          {rotulo}
          {atual && <span className="ml-2 rounded-full bg-lev-azul px-2 py-0.5 text-sm font-normal text-white">Este mês</span>}
        </h3>
        {cartao.total > 0 && <span className="whitespace-nowrap text-base font-semibold tabular-nums text-zinc-900">{formatarReais(cartao.total)}</span>}
      </div>
      {cartao.itens.length > 0 && (
        <ul className="mt-2 divide-y divide-zinc-100">
          {cartao.itens.map((i) => (
            <li key={i.nome} className="flex items-center justify-between gap-3 py-1">
              <span className="text-base text-zinc-800">{i.nome}</span>
              <span className="whitespace-nowrap text-base tabular-nums text-zinc-700">{formatarReais(i.valor)}</span>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={(e) => { e.preventDefault(); void salvar.enviar({ projetoId, mes: cartao.mes, nota }) }} className="mt-3 flex flex-col gap-3">
        <label className="block text-base text-zinc-800">
          O que fazer em {rotulo}
          <textarea
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            maxLength={1000}
            rows={3}
            placeholder="Ex.: comprar o piso e chamar o pedreiro"
            className={`${campo} min-h-24 field-sizing-content`}
          />
        </label>
        <Mensagem erro={salvar.erro} salvou={salvar.salvou} />
        <button type="submit" disabled={salvar.enviando} aria-label={`Salvar nota de ${rotulo}`} className={botao}>{salvar.enviando ? 'Salvando…' : 'Salvar nota'}</button>
      </form>
    </li>
  )
}

// Plano mês a mês: total previsto, itens e uma nota livre por mês. "Adicionar mês" abre um mês só com nota.
export function PlanoMensal({ projetoId, plano, mesAtual, acoes = ACOES_REAIS }: { projetoId: string; plano: CartaoMes[]; mesAtual: string; acoes?: AcoesPlano }) {
  const [extras, setExtras] = useState<string[]>([])
  const [novo, setNovo] = useState(mesAtual)
  const [erro, setErro] = useState<string | null>(null)
  const cartoes: CartaoMes[] = [...plano]
  for (const mes of extras) if (!cartoes.some((c) => c.mes === mes)) cartoes.push({ mes, total: 0, itens: [], nota: '' })
  cartoes.sort((a, b) => a.mes.localeCompare(b.mes))

  function adicionar() {
    if (!MES.test(novo)) return setErro('Escolha um mês.')
    if (cartoes.some((c) => c.mes === novo)) return setErro('Esse mês já está no plano.')
    setErro(null)
    setExtras((e) => [...e, novo])
  }

  return (
    <section id="plano" aria-label="Plano por mês" className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
      <h2 className="text-xl font-medium text-zinc-900">Plano por mês</h2>
      <p className="mt-1 text-base text-zinc-600">O que pretende fazer e gastar em cada mês. Os valores vêm dos itens do orçamento.</p>
      {cartoes.length === 0 && <p className="mt-3 text-base text-zinc-600">Nenhum mês ainda. Adicione um mês abaixo ou dê um valor previsto a um item.</p>}
      <ul className="mt-3 flex flex-col gap-3">
        {cartoes.map((c) => <Cartao key={c.mes} projetoId={projetoId} cartao={c} atual={c.mes === mesAtual} acoes={acoes} />)}
      </ul>
      <div className="mt-4 flex items-end gap-3">
        <label className="block flex-1 text-base text-zinc-800">
          Mês
          <input type="month" value={novo} onChange={(e) => setNovo(e.target.value)} className={campo} />
        </label>
        <button type="button" onClick={adicionar} className="min-h-11 rounded-full border border-lev-azul px-4 text-base font-semibold text-lev-destaque">Adicionar mês</button>
      </div>
      {erro && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{erro}</p>}
    </section>
  )
}
