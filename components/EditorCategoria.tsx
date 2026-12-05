'use client'

import { Pencil } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useId, useState } from 'react'
import { contarSemelhantesAcao, corrigirCategoriaAcao, corrigirCategoriaRendaAcao, salvarNotaAcao } from '@/app/contas/acoes'
import { DividirLancamento } from '@/components/DividirLancamento'
import { OcultarLancamento } from '@/components/OcultarLancamento'
import { SeloOculta } from '@/components/SeloOculta'
import { useEditorCategoria, type AcoesEditor } from '@/hooks/useEditorCategoria'
import { useEspacoAtual } from '@/hooks/useEspacoAtual'
import { ehParte, origemDoId } from '@/lib/financas/divisao'
import { subcategoriasDoGrupo } from '@/lib/financas/subcategorias'

type Props = {
  transacao: { id: string; descricao: string; grupo: string; nota?: string | null; sub?: string | null; ocultaAte?: string | null }
  grupos: string[]
  // Subcategorias que a pessoa já criou, por grupo (as sugeridas pelo Levia vêm de `lib/financas/subcategorias`).
  subsCriadas?: { grupo: string; sub: string }[]
  rotulo?: string
  // 'renda' para uma entrada: escolhe entre as categorias de renda (sem subcategoria) e já a marca como renda. Sem isso, é um gasto.
  tipo?: 'gasto' | 'renda'
  // Só para testes: troca as chamadas ao servidor.
  acoes?: AcoesEditor
}

const ACOES_REAIS: AcoesEditor = { corrigir: corrigirCategoriaAcao, contar: contarSemelhantesAcao, nota: salvarNotaAcao }
const ACOES_RENDA: AcoesEditor = {
  corrigir: (e) => corrigirCategoriaRendaAcao({ transacaoId: e.transacaoId, categoria: e.grupo, trecho: e.trecho }),
  contar: contarSemelhantesAcao,
  nota: salvarNotaAcao,
}

const TEXTOS = {
  gasto: { confirmar: 'Aplicar às outras compras?', com: 'Compras com este nome', so: 'Só esta compra', exemplo: 'Ex.: Padaria', um: 'Só esta compra tem esse nome.', varias: (n: number) => `Encontrei ${n} compras com esse nome.`, dica: 'Escreva o nome do estabelecimento (sem só "compra" ou "pix"), para eu achar as compras iguais.', todas: (n: number) => `Mudar as ${n} compras` },
  renda: { confirmar: 'Aplicar às outras entradas?', com: 'Entradas com este nome', so: 'Só esta entrada', exemplo: 'Ex.: Projeto PQF', um: 'Só esta entrada tem esse nome.', varias: (n: number) => `Encontrei ${n} entradas com esse nome.`, dica: 'Escreva o nome de quem paga (sem só "pix" ou "transferência"), para eu achar as entradas iguais.', todas: (n: number) => `Mudar as ${n} entradas` },
}

// O nome da categoria da compra é um botão: toca, escolhe outra (ou cria), e decide se vale para as iguais.
// Numa parte de lançamento dividido (id `origem#ordem`), o botão abre a divisão do lançamento inteiro.
export function EditorCategoria(props: Props) {
  const { transacao, grupos, subsCriadas, rotulo, tipo = 'gasto' } = props
  if (ehParte(transacao.id)) {
    const renda = tipo === 'renda'
    return <DividirLancamento transacao={{ id: origemDoId(transacao.id), descricao: transacao.descricao }} grupos={renda ? [] : grupos} gruposRenda={renda ? grupos : []} subsCriadas={subsCriadas} rotulo={`${rotulo ?? transacao.grupo} · dividido`} />
  }
  return <EditorDeUmaCategoria {...props} />
}

function EditorDeUmaCategoria({ transacao, grupos, subsCriadas, rotulo, tipo = 'gasto', acoes }: Props) {
  const router = useRouter()
  const [dividindo, setDividindo] = useState(false)
  const [ocultando, setOcultando] = useState(false)
  // Só lançamento da Família se oculta: em "Meu" o link nem aparece (em "Tudo" a folha avisa se o lançamento for do Meu).
  const podeOcultar = useEspacoAtual() !== 'meu'
  const renda = tipo === 'renda'
  const t = TEXTOS[tipo]
  const titulo = useId()
  const e = useEditorCategoria(transacao, acoes ?? (renda ? ACOES_RENDA : ACOES_REAIS), () => router.refresh())
  const grupoAtual = e.grupoFinal || transacao.grupo
  const subsDoGrupo = renda || e.novoNome.trim() ? [] : subcategoriasDoGrupo(grupoAtual, subsCriadas)
  // Na renda, "Sem categoria" não é uma escolha: só as categorias de renda.
  const opcoes = renda || grupos.includes(transacao.grupo) ? grupos : [transacao.grupo, ...grupos]

  return (
    <>
      <button type="button" onClick={e.abrir} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg text-sm text-zinc-600 underline decoration-zinc-300 underline-offset-4">
        {rotulo ?? transacao.grupo}
        <Pencil aria-hidden size={13} />
        <span className="sr-only">Mudar categoria</span>
      </button>

      {e.aberto && (
        <div className="fixed inset-0 z-20 flex items-end bg-black/40 sm:items-center sm:justify-center" onKeyDown={(ev) => ev.key === 'Escape' && e.fechar()}>
          <div role="dialog" aria-modal="true" aria-labelledby={titulo} className="max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl bg-lev-card p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:max-w-md sm:rounded-3xl">
            <h2 id={titulo} className="text-xl font-medium text-zinc-900">
              {e.etapa === 'escolher' ? 'Categoria e observação' : t.confirmar}
            </h2>
            <p className="mt-1 truncate text-base text-zinc-600">{transacao.descricao}</p>
            {transacao.ocultaAte && (
              <p className="mt-1 text-base text-zinc-600">
                <SeloOculta ate={transacao.ocultaAte} /> · vale só para esta compra
              </p>
            )}

            {e.etapa === 'escolher' ? (
              <>
                <fieldset className="mt-4">
                  <legend className="sr-only">Categoria</legend>
                  <div className="flex flex-wrap gap-2">
                    {opcoes.map((g) => (
                      <label key={g} className={`cursor-pointer rounded-full px-3.5 py-2 text-base ring-1 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-lev-azul ${e.escolhida === g ? 'bg-lev-azul text-white ring-lev-azul' : 'bg-lev-card text-zinc-800 ring-zinc-300'}`}>
                        <input type="radio" name="categoria" value={g} checked={e.escolhida === g} onChange={() => e.escolher(g)} className="sr-only" />
                        {g}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label className="mt-4 block text-base text-zinc-800">
                  Ou crie uma nova categoria
                  <input value={e.novoNome} onChange={(ev) => e.digitarNovo(ev.target.value)} maxLength={40} placeholder={t.exemplo} className="mt-1 block w-full rounded-xl border border-zinc-300 px-3 py-2.5 text-base" />
                </label>
                {!renda && (subsDoGrupo.length > 0 || e.grupoFinal) && (
                  <fieldset className="mt-4">
                    <legend className="text-base text-zinc-800">Subcategoria (opcional)</legend>
                    {e.novoNome.trim() && <p className="mt-1 text-sm text-zinc-600">Categoria nova: ainda não há subcategorias sugeridas. Se quiser, crie uma abaixo.</p>}
                    <div className="mt-2 flex flex-wrap gap-2">
                      {subsDoGrupo.map((s) => (
                        <label key={s} className={`cursor-pointer rounded-full px-3.5 py-2 text-base ring-1 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-lev-azul ${e.subEscolhida === s ? 'bg-lev-azul text-white ring-lev-azul' : 'bg-lev-card text-zinc-800 ring-zinc-300'}`}>
                          <input type="radio" name="subcategoria" value={s} checked={e.subEscolhida === s} onChange={() => e.escolherSub(s)} className="sr-only" />
                          {s}
                        </label>
                      ))}
                    </div>
                    <input value={e.novaSub} onChange={(ev) => e.digitarSub(ev.target.value)} maxLength={40} placeholder="Ou crie uma nova subcategoria, ex.: Condomínio" aria-label="Nova subcategoria" className="mt-2 block w-full rounded-xl border border-zinc-300 px-3 py-2.5 text-base" />
                  </fieldset>
                )}
                <label className="mt-4 block text-base text-zinc-800">
                  Observação (opcional)
                  <textarea value={e.nota} onChange={(ev) => e.setNota(ev.target.value)} maxLength={200} rows={2} placeholder="Ex.: celular da Giselle" className="mt-1 block w-full rounded-xl border border-zinc-300 px-3 py-2.5 text-base" />
                </label>
              </>
            ) : (
              <div className="mt-4">
                <p className="text-base text-zinc-800">
                  Categoria: <strong>{e.grupoFinal}</strong>{e.subFinal && <> › <strong>{e.subFinal}</strong></>}
                </p>
                <label className="mt-3 block text-base text-zinc-800">
                  {t.com}
                  <input value={e.trecho} onChange={(ev) => e.editarTrecho(ev.target.value)} maxLength={80} className="mt-1 block w-full rounded-xl border border-zinc-300 px-3 py-2.5 text-base" />
                </label>
                <p aria-live="polite" className="mt-2 text-base text-zinc-600">
                  {e.semelhantes === null ? 'Contando…' : e.semelhantes === 0 ? t.dica : e.semelhantes === 1 ? t.um : t.varias(e.semelhantes)}
                </p>
              </div>
            )}

            {e.erro && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{e.erro}</p>}

            <div className="mt-5 flex flex-col gap-2">
              {e.etapa === 'escolher' && (
                <button type="button" onClick={() => { e.fechar(); setDividindo(true) }} className="rounded-full px-5 py-2.5 text-base text-lev-destaque underline">Dividir em várias categorias</button>
              )}
              {e.etapa === 'escolher' && podeOcultar && (
                <button type="button" onClick={() => { e.fechar(); setOcultando(true) }} className="rounded-full px-5 py-2.5 text-base text-lev-destaque underline">Ocultar por um tempo</button>
              )}
              {e.etapa === 'escolher' ? (
                !e.grupoFinal && e.notaMudou ? (
                  <button type="button" onClick={() => void e.salvarSoNota()} disabled={e.salvando} className="rounded-full bg-lev-azul px-5 py-3 text-base font-semibold text-white disabled:opacity-60">
                    {e.salvando ? 'Salvando…' : 'Salvar observação'}
                  </button>
                ) : (
                  <button type="button" onClick={e.continuar} disabled={!e.grupoFinal} className="rounded-full bg-lev-azul px-5 py-3 text-base font-semibold text-white disabled:opacity-40">
                    {transacao.ocultaAte ? (e.salvando ? 'Salvando…' : 'Salvar') : 'Continuar'}
                  </button>
                )
              ) : (
                <>
                  {(e.semelhantes ?? 0) > 1 && (
                    <button type="button" onClick={() => e.salvar(true)} disabled={e.salvando} className="rounded-full bg-lev-azul px-5 py-3 text-base font-semibold text-white disabled:opacity-60">
                      {e.salvando ? 'Salvando…' : t.todas(e.semelhantes ?? 0)}
                    </button>
                  )}
                  <button type="button" onClick={() => e.salvar(false)} disabled={e.salvando} className={`rounded-full px-5 py-3 text-base font-semibold disabled:opacity-60 ${(e.semelhantes ?? 0) > 1 ? 'bg-lev-card text-lev-destaque ring-1 ring-lev-azul' : 'bg-lev-azul text-white'}`}>
                    {e.salvando ? 'Salvando…' : (e.semelhantes ?? 0) > 1 ? t.so : 'Salvar'}
                  </button>
                  <button type="button" onClick={e.voltar} className="rounded-full px-5 py-2.5 text-base text-zinc-700">Voltar</button>
                </>
              )}
              <button type="button" onClick={e.fechar} className="rounded-full px-5 py-2.5 text-base text-zinc-700">Cancelar</button>
            </div>
          </div>
        </div>
      )}
      <DividirLancamento transacao={{ id: transacao.id, descricao: transacao.descricao, ocultaAte: transacao.ocultaAte }} grupos={renda ? [] : grupos} gruposRenda={renda ? grupos : []} subsCriadas={subsCriadas} aberta={dividindo} aoFechar={() => setDividindo(false)} />
      <OcultarLancamento transacao={{ id: transacao.id, descricao: transacao.descricao }} aberta={ocultando} aoFechar={() => setOcultando(false)} />
    </>
  )
}
