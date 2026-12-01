'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { CampoSenha } from '@/components/CampoSenha'
import { useTrocarSenha } from '@/hooks/useTrocarSenha'
import { TAMANHO_MINIMO_SENHA } from '@/lib/auth/senha'

const classeCampo =
  'w-full rounded-2xl border border-zinc-200 bg-lev-card px-4 py-3.5 text-base text-zinc-900 shadow-sm placeholder:text-zinc-400 transition focus:border-lev-azul focus:outline-none focus:ring-4 focus:ring-lev-azul/10'
const classeRotulo = 'mb-1.5 block text-sm font-medium text-zinc-700'

// Formulário de trocar a senha. Só apresenta: validação e envio ficam no hook useTrocarSenha.
export function TelaTrocarSenha() {
  const c = useTrocarSenha()
  const [nova, setNova] = useState('')
  const [confirmacao, setConfirmacao] = useState('')

  function aoEnviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    void c.trocar(nova, confirmacao)
  }

  if (c.trocou) {
    return (
      <div className="flex flex-col gap-5 text-center">
        <p className="text-xl font-semibold text-zinc-900">Senha trocada!</p>
        <p className="text-base text-zinc-600">Da próxima vez, entre com a nova senha.</p>
        <Link href="/" className="rounded-2xl bg-lev-azul px-4 py-3.5 text-lg font-semibold text-white shadow-md shadow-lev-azul/20 transition hover:bg-lev-azul-escuro">
          Voltar ao início
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={aoEnviar} noValidate className="flex flex-col gap-5">
      <div>
        <label htmlFor="nova-senha" className={classeRotulo}>
          Nova senha
        </label>
        <CampoSenha id="nova-senha" value={nova} onChange={setNova} className={classeCampo} autoComplete="new-password" />
        <p className="mt-1.5 text-sm text-zinc-500">Pelo menos {TAMANHO_MINIMO_SENHA} caracteres.</p>
      </div>
      <div>
        <label htmlFor="confirmar-senha" className={classeRotulo}>
          Repita a nova senha
        </label>
        <CampoSenha id="confirmar-senha" value={confirmacao} onChange={setConfirmacao} className={classeCampo} autoComplete="new-password" />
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
        {c.enviando ? 'Trocando…' : 'Trocar senha'}
      </button>
    </form>
  )
}
