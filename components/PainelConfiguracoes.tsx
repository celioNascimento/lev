import Link from 'next/link'
import { CabecalhoAzul } from '@/components/CabecalhoAzul'
import { AtualizarAgora } from '@/components/AtualizarAgora'
import { botao } from '@/components/camposForm'
import { FormItemId } from '@/components/FormItemId'
import { FormApelidosBanco, type BancoParaNomear } from '@/components/FormApelidosBanco'
import { FormFatura } from '@/components/FormFatura'
import { ListaConexoes } from '@/components/ListaConexoes'
import type { ConexaoParaTela } from '@/lib/financas/conexoes'
import type { ConfigFatura, ContarFatura } from '@/lib/financas/fatura'

// Com cartões conectados, cada um tem as suas datas; sem eles, vale a configuração da casa.
export type CartaoConfig = { id: string; nome: string; config: ConfigFatura }
type Props = { config: ConfigFatura; contar: ContarFatura; bancos?: BancoParaNomear[]; cartoes?: CartaoConfig[]; conexoes?: ConexaoParaTela[]; enderecoDashboard?: string | null }

const cartao = 'rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200'

export function PainelConfiguracoes({ config, contar, bancos = [], cartoes = [], conexoes = [], enderecoDashboard = null }: Props) {
  return (
    <>
      <CabecalhoAzul rotulo="Configurações" voltar={{ href: '/contas', rotulo: 'Mês' }} />
      <main className="mx-auto -mt-8 flex w-full max-w-2xl flex-col gap-4 px-5">
        {cartoes.length === 0 ? (
          <section id="cartao" aria-label="Cartão de crédito" className={`${cartao} scroll-mt-4`}>
            <h2 className="mb-4 text-xl font-medium text-zinc-900">Cartão de crédito</h2>
            <FormFatura atual={{ ...config, contar }} />
          </section>
        ) : (
          cartoes.map((c, i) => (
            <section key={c.id} id={i === 0 ? 'cartao' : undefined} aria-label={`Cartão ${c.nome}`} className={`${cartao} scroll-mt-4`}>
              <h2 className="mb-4 text-xl font-medium text-zinc-900">{c.nome}</h2>
              <FormFatura contaId={c.id} atual={{ ...c.config, contar }} />
            </section>
          ))
        )}

        <section id="nomes-dos-bancos" aria-label="Nomes dos bancos" className={`${cartao} scroll-mt-4`}>
          <h2 className="text-xl font-medium text-zinc-900">Nomes dos bancos</h2>
          <p className="mt-1 text-base text-zinc-600">Dê um nome curto às suas contas e cartões. Ele aparece em todas as telas.</p>
          <div className="mt-2">
            <FormApelidosBanco bancos={bancos} />
          </div>
        </section>

        <section id="adicionar-banco" aria-label="Adicionar banco" className={`${cartao} scroll-mt-4`}>
          <h2 className="text-xl font-medium text-zinc-900">Adicionar outro banco</h2>
          <ol className="mt-1 list-decimal space-y-1 pl-5 text-base text-zinc-600">
            <li>Conecte o banco ou a corretora no dashboard do Pluggy, pelo botão abaixo.</li>
            <li>Copie o Item ID: ele aparece no endereço da página, depois de itemId=.</li>
            <li>Volte aqui, cole no campo e toque em Guardar. O Lev lê o banco sozinho.</li>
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

        <section aria-label="Importar extratos" className={cartao}>
          <h2 className="text-xl font-medium text-zinc-900">Importar extratos</h2>
          <p className="mt-1 text-base text-zinc-600">Traga meses anteriores com os arquivos do app do Nubank. O Lev mostra o que é novo antes de gravar e dá para desfazer.</p>
          <Link href="/contas/importar" className="mt-3 flex min-h-12 items-center justify-between rounded-xl bg-lev-azul/10 px-4 text-base font-semibold text-lev-azul">
            Importar extratos
            <span aria-hidden>›</span>
          </Link>
        </section>

        <section aria-label="Categorias" className={cartao}>
          <h2 className="text-xl font-medium text-zinc-900">Categorias</h2>
          <p className="mt-1 text-base text-zinc-600">Crie, renomeie ou apague as categorias que você usa para organizar os gastos.</p>
          <Link href="/contas/categorias" className="mt-3 flex min-h-12 items-center justify-between rounded-xl bg-lev-azul/10 px-4 text-base font-semibold text-lev-azul">
            Gerenciar categorias
            <span aria-hidden>›</span>
          </Link>
        </section>
      </main>
    </>
  )
}
