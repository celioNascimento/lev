import { unstable_rethrow } from 'next/navigation'
import { ListaDeCards } from '@/components/ListaDeCards'
import { diaDeHoje } from '@/lib/financas/periodo'
import { secoesDeCofre, secoesDeCompras, secoesDeVeiculos } from '@/lib/home/modulos'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { criarClienteServidor } from '@/lib/supabase/server'
import { contarItensDoCofre } from '@/services/cofre-contagem'
import { contextoDoQuadro, listarCompras } from '@/services/quadro-repo'
import { atencaoPorVeiculo } from '@/services/veiculos-atencao'
import { listarVeiculos } from '@/services/veiculos-repo'

// Os blocos de módulos da tela inicial: uma prévia do módulo (as primeiras linhas) que leva à tela dele.
// Cada bloco falha sozinho: se a leitura der erro, ele some em vez de derrubar a tela inicial.

// Lê numa função à parte (o desenho fica fora do try): erro de leitura vira "sem bloco".
async function ou<T>(nome: string, ler: () => Promise<T | null>): Promise<T | null> {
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
  const secoes = await ou('a lista de compras', async () => {
    const db = await criarClienteServidor()
    const contexto = await contextoDoQuadro(db)
    return contexto ? secoesDeCompras(await listarCompras(db, contexto.casaId)) : null
  })
  return secoes ? <ListaDeCards secoes={secoes} /> : null
}

// O bloco Veículos: os veículos ativos, com o aviso do que pede atenção. Só adultos (o banco barra os outros).
export async function VeiculosDaHome() {
  const secoes = await ou('os veículos', async () => {
    const db = await criarClienteDoEspaco()
    const veiculos = await listarVeiculos(db)
    const atencoes = await atencaoPorVeiculo(db, veiculos, diaDeHoje())
    return secoesDeVeiculos(veiculos.map((veiculo) => ({ veiculo, atencao: atencoes.get(veiculo.id) ?? 0 })))
  })
  return secoes ? <ListaDeCards secoes={secoes} /> : null
}

// O bloco Cofre de senhas: só quantos itens há guardados (nunca o conteúdo). Só adultos.
export async function CofreDaHome() {
  const secoes = await ou('o cofre', async () => secoesDeCofre(await contarItensDoCofre(await criarClienteDoEspaco())))
  return secoes ? <ListaDeCards secoes={secoes} /> : null
}
