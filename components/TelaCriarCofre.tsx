'use client'

import { useState } from 'react'
import { CampoSenha } from './CampoSenha'
import { ChaveRecuperacao } from './ChaveRecuperacao'
import { MedidorForca } from './MedidorForca'
import { ajudaTexto, botaoPrimario, botaoSecundario, campo, cartao, erroTexto, rotulo } from './cofre-estilos'
import { MESTRA_MINIMA } from '@/lib/cofre/forca'
import type { Cofre } from '@/hooks/useCofre'

// Primeiro acesso: define a senha-mestra e mostra a chave de recuperação. Só depois de a pessoa confirmar que anotou a chave é que o
// cofre (cifrado) é gravado no servidor; se ela sair antes, nada foi criado.
export function TelaCriarCofre({ cofre }: { cofre: Pick<Cofre, 'preparar' | 'confirmarCriacao' | 'cancelarCriacao' | 'pendente' | 'ocupado'> }) {
  const [mestra, setMestra] = useState('')
  const [repetida, setRepetida] = useState('')
  const [erro, setErro] = useState<string | null>(null)

  if (cofre.pendente) {
    return (
      <section className={cartao}>
        <h2 className="mb-3 text-xl font-medium text-zinc-900">Guarde a chave de recuperação</h2>
        <ChaveRecuperacao chave={cofre.pendente.chave} aoConfirmar={cofre.confirmarCriacao} rotuloConfirmar="Criar meu cofre" ocupado={cofre.ocupado} />
        <button type="button" onClick={cofre.cancelarCriacao} className={`${botaoSecundario} mt-3 w-full`}>
          Voltar
        </button>
      </section>
    )
  }

  const diferente = repetida !== '' && repetida !== mestra
  return (
    <section className={cartao}>
      <h2 className="text-xl font-medium text-zinc-900">Crie seu cofre de senhas</h2>
      <p className="mt-2 text-base text-zinc-900">As senhas ficam cifradas no seu aparelho. Nem o Levia nem o servidor conseguem ler: só quem sabe a senha-mestra.</p>
      <p className={`${ajudaTexto} mt-2`}>Se esquecer a senha-mestra e perder a chave de recuperação, não há como recuperar nada.</p>
      <form
        className="mt-4 flex flex-col gap-4"
        onSubmit={async (ev) => {
          ev.preventDefault()
          setErro(null)
          if (mestra !== repetida) return setErro('As duas senhas-mestras não são iguais.')
          const r = await cofre.preparar(mestra)
          if (!r.ok) setErro(r.erro)
        }}
      >
        <div className="flex flex-col gap-2">
          <label htmlFor="mestra-nova" className={rotulo}>
            Senha-mestra
          </label>
          <CampoSenha id="mestra-nova" value={mestra} onChange={setMestra} autoComplete="new-password" className={campo} />
          <MedidorForca senha={mestra} />
          <p className={ajudaTexto}>Pelo menos {MESTRA_MINIMA} caracteres. Uma frase com quatro palavras sem relação é fácil de lembrar e difícil de adivinhar. Não use a senha do login.</p>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="mestra-repetir" className={rotulo}>
            Repita a senha-mestra
          </label>
          <CampoSenha id="mestra-repetir" value={repetida} onChange={setRepetida} autoComplete="new-password" className={campo} />
          {diferente ? <p className={ajudaTexto}>Ainda não são iguais.</p> : null}
        </div>
        {erro ? (
          <p role="alert" className={erroTexto}>
            {erro}
          </p>
        ) : null}
        <button type="submit" disabled={cofre.ocupado || !mestra || !repetida} className={botaoPrimario}>
          {cofre.ocupado ? 'Preparando… (pode levar alguns segundos)' : 'Continuar'}
        </button>
      </form>
    </section>
  )
}
