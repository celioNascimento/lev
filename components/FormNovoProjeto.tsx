'use client'

import { useRef, useState } from 'react'
import { criarProjetoAcao } from '@/app/projetos/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import { ROTULO_TIPO, TIPOS_PARA_CRIAR, type TipoProjeto } from '@/lib/projetos/tipos'

type Resposta = { ok: true; id: string } | { ok: false; erro: string }
type Criar = (d: { nome: string; tipo: TipoProjeto }) => Promise<Resposta>

// Cria um projeto novo e avisa quem chamou (`aoCriar`) com o id dele, para a tela abrir direto no projeto.
export function FormNovoProjeto({ criar = criarProjetoAcao, aoCriar }: { criar?: Criar; aoCriar?: (id: string) => void }) {
  const [nome, setNome] = useState('')
  const [tipo, setTipo] = useState<TipoProjeto>('obra')
  const idCriado = useRef<string | null>(null)
  const { enviando, erro, salvou, enviar } = useEnvioSaude(async (d: { nome: string; tipo: TipoProjeto }) => {
    const r = await criar(d)
    if (r.ok) idCriado.current = r.id
    return r
  })
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); void enviar({ nome, tipo }).then((ok) => { if (ok) { setNome(''); if (idCriado.current) aoCriar?.(idCriado.current) } }) }}
      className="flex flex-col gap-3"
    >
      <label className="block text-base text-zinc-800">
        Nome do projeto
        <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={60} placeholder="Ex.: Reforma do banheiro" className={campo} />
      </label>
      <label className="block text-base text-zinc-800">
        O que é
        <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoProjeto)} className={campo}>
          {TIPOS_PARA_CRIAR.map((t) => <option key={t} value={t}>{ROTULO_TIPO[t]}</option>)}
        </select>
      </label>
      <Mensagem erro={erro} salvou={salvou} />
      <button type="submit" disabled={enviando} className={botao}>{enviando ? 'Criando…' : 'Criar projeto'}</button>
    </form>
  )
}
