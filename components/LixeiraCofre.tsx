'use client'

import { useState } from 'react'
import { ajudaTexto, botaoPerigo, botaoSecundario, cartao, erroTexto } from './cofre-estilos'
import type { ItemAberto } from '@/lib/cofre/tipos'
import type { Cofre } from '@/hooks/useCofre'

type Props = { itens: ItemAberto[]; cofre: Pick<Cofre, 'restaurar' | 'excluirParaSempre' | 'esvaziarLixeira' | 'ocupado'> }

const dia = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' })

// A lixeira: restaurar, excluir de vez (com confirmação) e esvaziar. Excluir de vez não tem volta.
export function LixeiraCofre({ itens, cofre }: Props) {
  const [confirmar, setConfirmar] = useState<string | 'todos' | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  async function rodar(f: () => ReturnType<Cofre['restaurar']>) {
    setErro(null)
    const r = await f()
    if (!r.ok) setErro(r.erro)
    setConfirmar(null)
  }

  if (itens.length === 0) return <p className={cartao}>A lixeira está vazia.</p>
  return (
    <section className="flex flex-col gap-3">
      <p className={ajudaTexto}>Itens apagados ficam aqui até você excluir de vez.</p>
      <ul className="flex flex-col gap-2">
        {itens.map((i) => (
          <li key={i.id} className="rounded-2xl bg-lev-card p-4 shadow-sm ring-1 ring-zinc-200">
            <p className="text-base font-medium text-zinc-900">{i.conteudo.titulo}</p>
            <p className={ajudaTexto}>Apagado em {i.apagadoEm ? dia(i.apagadoEm) : '—'}</p>
            {confirmar === i.id ? (
              <div className="mt-3 flex flex-col gap-2">
                <p className="text-base text-zinc-900">Excluir de vez? Não dá para desfazer.</p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setConfirmar(null)} className={`${botaoSecundario} flex-1`}>
                    Não
                  </button>
                  <button type="button" disabled={cofre.ocupado} onClick={() => void rodar(() => cofre.excluirParaSempre(i.id))} className={`${botaoPerigo} flex-1`}>
                    Excluir
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3 flex gap-2">
                <button type="button" disabled={cofre.ocupado} onClick={() => void rodar(() => cofre.restaurar(i.id))} className={`${botaoSecundario} flex-1`}>
                  Restaurar
                </button>
                <button type="button" onClick={() => setConfirmar(i.id)} className={`${botaoPerigo} flex-1`}>
                  Excluir de vez
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {erro ? (
        <p role="alert" className={erroTexto}>
          {erro}
        </p>
      ) : null}
      {confirmar === 'todos' ? (
        <div className="flex flex-col gap-2 rounded-2xl bg-zinc-100 p-3">
          <p className="text-base text-zinc-900">Excluir todos os {itens.length} itens da lixeira? Não dá para desfazer.</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setConfirmar(null)} className={`${botaoSecundario} flex-1`}>
              Não
            </button>
            <button type="button" disabled={cofre.ocupado} onClick={() => void rodar(() => cofre.esvaziarLixeira())} className={`${botaoPerigo} flex-1`}>
              Esvaziar
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirmar('todos')} className={botaoPerigo}>
          Esvaziar a lixeira
        </button>
      )}
    </section>
  )
}
