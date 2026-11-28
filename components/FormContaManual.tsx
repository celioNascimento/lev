'use client'

import { useState } from 'react'
import { apagarContaManualAcao, criarContaManualAcao } from '@/app/contas/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import { formatarReais } from '@/lib/financas/formatar'

type Resposta = { ok: true } | { ok: false; erro: string }
export type ContaManual = { id: string; nome: string; saldo: number }
type Criar = (d: { nome: string; saldoInicial: string }) => Promise<Resposta>
type Apagar = (id: string) => Promise<Resposta>
type Props = { contas: ContaManual[]; criar?: Criar; apagar?: Apagar }

function LinhaConta({ conta, apagar }: { conta: ContaManual; apagar: Apagar }) {
  const { enviando, erro, enviar } = useEnvioSaude(apagar)
  return (
    <li className="py-3">
      <div className="flex items-center justify-between gap-3">
        <span className="min-w-0 text-base text-zinc-900">{conta.nome}<span className="block text-sm tabular-nums text-zinc-600">Saldo {formatarReais(conta.saldo)}</span></span>
        <button type="button" disabled={enviando} onClick={() => void enviar(conta.id)} aria-label={`Apagar a conta ${conta.nome}`} className="min-h-11 rounded-full px-3 text-base font-semibold text-lev-vermelho disabled:opacity-60">Apagar</button>
      </div>
      <Mensagem erro={erro} salvou={false} />
    </li>
  )
}

// Contas criadas à mão, como Dinheiro ou Carteira. Só dá para apagar uma conta sem lançamentos.
export function FormContaManual({ contas, criar = criarContaManualAcao, apagar = apagarContaManualAcao }: Props) {
  const [nome, setNome] = useState('')
  const [saldoInicial, setSaldoInicial] = useState('')
  const { enviando, erro, salvou, enviar } = useEnvioSaude(criar)
  return (
    <>
      {contas.length > 0 && <ul className="divide-y divide-zinc-100">{contas.map((c) => <LinhaConta key={c.id} conta={c} apagar={apagar} />)}</ul>}
      <form
        onSubmit={(e) => { e.preventDefault(); void enviar({ nome, saldoInicial }).then((ok) => { if (ok) { setNome(''); setSaldoInicial('') } }) }}
        className="mt-3 flex flex-col gap-3"
      >
        <label className="block text-base text-zinc-800">
          Nome da conta
          <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={30} placeholder="Ex.: Dinheiro" className={campo} />
        </label>
        <label className="block text-base text-zinc-800">
          Quanto você tem nela hoje (R$)
          <input inputMode="decimal" value={saldoInicial} onChange={(e) => setSaldoInicial(e.target.value)} placeholder="0,00" className={campo} />
        </label>
        <Mensagem erro={erro} salvou={salvou} />
        <button type="submit" disabled={enviando} className={botao}>{enviando ? 'Criando…' : 'Criar conta'}</button>
      </form>
    </>
  )
}
