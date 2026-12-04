'use client'

import { ACOES_TAREFAS, useTarefas, type AcoesTarefas } from '@/hooks/useTarefas'
import { nomeDoMembro, type Membro } from '@/lib/quadro/agenda'
import type { PapelQuadro } from '@/lib/quadro/compras'
import { estadoDaTarefa, podeEditarTarefa, podeMudarPrivacidade, responsaveis, rotuloDoPrazo, separarTarefas, type Tarefa } from '@/lib/quadro/tarefas'

type Props = {
  tarefas: Tarefa[]
  membros: Membro[]
  eu: string
  papel: PapelQuadro
  hoje: string
  acoes?: AcoesTarefas
}

const campo = 'min-h-11 w-full rounded-xl border border-zinc-300 bg-lev-card px-3 text-base text-zinc-900 placeholder:text-zinc-500 focus:border-lev-destaque focus:outline-none'
const rotulo = 'text-sm text-zinc-600'

type Hook = ReturnType<typeof useTarefas>

// Tarefas da família (escola ou casa). Quem recebeu marca como feita; o adulto confere. Se repete toda semana,
// a da semana seguinte aparece sozinha quando a anterior é conferida. O tablet só vê.
export function QuadroTarefas({ tarefas, membros, eu, papel, hoje, acoes = ACOES_TAREFAS }: Props) {
  const a = useTarefas(acoes, hoje, eu)
  const { aFazer, aguardando, conferidas } = separarTarefas(tarefas, hoje)
  const podeMexer = papel !== 'quadro'
  const nome = (id: string) => nomeDoMembro(membros.find((m) => m.userId === id))

  return (
    <div className="flex flex-col gap-4">
      {podeMexer &&
        (a.aberto ? (
          <FormTarefa a={a} membros={membros} papel={papel} eu={eu} />
        ) : (
          <button type="button" onClick={a.novaTarefa} className="min-h-11 rounded-xl bg-lev-destaque px-4 text-base font-medium text-white">
            Nova tarefa
          </button>
        ))}

      {a.erro && !a.aberto && !a.editando && (
        <p role="alert" className="text-sm text-lev-vermelho">
          {a.erro}
        </p>
      )}

      {tarefas.length === 0 && (
        <p className="rounded-2xl bg-lev-card p-4 text-base text-zinc-600 ring-1 ring-zinc-200">
          {podeMexer ? 'Nenhuma tarefa por enquanto. Toque em "Nova tarefa" para começar.' : 'Nenhuma tarefa por enquanto.'}
        </p>
      )}

      {aFazer.length > 0 && (
        <section aria-label="Para fazer" className="flex flex-col gap-2">
          <h2 className="px-1 text-sm font-medium text-zinc-600">Para fazer</h2>
          {aFazer.map((t) => (
            a.editando === t.id ? <FormTarefa key={t.id} a={a} membros={membros} papel={papel} eu={eu} /> : <CartaoTarefa key={t.id} t={t} a={a} eu={eu} papel={papel} hoje={hoje} quem={nome(t.responsavelId)} />
          ))}
        </section>
      )}

      {aguardando.length > 0 && (
        <section aria-label="Esperando conferência" className="flex flex-col gap-2">
          <h2 className="px-1 text-sm font-medium text-zinc-600">Esperando conferência</h2>
          {aguardando.map((t) => (
            a.editando === t.id ? <FormTarefa key={t.id} a={a} membros={membros} papel={papel} eu={eu} /> : <CartaoTarefa key={t.id} t={t} a={a} eu={eu} papel={papel} hoje={hoje} quem={nome(t.responsavelId)} />
          ))}
        </section>
      )}

      {conferidas.length > 0 && (
        <section aria-label="Conferidas" className="flex flex-col gap-2">
          <h2 className="px-1 text-sm font-medium text-zinc-600">Conferidas</h2>
          {conferidas.map((t) => (
            a.editando === t.id ? <FormTarefa key={t.id} a={a} membros={membros} papel={papel} eu={eu} /> : <CartaoTarefa key={t.id} t={t} a={a} eu={eu} papel={papel} hoje={hoje} quem={nome(t.responsavelId)} />
          ))}
        </section>
      )}
    </div>
  )
}

function CartaoTarefa({ t, a, eu, papel, hoje, quem }: { t: Tarefa; a: Hook; eu: string; papel: PapelQuadro; hoje: string; quem: string }) {
  const estado = estadoDaTarefa(t, hoje)
  const minha = t.responsavelId === eu
  const podeApagar = papel === 'adulto' || (papel === 'filho' && t.criadoPor === eu)
  const corPrazo = estado === 'atrasada' ? 'text-lev-vermelho' : 'text-zinc-600'

  return (
    <article className="rounded-2xl bg-lev-card p-3.5 ring-1 ring-zinc-200">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className={`text-base font-medium ${estado === 'conferida' ? 'text-zinc-600 line-through' : 'text-zinc-900'}`}>{t.titulo}</h3>
          <p className="text-sm text-zinc-600">
            {t.materia ? `${t.materia} · ` : ''}
            {minha ? 'Você' : quem}
            {t.repeteSemanal ? ' · toda semana' : ''}
            {t.privada ? ' · privada' : ''}
          </p>
          {estado !== 'conferida' && estado !== 'feita' && <p className={`text-sm font-medium ${corPrazo}`}>{rotuloDoPrazo(t.prazo, hoje)}</p>}
          {estado === 'feita' && <p className="text-sm font-medium text-lev-destaque">Feita, esperando conferência</p>}
          {estado === 'conferida' && <p className="text-sm font-medium text-lev-verde">Conferida</p>}
        </div>
        {podeApagar && estado !== 'conferida' && <BotaoApagar titulo={t.titulo} repete={t.repeteSemanal} ocupado={a.ocupado} apagar={() => a.apagar(t.id)} />}
      </div>

      {estado !== 'conferida' && papel !== 'quadro' && (
        <div className="mt-3 flex flex-col gap-2">
          {(estado === 'a_fazer' || estado === 'atrasada') && minha && (
            <button type="button" disabled={a.ocupado} onClick={() => void a.marcar(t.id, true)} className="min-h-11 w-full rounded-xl bg-lev-verde px-4 text-base font-medium text-white disabled:opacity-50">
              Já fiz
            </button>
          )}
          {estado === 'feita' && papel === 'adulto' && (
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={a.ocupado} onClick={() => void a.marcar(t.id, false)} className="min-h-11 rounded-xl border border-zinc-300 px-4 text-base font-medium text-zinc-800 disabled:opacity-50">
                Devolver
              </button>
              <button type="button" disabled={a.ocupado} onClick={() => void a.conferir(t.id)} className="min-h-11 rounded-xl bg-lev-verde px-4 text-base font-medium text-white disabled:opacity-50">
                Conferir
              </button>
            </div>
          )}
          {estado === 'feita' && papel !== 'adulto' && minha && (
            <button type="button" disabled={a.ocupado} onClick={() => void a.marcar(t.id, false)} className="min-h-11 w-full rounded-xl border border-zinc-300 px-4 text-base font-medium text-zinc-800 disabled:opacity-50">
              Desfazer
            </button>
          )}
        </div>
      )}

      {(podeEditarTarefa(t, papel, eu) || podeMudarPrivacidade(t, papel, eu)) && (
        <div className="mt-1 flex flex-wrap gap-x-2">
          {podeEditarTarefa(t, papel, eu) && (
            <button type="button" disabled={a.ocupado} onClick={() => a.editar(t)} className="min-h-11 px-2 text-sm font-medium text-lev-destaque disabled:opacity-50">
              Editar
            </button>
          )}
          {podeMudarPrivacidade(t, papel, eu) && (
            <button type="button" disabled={a.ocupado} onClick={() => void a.privacidade(t.id, !t.privada)} className="min-h-11 px-2 text-sm font-medium text-lev-destaque disabled:opacity-50">
              {t.privada ? 'Mostrar para a família' : 'Esconder do irmão'}
            </button>
          )}
        </div>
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
        if (window.confirm(repete ? `Apagar "${titulo}"? A tarefa não vai se repetir na semana seguinte.` : `Apagar "${titulo}"?`)) apagar()
      }}
      className="min-h-11 shrink-0 px-2 text-sm font-medium text-lev-vermelho disabled:opacity-50"
    >
      Apagar
    </button>
  )
}

function FormTarefa({ a, membros, papel, eu }: { a: Hook; membros: Membro[]; papel: PapelQuadro; eu: string }) {
  const opcoes = responsaveis(membros, papel, eu)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void a.salvar()
      }}
      className="flex flex-col gap-3 rounded-2xl bg-lev-card p-3.5 ring-1 ring-zinc-200"
    >
      <div>
        <label className={rotulo} htmlFor="tf-titulo">O que precisa ser feito?</label>
        <input id="tf-titulo" value={a.titulo} onChange={(e) => a.setTitulo(e.target.value)} placeholder="Ex.: Dever de casa" maxLength={80} autoComplete="off" className={campo} />
      </div>
      <div>
        <label className={rotulo} htmlFor="tf-materia">Matéria (opcional)</label>
        <input id="tf-materia" value={a.materia} onChange={(e) => a.setMateria(e.target.value)} placeholder="Ex.: Matemática" maxLength={40} autoComplete="off" className={campo} />
      </div>
      {papel === 'adulto' && (
        <div>
          <label className={rotulo} htmlFor="tf-quem">Para quem</label>
          <select id="tf-quem" value={a.responsavelId} onChange={(e) => a.setResponsavelId(e.target.value)} className={campo}>
            {opcoes.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.userId === eu ? 'Eu' : nomeDoMembro(m)}
              </option>
            ))}
          </select>
        </div>
      )}
      <div>
        <label className={rotulo} htmlFor="tf-prazo">Prazo</label>
        <input id="tf-prazo" type="date" value={a.prazo} onChange={(e) => a.setPrazo(e.target.value)} className={campo} />
      </div>
      <label className="flex min-h-11 items-center gap-3 text-base text-zinc-900">
        <input type="checkbox" checked={a.repeteSemanal} onChange={(e) => a.setRepeteSemanal(e.target.checked)} className="h-5 w-5 accent-lev-destaque" />
        Repete toda semana
      </label>
      <label className="flex min-h-11 items-center gap-3 text-base text-zinc-900">
        <input type="checkbox" checked={a.privada} onChange={(e) => a.setPrivada(e.target.checked)} className="h-5 w-5 accent-lev-destaque" />
        Só quem recebeu e os adultos veem
      </label>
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
          {a.ocupado ? 'Salvando…' : a.editando ? 'Salvar' : 'Criar tarefa'}
        </button>
      </div>
    </form>
  )
}
