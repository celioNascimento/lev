import { unstable_rethrow } from 'next/navigation'
import { cache } from 'react'
import { FaixaDeUrgencia } from '@/components/FaixaDeUrgencia'
import { ListaDeProximosDias } from '@/components/ListaDeProximosDias'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { lerEspacoDoPedido } from '@/lib/espaco/servidor'
import { faturasParaConfirmar } from '@/lib/financas/confirmar-fatura'
import { diaDeHoje } from '@/lib/financas/periodo'
import type { ItemAtencao } from '@/lib/home/atencao'
import { itensDeAgenda, itensDeAniversarios, itensDeContas, itensDeFaturas, itensDeLembretes, itensDePedidos, itensDeTarefas, itensDeVeiculos } from '@/lib/home/fontes'
import { DIAS_DA_SEMANA, type FonteAtencao } from '@/lib/home/atencao'
import { separarComFaixa } from '@/lib/home/faixa'
import { somarDias } from '@/lib/quadro/agenda'
import type { PapelQuadro } from '@/lib/quadro/compras'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { criarClienteServidor } from '@/lib/supabase/server'
import { montarVencimentos, type VencimentoVisto } from '@/lib/veiculos/vencimentos-tela'
import { lerDatasDaGestao } from '@/services/datas-familia'
import { criarDatasGestaoRepo } from '@/services/datas-familia-repo'
import { listarContasAPagar, listarPagamentosConta } from '@/services/contas-a-pagar-repo'
import { listarCartoes, listarConfigCartoes, listarFaturasMes, listarFaturasPagas } from '@/services/financas-repo'
import { listarConfigCartao } from '@/services/personalizacao-repo'
import { lerFontesFora } from '@/services/home-faixa'
import { criarFaixaRepo } from '@/services/home-faixa-repo'
import { papelDaPessoa } from '@/services/papel-repo'
import { contextoDoQuadro, listarAgenda, listarLembretes, listarMembros, listarPedidos, listarTarefas, listarVistosERespostas } from '@/services/quadro-repo'
import { listarCnh, listarVencimentosDoVeiculo } from '@/services/veiculo-vencimentos-repo'
import { listarVeiculos } from '@/services/veiculos-repo'

type Db = Awaited<ReturnType<typeof criarClienteDoEspaco>>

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

async function dasContas(db: Db, hoje: string): Promise<ItemAtencao[]> {
  const [contas, pagamentos] = await Promise.all([listarContasAPagar(db), listarPagamentosConta(db)])
  return itensDeContas({ contas, pagamentos, hoje })
}

async function dasFaturas(db: Db, hoje: string): Promise<ItemAtencao[]> {
  const [cartoes, casa, porCartao, faturas, pagas] = await Promise.all([listarCartoes(db), listarConfigCartao(db), listarConfigCartoes(db), listarFaturasMes(db), listarFaturasPagas(db)])
  const pendentes = faturasParaConfirmar({ cartoes, casa, porCartao, faturas, pagas, hoje })
  const nomes = Object.fromEntries(cartoes.flatMap((c) => (c.id ? [[c.id, c.nome]] : [])))
  return itensDeFaturas({ pendentes, nomes, hoje })
}

// Veículos de cada um dos ativos e a CNH (que é da pessoa: aparece em Meu e em Tudo, nunca só na Família).
async function dosVeiculos(db: Db, hoje: string): Promise<ItemAtencao[]> {
  const espaco = await lerEspacoDoPedido()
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
async function doQuadro(eu: string, hoje: string): Promise<ItemAtencao[]> {
  const db = await criarClienteServidor()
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
    ...itensDeAgenda({ ...agenda, eu, hoje }),
    ...itensDeLembretes({ lembretes, papel, eu, hoje }),
    ...itensDeTarefas({ tarefas, membros, papel, eu, hoje }),
    ...itensDePedidos({ pedidos, vistos, respostas, membros, papel, eu, hoje }),
  ]
}

// Aniversários da família: só há quando a casa é de família e as datas existem. Falha aqui nunca derruba o resto.
async function dosAniversarios(eu: string, hoje: string): Promise<ItemAtencao[]> {
  const db = await criarClienteServidor()
  const contexto = await contextoDoQuadro(db)
  if (!contexto) return []
  const [membros, datas] = await Promise.all([listarMembros(db, contexto.casaId), lerDatasDaGestao(criarDatasGestaoRepo(db, criarClienteAdmin(), eu), contexto.casaId)])
  return itensDeAniversarios({ membros, datas: datas.porPessoa, casamento: contexto.papel === 'adulto' ? datas.casamento : null, papel: contexto.papel, eu, hoje })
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

// `fora`: as fontes que a pessoa tirou da faixa de urgência (os itens delas vão para "Próximos dias").
type ItensDaHome = { itens: ItemAtencao[]; hoje: string; fora: FonteAtencao[] }

// Junta as fontes UMA vez por pedido (a faixa de urgência e o bloco "Próximos dias" usam os mesmos itens).
// Finanças e veículos são só de adultos; filho e tablet veem apenas o que é do Quadro. O banco (RLS) segue sendo quem barra de verdade.
const lerItens = cache(async (): Promise<ItensDaHome | null> => {
  const usuario = await obterUsuarioAtual()
  if (!usuario) return null
  const hoje = diaDeHoje()
  const db = await criarClienteDoEspaco()
  const papel: PapelQuadro = (await papelDaPessoa(db, usuario.id)) ?? 'adulto'
  const adulto = papel === 'adulto'

  const [fora, contas, faturas, veiculos, quadro, aniversarios] = await Promise.all([
    lerFontesFora(criarFaixaRepo(await criarClienteServidor(), criarClienteAdmin(), usuario.id), papel),
    adulto ? tentar('contas a pagar', () => dasContas(db, hoje)) : [],
    adulto ? tentar('faturas', () => dasFaturas(db, hoje)) : [],
    adulto ? tentar('veículos', () => dosVeiculos(db, hoje)) : [],
    tentar('quadro', () => doQuadro(usuario.id, hoje)),
    tentar('aniversários', () => dosAniversarios(usuario.id, hoje)),
  ])
  return { itens: [...contas, ...faturas, ...veiculos, ...quadro, ...aniversarios], hoje, fora }
})

// A faixa de notificação do topo: atrasado, de hoje ou pedindo resposta. Fica sempre na tela (não é um bloco) e some quando não há nada.
export async function FaixaDaHome() {
  const lido = await lerItens()
  if (!lido) return null
  return <FaixaDeUrgencia urgentes={separarComFaixa(lido.itens, lido.hoje, lido.fora).urgentes} hoje={lido.hoje} />
}

// O bloco "Próximos dias": o resto dos próximos 7 dias, que a pessoa liga, desliga e move.
export async function ProximosDiasDaHome() {
  const lido = await lerItens()
  if (!lido) return null
  return <ListaDeProximosDias itens={separarComFaixa(lido.itens, lido.hoje, lido.fora).proximos} hoje={lido.hoje} />
}
