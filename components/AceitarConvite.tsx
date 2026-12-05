'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { CampoSenha } from '@/components/CampoSenha'
import { ACAO_ACEITAR, useAceitarConvite, type AcaoAceitar } from '@/hooks/useAceitarConvite'
import { TAMANHO_MINIMO_SENHA } from '@/lib/familia/convite'

const classeCampo =
  'w-full rounded-2xl border border-zinc-200 bg-lev-card px-4 py-3.5 text-base text-zinc-900 shadow-sm placeholder:text-zinc-400 transition focus:border-lev-azul focus:outline-none focus:ring-4 focus:ring-lev-azul/10'
const classeRotulo = 'mb-1.5 block text-sm font-medium text-zinc-700'

type Props = { codigo: string; nomeConvidado: string; acao?: AcaoAceitar }

// Quem recebeu o convite escolhe o próprio nome, e-mail e senha. Ninguém mais sabe essa senha.
export function AceitarConvite({ codigo, nomeConvidado, acao = ACAO_ACEITAR }: Props) {
  const c = useAceitarConvite(codigo, acao)
  const [nome, setNome] = useState(nomeConvidado)
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [confirmacao, setConfirmacao] = useState('')
  const [aceite, setAceite] = useState(false)

  function aoEnviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    void c.aceitar({ nome, email, senha, confirmacao, aceite })
  }

  return (
    <form onSubmit={aoEnviar} noValidate className="flex flex-col gap-5">
      <div>
        <label htmlFor="convite-nome" className={classeRotulo}>
          Seu nome
        </label>
        <input id="convite-nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={30} className={classeCampo} autoComplete="name" />
      </div>
      <div>
        <label htmlFor="convite-email" className={classeRotulo}>
          Seu e-mail
        </label>
        <input id="convite-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={classeCampo} autoComplete="email" inputMode="email" />
      </div>
      <div>
        <label htmlFor="convite-senha" className={classeRotulo}>
          Escolha a sua senha
        </label>
        <CampoSenha id="convite-senha" value={senha} onChange={setSenha} className={classeCampo} autoComplete="new-password" />
        <p className="mt-1.5 text-sm text-zinc-500">Pelo menos {TAMANHO_MINIMO_SENHA} caracteres. Só você vai saber.</p>
      </div>
      <div>
        <label htmlFor="convite-confirmar" className={classeRotulo}>
          Repita a senha
        </label>
        <CampoSenha id="convite-confirmar" value={confirmacao} onChange={setConfirmacao} className={classeCampo} autoComplete="new-password" />
      </div>
      <label className="flex items-start gap-3 text-base text-zinc-900">
        <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 rounded border-zinc-300" />
        <span>
          Li e concordo com os{' '}
          <Link href="/termos" target="_blank" className="font-medium text-lev-destaque underline">Termos de Uso</Link> e a{' '}
          <Link href="/privacidade" target="_blank" className="font-medium text-lev-destaque underline">Política de Privacidade</Link>.
        </span>
      </label>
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
        {c.enviando ? 'Entrando…' : 'Entrar na família'}
      </button>
    </form>
  )
}
