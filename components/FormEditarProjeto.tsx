'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { apagarProjetoAcao, atualizarProjetoAcao } from '@/app/projetos/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import { ROTULO_STATUS, STATUS_PROJETO, type Projeto, type StatusProjeto } from '@/lib/projetos/tipos'

type Resposta = { ok: true } | { ok: false; erro: string }
export type AcoesProjeto = {
  atualizar: (d: { id: string; nome: string; status: StatusProjeto; observacao: string }) => Promise<Resposta>
  apagar: (id: string) => Promise<Resposta>
}
const ACOES_REAIS: AcoesProjeto = { atualizar: atualizarProjetoAcao, apagar: apagarProjetoAcao }

// Nome, situação e observação do projeto, e a opção de apagar o projeto inteiro (com confirmação).
export function FormEditarProjeto({ projeto, acoes = ACOES_REAIS }: { projeto: Projeto; acoes?: AcoesProjeto }) {
  const router = useRouter()
  const [nome, setNome] = useState(projeto.nome)
  const [status, setStatus] = useState<StatusProjeto>(projeto.status)
  const [observacao, setObservacao] = useState(projeto.observacao ?? '')
  const [confirmando, setConfirmando] = useState(false)
  const salvar = useEnvioSaude(acoes.atualizar)
  const apagar = useEnvioSaude(acoes.apagar)
  return (
    <>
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
          <textarea value={observacao} onChange={(e) => setObservacao(e.target.value)} maxLength={500} rows={3} className={campo} />
        </label>
        <Mensagem erro={salvar.erro} salvou={salvar.salvou} />
        <button type="submit" disabled={salvar.enviando} className={botao}>{salvar.enviando ? 'Salvando…' : 'Salvar'}</button>
      </form>

      <div className="mt-4 border-t border-zinc-100 pt-3">
        {confirmando ? (
          <>
            <p className="text-base text-zinc-700">Apagar o projeto leva junto os itens e o previsto dele. As movimentações do banco não são tocadas.</p>
            <div className="mt-1 flex items-center gap-1">
              <button type="button" disabled={apagar.enviando} onClick={() => void apagar.enviar(projeto.id).then((ok) => { if (ok) router.push('/projetos') })} className="min-h-11 rounded-full px-3 text-base font-semibold text-lev-vermelho disabled:opacity-60">Sim, apagar o projeto</button>
              <button type="button" onClick={() => setConfirmando(false)} className="min-h-11 rounded-full px-3 text-base text-zinc-700">Não</button>
            </div>
          </>
        ) : (
          <button type="button" onClick={() => setConfirmando(true)} className="min-h-11 rounded-full px-3 text-base text-lev-vermelho">Apagar projeto</button>
        )}
        {apagar.erro && <p role="alert" className="text-base text-red-800">{apagar.erro}</p>}
      </div>
    </>
  )
}
