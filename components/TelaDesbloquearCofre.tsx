'use client'

import { useState } from 'react'
import { CampoSenha } from './CampoSenha'
import { MedidorForca } from './MedidorForca'
import { ajudaTexto, botaoPrimario, botaoSecundario, campo, cartao, erroTexto, rotulo } from './cofre-estilos'
import type { Cofre } from '@/hooks/useCofre'

// Cofre trancado: pede a senha-mestra. "Esqueci" abre a recuperação pela chave de 52 letras e já define uma mestra nova.
export function TelaDesbloquearCofre({ cofre }: { cofre: Pick<Cofre, 'desbloquear' | 'recuperar' | 'ocupado'> }) {
  const [modo, setModo] = useState<'mestra' | 'recuperar'>('mestra')
  const [mestra, setMestra] = useState('')
  const [chave, setChave] = useState('')
  const [nova, setNova] = useState('')
  const [erro, setErro] = useState<string | null>(null)

  if (modo === 'recuperar') {
    return (
      <section className={cartao}>
        <h2 className="text-xl font-medium text-zinc-900">Recuperar com a chave</h2>
        <p className={`${ajudaTexto} mt-2`}>Digite a chave de recuperação (52 letras e números) e escolha uma senha-mestra nova.</p>
        <form
          className="mt-4 flex flex-col gap-4"
          onSubmit={async (ev) => {
            ev.preventDefault()
            setErro(null)
            const r = await cofre.recuperar(chave, nova)
            if (!r.ok) setErro(r.erro)
          }}
        >
          <div className="flex flex-col gap-2">
            <label htmlFor="chave-recuperacao" className={rotulo}>
              Chave de recuperação
            </label>
            <textarea id="chave-recuperacao" value={chave} onChange={(e) => setChave(e.target.value)} rows={3} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="XXXX-XXXX-XXXX-…" className={`${campo} font-mono`} />
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="mestra-redefinir" className={rotulo}>
              Nova senha-mestra
            </label>
            <CampoSenha id="mestra-redefinir" value={nova} onChange={setNova} autoComplete="new-password" className={campo} />
            <MedidorForca senha={nova} />
          </div>
          {erro ? (
            <p role="alert" className={erroTexto}>
              {erro}
            </p>
          ) : null}
          <button type="submit" disabled={cofre.ocupado || !chave || !nova} className={botaoPrimario}>
            {cofre.ocupado ? 'Abrindo… (pode levar alguns segundos)' : 'Recuperar e abrir'}
          </button>
          <button type="button" onClick={() => { setModo('mestra'); setErro(null) }} className={botaoSecundario}>
            Voltar
          </button>
        </form>
      </section>
    )
  }

  return (
    <section className={cartao}>
      <h2 className="text-xl font-medium text-zinc-900">Cofre trancado</h2>
      <form
        className="mt-4 flex flex-col gap-4"
        onSubmit={async (ev) => {
          ev.preventDefault()
          setErro(null)
          const r = await cofre.desbloquear(mestra)
          if (!r.ok) setErro(r.erro)
        }}
      >
        <div className="flex flex-col gap-2">
          <label htmlFor="mestra-abrir" className={rotulo}>
            Senha-mestra
          </label>
          <CampoSenha id="mestra-abrir" value={mestra} onChange={setMestra} className={campo} />
        </div>
        {erro ? (
          <p role="alert" className={erroTexto}>
            {erro}
          </p>
        ) : null}
        <button type="submit" disabled={cofre.ocupado || !mestra} className={botaoPrimario}>
          {cofre.ocupado ? 'Abrindo… (pode levar alguns segundos)' : 'Abrir o cofre'}
        </button>
        <button type="button" onClick={() => { setModo('recuperar'); setErro(null) }} className="min-h-11 text-base font-medium text-lev-destaque">
          Esqueci a senha-mestra
        </button>
      </form>
      <p className={`${ajudaTexto} mt-3`}>O cofre trava sozinho depois de 5 minutos sem uso.</p>
    </section>
  )
}
