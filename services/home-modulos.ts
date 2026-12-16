// Lê, para a tela inicial e para o widget, os blocos de módulos: lista de compras, veículos, cofre e próximo compromisso.
// Não conhece cookies nem a tela: recebe os clientes do banco já escolhidos por quem chama. O banco (RLS) segue sendo quem barra de verdade.
// Cada leitura devolve as linhas no modelo de lista do Levia (ou nulo quando não há o que mostrar); quem chama decide o que fazer se der erro.

import type { SupabaseClient } from '@supabase/supabase-js'
import { DIAS_DA_SEMANA } from '@/lib/home/atencao'
import { soOsMeus } from '@/lib/quadro/para-quem'
import { secoesDeCofre, secoesDeCompras, secoesDeVeiculos, secoesDoProximoCompromisso } from '@/lib/home/modulos'
import type { SecaoLista } from '@/lib/lista-padrao'
import { ocorrenciasEntre, somarDias } from '@/lib/quadro/agenda'
import { contarItensDoCofre } from '@/services/cofre-contagem'
import { contextoDoQuadro, listarAgenda, listarCompras } from '@/services/quadro-repo'
import { atencaoPorVeiculo } from '@/services/veiculos-atencao'
import { listarVeiculos } from '@/services/veiculos-repo'

// A lista de compras é da casa de família: vale em qualquer espaço e para qualquer papel (por isso o cliente SEM filtro de espaço).
export async function secoesDaListaDeCompras(dbSemFiltro: SupabaseClient): Promise<SecaoLista[] | null> {
  const contexto = await contextoDoQuadro(dbSemFiltro)
  return contexto ? secoesDeCompras(await listarCompras(dbSemFiltro, contexto.casaId)) : null
}

// Os veículos ativos, com o aviso do que pede atenção. Só adultos (o banco barra os outros). Usa o cliente com o filtro de espaço.
export async function secoesDosVeiculosDaHome(db: SupabaseClient, hoje: string): Promise<SecaoLista[]> {
  const veiculos = await listarVeiculos(db)
  const atencoes = await atencaoPorVeiculo(db, veiculos, hoje)
  return secoesDeVeiculos(veiculos.map((veiculo) => ({ veiculo, atencao: atencoes.get(veiculo.id) ?? 0 })))
}

// Só quantos itens há no cofre (nunca o conteúdo). Só adultos.
export async function secoesDoCofreDaHome(db: SupabaseClient): Promise<SecaoLista[]> {
  return secoesDeCofre(await contarItensDoCofre(db))
}

// O próximo compromisso da agenda da família (vale em qualquer espaço e papel; o banco só entrega o que a pessoa pode ver).
// `agora` é a hora de hoje ("HH:MM", fuso de São Paulo), para o compromisso que já passou não aparecer como "próximo".
// `eu` é quem está olhando: o compromisso que ele marcou para outro adulto aparece na agenda do Quadro, mas não aqui (só o que é dele).
export async function secoesDoProximoCompromissoDaHome(dbSemFiltro: SupabaseClient, hoje: string, agora: string, eu: string): Promise<SecaoLista[] | null> {
  const contexto = await contextoDoQuadro(dbSemFiltro)
  if (!contexto) return null
  const fim = somarDias(hoje, DIAS_DA_SEMANA)
  const { compromissos } = await listarAgenda(dbSemFiltro, contexto.casaId, hoje, fim)
  return secoesDoProximoCompromisso(ocorrenciasEntre(soOsMeus(compromissos, eu), hoje, fim), hoje, agora)
}
