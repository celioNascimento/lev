'use client'

import { ChevronDown, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { rotuloDaVariacao, rotuloDoDia, type Analise, type BarraDeTeto, type ItemProximo, type LinhaDoComparativo, type PontoDeAtencao, type Solucao } from '@/lib/analises/analise'
import { formatarReais } from '@/lib/financas/formatar'
import { ROTA_DA_LEITURA, type Achado } from '@/lib/muse/leitura'
import { rotuloMes } from '@/lib/financas/periodo'

// Abas da tela Análises: uma seção por vez (Atenção, Mês × mês, Semana). Tudo já vem calculado do servidor (lib/analises/analise.ts);
// aqui só se escolhe o que ver. Nada é gravado e nada é lido de novo ao trocar de aba.

type Aba = 'atencao' | 'mes' | 'semana'

const CARTAO = 'rounded-2xl bg-lev-card p-4 shadow-sm ring-1 ring-zinc-200'

// Para onde cada ponto de atenção leva: a tela onde a pessoa resolve (as rotas ficam aqui, longe do cálculo que o Muse também usa).
export const ROTA_DA_ATENCAO: Record<PontoDeAtencao['tipo'], string> = { teto: '/contas/orcamentos', conta: '/contas/pagar', sobra: '/contas' }
const ROTA_DAS_CONTAS = '/contas/pagar'
const ROTA_DOS_ORCAMENTOS = '/contas/orcamentos'
// Para onde cada solução leva (o cálculo só diz o destino; as rotas ficam aqui).
export const ROTA_DA_SOLUCAO: Record<Solucao['acao']['destino'], string> = { renda: '/contas/renda', cartao: '/contas/cartao', mes: '/contas', orcamentos: '/contas/orcamentos' }

const dataCurta = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`

const comSinal = (n: number) => (n === 0 ? '' : `${n > 0 ? '+' : '−'} ${formatarReais(Math.abs(n))}`)
// Gastar mais que no mês anterior é o lado que pede cuidado (vermelho); gastar menos é o lado bom (verde).
const corDaDiferenca = (d: number) => (d > 0 ? 'text-lev-vermelho' : d < 0 ? 'text-lev-verde' : 'text-zinc-600')

function Vazio({ children }: { children: string }) {
  return <p className="py-2 text-base text-zinc-600">{children}</p>
}

// A barra enche ao abrir (a largura sai de 0). Com "reduzir movimento" a transição some e ela já aparece cheia.
function BarraDoComparativo({ atual, anterior, escala }: { atual: number; anterior: number; escala: number }) {
  const [montada, setMontada] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => setMontada(true))
    return () => cancelAnimationFrame(id)
  }, [])
  const pct = (v: number) => (escala > 0 ? Math.min(100, (v / escala) * 100) : 0)
  return (
    <span aria-hidden className="relative mt-2 block h-2 w-full rounded-full bg-zinc-100">
      <span
        className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none ${atual > anterior ? 'bg-lev-vermelho' : 'bg-lev-verde'}`}
        style={{ width: `${montada ? pct(atual) : 0}%` }}
      />
      {anterior > 0 && <span className="absolute -top-1 h-4 w-0.5 rounded bg-zinc-700" style={{ left: `calc(${pct(anterior)}% - 1px)` }} />}
    </span>
  )
}

function LinhaDaCategoria({ l, escala, nomeAnterior }: { l: LinhaDoComparativo; escala: number; nomeAnterior: string }) {
  const [aberta, setAberta] = useState(false)
  const temSubs = l.subs.length > 0
  const miolo = (
    <>
      <span className="flex items-center gap-3">
        <span className="min-w-0 flex-1 text-left">
          <span className="block truncate text-base font-medium text-zinc-900">{l.grupo}</span>
          <span className="block text-sm text-zinc-600">
            {formatarReais(l.atual)} agora · {formatarReais(l.anterior)} em {nomeAnterior}
          </span>
        </span>
        <span className={`shrink-0 text-right text-base font-semibold tabular-nums ${corDaDiferenca(l.diferenca)}`}>
          {rotuloDaVariacao(l)}
          <span className="block text-sm font-normal">{comSinal(l.diferenca)}</span>
        </span>
        {temSubs && <ChevronDown aria-hidden className={`size-5 shrink-0 text-zinc-400 transition-transform motion-reduce:transition-none ${aberta ? 'rotate-180' : ''}`} />}
      </span>
      <BarraDoComparativo atual={l.atual} anterior={l.anterior} escala={escala} />
    </>
  )
  return (
    <li className="py-3">
      {temSubs ? (
        <button type="button" aria-expanded={aberta} onClick={() => setAberta((v) => !v)} className="block min-h-11 w-full text-left">
          {miolo}
        </button>
      ) : (
        <div>{miolo}</div>
      )}
      {temSubs && aberta && (
        <ul aria-label={`Subcategorias de ${l.grupo}`} className="mt-2 flex flex-col gap-1 border-l-2 border-zinc-100 pl-3">
          {l.subs.map((s) => (
            <li key={s.sub} className="flex items-center gap-3 py-1">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base text-zinc-900">{s.sub}</span>
                <span className="block text-sm text-zinc-600">
                  {formatarReais(s.atual)} agora · {formatarReais(s.anterior)} em {nomeAnterior}
                </span>
              </span>
              <span className={`shrink-0 text-sm font-medium tabular-nums ${corDaDiferenca(s.diferenca)}`}>{comSinal(s.diferenca) || 'igual'}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

// Um card por solução: o número que importa, o que explica e um botão que leva à tela onde se resolve. Nada aqui grava dado.
function CartaoDeSolucao({ s }: { s: Solucao }) {
  const maior = Math.max(0, ...s.causas.map((c) => c.valor))
  return (
    <li className="rounded-2xl bg-lev-card p-4 ring-1 ring-zinc-200">
      <p className="flex items-center gap-2 text-sm text-zinc-600">
        {s.tipo === 'causa' ? 'Causa do mês' : 'Alerta de ritmo'}
        {s.urgente ? <span className="rounded-full bg-lev-vermelho/10 px-2 py-0.5 text-sm font-medium text-lev-vermelho">Urgente</span> : null}
      </p>
      <p className={`mt-1 text-3xl font-semibold tabular-nums ${s.urgente ? 'text-lev-vermelho' : 'text-zinc-900'}`}>{formatarReais(s.valor)}</p>
      <h3 className="mt-1 text-base font-medium text-zinc-900">{s.titulo}</h3>
      <ul aria-label="O que explica" className="mt-3 flex flex-col gap-3">
        {s.causas.map((c) => (
          <li key={c.rotulo}>
            <span className="flex items-baseline justify-between gap-3">
              <span className="text-base text-zinc-900">{c.rotulo}</span>
              <span className="shrink-0 text-base font-semibold tabular-nums text-zinc-900">{formatarReais(c.valor)}</span>
            </span>
            {s.causas.length > 1 && (
              <span aria-hidden className="mt-1 block h-2 rounded-full bg-zinc-100">
                <span className="block h-2 rounded-full bg-lev-destaque" style={{ width: `${maior > 0 ? Math.max(4, (c.valor / maior) * 100) : 0}%` }} />
              </span>
            )}
            <span className="mt-1 block text-sm text-zinc-600">{c.detalhe}</span>
          </li>
        ))}
      </ul>
      <Link href={ROTA_DA_SOLUCAO[s.acao.destino]} className="mt-4 flex min-h-11 items-center justify-between gap-3 rounded-full bg-lev-azul px-4 text-base font-medium text-white">
        {s.acao.texto}
        <ChevronRight aria-hidden className="size-5 shrink-0" />
      </Link>
    </li>
  )
}

// O que o Muse devolveu ao Levia: texto dele, que o Levia não conferiu. Só o dono da chave chega aqui (a tela lê pela sessão).
export type LeituraNaTela = { achados: Achado[]; quando: string }

function LeituraDoMuse({ leitura }: { leitura: LeituraNaTela }) {
  return (
    <section aria-label="Leitura do Muse" className="rounded-2xl bg-lev-card p-4 ring-1 ring-zinc-200">
      <h3 className="text-base font-medium text-zinc-900">Leitura do Muse</h3>
      <p className="mt-1 text-sm text-zinc-600">{leitura.quando}. É o texto do Muse: o Levia não conferiu os números. Dura 7 dias.</p>
      <ul className="mt-3 flex flex-col divide-y divide-zinc-100">
        {leitura.achados.map((a, i) => (
          <li key={`${a.titulo}-${i}`} className="py-3 first:pt-0 last:pb-0">
            <p className="text-base font-medium text-zinc-900">
              {a.titulo}
              {a.urgente ? <span className="ml-2 rounded-full bg-lev-vermelho/10 px-2 py-0.5 text-sm font-medium text-lev-vermelho">Urgente</span> : null}
            </p>
            <p className="mt-1 text-base text-zinc-700">{a.causa}</p>
            <p className="mt-1 text-base text-zinc-900">
              <span className="font-medium">O que fazer: </span>
              {a.acao}
            </p>
            <Link href={ROTA_DA_LEITURA[a.tela]} className="mt-2 flex min-h-11 items-center gap-1 text-base font-medium text-lev-destaque">
              Abrir a tela
              <ChevronRight aria-hidden className="size-4" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

// Os tetos no limite, desenhados pelo próprio Levia a partir dos orçamentos dele: a barra enche até o teto e passa de 100% quando estoura.
function BarrasDeTeto({ barras }: { barras: BarraDeTeto[] }) {
  return (
    <section aria-label="Tetos no limite">
      <h3 className="text-base font-medium text-zinc-900">Tetos no limite</h3>
      <ul className="mt-2 flex flex-col gap-3">
        {barras.map((b) => {
          const passou = b.gasto > b.teto
          return (
            <li key={b.id}>
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate text-base text-zinc-900">{b.nome}</span>
                <span className={`shrink-0 text-base font-semibold tabular-nums ${passou ? 'text-lev-vermelho' : 'text-amber-800'}`}>{b.percentual}%</span>
              </span>
              <span role="img" aria-label={`${b.percentual}% do teto`} className="mt-1 block h-2 rounded-full bg-zinc-100">
                <span className={`block h-2 rounded-full ${passou ? 'bg-lev-vermelho' : 'bg-amber-600'}`} style={{ width: `${Math.min(100, b.percentual)}%` }} />
              </span>
              <span className="mt-1 block text-sm text-zinc-600">
                {formatarReais(b.gasto)} de {formatarReais(b.teto)}
              </span>
            </li>
          )
        })}
      </ul>
      <Link href={ROTA_DOS_ORCAMENTOS} className="mt-1 flex min-h-11 items-center gap-1 text-base font-medium text-lev-destaque">
        Ver todos os orçamentos
        <ChevronRight aria-hidden className="size-4" />
      </Link>
    </section>
  )
}

function AbaAtencao({ pontos, solucoes, barras, leitura }: { pontos: PontoDeAtencao[]; solucoes: Solucao[]; barras: BarraDeTeto[]; leitura: LeituraNaTela | null }) {
  const vazio = pontos.length === 0 && solucoes.length === 0 && barras.length === 0 && !leitura
  if (vazio) return <Vazio>Nada pedindo atenção agora: nenhum teto no limite, nenhuma conta atrasada e a sobra do mês no azul.</Vazio>
  // Ordem: os tetos no limite, as causas e o que fazer, os avisos e, por último, o que o Muse disse (o Levia não confere esse texto).
  return (
    <div className="flex flex-col gap-4">
      {barras.length > 0 && <BarrasDeTeto barras={barras} />}
      {solucoes.length > 0 && (
        <ul aria-label="O que fazer" className="flex flex-col gap-3">
          {solucoes.map((s) => (
            <CartaoDeSolucao key={s.id} s={s} />
          ))}
        </ul>
      )}
      {pontos.length > 0 && <AvisosDeAtencao pontos={pontos} />}
      {pontos.length === 0 && solucoes.length === 0 && barras.length === 0 && <Vazio>Nada pedindo atenção agora: nenhum teto no limite, nenhuma conta atrasada e a sobra do mês no azul.</Vazio>}
      {leitura && <LeituraDoMuse leitura={leitura} />}
    </div>
  )
}

function AvisosDeAtencao({ pontos }: { pontos: PontoDeAtencao[] }) {
  return (
    <ul aria-label="Pontos de atenção" className="flex flex-col divide-y divide-zinc-100">
      {pontos.map((p) => (
        <li key={p.id}>
          <Link href={ROTA_DA_ATENCAO[p.tipo]} className="flex min-h-14 items-center gap-3 py-3">
            <span className="min-w-0 flex-1">
              <span className="block text-base font-medium text-zinc-900">
                {p.titulo}
                {p.urgente ? <span className="ml-2 rounded-full bg-lev-vermelho/10 px-2 py-0.5 text-sm font-medium text-lev-vermelho">Urgente</span> : null}
              </span>
              <span className="block text-base text-zinc-600">{p.detalhe}</span>
            </span>
            <ChevronRight aria-hidden className="size-5 shrink-0 text-zinc-400" />
          </Link>
        </li>
      ))}
    </ul>
  )
}

function AbaMes({ linhas, nomeAnterior }: { linhas: LinhaDoComparativo[]; nomeAnterior: string }) {
  const [filtro, setFiltro] = useState<string | null>(null)
  if (linhas.length === 0) return <Vazio>Ainda não há gasto neste mês nem no anterior para comparar.</Vazio>
  const visiveis = filtro === null ? linhas : linhas.filter((l) => l.grupo === filtro)
  const escala = Math.max(0, ...visiveis.flatMap((l) => [l.atual, l.anterior]))
  const chip = (ativo: boolean) => `min-h-9 shrink-0 rounded-full px-4 text-sm font-medium ${ativo ? 'bg-lev-destaque text-white' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'}`
  return (
    <>
      <div role="group" aria-label="Filtrar por categoria" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
        <button type="button" aria-pressed={filtro === null} onClick={() => setFiltro(null)} className={chip(filtro === null)}>
          Todas
        </button>
        {linhas.map((l) => (
          <button key={l.grupo} type="button" aria-pressed={filtro === l.grupo} onClick={() => setFiltro(filtro === l.grupo ? null : l.grupo)} className={chip(filtro === l.grupo)}>
            {l.grupo}
          </button>
        ))}
      </div>
      <p className="text-sm text-zinc-600">A barra é o gasto de agora; o traço marca onde o mês passado estava no mesmo dia.</p>
      <ul aria-label="Categorias" className="flex flex-col divide-y divide-zinc-100">
        {visiveis.map((l) => (
          <LinhaDaCategoria key={l.grupo} l={l} escala={escala} nomeAnterior={nomeAnterior} />
        ))}
      </ul>
    </>
  )
}

function AbaSemana({ itens, hoje }: { itens: ItemProximo[]; hoje: string }) {
  if (itens.length === 0) return <Vazio>Nenhuma conta a vencer nem compromisso nesta semana.</Vazio>
  const dias = [...new Set(itens.map((i) => i.dia))]
  return (
    <div className="flex flex-col gap-4">
      {dias.map((dia) => (
        <section key={dia} aria-label={rotuloDoDia(dia, hoje)}>
          <h3 className={`text-base font-semibold ${dia === hoje ? 'text-lev-destaque' : 'text-zinc-900'}`}>
            {rotuloDoDia(dia, hoje)} <span className="font-normal text-zinc-500">{dataCurta(dia)}</span>
          </h3>
          <ul className="mt-1 flex flex-col divide-y divide-zinc-100">
            {itens
              .filter((i) => i.dia === dia)
              .map((i) => {
                const miolo = (
                  <>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base text-zinc-900">{i.titulo}</span>
                      <span className="block text-sm text-zinc-600">
                        {i.tipo === 'conta' ? 'Conta a pagar' : i.tipo === 'tarefa' ? 'Tarefa' : 'Compromisso'}
                        {i.hora ? ` · ${i.hora}` : ''}
                      </span>
                    </span>
                    {i.detalhe ? <span className="shrink-0 text-base tabular-nums text-zinc-900">{i.detalhe}</span> : null}
                    {i.tipo === 'conta' && <ChevronRight aria-hidden className="size-5 shrink-0 text-zinc-400" />}
                  </>
                )
                return (
                  <li key={i.id}>
                    {i.tipo === 'conta' ? (
                      <Link href={ROTA_DAS_CONTAS} className="flex min-h-12 items-center gap-3 py-2">
                        {miolo}
                      </Link>
                    ) : (
                      <div className="flex min-h-12 items-center gap-3 py-2">{miolo}</div>
                    )}
                  </li>
                )
              })}
          </ul>
        </section>
      ))}
    </div>
  )
}

export function AbasDasAnalises({ analise, leitura = null }: { analise: Analise; leitura?: LeituraNaTela | null }) {
  // Abre na Atenção quando há algo urgente; senão, no comparativo do mês.
  const [aba, setAba] = useState<Aba>(analise.resumo.urgentes > 0 || analise.solucoes.length > 0 || leitura ? 'atencao' : 'mes')
  const nomeAnterior = rotuloMes(analise.mesAnterior).split(' de ')[0]
  const abas: { id: Aba; rotulo: string; numero: number | null }[] = [
    { id: 'atencao', rotulo: 'Atenção', numero: analise.resumo.pontos + analise.solucoes.length + (leitura ? leitura.achados.length : 0) },
    { id: 'mes', rotulo: 'Mês × mês', numero: null },
    { id: 'semana', rotulo: 'Semana', numero: analise.proximosDias.length },
  ]
  return (
    <>
      <div role="tablist" aria-label="O que ver" className="grid grid-cols-3 gap-1 rounded-full bg-zinc-100 p-1">
        {abas.map((a) => (
          <button
            key={a.id}
            type="button"
            role="tab"
            id={`aba-${a.id}`}
            aria-selected={aba === a.id}
            aria-controls="painel-analises"
            onClick={() => setAba(a.id)}
            className={`min-h-11 rounded-full px-2 text-base font-medium transition-colors motion-reduce:transition-none ${aba === a.id ? 'bg-lev-card text-zinc-900 shadow-sm' : 'text-zinc-600 hover:text-zinc-900'}`}
          >
            {a.rotulo}
            {a.numero !== null && a.numero > 0 ? <span className={`ml-1.5 rounded-full px-2 py-0.5 text-sm ${a.id === 'atencao' && analise.resumo.urgentes > 0 ? 'bg-lev-vermelho/10 text-lev-vermelho' : 'bg-zinc-200 text-zinc-700'}`}>{a.numero}</span> : null}
          </button>
        ))}
      </div>
      <div key={aba} id="painel-analises" role="tabpanel" aria-labelledby={`aba-${aba}`} className={`aparecer ${CARTAO}`}>
        {aba === 'atencao' && <AbaAtencao pontos={analise.atencao} solucoes={analise.solucoes} barras={analise.barras} leitura={leitura} />}
        {aba === 'mes' && <AbaMes linhas={analise.comparativo} nomeAnterior={nomeAnterior} />}
        {aba === 'semana' && <AbaSemana itens={analise.proximosDias} hoje={analise.hoje} />}
      </div>
    </>
  )
}
