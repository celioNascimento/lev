'use client'

import { useState } from 'react'
import { removerOrcamentoAcao, salvarOrcamentoAcao, salvarRendaAcao } from '@/app/contas/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import { formatarReais } from '@/lib/financas/formatar'
import { sugerirTeto, type MediaDoGrupo } from '@/lib/financas/saude'

type Acao<T> = (d: T) => Promise<{ ok: true } | { ok: false; erro: string }>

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

export function FormOrcamento({ grupos, medias = {}, acao = salvarOrcamentoAcao as Acao<{ grupo: string; teto: string }> }: { grupos: string[]; medias?: Record<string, MediaDoGrupo>; acao?: Acao<{ grupo: string; teto: string }> }) {
  const [grupo, setGrupo] = useState(grupos[0] ?? '')
  const [teto, setTeto] = useState('')
  const { enviando, erro, salvou, enviar } = useEnvioSaude(acao)
  const media = medias[grupo]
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
      {media && (
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-zinc-600">
          <span>
            Média dos últimos {media.mesesUsados} {media.mesesUsados === 1 ? 'mês completo' : 'meses completos'}: <strong className="text-zinc-900">{formatarReais(media.media)}</strong>
          </span>
          <button type="button" onClick={() => setTeto(String(sugerirTeto(media.media)))} className="min-h-9 font-semibold text-lev-destaque">
            Usar {formatarReais(sugerirTeto(media.media))}
          </button>
        </p>
      )}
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
