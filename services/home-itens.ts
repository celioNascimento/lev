// Lê, para a tela inicial e para o widget, tudo o que "pede atenção": contas, faturas, veículos, Quadro e aniversários.
// Não conhece cookies nem a tela: recebe os clientes do banco e o espaço já decididos por quem chama
// (a tela inicial usa o login dos cookies; o widget usa o login do próprio aparelho). O banco (RLS) segue sendo quem barra de verdade.

import type { SupabaseClient } from '@supabase/supabase-js'
import { unstable_rethrow } from 'next/navigation'
import type { Espaco } from '@/lib/espaco/espaco'
import { faturasParaConfirmar } from '@/lib/financas/confirmar-fatura'
import { DIAS_DA_SEMANA, type FonteAtencao, type ItemAtencao } from '@/lib/home/atencao'
import { horaDeAgora } from '@/lib/home/modulos'
import { soOsMeus } from '@/lib/quadro/para-quem'
import { itensDeAgenda, itensDeAniversarios, itensDeConciliacao, itensDeContas, itensDeFaturas, itensDeLembretes, itensDePedidos, itensDePedidosDoMuse, itensDeTarefas, itensDeVeiculos } from '@/lib/home/fontes'
import { somarDias } from '@/lib/quadro/agenda'
import type { PapelQuadro } from '@/lib/quadro/compras'
import { montarVencimentos, type VencimentoVisto } from '@/lib/veiculos/vencimentos-tela'
import { lerDatasDaGestao } from '@/services/datas-familia'
import { criarDatasGestaoRepo } from '@/services/datas-familia-repo'
import { criarConciliacaoRepo } from '@/services/conciliacao-repo'
import { paresSuspeitosDaConferencia } from '@/services/conciliacao-pares'
import { listarContasAPagar, listarPagamentosConta } from '@/services/contas-a-pagar-repo'
import { listarCartoes, listarConfigCartoes, listarFaturasMes, listarFaturasPagas } from '@/services/financas-repo'
import { listarConfigCartao } from '@/services/personalizacao-repo'
import { lerFontesFora } from '@/services/home-faixa'
import { criarFaixaRepo } from '@/services/home-faixa-repo'
import { papelDaPessoa } from '@/services/papel-repo'
import { contextoDoQuadro, listarAgenda, listarLembretes, listarMembros, listarPedidos, listarTarefas, listarVistosERespostas } from '@/services/quadro-repo'
import { pedidosPendentesDoDono } from '@/services/muse-decisoes'
import { criarDecisoesRepo } from '@/services/muse-decisoes-repo'
import { listarCnh, listarVencimentosDoVeiculo } from '@/services/veiculo-vencimentos-repo'
import { listarVeiculos } from '@/services/veiculos-repo'

export type ClientesDaHome = {
  // Com o login da pessoa e já filtrado pelo espaço escolhido (Meu, Família ou Tudo).
  db: SupabaseClient
  // Com o login da pessoa e SEM o filtro de espaço: o Quadro vale em qualquer espaço.
  dbSemFiltro: SupabaseClient
  // Chave de serviço, só para o que o banco não deixa a pessoa ler direto (datas da gestão, preferências da faixa).
  admin: SupabaseClient
}

// `incluirMuse`: só a tela inicial do site pede os pedidos do Muse. O widget Android não mostra pedidos do Muse (decisão de 12/12).
export type EntradaDaHome = { clientes: ClientesDaHome; usuarioId: string; espaco: Espaco; hoje: string; incluirMuse?: boolean; agora?: string }

// `fora`: as fontes que a pessoa tirou da faixa de urgência (os itens delas vão para "Próximos dias").
export type ItensDaHome = { itens: ItemAtencao[]; hoje: string; fora: FonteAtencao[]; papel: PapelQuadro }

// Cada fonte tem a própria proteção: se uma falhar (tabela que ainda não existe, erro de rede), só ela some da lista.
// Erros internos do Next (redirect, sinais de API dinâmica) não podem ser engolidos.
async function tentar(nome: string, ler: () => Promise<ItemAtencao[]>): Promise<ItemAtencao[]> {
  try {
    return await ler()
  } catch (e) {
    unstable_rethrow(e)
    console.error(`falha ao ler "${nome}" para a tela inicial:`, e instanceof Error ? e.message : 'erro desconhecido')
    return []
  }
}

// Dentro do Quadro, cada leitura também falha sozinha (um módulo do Quadro sem migration não esconde os outros).
async function tentarVazio<T>(ler: () => Promise<T>, vazio: T): Promise<T> {
  try {
    return await ler()
  } catch (e) {
    unstable_rethrow(e)
    return vazio
  }
}

async function dasContas(db: SupabaseClient, hoje: string): Promise<ItemAtencao[]> {
  const [contas, pagamentos] = await Promise.all([listarContasAPagar(db), listarPagamentosConta(db)])
  return itensDeContas({ contas, pagamentos, hoje })
}

async function dasFaturas(db: SupabaseClient, hoje: string): Promise<ItemAtencao[]> {
  const [cartoes, casa, porCartao, faturas, pagas] = await Promise.all([listarCartoes(db), listarConfigCartao(db), listarConfigCartoes(db), listarFaturasMes(db), listarFaturasPagas(db)])
  const pendentes = faturasParaConfirmar({ cartoes, casa, porCartao, faturas, pagas, hoje })
  const nomes = Object.fromEntries(cartoes.flatMap((c) => (c.id ? [[c.id, c.nome]] : [])))
  return itensDeFaturas({ pendentes, nomes, hoje })
}

// Lançamentos à mão que o banco parece ter trazido também: só a contagem, o detalhe está na Conferência.
async function dosPares(db: SupabaseClient, admin: SupabaseClient, hoje: string): Promise<ItemAtencao[]> {
  const pares = await paresSuspeitosDaConferencia(db, criarConciliacaoRepo(db, admin))
  return itensDeConciliacao({ pares: pares.length, hoje })
}

// Veículos de cada um dos ativos e a CNH (que é da pessoa: aparece em Meu e em Tudo, nunca só na Família).
async function dosVeiculos(db: SupabaseClient, espaco: Espaco, hoje: string): Promise<ItemAtencao[]> {
  const [veiculos, cnh] = await Promise.all([listarVeiculos(db), espaco === 'familia' ? null : listarCnh(db)])
  const vistos: { veiculo: string | null; vencimento: VencimentoVisto }[] = []
  const porVeiculo = await Promise.all(
    veiculos
      .filter((v) => !v.arquivado)
      .map(async (v) => {
        try {
          return montarVencimentos({ ...(await listarVencimentosDoVeiculo(db, v.id)), hoje }).itens.map((vencimento) => ({ veiculo: v.apelido, vencimento }))
        } catch {
          return [] // um veículo com leitura falha não derruba os outros
        }
      }),
  )
  vistos.push(...porVeiculo.flat())
  if (cnh) vistos.push(...montarVencimentos({ ...cnh, hoje }).itens.map((vencimento) => ({ veiculo: null, vencimento })))
  return itensDeVeiculos({ vencimentos: vistos })
}

// O Quadro é só da casa de família e vale em qualquer espaço (não usa o seletor Tudo/Meu/Família).
async function doQuadro(db: SupabaseClient, eu: string, hoje: string, agora: string): Promise<ItemAtencao[]> {
  const contexto = await contextoDoQuadro(db)
  if (!contexto) return []
  const { casaId, papel } = contexto
  const fim = somarDias(hoje, DIAS_DA_SEMANA)
  const [agenda, lembretes, tarefas, membros, pedidos] = await Promise.all([
    tentarVazio(() => listarAgenda(db, casaId, hoje, fim), { compromissos: [], convites: [] }),
    tentarVazio(() => listarLembretes(db, casaId, hoje), []),
    tentarVazio(() => listarTarefas(db, casaId, hoje), []),
    tentarVazio(() => listarMembros(db, casaId), []),
    papel === 'adulto' ? tentarVazio(() => listarPedidos(db, casaId), []) : Promise.resolve([]),
  ])
  const abertos = pedidos.filter((p) => p.situacao === 'aberto' || p.situacao === 'conversar')
  const { vistos, respostas } = abertos.length > 0 ? await tentarVazio(() => listarVistosERespostas(db, casaId, abertos.map((p) => p.id)), { vistos: [], respostas: [] }) : { vistos: [], respostas: [] }
  return [
    // O compromisso que a pessoa marcou para outro adulto fica só na agenda do Quadro (não entra em "Próximos dias").
    ...itensDeAgenda({ ...agenda, compromissos: soOsMeus(agenda.compromissos, eu), eu, hoje, agora }),
    ...itensDeLembretes({ lembretes, papel, eu, hoje }),
    ...itensDeTarefas({ tarefas, membros, papel, eu, hoje }),
    ...itensDePedidos({ pedidos, vistos, respostas, membros, papel, eu, hoje }),
  ]
}

// Aniversários da família: só há quando a casa é de família e as datas existem. Falha aqui nunca derruba o resto.
async function dosAniversarios(db: SupabaseClient, admin: SupabaseClient, eu: string, hoje: string): Promise<ItemAtencao[]> {
  const contexto = await contextoDoQuadro(db)
  if (!contexto) return []
  const [membros, datas] = await Promise.all([listarMembros(db, contexto.casaId), lerDatasDaGestao(criarDatasGestaoRepo(db, admin, eu), contexto.casaId)])
  return itensDeAniversarios({ membros, datas: datas.porPessoa, casamento: contexto.papel === 'adulto' ? datas.casamento : null, papel: contexto.papel, eu, hoje })
}

// Pedidos do Muse que esperam a confirmação desta pessoa (só adulto). Falha aqui nunca derruba o resto.
async function dosPedidosDoMuse(admin: SupabaseClient, eu: string, hoje: string): Promise<ItemAtencao[]> {
  const pedidos = await pedidosPendentesDoDono(criarDecisoesRepo(admin), eu, new Date())
  return itensDePedidosDoMuse({ pedidos, hoje })
}

// Junta as fontes. Finanças e veículos são só de adultos; filho e tablet veem apenas o que é do Quadro.
export async function lerItensDaHome({ clientes, usuarioId, espaco, hoje, incluirMuse = false, agora = horaDeAgora() }: EntradaDaHome): Promise<ItensDaHome> {
  const { db, dbSemFiltro, admin } = clientes
  const papel: PapelQuadro = (await papelDaPessoa(db, usuarioId)) ?? 'adulto'
  const adulto = papel === 'adulto'

  const [fora, contas, faturas, veiculos, quadro, aniversarios, muse, pares] = await Promise.all([
    lerFontesFora(criarFaixaRepo(dbSemFiltro, admin, usuarioId), papel),
    adulto ? tentar('contas a pagar', () => dasContas(db, hoje)) : [],
    adulto ? tentar('faturas', () => dasFaturas(db, hoje)) : [],
    adulto ? tentar('veículos', () => dosVeiculos(db, espaco, hoje)) : [],
    tentar('quadro', () => doQuadro(dbSemFiltro, usuarioId, hoje, agora)),
    tentar('aniversários', () => dosAniversarios(dbSemFiltro, admin, usuarioId, hoje)),
    adulto && incluirMuse ? tentar('pedidos do Muse', () => dosPedidosDoMuse(admin, usuarioId, hoje)) : [],
    adulto ? tentar('lançamentos repetidos', () => dosPares(db, admin, hoje)) : [],
  ])
  return { itens: [...contas, ...faturas, ...veiculos, ...quadro, ...aniversarios, ...muse, ...pares], hoje, fora, papel }
}
