import { unstable_rethrow } from 'next/navigation'
import { ListaDeCards } from '@/components/ListaDeCards'
import { diaDeHoje } from '@/lib/financas/periodo'
import { DIAS_DA_SEMANA } from '@/lib/home/atencao'
import { ocorrenciasEntre, somarDias } from '@/lib/quadro/agenda'
import { secoesDeCofre, secoesDeCompras, secoesDeVeiculos, secoesDoProximoCompromisso } from '@/lib/home/modulos'
import { criarClienteDoEspaco } from '@/lib/supabase/leitura'
import { criarClienteServidor } from '@/lib/supabase/server'
import { contarItensDoCofre } from '@/services/cofre-contagem'
import { contextoDoQuadro, listarAgenda, listarCompras } from '@/services/quadro-repo'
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

// Hora de agora ("HH:MM") no fuso de São Paulo, para o compromisso de hoje que já passou não aparecer como "próximo".
const horaDeAgora = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date())

// O bloco Próximo compromisso: o próximo da agenda da família (vale em qualquer espaço e papel; o banco só entrega o que a pessoa pode ver).
export async function ProximoCompromissoDaHome() {
  const secoes = await ou('o próximo compromisso', async () => {
    const db = await criarClienteServidor()
    const contexto = await contextoDoQuadro(db)
    if (!contexto) return null
    const hoje = diaDeHoje()
    const { compromissos } = await listarAgenda(db, contexto.casaId, hoje, somarDias(hoje, DIAS_DA_SEMANA))
    return secoesDoProximoCompromisso(ocorrenciasEntre(compromissos, hoje, somarDias(hoje, DIAS_DA_SEMANA)), hoje, horaDeAgora())
  })
  return secoes ? <ListaDeCards secoes={secoes} /> : null
}
