import { AtualizarAgora } from '@/components/AtualizarAgora'
import { botao } from '@/components/camposForm'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { FormItemId } from '@/components/FormItemId'
import { ListaConexoes } from '@/components/ListaConexoes'
import type { ConexaoParaTela } from '@/lib/financas/conexoes'
import { ROTAS_CONFIG } from '@/lib/configuracoes'

type Props = { conexoes?: ConexaoParaTela[]; enderecoDashboard?: string | null }

export function PainelAdicionarBanco({ conexoes = [], enderecoDashboard = null }: Props) {
  return (
    <>
      <CabecalhoModulo rotulo="Adicionar outro banco" voltar={{ href: ROTAS_CONFIG.inicio, rotulo: 'Configurações' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5">
        <section aria-label="Adicionar banco" className="rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200">
          <ol className="list-decimal space-y-1 pl-5 text-base text-zinc-600">
            <li>Conecte o banco ou a corretora no dashboard do Pluggy, pelo botão abaixo.</li>
            <li>Copie o Item ID: ele aparece no endereço da página, depois de itemId=.</li>
            <li>Volte aqui, cole no campo e toque em Guardar. O Levia lê o banco sozinho.</li>
          </ol>
          <div className="mt-3">
            <ListaConexoes conexoes={conexoes} />
            {enderecoDashboard ? (
              <a href={enderecoDashboard} target="_blank" rel="noopener noreferrer" className={`${botao} mb-2 flex items-center justify-center`}>
                Conectar no dashboard do Pluggy
              </a>
            ) : (
              <p className="mb-2 rounded-xl bg-zinc-100 px-3 py-2 text-base text-zinc-700">
                O endereço do dashboard ainda não foi configurado. Crie a variável PLUGGY_DASHBOARD_URL na Vercel.
              </p>
            )}
            <FormItemId />
            <div className="mt-4 border-t border-zinc-100 pt-3">
              <p className="mb-2 text-sm text-zinc-600">Já conectou e quer ler os bancos de novo agora?</p>
              <AtualizarAgora />
            </div>
          </div>
        </section>
      </main>
    </>
  )
}
