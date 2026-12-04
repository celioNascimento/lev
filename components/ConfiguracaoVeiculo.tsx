import { ArquivarVeiculo } from '@/components/ArquivarVeiculo'
import { FormVeiculo } from '@/components/FormVeiculo'
import { ZonaPerigosaVeiculo } from '@/components/ZonaPerigosaVeiculo'
import type { Veiculo } from '@/lib/veiculos/tipos'

// Conteúdo da folha "Configurações" do veículo (aberta pelo ⋮): dados para editar, arquivar e, por último, a zona de perigo.
export function ConfiguracaoVeiculo({ veiculo, contasAbertas = 0 }: { veiculo: Veiculo; contasAbertas?: number }) {
  return (
    <div className="mt-3 flex flex-col gap-6">
      <section aria-label="Dados do veículo">
        <h3 className="mb-3 text-lg font-medium text-zinc-900">Dados do veículo</h3>
        <FormVeiculo veiculo={veiculo} />
      </section>
      <ArquivarVeiculo veiculo={{ id: veiculo.id, arquivado: veiculo.arquivado }} contasAbertas={contasAbertas} />
      <ZonaPerigosaVeiculo veiculo={{ id: veiculo.id, apelido: veiculo.apelido }} />
    </div>
  )
}
