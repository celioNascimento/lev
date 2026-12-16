'use client'

import { ACOES_PEDIDOS, usePedidos, type AcoesPedidos } from '@/hooks/usePedidos'
import { formatarDia } from '@/lib/financas/formatar'
import { nomeDoMembro, type Membro } from '@/lib/quadro/agenda'
import type { PapelQuadro } from '@/lib/quadro/compras'
import { abertoOuConversa, DECISOES, ROTULO_SITUACAO, tituloDoPedido, type Pedido, type RespostaDeAdulto } from '@/lib/quadro/pedidos'

type Props = {
  pedidos: Pedido[]
  // Só os adultos recebem estes dois (o banco não entrega ao filho).
  vistos: { pedidoId: string; userId: string }[]
  respostas: (RespostaDeAdulto & { pedidoId: string })[]
  membros: Membro[]
  eu: string
  papel: PapelQuadro
  hoje: string
  acoes?: AcoesPedidos
}

const campo = 'min-h-11 w-full rounded-xl border border-zinc-300 bg-lev-card px-3 text-base text-zinc-900 placeholder:text-zinc-500 focus:border-lev-destaque focus:outline-none'
const rotulo = 'text-sm text-zinc-600'

const quando = (p: Pedido) => `${formatarDia(p.dia)}${p.horaInicio ? `, ${p.horaInicio}` : ''}${p.local ? ` · ${p.local}` : ''}`

// Pedidos de permissão. O filho pede e acompanha; os adultos abrem o pedido (conta como "visto") e respondem.
// A resposta só chega ao filho depois que todos os adultos viram (regra conferida no servidor).
export function QuadroPedidos({ pedidos, vistos, respostas, membros, eu, papel, hoje, acoes = ACOES_PEDIDOS }: Props) {
  const a = usePedidos(acoes, hoje)

  if (papel === 'quadro') {
    return <p className="rounded-2xl bg-lev-card p-4 text-base text-zinc-600 ring-1 ring-zinc-200">Os pedidos de permissão aparecem só no celular de cada pessoa da família.</p>
  }

  const pendentes = pedidos.filter((p) => abertoOuConversa(p.situacao))
  const respondidos = pedidos.filter((p) => !abertoOuConversa(p.situacao))
  const adultos = membros.filter((m) => m.papel === 'adulto')

  return (
    <div className="flex flex-col gap-4">
      {papel === 'filho' &&
        (a.aberto ? <FormPedido a={a} fechar={() => { a.setErro(null); a.setAberto(false) }} /> : (
          <button type="button" onClick={() => a.setAberto(true)} className="min-h-11 rounded-xl bg-lev-destaque px-4 text-base font-medium text-white">
            Pedir permissão
          </button>
        ))}

      {a.erro && !a.aberto && (
        <p role="alert" className="text-sm text-lev-vermelho">
          {a.erro}
        </p>
      )}

      {pedidos.length === 0 && (
        <p className="rounded-2xl bg-lev-card p-4 text-base text-zinc-600 ring-1 ring-zinc-200">
          {papel === 'filho' ? 'Você ainda não pediu nada. Quer ir a algum lugar? Toque em "Pedir permissão".' : 'Nenhum pedido por enquanto.'}
        </p>
      )}

      {pendentes.length > 0 && (
        <section aria-label="Esperando resposta" className="flex flex-col gap-2">
          <h2 className="px-1 text-sm font-medium text-zinc-600">{papel === 'adulto' ? 'Esperando resposta' : 'Seus pedidos'}</h2>
          {pendentes.map((p) =>
            papel === 'adulto' ? (
              <PedidoDoAdulto key={p.id} p={p} a={a} eu={eu} membros={membros} adultos={adultos} vistos={vistos.filter((v) => v.pedidoId === p.id)} respostas={respostas.filter((r) => r.pedidoId === p.id)} />
            ) : (
              <PedidoDoFilho key={p.id} p={p} />
            ),
          )}
        </section>
      )}

      {respondidos.length > 0 && (
        <section aria-label="Já respondidos" className="flex flex-col gap-2">
          <h2 className="px-1 text-sm font-medium text-zinc-600">Já respondidos</h2>
          {respondidos.map((p) => (
            <PedidoDoFilho key={p.id} p={p} nome={papel === 'adulto' ? nomeDoMembro(membros.find((m) => m.userId === p.filhoId)) : undefined} />
          ))}
        </section>
      )}
    </div>
  )
}

type Hook = ReturnType<typeof usePedidos>

// O que o filho enxerga (e o adulto, na lista de respondidos): o pedido e como ele está.
function PedidoDoFilho({ p, nome }: { p: Pedido; nome?: string }) {
  const cor = p.situacao === 'aprovado' ? 'text-lev-verde' : p.situacao === 'negado' ? 'text-lev-vermelho' : 'text-zinc-700'
  return (
    <article className="rounded-2xl bg-lev-card p-3.5 ring-1 ring-zinc-200">
      <h3 className="text-base font-medium text-zinc-900">{tituloDoPedido(p)}</h3>
      <p className="text-sm text-zinc-600">
        {nome ? `${nome} · ` : ''}
        {quando(p)}
      </p>
      <p className={`mt-1 text-base font-medium ${cor}`}>{ROTULO_SITUACAO[p.situacao]}</p>
      {p.recadoResposta && <p className="text-sm text-zinc-700">&ldquo;{p.recadoResposta}&rdquo;</p>}
      {p.situacao === 'aprovado' && p.compromissoId && <p className="text-sm text-zinc-600">Já está na Agenda.</p>}
      {p.situacao === 'aprovado' && p.tipo && p.tipo !== 'novo' && <p className="text-sm text-zinc-600">Seus pais vão ajustar a Agenda.</p>}
    </article>
  )
}

function PedidoDoAdulto({ p, a, eu, membros, adultos, vistos, respostas }: { p: Pedido; a: Hook; eu: string; membros: Membro[]; adultos: Membro[]; vistos: { userId: string }[]; respostas: RespostaDeAdulto[] }) {
  const filho = nomeDoMembro(membros.find((m) => m.userId === p.filhoId))
  const euVi = vistos.some((v) => v.userId === eu)
  const minha = respostas.find((r) => r.userId === eu)
  const recado = a.recados[p.id] ?? minha?.recado ?? ''

  return (
    <article className="rounded-2xl bg-lev-card p-3.5 ring-1 ring-zinc-200">
      <h3 className="text-base font-medium text-zinc-900">{tituloDoPedido(p)}</h3>
      <p className="text-sm text-zinc-600">{filho} pediu{p.tipo === 'mudar' ? ' para mudar' : p.tipo === 'cancelar' ? ' para cancelar' : ''}</p>

      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-700" aria-label="Quem já viu">
        {adultos.map((m) => (
          <li key={m.userId}>
            {nomeDoMembro(m)}: {vistos.some((v) => v.userId === m.userId) ? 'já viu' : 'ainda não viu'}
          </li>
        ))}
      </ul>
      {p.situacao === 'conversar' && <p className="mt-2 text-sm font-medium text-lev-destaque">Vocês responderam diferente. Conversem e, se mudarem de ideia, é só responder de novo.</p>}

      {!euVi ? (
        <button type="button" disabled={a.ocupado} onClick={() => void a.ver(p.id)} className="mt-3 min-h-11 w-full rounded-xl border border-lev-destaque px-4 text-base font-medium text-lev-destaque disabled:opacity-50">
          Abrir pedido
        </button>
      ) : (
        <div className="mt-3 flex flex-col gap-2">
          <p className="text-base text-zinc-900">{p.tipo === 'cancelar' ? `Compromisso de ${formatarDia(p.dia)}` : p.tipo === 'mudar' ? `Novo: ${quando(p)}` : quando(p)}</p>
          {p.tipo && p.tipo !== 'novo' && <p className="text-sm text-zinc-600">Responder &ldquo;Pode&rdquo; não muda a Agenda sozinho: depois edite ou apague o compromisso lá.</p>}
          {p.recado && <p className="text-sm text-zinc-700">&ldquo;{p.recado}&rdquo;</p>}
          <label className={rotulo} htmlFor={`rec-${p.id}`}>Recado para {filho} (opcional)</label>
          <input id={`rec-${p.id}`} value={recado} onChange={(e) => a.mudarRecado(p.id, e.target.value)} maxLength={140} autoComplete="off" className={campo} />
          <div role="group" aria-label={`Sua resposta ao pedido de ${filho}`} className="grid grid-cols-2 gap-2">
            {DECISOES.map((d) => {
              const ativa = minha?.decisao === d.id
              const cor = d.id === 'pode' ? 'bg-lev-verde text-white' : 'bg-lev-vermelho text-white'
              return (
                <button key={d.id} type="button" aria-pressed={ativa} disabled={a.ocupado} onClick={() => void a.responder(p.id, d.id, recado)} className={`min-h-11 rounded-xl border text-base font-medium disabled:opacity-60 ${ativa ? `${cor} border-transparent` : 'border-zinc-300 text-zinc-800'}`}>
                  {d.rotulo}
                </button>
              )
            })}
          </div>
          {minha && p.situacao === 'aberto' && <p className="text-sm text-zinc-600">Sua resposta está guardada. {filho} só recebe quando todos os adultos virem.</p>}
        </div>
      )}
    </article>
  )
}

function FormPedido({ a, fechar }: { a: Hook; fechar: () => void }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void a.criar()
      }}
      className="flex flex-col gap-3 rounded-2xl bg-lev-card p-3.5 ring-1 ring-zinc-200"
    >
      <div>
        <label className={rotulo} htmlFor="pd-titulo">O que você quer fazer?</label>
        <input id="pd-titulo" value={a.titulo} onChange={(e) => a.setTitulo(e.target.value)} placeholder="Ex.: Aniversário do João" maxLength={80} autoComplete="off" className={campo} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={rotulo} htmlFor="pd-dia">Dia</label>
          <input id="pd-dia" type="date" value={a.dia} onChange={(e) => a.setDia(e.target.value)} className={campo} />
        </div>
        <div>
          <label className={rotulo} htmlFor="pd-hora">Hora (opcional)</label>
          <input id="pd-hora" type="time" value={a.horaInicio} onChange={(e) => a.setHoraInicio(e.target.value)} className={campo} />
        </div>
      </div>
      <div>
        <label className={rotulo} htmlFor="pd-local">Onde (opcional)</label>
        <input id="pd-local" value={a.local} onChange={(e) => a.setLocal(e.target.value)} maxLength={80} autoComplete="off" className={campo} />
      </div>
      <div>
        <label className={rotulo} htmlFor="pd-recado">Recado para os seus pais (opcional)</label>
        <input id="pd-recado" value={a.recado} onChange={(e) => a.setRecado(e.target.value)} maxLength={140} autoComplete="off" className={campo} />
      </div>
      {a.erro && (
        <p role="alert" className="text-sm text-lev-vermelho">
          {a.erro}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={fechar} className="min-h-11 rounded-xl border border-zinc-300 px-4 text-base font-medium text-zinc-800">
          Cancelar
        </button>
        <button type="submit" disabled={a.ocupado || !a.titulo.trim()} className="min-h-11 rounded-xl bg-lev-destaque px-4 text-base font-medium text-white disabled:opacity-50">
          {a.ocupado ? 'Enviando…' : 'Enviar pedido'}
        </button>
      </div>
    </form>
  )
}
