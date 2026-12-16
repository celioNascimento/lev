'use client'

import { ACOES_ALTERACAO, usePedirAlteracao, type AcoesAlteracao } from '@/hooks/usePedirAlteracao'
import { TIPOS_DE_ALTERACAO } from '@/lib/quadro/pedidos'

type Props = { compromissoId: string; titulo: string; dia: string; horaInicio: string | null; local: string | null; acoes?: AcoesAlteracao }

const campo = 'min-h-11 w-full rounded-xl border border-zinc-300 bg-lev-card px-3 text-base text-zinc-900 placeholder:text-zinc-500 focus:border-lev-destaque focus:outline-none'
const rotulo = 'text-sm text-zinc-600'

// O filho liberado não mexe no compromisso: ele pede, e os pais decidem (e mudam na Agenda, se concordarem).
export function PedirAlteracao({ compromissoId, titulo, dia, horaInicio, local, acoes = ACOES_ALTERACAO }: Props) {
  const p = usePedirAlteracao(acoes, { compromissoId, dia, horaInicio, local })
  const id = (n: string) => `alt-${compromissoId}-${dia}-${n}`

  if (!p.aberto) {
    return (
      <div className="mt-2 flex flex-col gap-1">
        <button type="button" onClick={p.abrir} className="min-h-11 w-fit rounded-xl border border-lev-destaque px-4 text-sm font-medium text-lev-destaque">
          Pedir alteração
        </button>
        {p.enviado && <p role="status" className="text-sm text-lev-verde">Pedido enviado. Seus pais vão ver e responder.</p>}
      </div>
    )
  }

  return (
    <form
      aria-label={`Pedir alteração de ${titulo}`}
      onSubmit={(e) => {
        e.preventDefault()
        void p.enviar()
      }}
      className="mt-2 flex flex-col gap-3 rounded-xl bg-lev-fundo p-3"
    >
      <fieldset className="flex flex-col gap-1">
        <legend className={rotulo}>O que você quer?</legend>
        {TIPOS_DE_ALTERACAO.map((t) => (
          <label key={t.id} className="flex min-h-11 items-center gap-3 text-base text-zinc-900">
            <input type="radio" name={id('tipo')} checked={p.tipo === t.id} onChange={() => p.setTipo(t.id)} className="size-5" />
            {t.rotulo}
          </label>
        ))}
      </fieldset>

      {p.tipo === 'mudar' && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={rotulo} htmlFor={id('dia')}>Novo dia</label>
              <input id={id('dia')} type="date" value={p.dia} onChange={(e) => p.setDia(e.target.value)} className={campo} />
            </div>
            <div>
              <label className={rotulo} htmlFor={id('hora')}>Hora (opcional)</label>
              <input id={id('hora')} type="time" value={p.horaInicio} onChange={(e) => p.setHoraInicio(e.target.value)} className={campo} />
            </div>
          </div>
          <div>
            <label className={rotulo} htmlFor={id('local')}>Onde (opcional)</label>
            <input id={id('local')} value={p.local} onChange={(e) => p.setLocal(e.target.value)} maxLength={80} autoComplete="off" className={campo} />
          </div>
        </>
      )}

      <div>
        <label className={rotulo} htmlFor={id('recado')}>Recado para os seus pais (opcional)</label>
        <input id={id('recado')} value={p.recado} onChange={(e) => p.setRecado(e.target.value)} maxLength={140} autoComplete="off" className={campo} />
      </div>
      <p className="text-sm text-zinc-600">É só um pedido: o compromisso só muda se os seus pais concordarem e mudarem na Agenda.</p>
      {p.erro && <p role="alert" className="text-sm text-lev-vermelho">{p.erro}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={p.fechar} className="min-h-11 rounded-xl border border-zinc-300 px-4 text-base font-medium text-zinc-800">Cancelar</button>
        <button type="submit" disabled={p.ocupado} className="min-h-11 rounded-xl bg-lev-destaque px-4 text-base font-medium text-white disabled:opacity-50">
          {p.ocupado ? 'Enviando…' : 'Enviar pedido'}
        </button>
      </div>
    </form>
  )
}
