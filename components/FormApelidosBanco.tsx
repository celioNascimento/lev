'use client'

import { useState } from 'react'
import { salvarApelidoBancoAcao } from '@/app/contas/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'

type Acao = (d: { original: string; apelido: string }) => Promise<{ ok: true } | { ok: false; erro: string }>
export type BancoParaNomear = { original: string; apelido: string | null; rotulo: string }

function LinhaBanco({ banco, acao }: { banco: BancoParaNomear; acao: Acao }) {
  const [apelido, setApelido] = useState(banco.apelido ?? '')
  const { enviando, erro, salvou, enviar } = useEnvioSaude(acao)
  return (
    <li className="py-3">
      <form onSubmit={(e) => { e.preventDefault(); void enviar({ original: banco.original, apelido }) }}>
        <label className="block text-base text-zinc-800">
          {banco.rotulo}
          <span className="block break-words text-sm text-zinc-600">Nome no banco: {banco.original}</span>
          <input value={apelido} onChange={(e) => setApelido(e.target.value)} maxLength={30} placeholder="Ex.: Nubank" className={campo} />
        </label>
        <Mensagem erro={erro} salvou={salvou} />
        <button type="submit" disabled={enviando} className={`mt-2 ${botao}`}>{enviando ? 'Salvando…' : 'Salvar nome'}</button>
      </form>
    </li>
  )
}

// Um nome curto para cada conta e cartão conectado. Deixar vazio volta ao nome que o banco informa.
export function FormApelidosBanco({ bancos, acao = salvarApelidoBancoAcao as Acao }: { bancos: BancoParaNomear[]; acao?: Acao }) {
  if (bancos.length === 0) return <p className="text-base text-zinc-600">Nenhuma conta conectada ainda.</p>
  return (
    <ul className="divide-y divide-zinc-100">
      {bancos.map((b) => <LinhaBanco key={b.original} banco={b} acao={acao} />)}
    </ul>
  )
}
