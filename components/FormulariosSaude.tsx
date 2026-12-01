'use client'

import { useState } from 'react'
import { salvarRendaAcao } from '@/app/contas/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'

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
