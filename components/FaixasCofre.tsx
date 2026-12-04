'use client'

import { useState } from 'react'
import { botaoSecundario, erroTexto } from './cofre-estilos'
import { aguardandoLiberacao, nomeDoMembro, textoAvisoSaida, type DadosFamilia } from '@/lib/cofre/familia'
import type { Cofre } from '@/hooks/useCofre'

type Props = { familia: DadosFamilia; cofre: Pick<Cofre, 'dispensarAviso' | 'ocupado'>; verSeguranca: () => void }

// Avisos do cofre da Família, no alto da lista: alguém que tinha a chave saiu (trocar as senhas importantes) e quem espera liberação.
export function FaixasCofre({ familia, cofre, verSeguranca }: Props) {
  const [erro, setErro] = useState<string | null>(null)
  const liberado = familia.chave !== null
  const esperando = liberado ? aguardandoLiberacao(familia.membros) : []
  if (!liberado || (familia.avisos.length === 0 && esperando.length === 0)) return null

  return (
    <div className="flex flex-col gap-2">
      {familia.avisos.map((a) => (
        <div key={a.id} role="alert" className="flex flex-col gap-2 rounded-2xl bg-lev-card p-4 text-base text-zinc-900 ring-1 ring-lev-vermelho">
          <p>{textoAvisoSaida(a)}</p>
          <button
            type="button"
            disabled={cofre.ocupado}
            onClick={async () => {
              setErro(null)
              const r = await cofre.dispensarAviso(a.id)
              if (!r.ok) setErro(r.erro)
            }}
            className={botaoSecundario}
          >
            Entendi, dispensar
          </button>
        </div>
      ))}
      {esperando.length > 0 && (
        <div role="status" className="flex flex-col gap-2 rounded-2xl bg-lev-card p-4 text-base text-zinc-900 ring-1 ring-zinc-300">
          <p>{esperando.length === 1 ? `${nomeDoMembro(esperando[0])} aguarda liberação no cofre da Família.` : `${esperando.length} pessoas aguardam liberação no cofre da Família.`}</p>
          <button type="button" onClick={verSeguranca} className={botaoSecundario}>
            Ver em Segurança
          </button>
        </div>
      )}
      {erro ? (
        <p role="alert" className={erroTexto}>
          {erro}
        </p>
      ) : null}
    </div>
  )
}
