'use client'

import { Pencil } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useId } from 'react'
import { contarSemelhantesAcao, corrigirCategoriaAcao, salvarNotaAcao } from '@/app/contas/acoes'
import { useEditorCategoria, type AcoesEditor } from '@/hooks/useEditorCategoria'
import { subcategoriasDoGrupo } from '@/lib/financas/subcategorias'

type Props = {
  transacao: { id: string; descricao: string; grupo: string; nota?: string | null; sub?: string | null }
  grupos: string[]
  // Subcategorias que a pessoa já criou, por grupo (as sugeridas pelo Lev vêm de `lib/financas/subcategorias`).
  subsCriadas?: { grupo: string; sub: string }[]
  rotulo?: string
  // Só para testes: troca as chamadas ao servidor.
  acoes?: AcoesEditor
}

const ACOES_REAIS: AcoesEditor = { corrigir: corrigirCategoriaAcao, contar: contarSemelhantesAcao, nota: salvarNotaAcao }

// O nome da categoria da compra é um botão: toca, escolhe outra (ou cria), e decide se vale para as iguais.
export function EditorCategoria({ transacao, grupos, subsCriadas, rotulo, acoes = ACOES_REAIS }: Props) {
  const router = useRouter()
  const titulo = useId()
  const e = useEditorCategoria(transacao, acoes, () => router.refresh())
  const grupoAtual = e.grupoFinal || transacao.grupo
  const subsDoGrupo = e.novoNome.trim() ? [] : subcategoriasDoGrupo(grupoAtual, subsCriadas)
  const opcoes = grupos.includes(transacao.grupo) ? grupos : [transacao.grupo, ...grupos]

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
              {e.etapa === 'escolher' ? 'Categoria e observação' : 'Aplicar às outras compras?'}
            </h2>
            <p className="mt-1 truncate text-base text-zinc-600">{transacao.descricao}</p>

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
                  <input value={e.novoNome} onChange={(ev) => e.digitarNovo(ev.target.value)} maxLength={40} placeholder="Ex.: Padaria" className="mt-1 block w-full rounded-xl border border-zinc-300 px-3 py-2.5 text-base" />
                </label>
                {(subsDoGrupo.length > 0 || e.grupoFinal) && (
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
                  Compras com este nome
                  <input value={e.trecho} onChange={(ev) => e.editarTrecho(ev.target.value)} maxLength={80} className="mt-1 block w-full rounded-xl border border-zinc-300 px-3 py-2.5 text-base" />
                </label>
                <p aria-live="polite" className="mt-2 text-base text-zinc-600">
                  {e.semelhantes === null ? 'Contando…' : e.semelhantes === 0 ? 'Escreva o nome do estabelecimento (sem só "compra" ou "pix"), para eu achar as compras iguais.' : e.semelhantes === 1 ? 'Só esta compra tem esse nome.' : `Encontrei ${e.semelhantes} compras com esse nome.`}
                </p>
              </div>
            )}

            {e.erro && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{e.erro}</p>}

            <div className="mt-5 flex flex-col gap-2">
              {e.etapa === 'escolher' ? (
                !e.grupoFinal && e.notaMudou ? (
                  <button type="button" onClick={() => void e.salvarSoNota()} disabled={e.salvando} className="rounded-full bg-lev-azul px-5 py-3 text-base font-semibold text-white disabled:opacity-60">
                    {e.salvando ? 'Salvando…' : 'Salvar observação'}
                  </button>
                ) : (
                  <button type="button" onClick={e.continuar} disabled={!e.grupoFinal} className="rounded-full bg-lev-azul px-5 py-3 text-base font-semibold text-white disabled:opacity-40">
                    Continuar
                  </button>
                )
              ) : (
                <>
                  {(e.semelhantes ?? 0) > 1 && (
                    <button type="button" onClick={() => e.salvar(true)} disabled={e.salvando} className="rounded-full bg-lev-azul px-5 py-3 text-base font-semibold text-white disabled:opacity-60">
                      {e.salvando ? 'Salvando…' : `Mudar as ${e.semelhantes} compras`}
                    </button>
                  )}
                  <button type="button" onClick={() => e.salvar(false)} disabled={e.salvando} className={`rounded-full px-5 py-3 text-base font-semibold disabled:opacity-60 ${(e.semelhantes ?? 0) > 1 ? 'bg-lev-card text-lev-destaque ring-1 ring-lev-azul' : 'bg-lev-azul text-white'}`}>
                    {e.salvando ? 'Salvando…' : (e.semelhantes ?? 0) > 1 ? 'Só esta compra' : 'Salvar'}
                  </button>
                  <button type="button" onClick={e.voltar} className="rounded-full px-5 py-2.5 text-base text-zinc-700">Voltar</button>
                </>
              )}
              <button type="button" onClick={e.fechar} className="rounded-full px-5 py-2.5 text-base text-zinc-700">Cancelar</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
