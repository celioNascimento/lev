'use client'

import { FormLeituraKm } from '@/components/FormLeituraKm'
import { LinhaLeituraKm } from '@/components/LinhaLeituraKm'
import { SecaoRecolhivel } from '@/components/SecaoRecolhivel'
import { useAlternar } from '@/hooks/useAlternar'
import { dataBR, formatarKm } from '@/lib/veiculos/formatar'
import type { Leitura } from '@/lib/veiculos/km'

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'

// Quilometragem do veículo: o km atual, o botão "Atualizar km" e, recolhidas, as leituras digitadas (para apagar uma errada).
export function CartaoKm({ veiculoId, atual, leituras, hoje, inicialAberto = false }: { veiculoId: string; atual: { km: number; data: string } | null; leituras: Leitura[]; hoje: string; inicialAberto?: boolean }) {
  const form = useAlternar(inicialAberto)
  return (
    <>
      <section aria-label="Quilometragem" className={cartao}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-medium text-zinc-900">Quilometragem</h2>
          <button
            type="button"
            onClick={form.alternar}
            aria-expanded={form.aberto}
            className={form.aberto ? '-my-2 -mr-2 min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque' : 'min-h-11 rounded-full bg-lev-azul px-4 text-base font-semibold text-white'}
          >
            {form.aberto ? 'Cancelar' : 'Atualizar km'}
          </button>
        </div>
        {atual ? (
          <p className="mt-1 text-base text-zinc-600">
            <span className="text-2xl font-semibold tabular-nums text-zinc-900">{formatarKm(atual.km)}</span> em {dataBR(atual.data)}
          </p>
        ) : (
          <p className="mt-1 text-base text-zinc-600">Ainda sem km. Atualize o km do painel ou registre um abastecimento.</p>
        )}
        {form.aberto && (
          <div className="mt-3">
            <FormLeituraKm veiculoId={veiculoId} hoje={hoje} aoSalvar={form.fechar} />
          </div>
        )}
      </section>
      {leituras.length > 0 && (
        <SecaoRecolhivel titulo={`Leituras de km (${leituras.length})`} rotulo="Leituras de km" inicialAberta={false}>
          <ul className="mt-2 divide-y divide-zinc-100">{leituras.map((l) => <LinhaLeituraKm key={l.id} veiculoId={veiculoId} leitura={l} />)}</ul>
        </SecaoRecolhivel>
      )}
    </>
  )
}
