'use client'

import { useState } from 'react'
import { atualizarProjetoAcao } from '@/app/projetos/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import { ROTULO_STATUS, STATUS_PROJETO, type Projeto, type StatusProjeto } from '@/lib/projetos/tipos'

type Resposta = { ok: true } | { ok: false; erro: string }
export type AcoesProjeto = {
  atualizar: (d: { id: string; nome: string; status: StatusProjeto; observacao: string }) => Promise<Resposta>
}
const ACOES_REAIS: AcoesProjeto = { atualizar: atualizarProjetoAcao }

// Nome, situação e observação do projeto. Apagar o projeto fica na zona de perigo, no fim da tela.
export function FormEditarProjeto({ projeto, acoes = ACOES_REAIS }: { projeto: Projeto; acoes?: AcoesProjeto }) {
  const [nome, setNome] = useState(projeto.nome)
  const [status, setStatus] = useState<StatusProjeto>(projeto.status)
  const [observacao, setObservacao] = useState(projeto.observacao ?? '')
  const salvar = useEnvioSaude(acoes.atualizar)
  return (
      <form onSubmit={(e) => { e.preventDefault(); void salvar.enviar({ id: projeto.id, nome, status, observacao }) }} className="flex flex-col gap-3">
        <label className="block text-base text-zinc-800">
          Nome do projeto
          <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={60} className={campo} />
        </label>
        <label className="block text-base text-zinc-800">
          Situação
          <select value={status} onChange={(e) => setStatus(e.target.value as StatusProjeto)} className={campo}>
            {STATUS_PROJETO.map((s) => <option key={s} value={s}>{ROTULO_STATUS[s]}</option>)}
          </select>
        </label>
        <label className="block text-base text-zinc-800">
          Observação (opcional)
          <textarea value={observacao} onChange={(e) => setObservacao(e.target.value)} maxLength={2000} rows={6} className={`${campo} min-h-40 field-sizing-content`} />
        </label>
        <Mensagem erro={salvar.erro} salvou={salvar.salvou} />
        <button type="submit" disabled={salvar.enviando} className={botao}>{salvar.enviando ? 'Salvando…' : 'Salvar'}</button>
      </form>
  )
}
