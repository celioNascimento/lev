'use client'

import Link from 'next/link'
import { useId, useState } from 'react'
import { desmarcarGastoProjetoAcao, marcarGastoProjetoAcao } from '@/app/projetos/acoes'
import { botao, campo } from '@/components/camposForm'
import { useAlternar } from '@/hooks/useAlternar'
import { useMarcarProjeto, type AcoesProjeto } from '@/hooks/useMarcarProjeto'
import type { MarcaProjeto } from '@/lib/projetos/gastos'
import type { OpcaoProjeto } from '@/services/projetos-repo'

export type LinhaDeProjeto = { id: string; descricao: string; projeto: MarcaProjeto | null; parcelada: boolean }
type Props = { linha: LinhaDeProjeto; opcoes: OpcaoProjeto[]; acoes?: AcoesProjeto }

const ACOES_REAIS: AcoesProjeto = {
  marcar: (d) => marcarGastoProjetoAcao(d),
  desmarcar: (d) => desmarcarGastoProjetoAcao(d),
}

// "Essa compra é de um projeto?": liga a compra a um projeto (e a um item do orçamento, se quiser) ou tira dele.
export function MarcarProjeto({ linha, opcoes, acoes = ACOES_REAIS }: Props) {
  const { aberto, abrir, fechar } = useAlternar()
  const titulo = useId()
  const atual = linha.projeto
  const [projetoId, setProjetoId] = useState(atual?.projetoId ?? opcoes[0]?.id ?? '')
  const [itemId, setItemId] = useState(atual?.itemId ?? '')
  const [todas, setTodas] = useState(linha.parcelada)
  const m = useMarcarProjeto(linha.id, acoes, fechar)

  const marcadoEm = atual ? opcoes.find((o) => o.id === atual.projetoId) : undefined
  // Marcada num projeto que não aparece mais na lista (concluído ou cancelado): ainda dá para tirar a marca.
  if (opcoes.length === 0 && !atual) return null
  const itens = opcoes.find((o) => o.id === projetoId)?.itens ?? []

  return (
    <>
      <button type="button" onClick={abrir} className="min-h-9 rounded-lg text-sm text-lev-destaque underline decoration-lev-azul/30 underline-offset-4">
        {atual ? `Projeto: ${marcadoEm?.nome ?? 'outro'}` : 'É de um projeto?'}
        <span className="sr-only"> em {linha.descricao}</span>
      </button>

      {aberto && (
        <div className="fixed inset-0 z-20 flex items-end bg-black/40 sm:items-center sm:justify-center" onKeyDown={(e) => e.key === 'Escape' && fechar()}>
          <div role="dialog" aria-modal="true" aria-labelledby={titulo} className="max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl bg-lev-card p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:max-w-md sm:rounded-3xl">
            <h2 id={titulo} className="text-xl font-medium text-zinc-900">{atual ? 'Compra do projeto' : 'Essa compra é de um projeto?'}</h2>
            <p className="mt-1 truncate text-base text-zinc-600">{linha.descricao}</p>

            {opcoes.length === 0 ? (
              <p className="mt-4 text-base text-zinc-600">Não há projeto em andamento. Crie um em <Link href="/projetos" className="font-semibold text-lev-destaque underline">Projetos</Link>.</p>
            ) : (
              <div className="mt-4 flex flex-col gap-4">
                <label className="block text-base text-zinc-800">
                  Projeto
                  <select value={projetoId} onChange={(e) => { setProjetoId(e.target.value); setItemId('') }} className={campo}>
                    {opcoes.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
                  </select>
                </label>
                <label className="block text-base text-zinc-800">
                  Item do orçamento (opcional)
                  <select value={itemId} onChange={(e) => setItemId(e.target.value)} className={campo}>
                    <option value="">Sem item</option>
                    {itens.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}
                  </select>
                </label>
                {linha.parcelada && (
                  <label className="flex items-start gap-3 text-base text-zinc-800">
                    <input type="checkbox" checked={todas} onChange={(e) => setTodas(e.target.checked)} className="mt-1 size-5" />
                    <span>Valer para todas as parcelas desta compra<span className="block text-sm text-zinc-600">As parcelas que o banco ainda vai trazer também entram no projeto.</span></span>
                  </label>
                )}
              </div>
            )}

            {m.erro && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{m.erro}</p>}

            <div className="mt-5 flex flex-col gap-2">
              {opcoes.length > 0 && (
                <button type="button" disabled={m.enviando || !projetoId} onClick={() => void m.marcar(projetoId, itemId || null, linha.parcelada && todas)} className={botao}>
                  {m.enviando ? 'Salvando…' : atual ? 'Salvar' : 'Marcar como do projeto'}
                </button>
              )}
              {atual && (
                <button type="button" disabled={m.enviando} onClick={() => void m.desmarcar()} className="min-h-12 rounded-full px-5 py-3 text-base font-semibold text-lev-destaque ring-1 ring-lev-azul disabled:opacity-60">
                  Tirar do projeto
                </button>
              )}
              <button type="button" onClick={() => { m.limparErro(); fechar() }} className="rounded-full px-5 py-2.5 text-base text-zinc-700">Cancelar</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
