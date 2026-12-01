import { FormRenda } from '@/components/FormulariosSaude'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { CardConferencia } from '@/components/CardConferencia'
import { ConfiguracaoSaude } from '@/components/ConfiguracaoSaude'
import type { Alerta } from '@/lib/financas/conferencia'
import { formatarPct, formatarReais } from '@/lib/financas/formatar'
import { ACOES_POR_MODULO, type SecaoMenu } from '@/lib/menu-lev'
import type { Saude } from '@/lib/financas/saude'

type Props = { saude: Saude; renda: number | null; investido: number; mesAtual: string; alertas: Alerta[] }

// O ⋮ da Saúde: a linha dos Orçamentos primeiro, depois as ações de sempre de Contas.
const ACOES: SecaoMenu[] = [{ titulo: null, itens: [{ rotulo: 'Orçamentos por categoria', href: '/contas/orcamentos', icone: 'orcamento' }] }, ...ACOES_POR_MODULO.contas]

const SITUACAO = {
  tranquilo: { rotulo: 'Tranquilo', classe: 'text-lev-verde' },
  atencao: { rotulo: 'Atenção', classe: 'text-amber-800' },
  estourado: { rotulo: 'Acima da renda', classe: 'text-lev-vermelho' },
} as const

const ESTADO_ORCAMENTO = {
  ok: { rotulo: 'dentro do teto', barra: 'bg-lev-azul', texto: 'text-zinc-600' },
  perto: { rotulo: 'perto do teto', barra: 'bg-lev-ouro', texto: 'text-amber-800' },
  estourou: { rotulo: 'acima do teto', barra: 'bg-lev-vermelho', texto: 'text-lev-vermelho' },
} as const

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'

export function PainelSaude({ saude, renda, investido, mesAtual, alertas }: Props) {
  const g = saude.gastoDaRenda
  const restante = g?.restante ?? 0

  return (
    <>
      <CabecalhoModulo
        rotulo="Saúde financeira"
        titulo="Saúde financeira"
        acoes={ACOES}
        painel={{
          rotulo: 'Configurar saúde financeira',
          titulo: 'Configurar saúde financeira',
          conteudo: <ConfiguracaoSaude renda={renda} mesAtual={mesAtual} />,
        }}
        colunas={
          g
            ? [
                { rotulo: 'Renda', valor: formatarReais(g.renda) },
                { rotulo: restante >= 0 ? 'Ainda dá para gastar' : 'Passou da renda em', valor: formatarReais(Math.abs(restante)), tom: restante >= 0 ? 'bom' : 'ruim' },
                { rotulo: 'Gasto', valor: formatarReais(g.gasto) },
              ]
            : undefined
        }
        valor={g ? undefined : 'Falta a renda'}
      />

      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-5 px-4">
        {!g && (
          <section aria-label="Renda" className={cartao}>
            <h2 className="text-xl font-medium text-zinc-900">Comece pela renda</h2>
            <p className="mb-3 mt-1 text-base text-zinc-600">Com a renda da casa, o Lev mostra quanto ainda dá para gastar no mês e como estão a reserva e o cartão.</p>
            <FormRenda mesAtual={mesAtual} valorAtual={null} />
          </section>
        )}

        {g && (
          <section aria-label="Gasto do mês" className={cartao}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-xl font-medium text-zinc-900">Ritmo do mês</h2>
              <span className={`text-base font-semibold ${SITUACAO[g.situacao].classe}`}>{SITUACAO[g.situacao].rotulo}</span>
            </div>
            <div className="relative mt-4 h-3 rounded-full bg-zinc-100" role="img" aria-label={`${formatarPct(g.pct)} da renda já gasto; no ritmo atual, ${formatarPct(g.projecaoPct)} no fim do mês`}>
              <div className="h-3 rounded-full bg-lev-destaque" style={{ width: `${Math.min(100, g.pct)}%` }} />
              <div className="absolute -top-1 h-5 w-0.5 bg-lev-ouro" style={{ left: `${Math.min(99.5, g.projecaoPct)}%` }} />
            </div>
            <p className="mt-3 text-base text-zinc-700">
              Você já gastou {formatarPct(g.pct)} da renda. No ritmo atual, o mês fecha em {formatarReais(g.projecao)} ({formatarPct(g.projecaoPct)}).
            </p>
            <p className="mt-1 text-sm text-zinc-600">A linha dourada é a projeção para o fim do mês.</p>
          </section>
        )}

        <section aria-label="Orçamento por categoria" className={cartao}>
          <h2 className="text-xl font-medium text-zinc-900">Orçamento por categoria</h2>
          {saude.orcamentos.length === 0 ? (
            <p className="mt-2 text-base text-zinc-600">Nenhum teto definido ainda. Toque em ⋮ e em &quot;Orçamentos por categoria&quot;: o Lev sugere o teto pela média dos meses anteriores e avisa quando você chegar perto.</p>
          ) : (
            <ul className="mt-3 divide-y divide-zinc-100">
              {saude.orcamentos.map((o) => (
                <li key={`${o.grupo}/${o.sub ?? ''}`} className="py-3 first:pt-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="text-base text-zinc-900">{o.sub ? `${o.grupo} › ${o.sub}` : o.grupo}</span>
                    <span className="whitespace-nowrap text-base text-zinc-900"><strong>{formatarReais(o.gasto)}</strong> de {formatarReais(o.teto)}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-zinc-100">
                    <div className={`h-1.5 rounded-full ${ESTADO_ORCAMENTO[o.estado].barra}`} style={{ width: `${Math.min(100, Math.max(2, o.pct))}%` }} />
                  </div>
                  <p className={`mt-1 text-sm ${ESTADO_ORCAMENTO[o.estado].texto}`}>
                    {formatarPct(o.pct)}, {ESTADO_ORCAMENTO[o.estado].rotulo}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Reserva de emergência" className={cartao}>
          <h2 className="text-xl font-medium text-zinc-900">Reserva de emergência</h2>
          {saude.reserva ? (
            <>
              <p className="mt-2 text-base text-zinc-700">
                O que você tem investido ({formatarReais(investido)}) cobre{' '}
                <strong>{saude.reserva.meses.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} meses</strong> do seu gasto médio de {formatarReais(saude.reserva.mediaMensal)}.
              </p>
              <p className="mt-1 text-sm text-zinc-600">
                Média dos últimos {saude.reserva.mesesUsados} {saude.reserva.mesesUsados === 1 ? 'mês completo' : 'meses completos'}.
                {saude.reserva.situacao === 'baixa' && ' Uma meta comum é guardar de 3 a 6 meses de gastos.'}
                {saude.reserva.situacao === 'boa' && ' Você está dentro da meta comum de 3 a 6 meses.'}
                {saude.reserva.situacao === 'forte' && ' Acima de 6 meses, a reserva é folgada.'} Conta tudo o que está investido; parte pode não ter resgate imediato.
              </p>
            </>
          ) : (
            <p className="mt-2 text-base text-zinc-600">Ainda não há meses completos de gastos para calcular a média. Isso aparece depois do primeiro mês inteiro lido.</p>
          )}
        </section>

        {saude.cartao && (
          <section aria-label="Peso do cartão" className={cartao}>
            <h2 className="text-xl font-medium text-zinc-900">Peso do cartão</h2>
            <p className="mt-2 text-base text-zinc-700">
              A fatura atual de {formatarReais(saude.cartao.fatura)} equivale a <strong>{formatarPct(saude.cartao.pctRenda)}</strong> da renda mensal.
            </p>
            {saude.cartao.parcelasFuturas > 0 && (
              <p className="mt-1 text-sm text-zinc-600">Há ainda {formatarReais(saude.cartao.parcelasFuturas)} em parcelas futuras conhecidas.</p>
            )}
          </section>
        )}

        <CardConferencia alertas={alertas} />
        <p className="px-1 text-sm text-zinc-600">Estas leituras usam referências comuns de educação financeira e os seus dados. Não substituem a orientação de um profissional.</p>
      </main>
    </>
  )
}
