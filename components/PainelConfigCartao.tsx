import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { FormFatura } from '@/components/FormFatura'
import type { ConfigFatura, ContarFatura } from '@/lib/financas/fatura'
import { ROTAS_CONFIG } from '@/lib/configuracoes'

// Com cartões conectados, cada um tem as suas datas; sem eles, vale a configuração da casa.
export type CartaoConfig = { id: string; nome: string; config: ConfigFatura }
type Props = { config: ConfigFatura; contar: ContarFatura; cartoes?: CartaoConfig[] }

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'

export function PainelConfigCartao({ config, contar, cartoes = [] }: Props) {
  return (
    <>
      <CabecalhoModulo rotulo="Cartão: fechamento e vencimento" voltar={{ href: ROTAS_CONFIG.inicio, rotulo: 'Configurações' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5">
        {cartoes.length === 0 ? (
          <section aria-label="Cartão de crédito" className={cartao}>
            <h2 className="mb-4 text-xl font-medium text-zinc-900">Cartão de crédito</h2>
            <FormFatura atual={{ ...config, contar }} />
          </section>
        ) : (
          cartoes.map((c) => (
            <section key={c.id} aria-label={`Cartão ${c.nome}`} className={cartao}>
              <h2 className="mb-4 text-xl font-medium text-zinc-900">{c.nome}</h2>
              <FormFatura contaId={c.id} atual={{ ...c.config, contar }} />
            </section>
          ))
        )}
      </main>
    </>
  )
}
