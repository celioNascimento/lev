'use client'

import { Split } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { dividirLancamentoAcao, desfazerDivisaoAcao, lerDivisaoAcao } from '@/app/contas/acoes'
import { Folha } from '@/components/Folha'
import { OcultarLancamento } from '@/components/OcultarLancamento'
import { useDivisao, type AcoesDivisao } from '@/hooks/useDivisao'
import { useEspacoAtual } from '@/hooks/useEspacoAtual'
import { formatarReais } from '@/lib/financas/formatar'
import { subcategoriasDoGrupo } from '@/lib/financas/subcategorias'

const ACOES_REAIS: AcoesDivisao = { ler: lerDivisaoAcao, dividir: dividirLancamentoAcao, desfazer: desfazerDivisaoAcao }

type Props = {
  transacao: { id: string; descricao: string; ocultaAte?: string | null }
  // Categorias de gasto e de renda que a pessoa pode escolher (a folha usa as do tipo do lançamento).
  grupos: string[]
  gruposRenda?: string[]
  subsCriadas?: { grupo: string; sub: string }[]
  // Texto do botão que abre a folha. Sem `rotulo` e sem `aberta`, nada aparece.
  rotulo?: string
  // Uso controlado (aberta por quem chama, ex.: pelo editor de categoria).
  aberta?: boolean
  aoFechar?: () => void
  // Só para testes: troca as chamadas ao servidor.
  acoes?: AcoesDivisao
}

const campo = 'mt-1 block w-full rounded-xl border border-zinc-300 bg-lev-card px-3 py-2.5 text-base'

// A folha "Dividir em categorias": cada parte tem categoria e valor; a última parte completa sozinha o que falta.
export function DividirLancamento({ transacao, grupos, gruposRenda = [], subsCriadas, rotulo, aberta, aoFechar, acoes }: Props) {
  const d = useDivisao(transacao.id, acoes ?? ACOES_REAIS, aoFechar)
  const abriu = useRef(false)
  const [ocultando, setOcultando] = useState(false)
  // Só lançamento da Família se oculta: em "Meu" o link nem aparece.
  const podeOcultar = useEspacoAtual() !== 'meu'
  useEffect(() => {
    if (aberta && !abriu.current) { abriu.current = true; void d.abrir() }
    if (!aberta) abriu.current = false
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberta])

  const mostrar = d.aberto
  const renda = d.natureza === 'renda'
  const opcoes = renda ? gruposRenda : grupos
  const fechar = () => { d.fechar(); aoFechar?.() }

  return (
    <>
      {rotulo && (
        <button type="button" onClick={() => void d.abrir()} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg text-sm text-zinc-600 underline decoration-zinc-300 underline-offset-4">
          <Split aria-hidden size={13} />
          {rotulo}
        </button>
      )}
      {mostrar && (
        <Folha titulo="Dividir em categorias" fechar={fechar}>
          <p className="mt-1 truncate text-base text-zinc-600">{transacao.descricao}</p>
          {d.carregando && <p className="mt-4 text-base text-zinc-600">Abrindo…</p>}
          {d.erro && !d.dados && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{d.erro}</p>}
          {d.dados && d.natureza === null && <p className="mt-4 text-base text-zinc-700">Este lançamento não se divide: só gastos e entradas em conta.</p>}
          {d.dados && d.natureza && (
            <>
              <p className="mt-2 text-base text-zinc-800">
                Total: <strong className="tabular-nums">{formatarReais(d.total)}</strong>. A última parte completa o que faltar.
              </p>
              <ol className="mt-3 flex flex-col gap-4">
                {d.linhas.map((l, i) => {
                  const ultima = i === d.linhas.length - 1
                  const subs = renda ? [] : subcategoriasDoGrupo(l.grupo, subsCriadas)
                  return (
                    <li key={i} className="rounded-2xl bg-zinc-50 p-3 ring-1 ring-zinc-200">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-base font-medium text-zinc-900">Parte {i + 1}</span>
                        {d.linhas.length > 2 && (
                          <button type="button" onClick={() => d.remover(i)} aria-label={`Remover a parte ${i + 1}`} className="min-h-9 rounded-full px-3 text-sm text-zinc-700 underline">Remover</button>
                        )}
                      </div>
                      <label className="mt-1 block text-base text-zinc-800">
                        Categoria
                        <select value={l.grupo} onChange={(ev) => d.mudar(i, { grupo: ev.target.value })} className={campo} aria-label={`Categoria da parte ${i + 1}`}>
                          <option value="">Escolha…</option>
                          {l.grupo && !opcoes.includes(l.grupo) && <option value={l.grupo}>{l.grupo}</option>}
                          {opcoes.map((g) => <option key={g} value={g}>{g}</option>)}
                        </select>
                      </label>
                      {subs.length > 0 && (
                        <label className="mt-2 block text-base text-zinc-800">
                          Subcategoria (opcional)
                          <select value={l.sub} onChange={(ev) => d.mudar(i, { sub: ev.target.value })} className={campo} aria-label={`Subcategoria da parte ${i + 1}`}>
                            <option value="">Nenhuma</option>
                            {subs.map((s) => <option key={s} value={s}>{s}</option>)}
                          </select>
                        </label>
                      )}
                      <label className="mt-2 block text-base text-zinc-800">
                        Valor
                        {ultima ? (
                          <output aria-label={`Valor da parte ${i + 1}`} className="mt-1 block rounded-xl bg-zinc-100 px-3 py-2.5 text-base tabular-nums text-zinc-900">{formatarReais(d.resto)} <span className="text-sm text-zinc-600">(o que falta)</span></output>
                        ) : (
                          <input value={l.valor} onChange={(ev) => d.mudar(i, { valor: ev.target.value })} inputMode="decimal" placeholder="Ex.: 3.000,00" aria-label={`Valor da parte ${i + 1}`} className={campo} />
                        )}
                      </label>
                    </li>
                  )
                })}
              </ol>
              {d.linhas.length < 10 && (
                <button type="button" onClick={d.adicionar} className="mt-3 min-h-11 rounded-full px-4 text-base font-semibold text-lev-destaque ring-1 ring-lev-azul">Adicionar parte</button>
              )}
              {d.dados.parcelada && transacao.ocultaAte && (
                <p className="mt-4 text-base text-zinc-600">Compra oculta: a divisão vale só para esta parcela, e as partes ficam ocultas.</p>
              )}
              {d.dados.parcelada && !transacao.ocultaAte && (
                <label className="mt-4 flex items-start gap-2 text-base text-zinc-800">
                  <input type="checkbox" checked={d.todasParcelas} onChange={(ev) => d.setTodasParcelas(ev.target.checked)} className="mt-1 size-5" />
                  <span>Valer para todas as parcelas (cada parcela divide na mesma proporção)</span>
                </label>
              )}
              {d.erro && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{d.erro}</p>}
              <div className="mt-5 flex flex-col gap-2">
                <button type="button" onClick={() => void d.salvar()} disabled={!d.podeSalvar} className="rounded-full bg-lev-azul px-5 py-3 text-base font-semibold text-white disabled:opacity-40">
                  {d.salvando ? 'Salvando…' : 'Salvar divisão'}
                </button>
                {d.jaDividido && (
                  <button type="button" onClick={() => void d.desfazer()} disabled={d.salvando} className="rounded-full px-5 py-2.5 text-base text-zinc-700 underline disabled:opacity-60">Desfazer divisão</button>
                )}
                {podeOcultar && (
                  <button type="button" onClick={() => { fechar(); setOcultando(true) }} className="rounded-full px-5 py-2.5 text-base text-lev-destaque underline">Ocultar por um tempo</button>
                )}
                <button type="button" onClick={fechar} className="rounded-full px-5 py-2.5 text-base text-zinc-700">Cancelar</button>
              </div>
            </>
          )}
        </Folha>
      )}
      <OcultarLancamento transacao={{ id: transacao.id, descricao: transacao.descricao }} aberta={ocultando} aoFechar={() => setOcultando(false)} />
    </>
  )
}
