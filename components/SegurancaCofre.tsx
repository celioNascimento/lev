'use client'

import { useState } from 'react'
import { CampoSenha } from './CampoSenha'
import { ChaveRecuperacao } from './ChaveRecuperacao'
import { MedidorForca } from './MedidorForca'
import { ajudaTexto, botaoPrimario, botaoSecundario, campo, cartao, erroTexto, rotulo } from './cofre-estilos'
import { FamiliaCofre } from './FamiliaCofre'
import type { DadosFamilia } from '@/lib/cofre/familia'
import type { PerfilCofre } from '@/lib/cofre/formato'
import type { Cofre } from '@/hooks/useCofre'

type Props = {
  cofre: Pick<Cofre, 'trocarMestra' | 'novaChaveRecuperacao' | 'ativarFamilia' | 'liberarMembro' | 'ocupado'>
  travar: () => void
  familia: DadosFamilia | null
  perfil: PerfilCofre | null
}

function TrocarMestra({ cofre }: { cofre: Props['cofre'] }) {
  const [atual, setAtual] = useState('')
  const [nova, setNova] = useState('')
  const [repetida, setRepetida] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [feito, setFeito] = useState(false)
  return (
    <form
      className="mt-3 flex flex-col gap-3"
      onSubmit={async (ev) => {
        ev.preventDefault()
        setErro(null)
        setFeito(false)
        if (nova !== repetida) return setErro('As duas senhas-mestras novas não são iguais.')
        const r = await cofre.trocarMestra(atual, nova)
        if (r.ok) {
          setFeito(true)
          setAtual('')
          setNova('')
          setRepetida('')
        } else setErro(r.erro)
      }}
    >
      <label htmlFor="mestra-atual" className={rotulo}>
        Senha-mestra atual
      </label>
      <CampoSenha id="mestra-atual" value={atual} onChange={setAtual} className={campo} />
      <label htmlFor="mestra-trocar" className={rotulo}>
        Nova senha-mestra
      </label>
      <CampoSenha id="mestra-trocar" value={nova} onChange={setNova} autoComplete="new-password" className={campo} />
      <MedidorForca senha={nova} />
      <label htmlFor="mestra-trocar-repetir" className={rotulo}>
        Repita a nova senha-mestra
      </label>
      <CampoSenha id="mestra-trocar-repetir" value={repetida} onChange={setRepetida} autoComplete="new-password" className={campo} />
      {erro ? (
        <p role="alert" className={erroTexto}>
          {erro}
        </p>
      ) : null}
      {feito ? (
        <p role="status" className="text-sm font-medium text-lev-destaque">
          Senha-mestra trocada. Seus itens continuam iguais.
        </p>
      ) : null}
      <button type="submit" disabled={cofre.ocupado || !atual || !nova || !repetida} className={botaoPrimario}>
        {cofre.ocupado ? 'Trocando… (pode levar alguns segundos)' : 'Trocar a senha-mestra'}
      </button>
    </form>
  )
}

function NovaChave({ cofre }: { cofre: Props['cofre'] }) {
  const [mestra, setMestra] = useState('')
  const [chave, setChave] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  if (chave) {
    return (
      <div className="mt-3">
        <ChaveRecuperacao chave={chave} rotuloConfirmar="Anotei, concluir" aoConfirmar={async () => { setChave(null); return { ok: true } }} />
      </div>
    )
  }
  return (
    <form
      className="mt-3 flex flex-col gap-3"
      onSubmit={async (ev) => {
        ev.preventDefault()
        setErro(null)
        const r = await cofre.novaChaveRecuperacao(mestra)
        if (r.ok) {
          setChave(r.chave)
          setMestra('')
        } else setErro(r.erro)
      }}
    >
      <p className={ajudaTexto}>Gera uma chave nova. A chave antiga deixa de valer assim que a nova for criada.</p>
      <label htmlFor="mestra-nova-chave" className={rotulo}>
        Senha-mestra
      </label>
      <CampoSenha id="mestra-nova-chave" value={mestra} onChange={setMestra} className={campo} />
      {erro ? (
        <p role="alert" className={erroTexto}>
          {erro}
        </p>
      ) : null}
      <button type="submit" disabled={cofre.ocupado || !mestra} className={botaoPrimario}>
        {cofre.ocupado ? 'Gerando…' : 'Gerar nova chave de recuperação'}
      </button>
    </form>
  )
}

// Segurança do cofre: o cofre da Família (ativar e liberar), travar agora, trocar a senha-mestra e gerar uma chave de recuperação nova.
export function SegurancaCofre({ cofre, travar, familia, perfil }: Props) {
  return (
    <div className="flex flex-col gap-3">
      {familia && perfil ? <FamiliaCofre cofre={cofre} familia={familia} perfil={perfil} /> : null}
      <button type="button" onClick={travar} className={botaoSecundario}>
        Travar o cofre agora
      </button>
      <p className={ajudaTexto}>O cofre também trava sozinho depois de 5 minutos sem uso, e quando você sai desta tela.</p>
      <details className={cartao}>
        <summary className="min-h-11 cursor-pointer text-base font-medium text-zinc-900">Trocar a senha-mestra</summary>
        <TrocarMestra cofre={cofre} />
      </details>
      <details className={cartao}>
        <summary className="min-h-11 cursor-pointer text-base font-medium text-zinc-900">Nova chave de recuperação</summary>
        <NovaChave cofre={cofre} />
      </details>
    </div>
  )
}
