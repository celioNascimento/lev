'use client'

import { useState } from 'react'
import { salvarConfigCartaoAcao, salvarConfigCartaoContaAcao } from '@/app/contas/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import type { ContarFatura } from '@/lib/financas/fatura'

type Entrada = { fechamento: string; vencimento: string; contar: ContarFatura }
type Acao = (d: Entrada) => Promise<{ ok: true } | { ok: false; erro: string }>
// Com `contaId`, as datas valem só para aquele cartão.
type Props = { atual: { fechamento: number | null; vencimento: number; contar: ContarFatura }; acao?: Acao; contaId?: string }

// Quando a fatura fecha e vence. O cartão sempre conta no mês em que a fatura vence (aba Mês).
export function FormFatura({ atual, contaId, acao }: Props) {
  const enviarDatas: Acao = acao ?? (contaId ? (d) => salvarConfigCartaoContaAcao({ contaId, fechamento: d.fechamento, vencimento: d.vencimento }) : (salvarConfigCartaoAcao as Acao))
  const [fechamento, setFechamento] = useState(atual.fechamento === null ? 'ultimo' : String(atual.fechamento))
  const [vencimento, setVencimento] = useState(String(atual.vencimento))
  const { enviando, erro, salvou, enviar } = useEnvioSaude(enviarDatas)
  return (
    <form onSubmit={(e) => { e.preventDefault(); void enviar({ fechamento, vencimento, contar: 'vencimento' }) }}>
      <p className="text-base text-zinc-800">
        O cartão conta no mês em que a fatura vence, nunca no mês da compra. É o que o Levia usa na aba Mês.
      </p>

      <label className="mt-4 block text-base text-zinc-800">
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
      <button type="submit" disabled={enviando} className={`mt-3 ${botao}`}>{enviando ? 'Salvando…' : 'Salvar'}</button>
    </form>
  )
}
