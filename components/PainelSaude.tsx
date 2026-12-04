import Link from 'next/link'
import { FormRenda } from '@/components/FormulariosSaude'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { ConfiguracaoSaude } from '@/components/ConfiguracaoSaude'
import { formatarPct, formatarReais } from '@/lib/financas/formatar'
import { ACOES_POR_MODULO, type SecaoMenu } from '@/lib/menu-lev'
import type { Saude } from '@/lib/financas/saude'

// `conferir`: quantos pontos a Conferência encontrou (a lista em si mora em /contas/conferencia).
type Props = { saude: Saude; renda: number | null; investido: number; mesAtual: string; conferir: number }

// O ⋮ da Saúde: Orçamentos e Conferência primeiro (esta com o contador), depois as ações de sempre de Contas.
const acoesDaSaude = (conferir: number): SecaoMenu[] => [
  {
    titulo: null,
    itens: [
      { rotulo: 'Orçamentos por categoria', href: '/contas/orcamentos', icone: 'orcamento' },
      { rotulo: conferir > 0 ? `Conferir lançamentos (${conferir})` : 'Conferir lançamentos', href: '/contas/conferencia', icone: 'conferir' },
    ],
  },
  ...ACOES_POR_MODULO.contas,
]

// Quantos orçamentos aparecem na Saúde; o resto fica na tela Orçamentos (link "Ver todos").
const LIMITE_ORCAMENTOS = 5

const SITUACAO = {
  tranquilo: { rotulo: 'Tranquilo', classe: 'text-lev-verde' },
  atencao: { rotulo: 'Atenção', classe: 'text-amber-800' },
  estourado: { rotulo: 'Acima da renda', classe: 'text-lev-vermelho' },
} as const

const ESTADO_ORCAMENTO = {
  ok: { rotulo: 'dentro do teto', barra: 'bg-lev-azul', texto: 'text-zinc-600', rotuloLinha: 'text-zinc-900' },
  perto: { rotulo: 'perto do teto', barra: 'bg-lev-ouro', texto: 'text-amber-800', rotuloLinha: 'font-medium text-zinc-900' },
  estourou: { rotulo: 'acima do teto', barra: 'bg-lev-vermelho', texto: 'text-lev-vermelho', rotuloLinha: 'font-medium text-zinc-900' },
} as const

const RESERVA = {
  baixa: 'Abaixo da meta comum de 3 a 6 meses.',
  boa: 'Dentro da meta comum de 3 a 6 meses.',
  forte: 'Acima de 6 meses: reserva folgada.',
} as const

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'

export function PainelSaude({ saude, renda, investido, mesAtual, conferir }: Props) {
  const g = saude.gastoDaRenda
  const restante = g?.restante ?? 0
  const orcamentos = saude.orcamentos
  const visiveis = orcamentos.slice(0, LIMITE_ORCAMENTOS)
  const emAlerta = orcamentos.filter((o) => o.estado !== 'ok').length

  return (
    <>
      <CabecalhoModulo
        rotulo="Saúde financeira"
        titulo="Saúde financeira"
        acoes={acoesDaSaude(conferir)}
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

        <section aria-label="Orçamento por categoria" className={cartao}>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-xl font-medium text-zinc-900">Orçamento por categoria</h2>
            {orcamentos.length > 0 && (
              <span className={`whitespace-nowrap text-sm ${emAlerta > 0 ? 'font-medium text-amber-800' : 'text-zinc-600'}`}>
                {emAlerta > 0 ? `${emAlerta} em alerta` : 'Tudo certo'}
              </span>
            )}
          </div>
          {orcamentos.length === 0 ? (
            <p className="mt-2 text-base text-zinc-600">Nenhum teto definido ainda. Toque em ⋮ e em &quot;Orçamentos por categoria&quot;: o Lev sugere o teto pela média dos meses anteriores e avisa quando você chegar perto.</p>
          ) : (
            <>
              <ul className="mt-3 divide-y divide-zinc-100">
                {visiveis.map((o) => (
                  <li key={`${o.grupo}/${o.sub ?? ''}`} className="py-3 first:pt-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className={`text-base ${ESTADO_ORCAMENTO[o.estado].rotuloLinha}`}>{o.sub ? `${o.grupo} › ${o.sub}` : o.grupo}</span>
                      <span className="whitespace-nowrap text-base tabular-nums text-zinc-900"><strong>{formatarReais(o.gasto)}</strong> de {formatarReais(o.teto)}</span>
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
              {orcamentos.length > LIMITE_ORCAMENTOS && (
                <Link href="/contas/orcamentos" className="mt-2 inline-block text-base font-medium text-lev-destaque">
                  Ver todos os orçamentos ({orcamentos.length}) ›
                </Link>
              )}
            </>
          )}
        </section>

        {g && (
          <section aria-label="Ritmo do mês" className={cartao}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-xl font-medium text-zinc-900">Ritmo do mês</h2>
              <span className={`text-base font-semibold ${SITUACAO[g.situacao].classe}`}>{SITUACAO[g.situacao].rotulo}</span>
            </div>
            <div className="relative mt-3 h-3 rounded-full bg-zinc-100" role="img" aria-label={`${formatarPct(g.pct)} da renda já gasto; no ritmo atual, ${formatarPct(g.projecaoPct)} no fim do mês`}>
              <div className="h-3 rounded-full bg-lev-destaque" style={{ width: `${Math.min(100, g.pct)}%` }} />
              <div className="absolute -top-1 h-5 w-0.5 bg-lev-ouro" style={{ left: `${Math.min(99.5, g.projecaoPct)}%` }} />
            </div>
            <p className="mt-2 text-sm text-zinc-600">
              {formatarPct(g.pct)} da renda. Projeção do fim do mês (linha dourada): <span className="tabular-nums">{formatarReais(g.projecao)}</span> ({formatarPct(g.projecaoPct)}).
            </p>
          </section>
        )}

        <section aria-label="Outras leituras" className={cartao}>
          <h2 className="text-xl font-medium text-zinc-900">Outras leituras</h2>
          <div className="mt-3 divide-y divide-zinc-100">
            <div className="pb-4">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-base text-zinc-900">Reserva de emergência</span>
                {saude.reserva && <strong className="whitespace-nowrap text-xl tabular-nums text-zinc-900">{saude.reserva.meses.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} meses</strong>}
              </div>
              {saude.reserva ? (
                <>
                  <p className="mt-1 text-sm text-zinc-600">
                    O investido ({formatarReais(investido)}) cobre o gasto médio de {formatarReais(saude.reserva.mediaMensal)}. {RESERVA[saude.reserva.situacao]}
                  </p>
                  <details className="mt-1 text-sm text-zinc-600">
                    <summary className="cursor-pointer text-lev-destaque">Saiba mais</summary>
                    <p className="mt-1">
                      Média dos últimos {saude.reserva.mesesUsados} {saude.reserva.mesesUsados === 1 ? 'mês completo' : 'meses completos'}. Conta tudo o que está investido; parte pode não ter resgate imediato.
                    </p>
                  </details>
                </>
              ) : (
                <p className="mt-1 text-sm text-zinc-600">Ainda não há meses completos de gastos para calcular a média. Isso aparece depois do primeiro mês inteiro lido.</p>
              )}
            </div>

            {saude.cartao && (
              <div className="pt-4">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-base text-zinc-900">Peso do cartão</span>
                  <strong className="whitespace-nowrap text-xl tabular-nums text-zinc-900">{formatarPct(saude.cartao.pctRenda)}</strong>
                </div>
                <p className="mt-1 text-sm text-zinc-600">
                  A fatura atual de {formatarReais(saude.cartao.fatura)} é essa parte da renda mensal.
                  {saude.cartao.parcelasFuturas > 0 && ` Há ainda ${formatarReais(saude.cartao.parcelasFuturas)} em parcelas futuras conhecidas.`}
                </p>
              </div>
            )}
          </div>
        </section>

        <p className="px-1 text-sm text-zinc-600">Estas leituras usam referências comuns de educação financeira e os seus dados. Não substituem a orientação de um profissional.</p>
      </main>
    </>
  )
}
