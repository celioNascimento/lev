import type { Aviso } from '@/lib/financas/contas-a-pagar-push'
import type { MembroDaCasa } from './avisos-casa'
import { avisoDoLembreteNaHora } from './avisos'
import type { Agora } from './avisos-compromissos'
import type { Lembrete } from './lembretes'
import { podeReceberTarefa } from './tarefas'

// Regras puras do aviso do lembrete NA HORA MARCADA (sem banco, sem rede, sem relógio: quem chama diz que horas são).
// Decisão do Célio (13/12): lembrete com hora avisa na hora marcada E continua no resumo das 8h.
//  - Recebe só o responsável, que ainda é adulto ou filho da casa (o tablet nunca). Vale a chave "Casa e família".
//  - Sai quando a hora chega e enquanto o cron ainda estiver dentro da janela abaixo; depois disso o aviso já não serve e não sai.
//  - Lembrete já feito ou sem hora não entra. Na repetição, `dia` já é a próxima vez, então a chave muda a cada vez.
//  - Na tela bloqueada: só o título e a hora.

// Quanto tempo depois da hora o aviso ainda sai (se o cron atrasar ou falhar numa rodada). Passou disso, o lembrete só fica no Quadro.
export const JANELA_DO_LEMBRETE_EM_MINUTOS = 30

export type LembreteParaAvisar = { casaId: string; lembrete: Pick<Lembrete, 'id' | 'responsavelId' | 'titulo' | 'dia' | 'hora' | 'feitoEm'> }
// `chave` é única por pessoa + lembrete + vez: é o que impede o aviso repetido entre uma rodada do cron e outra.
export type AvisoDeLembrete = { userId: string; chave: string; aviso: Aviso }

export const chaveDoLembrete = (id: string, dia: string) => `lembrete:${id}:${dia}`

// Minutos desde 1970 (sem fuso): serve só para comparar "dia + hora".
function emMinutos(dia: string, hora: string): number {
  const [h, m] = hora.split(':').map(Number)
  return Date.parse(`${dia}T00:00:00Z`) / 60_000 + h * 60 + m
}

export function lembretesNaHora(lembretes: readonly LembreteParaAvisar[], membros: readonly MembroDaCasa[], agora: Agora): AvisoDeLembrete[] {
  const recebem = new Set(membros.filter((m) => podeReceberTarefa(m.papel)).map((m) => `${m.casaId}\u0000${m.userId}`))
  const agoraMin = emMinutos(agora.dia, agora.hora)
  const avisos: AvisoDeLembrete[] = []
  for (const { casaId, lembrete: l } of lembretes) {
    if (l.feitoEm || !l.hora) continue
    if (!recebem.has(`${casaId}\u0000${l.responsavelId}`)) continue
    const inicio = emMinutos(l.dia, l.hora)
    if (agoraMin < inicio || agoraMin >= inicio + JANELA_DO_LEMBRETE_EM_MINUTOS) continue
    avisos.push({ userId: l.responsavelId, chave: chaveDoLembrete(l.id, l.dia), aviso: avisoDoLembreteNaHora({ id: l.id, titulo: l.titulo, dia: l.dia, hora: l.hora }) })
  }
  return avisos
}
