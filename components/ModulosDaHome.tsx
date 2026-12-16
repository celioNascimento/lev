import { unstable_rethrow } from 'next/navigation'
import { ListaDeCards } from '@/components/ListaDeCards'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { diaDeHoje } from '@/lib/financas/periodo'
import { horaDeAgora } from '@/lib/home/modulos'
import type { SecaoLista } from '@/lib/lista-padrao'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { criarClienteServidor } from '@/lib/supabase/server'
import { secoesDaListaDeCompras, secoesDoCofreDaHome, secoesDoProximoCompromissoDaHome, secoesDosVeiculosDaHome } from '@/services/home-modulos'

// Os blocos de módulos da tela inicial: uma prévia do módulo (as primeiras linhas) que leva à tela dele.
// A leitura está em `services/home-modulos.ts` (a mesma que o widget usa); aqui só se escolhem os clientes pelo login dos cookies.
// Cada bloco falha sozinho: se a leitura der erro, ele some em vez de derrubar a tela inicial.

// Lê numa função à parte (o desenho fica fora do try): erro de leitura vira "sem bloco".
async function ou(nome: string, ler: () => Promise<SecaoLista[] | null>): Promise<SecaoLista[] | null> {
  try {
    return await ler()
  } catch (e) {
    unstable_rethrow(e)
    console.error(`falha ao ler ${nome} para a tela inicial:`, e instanceof Error ? e.message : 'erro desconhecido')
    return null
  }
}

// O bloco Lista de compras: o que falta comprar. A lista é da casa de família (vale em qualquer espaço, para qualquer papel).
export async function ComprasDaHome() {
  const secoes = await ou('a lista de compras', async () => secoesDaListaDeCompras(await criarClienteServidor()))
  return secoes ? <ListaDeCards secoes={secoes} /> : null
}

// O bloco Veículos: os veículos ativos, com o aviso do que pede atenção. Só adultos (o banco barra os outros).
export async function VeiculosDaHome() {
  const secoes = await ou('os veículos', async () => secoesDosVeiculosDaHome(await criarClienteDoEspaco(), diaDeHoje()))
  return secoes ? <ListaDeCards secoes={secoes} /> : null
}

// O bloco Cofre de senhas: só quantos itens há guardados (nunca o conteúdo). Só adultos.
export async function CofreDaHome() {
  const secoes = await ou('o cofre', async () => secoesDoCofreDaHome(await criarClienteDoEspaco()))
  return secoes ? <ListaDeCards secoes={secoes} /> : null
}

// O bloco Próximo compromisso: o próximo da agenda da família (vale em qualquer espaço e papel; o banco só entrega o que a pessoa pode ver).
export async function ProximoCompromissoDaHome() {
  const secoes = await ou('o próximo compromisso', async () => {
    const usuario = await obterUsuarioAtual()
    return usuario ? secoesDoProximoCompromissoDaHome(await criarClienteServidor(), diaDeHoje(), horaDeAgora(), usuario.id) : null
  })
  return secoes ? <ListaDeCards secoes={secoes} /> : null
}
