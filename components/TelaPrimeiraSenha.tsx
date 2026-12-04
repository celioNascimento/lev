'use client'

import { useState, type FormEvent } from 'react'
import { CampoSenha } from '@/components/CampoSenha'
import { ACAO_PRIMEIRA_SENHA, usePrimeiraSenha, type AcaoPrimeiraSenha } from '@/hooks/usePrimeiraSenha'
import { TAMANHO_MINIMO_SENHA } from '@/lib/auth/senha'

const classeCampo =
  'w-full rounded-2xl border border-zinc-200 bg-lev-card px-4 py-3.5 text-base text-zinc-900 shadow-sm placeholder:text-zinc-400 transition focus:border-lev-azul focus:outline-none focus:ring-4 focus:ring-lev-azul/10'
const classeRotulo = 'mb-1.5 block text-sm font-medium text-zinc-700'

// Primeira senha de quem recebeu uma senha provisória de um adulto: tem que ser só dela.
export function TelaPrimeiraSenha({ acao = ACAO_PRIMEIRA_SENHA }: { acao?: AcaoPrimeiraSenha }) {
  const c = usePrimeiraSenha(acao)
  const [nova, setNova] = useState('')
  const [confirmacao, setConfirmacao] = useState('')

  function aoEnviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    void c.escolher(nova, confirmacao)
  }

  return (
    <form onSubmit={aoEnviar} noValidate className="flex flex-col gap-5">
      <div>
        <label htmlFor="primeira-senha" className={classeRotulo}>
          Escolha a sua senha
        </label>
        <CampoSenha id="primeira-senha" value={nova} onChange={setNova} className={classeCampo} autoComplete="new-password" />
        <p className="mt-1.5 text-sm text-zinc-500">Pelo menos {TAMANHO_MINIMO_SENHA} caracteres. Só você vai saber.</p>
      </div>
      <div>
        <label htmlFor="primeira-confirmar" className={classeRotulo}>
          Repita a senha
        </label>
        <CampoSenha id="primeira-confirmar" value={confirmacao} onChange={setConfirmacao} className={classeCampo} autoComplete="new-password" />
      </div>
      {c.erro && (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-base text-red-800">
          {c.erro}
        </p>
      )}
      <button
        type="submit"
        disabled={c.enviando}
        className="rounded-2xl bg-lev-azul px-4 py-3.5 text-lg font-semibold text-white shadow-md shadow-lev-azul/20 transition hover:bg-lev-azul-escuro focus:outline-none focus-visible:ring-4 focus-visible:ring-lev-azul/30 disabled:opacity-60"
      >
        {c.enviando ? 'Salvando…' : 'Guardar a minha senha'}
      </button>
    </form>
  )
}
