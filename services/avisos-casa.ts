import { itensDaCasaPorPessoa, type ItensDaCasa, type LembreteAberto, type MembroDaCasa, type TarefaAberta } from '@/lib/quadro/avisos-casa'
import { PREFERENCIAS_PADRAO, type PreferenciasDeAviso } from '@/lib/quadro/avisos-compromissos'

// O que a casa e a família acrescentam ao aviso das 8h: tarefas e lembretes do dia e a contagem de atrasados.
// Sem banco e sem rede aqui: tudo entra por interface, para testar. Roda no cron de 1x por dia, com o cliente de SERVIÇO.

export interface AvisosCasaRepo {
  // Tarefas que ainda não foram feitas, com prazo até `ate` (as de hoje e as atrasadas).
  tarefas(ate: string): Promise<TarefaAberta[]>
  // Lembretes que ainda não foram feitos, com dia até `ate`.
  lembretes(ate: string): Promise<LembreteAberto[]>
  membros(): Promise<MembroDaCasa[]>
}

// Só entra quem mantém ligadas "Casa e família" e "Resumo da manhã" (sem linha guardada = tudo ligado).
export async function montarItensDaCasa(repo: AvisosCasaRepo, preferencias: ReadonlyMap<string, PreferenciasDeAviso>, hoje: string): Promise<Map<string, ItensDaCasa>> {
  const [tarefas, lembretes, membros] = await Promise.all([repo.tarefas(hoje), repo.lembretes(hoje), repo.membros()])
  const itens = itensDaCasaPorPessoa(tarefas, lembretes, membros, hoje)
  for (const userId of [...itens.keys()]) {
    const p = preferencias.get(userId) ?? PREFERENCIAS_PADRAO
    if (!p.casa || !p.resumo) itens.delete(userId)
  }
  return itens
}
