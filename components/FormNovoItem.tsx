'use client'

import { useState } from 'react'
import { criarItemProjetoAcao } from '@/app/projetos/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'

type Resposta = { ok: true } | { ok: false; erro: string }
type Criar = (d: { projetoId: string; nome: string }) => Promise<Resposta>

// Acrescenta um item ao orçamento do projeto (ex.: Pintura, Piso, Passagens). `aoCriar` roda depois de salvar.
export function FormNovoItem({ projetoId, criar = criarItemProjetoAcao, aoCriar }: { projetoId: string; criar?: Criar; aoCriar?: () => void }) {
  const [nome, setNome] = useState('')
  const { enviando, erro, salvou, enviar } = useEnvioSaude(criar)
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); void enviar({ projetoId, nome }).then((ok) => { if (ok) { setNome(''); aoCriar?.() } }) }}
      className="flex flex-col gap-3"
    >
      <label className="block text-base text-zinc-800">
        Nome do item
        <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={60} placeholder="Ex.: Pintura" className={campo} />
      </label>
      <Mensagem erro={erro} salvou={salvou && !aoCriar} />
      <button type="submit" disabled={enviando} className={botao}>{enviando ? 'Adicionando…' : 'Adicionar item'}</button>
    </form>
  )
}
