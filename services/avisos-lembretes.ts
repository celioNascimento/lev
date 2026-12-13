import { somarDias } from '@/lib/quadro/agenda'
import type { MembroDaCasa } from '@/lib/quadro/avisos-casa'
import { PREFERENCIAS_PADRAO, type Agora } from '@/lib/quadro/avisos-compromissos'
import { lembretesNaHora, type LembreteParaAvisar } from '@/lib/quadro/avisos-lembretes'
import type { AvisosCompromissosRepo } from './avisos-compromissos'
import type { Avisar } from './quadro-avisos'

// Aviso do lembrete na hora marcada. Sem banco e sem rede aqui: tudo entra por interfaces, para testar.
// Roda junto com os avisos de compromisso (cron de 5 minutos) e reaproveita a tabela de envios, então nunca repete.

export interface LembretesDaHoraRepo {
  // Lembretes ainda não feitos, com hora, de `de` até `ate` (a janela pode cruzar a meia-noite).
  lembretesDoPeriodo(de: string, ate: string): Promise<LembreteParaAvisar[]>
  membros(): Promise<MembroDaCasa[]>
}

// Devolve quantos lembretes foram avisados de fato (chave nova). Só vale para quem mantém ligada "Casa e família".
export async function enviarAvisosDeLembretes(
  envios: Pick<AvisosCompromissosRepo, 'preferencias' | 'reservar'>,
  repo: LembretesDaHoraRepo,
  avisar: Avisar,
  agora: Agora,
): Promise<number> {
  const [lembretes, membros] = await Promise.all([repo.lembretesDoPeriodo(somarDias(agora.dia, -1), agora.dia), repo.membros()])
  const candidatos = lembretesNaHora(lembretes, membros, agora)
  if (candidatos.length === 0) return 0

  const preferencias = await envios.preferencias()
  const querem = candidatos.filter((c) => (preferencias.get(c.userId) ?? PREFERENCIAS_PADRAO).casa)
  const novos = await envios.reservar(querem.map((c) => ({ userId: c.userId, chave: c.chave })))
  const novo = new Set(novos.map((n) => `${n.userId}\u0000${n.chave}`))

  let avisados = 0
  for (const c of querem) {
    if (!novo.has(`${c.userId}\u0000${c.chave}`)) continue
    avisados += 1
    await avisar([c.userId], c.aviso)
  }
  return avisados
}
