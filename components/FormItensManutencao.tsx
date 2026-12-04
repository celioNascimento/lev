'use client'

import { criarPlanosAcao } from '@/app/veiculos/acoes'
import { botao, campo } from '@/components/camposForm'
import { useFormItens, type AcoesItens } from '@/hooks/useFormItens'
import type { DadosPlano } from '@/lib/veiculos/manutencao'

const ACOES_REAIS: AcoesItens = { criar: criarPlanosAcao }

// "Confirmar itens": a lista sugerida para o tipo do veículo (intervalos genéricos). Você marca os que quer e ajusta km e meses
// conforme o manual do veículo; dá para acrescentar itens próprios. Nada é criado sem tocar em "Confirmar".
export function FormItensManutencao({ veiculoId, sugestoes, acoes = ACOES_REAIS, aoSalvar }: { veiculoId: string; sugestoes: DadosPlano[]; acoes?: AcoesItens; aoSalvar?: () => void }) {
  const f = useFormItens({ veiculoId, sugestoes, acoes, aoSalvar })
  return (
    <form onSubmit={(e) => { e.preventDefault(); void f.enviar() }} className="flex flex-col gap-3">
      <p className="text-base text-zinc-600">Estes intervalos são sugestões genéricas. Ajuste conforme o manual do seu veículo.</p>
      <ul className="flex flex-col gap-3">
        {f.linhas.map((l) => (
          <li key={l.chave} className="rounded-xl p-3 ring-1 ring-zinc-200">
            <div className="flex items-center gap-3">
              <input type="checkbox" checked={l.marcado} onChange={(e) => f.mudar(l.chave, { marcado: e.target.checked })} aria-label={`Usar ${l.nome || 'item'}`} className="size-5 shrink-0" />
              {l.proprio ? (
                <input value={l.nome} onChange={(e) => f.mudar(l.chave, { nome: e.target.value })} maxLength={60} aria-label="Nome do item" placeholder="Nome do item" className={`${campo} mt-0`} />
              ) : (
                <span className="text-base text-zinc-900">{l.nome}</span>
              )}
              {l.proprio && <button type="button" onClick={() => f.remover(l.chave)} className="min-h-11 shrink-0 px-2 text-base text-lev-vermelho">Tirar</button>}
            </div>
            {l.marcado && (
              <div className="mt-2 grid grid-cols-2 gap-3">
                <label className="block text-sm text-zinc-700">
                  A cada (km)
                  <input value={l.km} onChange={(e) => f.mudar(l.chave, { km: e.target.value })} inputMode="numeric" aria-label={`${l.nome || 'Item'}: a cada km`} className={campo} />
                </label>
                <label className="block text-sm text-zinc-700">
                  A cada (meses)
                  <input value={l.meses} onChange={(e) => f.mudar(l.chave, { meses: e.target.value })} inputMode="numeric" aria-label={`${l.nome || 'Item'}: a cada meses`} className={campo} />
                </label>
              </div>
            )}
          </li>
        ))}
      </ul>
      <button type="button" onClick={f.adicionarProprio} className="min-h-11 self-start rounded-full px-3 text-base font-semibold text-lev-destaque">+ Item meu</button>
      {f.erro && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{f.erro}</p>}
      <button type="submit" disabled={f.enviando || f.marcados === 0} className={botao}>{f.enviando ? 'Salvando…' : `Confirmar ${f.marcados} ${f.marcados === 1 ? 'item' : 'itens'}`}</button>
    </form>
  )
}
