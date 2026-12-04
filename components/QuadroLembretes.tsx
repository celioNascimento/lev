'use client'

import { ACOES_LEMBRETES, useLembretes, type AcoesLembretes } from '@/hooks/useLembretes'
import { nomeDoMembro, REPETICOES, type Membro } from '@/lib/quadro/agenda'
import type { PapelQuadro } from '@/lib/quadro/compras'
import { estadoDoLembrete, podeApagarLembrete, podeEditarLembrete, podeMarcarLembrete, podeSerDaFamilia, rotuloDoDia, separarLembretes, type Lembrete } from '@/lib/quadro/lembretes'

type Props = {
  lembretes: Lembrete[]
  membros: Membro[]
  eu: string
  papel: PapelQuadro
  hoje: string
  acoes?: AcoesLembretes
}

const campo = 'min-h-11 w-full rounded-xl border border-zinc-300 bg-lev-card px-3 text-base text-zinc-900 placeholder:text-zinc-500 focus:border-lev-destaque focus:outline-none'
const rotulo = 'text-sm text-zinc-600'

type Hook = ReturnType<typeof useLembretes>

// Lembretes da família: com dia, hora e repetição. "Da família" todos veem (o tablet também); o pessoal só quem recebeu e quem criou.
// Quem recebeu marca "Feito"; se o lembrete repete, ele já passa para a vez seguinte. O tablet só vê.
export function QuadroLembretes({ lembretes, membros, eu, papel, hoje, acoes = ACOES_LEMBRETES }: Props) {
  const a = useLembretes(acoes, hoje, eu)
  const { aFazer, feitos } = separarLembretes(lembretes, hoje)
  const podeMexer = papel !== 'quadro'
  const nome = (id: string) => nomeDoMembro(membros.find((m) => m.userId === id))
  const cartao = (l: Lembrete) =>
    a.editando === l.id ? <FormLembrete key={l.id} a={a} membros={membros} papel={papel} eu={eu} /> : <CartaoLembrete key={l.id} l={l} a={a} eu={eu} papel={papel} hoje={hoje} quem={nome(l.responsavelId)} />

  return (
    <div className="flex flex-col gap-4">
      {podeMexer &&
        (a.aberto ? (
          <FormLembrete a={a} membros={membros} papel={papel} eu={eu} />
        ) : (
          <button type="button" onClick={a.novoLembrete} className="min-h-11 rounded-xl bg-lev-destaque px-4 text-base font-medium text-white">
            Novo lembrete
          </button>
        ))}

      {a.erro && !a.aberto && !a.editando && (
        <p role="alert" className="text-sm text-lev-vermelho">
          {a.erro}
        </p>
      )}

      {lembretes.length === 0 && (
        <p className="rounded-2xl bg-lev-card p-4 text-base text-zinc-600 ring-1 ring-zinc-200">
          {podeMexer ? 'Nenhum lembrete por enquanto. Toque em "Novo lembrete" para começar.' : 'Nenhum lembrete por enquanto.'}
        </p>
      )}

      {aFazer.length > 0 && (
        <section aria-label="Para lembrar" className="flex flex-col gap-2">
          <h2 className="px-1 text-sm font-medium text-zinc-600">Para lembrar</h2>
          {aFazer.map(cartao)}
        </section>
      )}

      {feitos.length > 0 && (
        <section aria-label="Feitos" className="flex flex-col gap-2">
          <h2 className="px-1 text-sm font-medium text-zinc-600">Feitos</h2>
          {feitos.map(cartao)}
        </section>
      )}
    </div>
  )
}

function CartaoLembrete({ l, a, eu, papel, hoje, quem }: { l: Lembrete; a: Hook; eu: string; papel: PapelQuadro; hoje: string; quem: string }) {
  const estado = estadoDoLembrete(l, hoje)
  const minha = l.responsavelId === eu
  const repeticao = REPETICOES.find((r) => r.id === l.repete)?.rotulo
  const quando = `${rotuloDoDia(l.dia, hoje)}${l.hora ? `, ${l.hora}` : ''}`

  return (
    <article className="rounded-2xl bg-lev-card p-3.5 ring-1 ring-zinc-200">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className={`text-base font-medium ${estado === 'feito' ? 'text-zinc-600 line-through' : 'text-zinc-900'}`}>{l.titulo}</h3>
          <p className="text-sm text-zinc-600">
            {minha ? 'Você' : quem}
            {l.repete !== 'nao' && repeticao ? ` · ${repeticao.toLowerCase()}` : ''}
            {l.daFamilia ? ' · da família' : ' · pessoal'}
          </p>
          {estado === 'feito' ? <p className="text-sm font-medium text-lev-verde">Feito</p> : <p className={`text-sm font-medium ${estado === 'atrasado' ? 'text-lev-vermelho' : 'text-zinc-600'}`}>{quando}</p>}
        </div>
        {podeApagarLembrete(l, papel, eu) && <BotaoApagar titulo={l.titulo} repete={l.repete !== 'nao'} ocupado={a.ocupado} apagar={() => a.apagar(l.id)} />}
      </div>

      {podeMarcarLembrete(l, papel, eu) && estado !== 'feito' && (
        <button type="button" disabled={a.ocupado} onClick={() => void a.marcar(l.id)} className="mt-3 min-h-11 w-full rounded-xl bg-lev-verde px-4 text-base font-medium text-white disabled:opacity-50">
          Feito
        </button>
      )}
      {podeMarcarLembrete(l, papel, eu) && estado === 'feito' && (
        <button type="button" disabled={a.ocupado} onClick={() => void a.desfazer(l.id)} className="mt-3 min-h-11 w-full rounded-xl border border-zinc-300 px-4 text-base font-medium text-zinc-800 disabled:opacity-50">
          Desfazer
        </button>
      )}

      {podeEditarLembrete(l, papel, eu) && (
        <button type="button" disabled={a.ocupado} onClick={() => a.editar(l)} className="mt-1 min-h-11 px-2 text-sm font-medium text-lev-destaque disabled:opacity-50">
          Editar
        </button>
      )}
    </article>
  )
}

function BotaoApagar({ titulo, repete, ocupado, apagar }: { titulo: string; repete: boolean; ocupado: boolean; apagar: () => void }) {
  return (
    <button
      type="button"
      disabled={ocupado}
      onClick={() => {
        if (window.confirm(repete ? `Apagar "${titulo}" e todas as vezes em que se repete?` : `Apagar "${titulo}"?`)) apagar()
      }}
      className="min-h-11 shrink-0 px-2 text-sm font-medium text-lev-vermelho disabled:opacity-50"
    >
      Apagar
    </button>
  )
}

function FormLembrete({ a, membros, papel, eu }: { a: Hook; membros: Membro[]; papel: PapelQuadro; eu: string }) {
  const opcoes = membros.filter((m) => m.papel !== 'quadro')
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void a.salvar()
      }}
      className="flex flex-col gap-3 rounded-2xl bg-lev-card p-3.5 ring-1 ring-zinc-200"
    >
      <div>
        <label className={rotulo} htmlFor="lb-titulo">Do que você quer ser lembrado?</label>
        <input id="lb-titulo" value={a.titulo} onChange={(e) => a.setTitulo(e.target.value)} placeholder="Ex.: Levar o uniforme" maxLength={80} autoComplete="off" className={campo} />
      </div>
      {papel === 'adulto' && (
        <div>
          <label className={rotulo} htmlFor="lb-quem">Para quem</label>
          <select id="lb-quem" value={a.responsavelId} onChange={(e) => a.setResponsavelId(e.target.value)} className={campo}>
            {opcoes.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.userId === eu ? 'Eu' : nomeDoMembro(m)}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={rotulo} htmlFor="lb-dia">Dia</label>
          <input id="lb-dia" type="date" value={a.dia} onChange={(e) => a.setDia(e.target.value)} className={campo} />
        </div>
        <div>
          <label className={rotulo} htmlFor="lb-hora">Hora (opcional)</label>
          <input id="lb-hora" type="time" value={a.hora} onChange={(e) => a.setHora(e.target.value)} className={campo} />
        </div>
      </div>
      <div>
        <label className={rotulo} htmlFor="lb-repete">Repete</label>
        <select id="lb-repete" value={a.repete} onChange={(e) => a.setRepete(e.target.value as typeof a.repete)} className={campo}>
          {REPETICOES.map((r) => (
            <option key={r.id} value={r.id}>
              {r.rotulo}
            </option>
          ))}
        </select>
      </div>
      {podeSerDaFamilia(papel) && (
        <label className="flex min-h-11 items-center gap-3 text-base text-zinc-900">
          <input type="checkbox" checked={a.daFamilia} onChange={(e) => a.setDaFamilia(e.target.checked)} className="h-5 w-5 accent-lev-destaque" />
          Da família (todos veem, inclusive o tablet)
        </label>
      )}
      {a.erro && (
        <p role="alert" className="text-sm text-lev-vermelho">
          {a.erro}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={a.fechar} className="min-h-11 rounded-xl border border-zinc-300 px-4 text-base font-medium text-zinc-800">
          Cancelar
        </button>
        <button type="submit" disabled={a.ocupado || !a.titulo.trim()} className="min-h-11 rounded-xl bg-lev-destaque px-4 text-base font-medium text-white disabled:opacity-50">
          {a.ocupado ? 'Salvando…' : a.editando ? 'Salvar' : 'Criar lembrete'}
        </button>
      </div>
    </form>
  )
}
