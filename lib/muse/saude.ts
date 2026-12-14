// A Saúde financeira do Levia no formato do Muse (docs/passagem-muse-saude-veiculos.md). Só regras puras: o que sai passa pela lista branca, peça por peça.
// É a mesma conta da aba Saúde (`avaliarSaude`); o Levia calcula e o Muse só explica. Nada de saldo nem valor investido: a reserva sai só como
// meses cobertos e faixa. Os orçamentos em alerta são os mesmos 5 de maior percentual usado que a tela mostra.
import type { Saude } from '@/lib/financas/saude'
import { aplicarListaBranca, aplicarListaBrancaEmLista } from './lista-branca'

export const ORCAMENTOS_NA_SAUDE = 5

export function saudeParaOMuse(s: Saude, extra: { mes: string; conferirPendentes: number }): Record<string, unknown> {
  return {
    ...aplicarListaBranca('saude', {
      mes: extra.mes,
      semRenda: s.semRenda,
      gastoPct: s.gastoDaRenda?.pct ?? null,
      projecaoPct: s.gastoDaRenda?.projecaoPct ?? null,
      ritmo: s.gastoDaRenda?.situacao ?? null,
      reservaMeses: s.reserva?.meses ?? null,
      reservaFaixa: s.reserva?.situacao ?? null,
      cartaoPctRenda: s.cartao?.pctRenda ?? null,
      cartaoParcelasFuturas: s.cartao?.parcelasFuturas ?? null,
      conferirPendentes: extra.conferirPendentes,
      orcamentosPerto: s.orcamentos.filter((o) => o.estado === 'perto').length,
      orcamentosEstourados: s.orcamentos.filter((o) => o.estado === 'estourou').length,
    }),
    orcamentosEmAlerta: aplicarListaBrancaEmLista(
      'saude-orcamentos',
      s.orcamentos.slice(0, ORCAMENTOS_NA_SAUDE).map((o) => ({ grupo: o.grupo, sub: o.sub ?? null, teto: o.teto, gasto: o.gasto, percentualUsado: o.pct, estado: o.estado })),
    ),
  }
}
