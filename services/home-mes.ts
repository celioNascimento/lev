// Lê, para o widget, o caixa do mês atual (entrou, saiu da conta, fatura e o que sobrou): a mesma conta da aba Mês
// (components/ContasDoMes.tsx, que usa `resumoCaixa`). Recebe o cliente do banco já filtrado pelo espaço (Meu, Família ou Tudo);
// o banco (RLS) segue sendo quem barra de verdade. Quem chama protege contra falha (cada cartão do widget falha sozinho).

import type { SupabaseClient } from '@supabase/supabase-js'
import { resumoCaixa, type ResumoCaixa } from '@/lib/financas/caixa'
import { faturaEmAbertoDaCasa } from '@/lib/financas/cartao-fatura'
import { comFechamentos, configEfetiva, proximoVencimento, type ConfigFatura } from '@/lib/financas/fatura'
import { deslocarMes, inicioBusca } from '@/lib/financas/periodo'
import type { RegraUsuario, TransacaoBruta } from '@/lib/financas/tipos'
import { montarBlocoDoMes, type BlocoDoMes } from '@/lib/home/mes-bloco'
import { listarCartoes, listarFaturasMes, listarFaturasPagas, listarTransacoes } from '@/services/financas-repo'
import { carregarCategorias, listarConfigCartao } from '@/services/personalizacao-repo'

// O que as contas do mês precisam: os lançamentos (de `mesesAtras` meses antes até hoje), a configuração do cartão, a fatura em aberto e as regras de categoria.
export type BaseDoMes = { transacoes: TransacaoBruta[]; config: ConfigFatura; faturaAberta: number | null; regras: RegraUsuario[] }

// `mes` (AAAA-MM) e `hojeDia` (AAAA-MM-DD) vêm de quem chama, para a conta ser a mesma em todo o pedido do widget.
// `filtrar` (opcional) tira lançamentos ANTES de qualquer conta (fatura em aberto e caixa). O Muse usa para nunca somar presente oculto.
// `mesesAtras`: 3 como na aba Mês (o pagamento da fatura pode ter sido feito até um mês antes); o bloco da Home pede mais, para o gráfico dos 6 meses.
export async function lerBaseDoMes(db: SupabaseClient, mes: string, hojeDia: string, filtrar: (t: TransacaoBruta[]) => TransacaoBruta[] = (t) => t, mesesAtras = 3): Promise<BaseDoMes> {
  const [cartoes, configUsuario, faturasDigitadas, faturasPagas, categorias, todas] = await Promise.all([
    listarCartoes(db),
    listarConfigCartao(db),
    listarFaturasMes(db),
    listarFaturasPagas(db),
    carregarCategorias(db),
    listarTransacoes(db, inicioBusca(deslocarMes(mes, -mesesAtras))),
  ])
  const transacoes = filtrar(todas)
  const config = comFechamentos(
    configEfetiva(configUsuario, { fechamentoISO: cartoes[0]?.fechamento, vencimentoISO: cartoes[0]?.vencimento }),
    faturasDigitadas.filter((f) => f.contaId === cartoes[0]?.id),
  )
  const faturaAberta = faturaEmAbertoDaCasa({
    transacoes,
    cartoes: cartoes.flatMap((c) => (c.id ? [{ id: c.id, faturaAtual: c.faturaAtual }] : [])),
    mes: proximoVencimento(hojeDia, config).slice(0, 7),
    hoje: hojeDia,
    config,
    digitadas: faturasDigitadas,
    pagas: faturasPagas,
  })
  return { transacoes, config, faturaAberta, regras: categorias.regras }
}

export async function lerCaixaDoMes(db: SupabaseClient, mes: string, hojeDia: string, filtrar: (t: TransacaoBruta[]) => TransacaoBruta[] = (t) => t): Promise<ResumoCaixa> {
  const base = await lerBaseDoMes(db, mes, hojeDia, filtrar)
  return resumoCaixa(base.transacoes, mes, hojeDia, base.config, base.faturaAberta, base.regras)
}

// O bloco "Como está o mês" da Home: as mesmas contas da aba Mês (caixa e "onde o dinheiro foi") mais o "sobrou" dos últimos 6 meses.
export async function lerBlocoDoMes(db: SupabaseClient, mes: string, hojeDia: string): Promise<BlocoDoMes | null> {
  const base = await lerBaseDoMes(db, mes, hojeDia, undefined, 8)
  return montarBlocoDoMes({ transacoes: base.transacoes, mes, hoje: hojeDia, config: base.config, faturaAberta: base.faturaAberta, regras: base.regras })
}
