'use client'

import { CustoDoCompromisso } from '@/components/CustoDoCompromisso'
import { PedirAlteracao } from '@/components/PedirAlteracao'
import { ACOES_AGENDA, useAgenda, type AcoesAgenda } from '@/hooks/useAgenda'
import { useAgoraDoQuadro } from '@/hooks/useAgoraDoQuadro'
import type { AcoesAlteracao } from '@/hooks/usePedirAlteracao'
import { formatarDia } from '@/lib/financas/formatar'
import {
  convidaveis, nomeDoMembro, podeCriarCompromisso, podeEditarCompromisso, REPETICOES, resumirRespostas, RESPOSTAS, rotuloDaHora, semOsQueJaPassaram, somarDias,
  type Convite, type DiaDaAgenda, type Membro, type Ocorrencia,
} from '@/lib/quadro/agenda'
import type { PapelQuadro } from '@/lib/quadro/compras'
import { chaveDoImpacto, podeVerCusto, type Custo, type ImpactoDoCusto } from '@/lib/quadro/custo'
import { opcoesParaQuem, rotuloDosFilhos, temFilhos } from '@/lib/quadro/filhos-compromisso'

// `custos`, `impactos` e `categorias` só chegam para adulto (o custo é dinheiro da casa); sem eles o cartão não mostra nada de custo.
type Props = {
  dias: DiaDaAgenda[]; convites: Convite[]; membros: Membro[]; eu: string; papel: PapelQuadro; hoje: string; acoes?: AcoesAgenda; acoesAlteracao?: AcoesAlteracao
  // Hora de agora ("HH:MM", São Paulo) quando o servidor desenhou a tela. Com ela, a agenda tira sozinha o que já terminou; sem ela, mostra tudo do dia.
  agora?: string
  custos?: Custo[]; impactos?: Record<string, ImpactoDoCusto>; categorias?: string[]
  // Filhos que ainda não têm acesso ao app (perfil dormente): a lista de "Para quem" avisa ao lado do nome.
  dormentes?: string[]
}
type DadosDeCusto = { custos: Custo[]; impactos: Record<string, ImpactoDoCusto>; categorias: string[] }

const campo = 'min-h-11 w-full rounded-xl border border-zinc-300 bg-lev-card px-3 text-base text-zinc-900 placeholder:text-zinc-500 focus:border-lev-destaque focus:outline-none'
const rotulo = 'text-sm text-zinc-600'
// Valor só da tela: o "Para quem" mostra isto enquanto há filhos marcados (não vai para o servidor).
const FILHOS = '__filhos'

function tituloDoDia(dia: string, hoje: string): string {
  if (dia === hoje) return `Hoje, ${formatarDia(dia)}`
  if (dia === somarDias(hoje, 1)) return `Amanhã, ${formatarDia(dia)}`
  return formatarDia(dia)
}

// A agenda da família: o que vem pela frente, dia a dia, com os convites. Só adulto cria, edita e apaga; todo convidado responde (menos o tablet, que só lê).
export function QuadroAgenda({ dias: todos, convites, membros, eu, papel, hoje: hojeDoServidor, agora: agoraDoServidor, acoes = ACOES_AGENDA, acoesAlteracao, custos = [], impactos = {}, categorias = [], dormentes = [] }: Props) {
  const a = useAgenda(acoes, hojeDoServidor)
  const relogio = useAgoraDoQuadro(agoraDoServidor ? { hoje: hojeDoServidor, agora: agoraDoServidor } : null)
  const hoje = relogio?.hoje ?? hojeDoServidor
  const dias = relogio ? semOsQueJaPassaram(todos, relogio.hoje, relogio.agora) : todos
  const dadosDeCusto: DadosDeCusto | null = podeVerCusto(papel) ? { custos, impactos, categorias } : null
  const pode = podeCriarCompromisso(papel)

  return (
    <div className="flex flex-col gap-4">
      {pode && (a.aberto ? <FormCompromisso a={a} hoje={hoje} membros={membros} dormentes={dormentes} fixo={eu} fechar={() => a.setAberto(false)} /> : (
        <button type="button" onClick={() => a.setAberto(true)} className="min-h-11 rounded-xl bg-lev-destaque px-4 text-base font-medium text-white">
          Novo compromisso
        </button>
      ))}

      {a.erro && !a.aberto && !a.editando && (
        <p role="alert" className="text-sm text-lev-vermelho">
          {a.erro}
        </p>
      )}

      {dias.length === 0 ? (
        <p className="rounded-2xl bg-lev-card p-4 text-base text-zinc-600 ring-1 ring-zinc-200">
          Nada marcado nos próximos dias. {pode ? 'Toque em "Novo compromisso" para chamar a família.' : 'Quando um adulto marcar algo, aparece aqui.'}
        </p>
      ) : (
        dias.map((d) => (
          <section key={d.dia} aria-label={tituloDoDia(d.dia, hoje)} className="flex flex-col gap-2">
            <h2 className="px-1 text-sm font-medium text-zinc-600">{tituloDoDia(d.dia, hoje)}</h2>
            {d.itens.map((o) => {
              const chave = `${o.compromisso.id}-${o.dia}`
              const doCompromisso = convites.filter((c) => c.compromissoId === o.compromisso.id)
              return a.editando?.chave === chave ? (
                <FormCompromisso key={chave} a={a} hoje={hoje} membros={membros} dormentes={dormentes} fixo={o.compromisso.criadoPor ?? ''} editar fechar={a.cancelarEdicao} />
              ) : (
                <CartaoCompromisso key={chave} o={o} chave={chave} convites={doCompromisso} membros={membros} eu={eu} papel={papel} a={a} dadosDeCusto={dadosDeCusto} acoesAlteracao={acoesAlteracao} />
              )
            })}
          </section>
        ))
      )}
    </div>
  )
}

type Hook = ReturnType<typeof useAgenda>

function CartaoCompromisso({ o, chave, convites, membros, eu, papel, a, dadosDeCusto, acoesAlteracao }: { o: Ocorrencia; chave: string; convites: Convite[]; membros: Membro[]; eu: string; papel: PapelQuadro; a: Hook; dadosDeCusto: DadosDeCusto | null; acoesAlteracao?: AcoesAlteracao }) {
  const c = o.compromisso
  const meu = convites.find((x) => x.userId === eu)
  const resumo = resumirRespostas(convites)
  const mesmo = (id: string) => membros.find((m) => m.userId === id)
  const repete = REPETICOES.find((r) => r.id === c.repete)

  return (
    <article className="rounded-2xl bg-lev-card p-3.5 ring-1 ring-zinc-200">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-base font-medium text-zinc-900">{c.titulo}</h3>
          <p className="text-sm text-zinc-600">
            {rotuloDaHora(c)}
            {c.local ? ` · ${c.local}` : ''}
            {c.repete !== 'nao' && repete ? ` · ${repete.rotulo.toLowerCase()}` : ''}
          </p>
          {temFilhos(c) ? (
            <p className="text-sm text-lev-destaque">Para: {papel === 'filho' ? 'você' : rotuloDosFilhos(c.filhos ?? [], membros)}</p>
          ) : c.paraQuem ? (
            <p className="text-sm text-lev-destaque">Para: {c.paraQuem === eu ? 'você' : nomeDoMembro(mesmo(c.paraQuem))}</p>
          ) : (
            c.soAdultos && <p className="text-sm text-lev-destaque">Só adultos</p>
          )}
          {c.origem === 'muse' && <p className="text-sm text-zinc-600">via Muse</p>}
        </div>
        {podeEditarCompromisso(papel) && (
          <div className="flex shrink-0 items-center">
            <button type="button" disabled={a.ocupado} onClick={() => a.editar(c, chave, convites.map((x) => x.userId))} className="min-h-11 px-2 text-sm font-medium text-lev-destaque disabled:opacity-50">
              Editar
            </button>
            <BotaoApagar titulo={c.titulo} repete={c.repete !== 'nao'} ocupado={a.ocupado} apagar={() => a.apagar(c.id)} />
          </div>
        )}
      </div>

      {meu && papel !== 'quadro' && (
        <div role="group" aria-label={`Sua resposta para ${c.titulo}`} className="mt-2 grid grid-cols-3 gap-2">
          {RESPOSTAS.map((r) => {
            const ativa = meu.resposta === r.id
            const cor = r.id === 'vou' ? 'bg-lev-verde text-white' : r.id === 'nao_vou' ? 'bg-lev-vermelho text-white' : 'bg-lev-ouro text-zinc-900'
            return (
              <button key={r.id} type="button" aria-pressed={ativa} disabled={a.ocupado} onClick={() => void a.responder(c.id, r.id)} className={`min-h-10 rounded-xl border text-sm font-medium disabled:opacity-60 ${ativa ? `${cor} border-transparent` : 'border-zinc-300 text-zinc-800'}`}>
                {r.rotulo}
              </button>
            )
          })}
        </div>
      )}
      {meu && c.repete !== 'nao' && papel !== 'quadro' && <p className="mt-1 text-sm text-zinc-600">A resposta vale para todas as vezes.</p>}

      {convites.length > 0 && (
        <details className="mt-1">
          <summary className="flex min-h-10 cursor-pointer list-none items-center text-sm text-zinc-700">
            {resumo.vou} vão · {resumo.talvez} talvez · {resumo.naoVou} não vão · {resumo.semResposta} sem resposta
          </summary>
          <ul className="flex flex-col gap-1 pb-1 text-sm text-zinc-700">
            {convites.map((x) => (
              <li key={x.userId}>
                <span className="font-medium">{nomeDoMembro(mesmo(x.userId))}</span>: {RESPOSTAS.find((r) => r.id === x.resposta)?.rotulo ?? 'ainda não respondeu'}
                {x.recado ? ` ("${x.recado}")` : ''}
              </li>
            ))}
          </ul>
        </details>
      )}

      {papel === 'filho' && temFilhos(c) && <PedirAlteracao compromissoId={c.id} titulo={c.titulo} dia={o.dia} horaInicio={c.horaInicio} local={c.local} acoes={acoesAlteracao} />}

      {dadosDeCusto && (
        <CustoDoCompromisso
          compromissoId={c.id}
          mes={o.dia.slice(0, 7)}
          custo={dadosDeCusto.custos.find((x) => x.compromissoId === c.id)}
          impacto={dadosDeCusto.impactos[chaveDoImpacto(c.id, o.dia.slice(0, 7))]}
          categorias={dadosDeCusto.categorias}
        />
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

// O mesmo formulário serve para compromisso novo e para editar. `fixo` é quem sempre continua convidado e por isso não aparece na lista:
// quem está criando (novo) ou quem criou o compromisso (edição).
function FormCompromisso({ a, hoje, membros, dormentes, fixo, editar = false, fechar }: { a: Hook; hoje: string; membros: Membro[]; dormentes: string[]; fixo: string; editar?: boolean; fechar: () => void }) {
  const possiveis = convidaveis(membros, a.soAdultos).filter((m) => m.userId !== fixo)
  const filhos = membros.filter((m) => m.papel === 'filho').map((m) => m.userId)
  // "Para quem": os outros adultos da casa (quem cria não escolhe a si mesmo). Depois de criado não se troca.
  const outrosAdultos = membros.filter((m) => m.papel === 'adulto' && m.userId !== fixo)
  const nomeDoDestino = nomeDoMembro(membros.find((m) => m.userId === a.paraQuem))
  // Os filhos da casa (com ou sem acesso ainda). Compromisso novo escolhe à vontade; na edição só quem já é de filhos mexe nessa lista.
  const opcoesDeFilhos = opcoesParaQuem(membros, new Set(dormentes)).filter((o) => o.tipo === 'filho')
  const mostrarFilhos = opcoesDeFilhos.length > 0 && (editar ? a.editandoFilhos : true)

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void (editar ? a.salvarEdicao() : a.criar())
      }}
      className="flex flex-col gap-3 rounded-2xl bg-lev-card p-3.5 ring-1 ring-zinc-200"
    >
      <div>
        <label className={rotulo} htmlFor="ag-titulo">Nome do compromisso</label>
        <input id="ag-titulo" value={a.titulo} onChange={(e) => a.setTitulo(e.target.value)} maxLength={80} autoComplete="off" className={campo} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div>
          <label className={rotulo} htmlFor="ag-dia">Dia</label>
          <input id="ag-dia" type="date" min={a.dia && a.dia < hoje ? undefined : hoje} value={a.dia} onChange={(e) => a.setDia(e.target.value)} className={campo} />
        </div>
        <div>
          <label className={rotulo} htmlFor="ag-inicio">Hora</label>
          <input id="ag-inicio" type="time" value={a.horaInicio} onChange={(e) => a.setHoraInicio(e.target.value)} className={campo} />
        </div>
        <div>
          <label className={rotulo} htmlFor="ag-fim">Termina</label>
          <input id="ag-fim" type="time" value={a.horaFim} onChange={(e) => a.setHoraFim(e.target.value)} className={campo} />
        </div>
      </div>
      <div>
        <label className={rotulo} htmlFor="ag-local">Onde (opcional)</label>
        <input id="ag-local" value={a.local} onChange={(e) => a.setLocal(e.target.value)} maxLength={80} autoComplete="off" className={campo} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={rotulo} htmlFor="ag-repete">Repete</label>
          <select id="ag-repete" value={a.repete} onChange={(e) => a.setRepete(e.target.value as typeof a.repete)} className={campo}>
            {REPETICOES.map((r) => (
              <option key={r.id} value={r.id}>{r.rotulo}</option>
            ))}
          </select>
        </div>
        {a.repete !== 'nao' && (
          <div>
            <label className={rotulo} htmlFor="ag-ate">Até (opcional)</label>
            <input id="ag-ate" type="date" value={a.repeteAte} onChange={(e) => a.setRepeteAte(e.target.value)} className={campo} />
          </div>
        )}
      </div>

      {!editar && outrosAdultos.length > 0 && (
        <div>
          <label className={rotulo} htmlFor="ag-para-quem">Para quem</label>
          <select id="ag-para-quem" value={a.filhos.length > 0 ? FILHOS : a.paraQuem} onChange={(e) => a.escolherParaQuem(e.target.value)} className={campo}>
            <option value="">A família</option>
            {a.filhos.length > 0 && <option value={FILHOS} disabled>Só os filhos (marcados abaixo)</option>}
            {outrosAdultos.map((m) => (
              <option key={m.userId} value={m.userId}>{nomeDoMembro(m)}</option>
            ))}
          </select>
        </div>
      )}

      {mostrarFilhos && (
        <fieldset className="flex flex-col gap-1">
          <legend className={rotulo}>{editar ? 'Filhos deste compromisso' : 'Ou para os filhos'}</legend>
          {opcoesDeFilhos.map((o) => (
            <label key={o.id} className="flex min-h-11 items-center gap-3 text-base text-zinc-900">
              <input type="checkbox" checked={a.filhos.includes(o.id)} onChange={() => a.alternarFilho(o.id)} className="size-5" />
              {o.nome}
              {o.dormente ? <span className="text-sm text-zinc-600">(sem acesso ainda)</span> : null}
            </label>
          ))}
        </fieldset>
      )}

      {a.filhos.length > 0 ? (
        <p className="text-sm text-zinc-700">
          Só os adultos veem este compromisso e recebem os avisos. Cada filho só vê o dele depois que você liberar na ficha dele. Não tem convite nem &quot;Vou / Não vou&quot;.
        </p>
      ) : a.paraQuem ? (
        <p className="text-sm text-zinc-700">
          {editar ? `Para: ${nomeDoDestino} (não dá para trocar; para mudar, apague e crie de novo). ` : ''}
          Só {nomeDoDestino} responde a este compromisso, e os filhos não veem. Você acompanha pela agenda.
        </p>
      ) : (
        <>
          <label className="flex min-h-11 items-center gap-3 text-base text-zinc-900">
            <input type="checkbox" checked={a.soAdultos} onChange={(e) => a.mudarSoAdultos(e.target.checked, filhos)} className="size-5" />
            Só adultos (os filhos não veem)
          </label>

          <fieldset className="flex flex-col gap-1">
            <legend className={rotulo}>Quem convidar</legend>
            <label className="flex min-h-11 items-center gap-3 text-base text-zinc-900">
              <input type="radio" name="ag-quem" checked={a.paraTodos} onChange={() => a.setParaTodos(true)} className="size-5" />
              {a.soAdultos ? 'Todos os adultos' : 'Toda a família'}
            </label>
            <label className="flex min-h-11 items-center gap-3 text-base text-zinc-900">
              <input type="radio" name="ag-quem" checked={!a.paraTodos} onChange={() => a.setParaTodos(false)} className="size-5" />
              Só algumas pessoas
            </label>
            {!a.paraTodos &&
              possiveis.map((m) => (
                <label key={m.userId} className="ml-8 flex min-h-11 items-center gap-3 text-base text-zinc-900">
                  <input type="checkbox" checked={a.convidados.includes(m.userId)} onChange={() => a.alternarConvidado(m.userId)} className="size-5" />
                  {nomeDoMembro(m)}
                </label>
              ))}
          </fieldset>
        </>
      )}

      {editar && !a.paraQuem && a.filhos.length === 0 && (
        <p className="text-sm text-zinc-600">
          Quem criou continua convidado. Se mudar o dia ou a hora, quem já respondeu precisa responder de novo.
          {a.repete !== 'nao' ? ' A mudança vale para todas as vezes em que o compromisso se repete.' : ''}
        </p>
      )}
      {a.erro && (
        <p role="alert" className="text-sm text-lev-vermelho">
          {a.erro}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => { a.setErro(null); fechar() }} className="min-h-11 rounded-xl border border-zinc-300 px-4 text-base font-medium text-zinc-800">
          Cancelar
        </button>
        <button type="submit" disabled={a.ocupado || !a.titulo.trim()} className="min-h-11 rounded-xl bg-lev-destaque px-4 text-base font-medium text-white disabled:opacity-50">
          {a.ocupado ? 'Salvando…' : editar ? 'Salvar alterações' : 'Salvar'}
        </button>
      </div>
    </form>
  )
}
