'use client'

import { apagarAbastecimentoAcao } from '@/app/veiculos/acoes'
import { FormAbastecimento } from '@/components/FormAbastecimento'
import { useAlternar } from '@/hooks/useAlternar'
import { useApagarRegistro } from '@/hooks/useApagarRegistro'
import { dataBR, formatarKm, formatarQuantidade } from '@/lib/veiculos/formatar'
import type { Abastecimento } from '@/lib/veiculos/km'

type Resposta = { ok: true } | { ok: false; erro: string }

const textoBotao = 'min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque'

// Uma linha da lista de abastecimentos, com Editar (abre o formulário no lugar) e Apagar (pede confirmação).
export function LinhaAbastecimento({ veiculoId, abastecimento: a, eletrico, hoje, apagar = apagarAbastecimentoAcao }: { veiculoId: string; abastecimento: Abastecimento; eletrico: boolean; hoje: string; apagar?: (e: { veiculoId: string; id: string }) => Promise<Resposta> }) {
  const edicao = useAlternar()
  const ap = useApagarRegistro(() => apagar({ veiculoId, id: a.id }))
  if (edicao.aberto) {
    return (
      <li className="py-3">
        <FormAbastecimento veiculoId={veiculoId} eletrico={eletrico} hoje={hoje} abastecimento={a} aoSalvar={edicao.fechar} />
        <button type="button" onClick={edicao.fechar} className={`${textoBotao} mt-1`}>Cancelar</button>
      </li>
    )
  }
  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <span className="min-w-0 text-base text-zinc-900">
          {dataBR(a.data)}
          <span className="block text-sm text-zinc-600">{formatarQuantidade(a.quantidade, eletrico)} · {a.tanqueCheio ? (eletrico ? 'carga completa' : 'tanque cheio') : (eletrico ? 'carga parcial' : 'parcial')}</span>
        </span>
        <span className="whitespace-nowrap text-base tabular-nums text-zinc-900">{formatarKm(a.km)}</span>
      </div>
      {ap.confirmando ? (
        <div className="mt-2 rounded-xl bg-red-50 p-3">
          <p className="text-base text-red-900">Apagar o abastecimento de {dataBR(a.data)}?</p>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            <button type="button" disabled={ap.enviando} onClick={ap.apagar} className="min-h-11 rounded-full bg-lev-vermelho px-4 text-base font-semibold text-white disabled:opacity-60">
              {ap.enviando ? 'Apagando…' : 'Sim, apagar'}
            </button>
            <button type="button" disabled={ap.enviando} onClick={ap.cancelar} className="min-h-11 rounded-full px-3 text-base text-zinc-700">Não, manter</button>
          </div>
        </div>
      ) : (
        <div className="mt-1 flex flex-wrap gap-1">
          <button type="button" onClick={edicao.abrir} className={textoBotao}>Editar</button>
          <button type="button" onClick={ap.pedir} className="min-h-11 rounded-full px-3 text-base text-lev-vermelho">Apagar</button>
        </div>
      )}
      {ap.erro && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{ap.erro}</p>}
    </li>
  )
}
