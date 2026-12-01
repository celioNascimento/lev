import { FormEditarProjeto } from '@/components/FormEditarProjeto'
import { FormMoverProjeto } from '@/components/FormMoverProjeto'
import { ZonaPerigosaProjeto } from '@/components/ZonaPerigosaProjeto'
import { ROTULO_TIPO, type Projeto } from '@/lib/projetos/tipos'
import type { DestinoMover } from '@/services/mover-espaco'

export type EspacoDoProjeto = { espaco: DestinoMover; temEspacos: boolean; gastoTotal?: number }

// Conteúdo da folha "Configurações" do projeto (aberta pelo ⋮): tipo (só leitura), dados para editar e, por último, a zona de perigo.
export function ConfiguracaoProjeto({ projeto, espaco }: { projeto: Projeto; espaco?: EspacoDoProjeto }) {
  return (
    <div className="mt-3 flex flex-col gap-4">
      <p className="text-base text-zinc-700">
        Tipo: <span className="font-semibold text-zinc-900">{ROTULO_TIPO[projeto.tipo]}</span>
        <span className="text-zinc-500"> (não muda depois de criado)</span>
      </p>
      <section aria-label="Dados do projeto">
        <h3 className="mb-3 text-lg font-medium text-zinc-900">Dados do projeto</h3>
        <FormEditarProjeto projeto={projeto} />
      </section>
      {espaco && <FormMoverProjeto projetoId={projeto.id} espaco={espaco.espaco} temEspacos={espaco.temEspacos} gastoTotal={espaco.gastoTotal} />}
      <ZonaPerigosaProjeto projeto={{ id: projeto.id, nome: projeto.nome }} />
    </div>
  )
}
