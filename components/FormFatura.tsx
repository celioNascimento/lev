'use client'

import { useState } from 'react'
import { salvarConfigCartaoAcao } from '@/app/contas/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import type { ContarFatura } from '@/lib/financas/fatura'

type Entrada = { fechamento: string; vencimento: string; contar: ContarFatura }
type Acao = (d: Entrada) => Promise<{ ok: true } | { ok: false; erro: string }>
type Props = { atual: { fechamento: number | null; vencimento: number; contar: ContarFatura }; acao?: Acao }

const OPCOES: { valor: ContarFatura; titulo: string; texto: string }[] = [
  { valor: 'compra', titulo: 'No mês da compra', texto: 'Uma compra de novembro entra nos gastos de novembro.' },
  { valor: 'vencimento', titulo: 'No mês do pagamento', texto: 'A fatura que vence em dezembro entra nos gastos de dezembro, quando o dinheiro sai da conta.' },
]

// Quando a fatura fecha e vence, e em que mês o cartão entra nos gastos (padrão da aba Mês).
export function FormFatura({ atual, acao = salvarConfigCartaoAcao as Acao }: Props) {
  const [fechamento, setFechamento] = useState(atual.fechamento === null ? 'ultimo' : String(atual.fechamento))
  const [vencimento, setVencimento] = useState(String(atual.vencimento))
  const [contar, setContar] = useState<ContarFatura>(atual.contar)
  const { enviando, erro, salvou, enviar } = useEnvioSaude(acao)
  return (
    <form onSubmit={(e) => { e.preventDefault(); void enviar({ fechamento, vencimento, contar }) }}>
      <fieldset>
        <legend className="text-base font-semibold text-zinc-900">Contar o cartão nos gastos</legend>
        <div className="mt-2 flex flex-col gap-2">
          {OPCOES.map((o) => (
            <label key={o.valor} className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border px-3 py-3 ${contar === o.valor ? 'border-lev-azul bg-lev-azul/5' : 'border-zinc-300'}`}>
              <input type="radio" name="contar" value={o.valor} checked={contar === o.valor} onChange={() => setContar(o.valor)} className="mt-1 size-5 accent-lev-azul" />
              <span className="text-base text-zinc-900">
                {o.titulo}
                <span className="block text-sm text-zinc-600">{o.texto}</span>
              </span>
            </label>
          ))}
        </div>
        <p className="mt-1 text-sm text-zinc-600">É o que a aba Mês mostra ao abrir. Lá você ainda pode alternar entre os dois.</p>
      </fieldset>

      <label className="mt-5 block text-base text-zinc-800">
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
