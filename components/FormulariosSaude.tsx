'use client'

import { useState } from 'react'
import { removerOrcamentoAcao, salvarConfigCartaoAcao, salvarOrcamentoAcao, salvarRendaAcao } from '@/app/contas/acoes'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'

type Acao<T> = (d: T) => Promise<{ ok: true } | { ok: false; erro: string }>

const campo = 'mt-1 block w-full rounded-xl border border-zinc-300 px-3 py-2.5 text-base'
const botao = 'rounded-full bg-lev-azul px-5 py-3 text-base font-semibold text-white disabled:opacity-60'

function Mensagem({ erro, salvou }: { erro: string | null; salvou: boolean }) {
  return (
    <>
      {erro && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{erro}</p>}
      {salvou && <p role="status" className="mt-2 text-base text-lev-verde">Salvo.</p>}
    </>
  )
}

export function FormRenda({ mesAtual, valorAtual, acao = salvarRendaAcao as Acao<{ valor: string; desdeMes: string }> }: { mesAtual: string; valorAtual: number | null; acao?: Acao<{ valor: string; desdeMes: string }> }) {
  const [valor, setValor] = useState(valorAtual ? String(valorAtual).replace('.', ',') : '')
  const { enviando, erro, salvou, enviar } = useEnvioSaude(acao)
  return (
    <form onSubmit={(e) => { e.preventDefault(); void enviar({ valor, desdeMes: mesAtual }) }}>
      <label className="block text-base text-zinc-800">
        Renda mensal da casa (soma das duas pessoas)
        <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="Ex.: 8.500,00" className={campo} />
      </label>
      <p className="mt-1 text-sm text-zinc-600">Vale a partir deste mês. Se a renda mudar, atualize aqui: os meses anteriores guardam a renda que valia.</p>
      <Mensagem erro={erro} salvou={salvou} />
      <button type="submit" disabled={enviando} className={`mt-3 ${botao}`}>{enviando ? 'Salvando…' : 'Salvar renda'}</button>
    </form>
  )
}

type EntradaCartao = { fechamento: string; vencimento: string }

// Quando a fatura fecha e vence. Serve para contar o cartão "pelo caixa" na aba Mês.
export function FormFatura({ atual, acao = salvarConfigCartaoAcao as Acao<EntradaCartao> }: { atual: { fechamento: number | null; vencimento: number }; acao?: Acao<EntradaCartao> }) {
  const [fechamento, setFechamento] = useState(atual.fechamento === null ? 'ultimo' : String(atual.fechamento))
  const [vencimento, setVencimento] = useState(String(atual.vencimento))
  const { enviando, erro, salvou, enviar } = useEnvioSaude(acao)
  return (
    <form onSubmit={(e) => { e.preventDefault(); void enviar({ fechamento, vencimento }) }}>
      <label className="block text-base text-zinc-800">
        A fatura fecha
        <select value={fechamento} onChange={(e) => setFechamento(e.target.value)} className={campo}>
          <option value="ultimo">No último dia do mês (30 ou 31)</option>
          {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => <option key={d} value={String(d)}>No dia {d}</option>)}
        </select>
      </label>
      <label className="mt-3 block text-base text-zinc-800">
        A fatura vence no dia
        <input inputMode="numeric" value={vencimento} onChange={(e) => setVencimento(e.target.value)} placeholder="Ex.: 7" className={campo} />
      </label>
      <p className="mt-1 text-sm text-zinc-600">Se o banco informar as datas pelo Pluggy, elas valem no lugar destas.</p>
      <Mensagem erro={erro} salvou={salvou} />
      <button type="submit" disabled={enviando} className={`mt-3 ${botao}`}>{enviando ? 'Salvando…' : 'Salvar fatura'}</button>
    </form>
  )
}

export function FormOrcamento({ grupos, acao = salvarOrcamentoAcao as Acao<{ grupo: string; teto: string }> }: { grupos: string[]; acao?: Acao<{ grupo: string; teto: string }> }) {
  const [grupo, setGrupo] = useState(grupos[0] ?? '')
  const [teto, setTeto] = useState('')
  const { enviando, erro, salvou, enviar } = useEnvioSaude(acao)
  return (
    <form onSubmit={async (e) => { e.preventDefault(); if (await enviar({ grupo, teto })) setTeto('') }} className="mt-4 border-t border-zinc-100 pt-4">
      <p className="text-base font-semibold text-zinc-900">Definir um teto por mês</p>
      <label className="mt-2 block text-base text-zinc-800">
        Categoria
        <select value={grupo} onChange={(e) => setGrupo(e.target.value)} className={campo}>
          {grupos.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
      </label>
      <label className="mt-2 block text-base text-zinc-800">
        Teto mensal
        <input inputMode="decimal" value={teto} onChange={(e) => setTeto(e.target.value)} placeholder="Ex.: 1.200,00" className={campo} />
      </label>
      <Mensagem erro={erro} salvou={salvou} />
      <button type="submit" disabled={enviando} className={`mt-3 ${botao}`}>{enviando ? 'Salvando…' : 'Salvar teto'}</button>
    </form>
  )
}

export function BotaoRemoverTeto({ grupo, acao = removerOrcamentoAcao as Acao<string> }: { grupo: string; acao?: Acao<string> }) {
  const { enviando, erro, enviar } = useEnvioSaude(acao)
  return (
    <>
      <button type="button" disabled={enviando} onClick={() => void enviar(grupo)} className="min-h-9 text-sm text-zinc-600 underline underline-offset-4 disabled:opacity-60">
        Remover teto<span className="sr-only"> de {grupo}</span>
      </button>
      {erro && <span role="alert" className="ml-2 text-sm text-red-800">{erro}</span>}
    </>
  )
}
