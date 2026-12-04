'use client'

import { useState, type FormEvent } from 'react'
import { ACAO_PAREAR, usePareamento, type AcaoParear } from '@/hooks/usePareamento'

const classeCampo =
  'w-full rounded-2xl border border-zinc-200 bg-lev-card px-4 py-3.5 text-center text-2xl font-semibold tracking-widest text-zinc-900 shadow-sm placeholder:text-zinc-400 transition focus:border-lev-azul focus:outline-none focus:ring-4 focus:ring-lev-azul/10'

type Props = { acao?: AcaoParear }

// No tablet: digitar o código que um adulto gerou em "Gerir a família". Não pede senha nem código de segurança.
export function PareamentoDoTablet({ acao = ACAO_PAREAR }: Props) {
  const c = usePareamento(acao)
  const [codigo, setCodigo] = useState('')

  function aoEnviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    void c.parear(codigo)
  }

  return (
    <form onSubmit={aoEnviar} noValidate className="flex flex-col gap-5">
      <div>
        <label htmlFor="tablet-codigo" className="mb-1.5 block text-sm font-medium text-zinc-700">
          Código do tablet
        </label>
        <input
          id="tablet-codigo"
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          maxLength={9}
          className={classeCampo}
          placeholder="ABCD-EFGH"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
        />
        <p className="mt-1.5 text-sm text-zinc-500">Um adulto gera o código em Gerir a família. Ele vale 10 minutos e só pode ser usado uma vez.</p>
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
        {c.enviando ? 'Pareando…' : 'Parear este tablet'}
      </button>
    </form>
  )
}
