import { avisoDaLeituraDoMuse, avisoDoPedidoDoMuse } from '@/lib/muse/avisos'
import type { PedidoDeAgenda } from '@/lib/muse/respostas'
import { PREFERENCIAS_PADRAO, type PreferenciasDeAviso } from '@/lib/quadro/avisos-compromissos'
import type { PapelDaPessoa } from './chaves-muse'
import type { Avisar } from './quadro-avisos'

// Aviso "o Muse propôs algo" (docs/passagem-avisos-muse.md). Sem banco e sem rede aqui: tudo entra por interface.
// Quem recebe: SÓ o dono da chave, e só se for adulto. Filho, tablet e a outra pessoa da casa nunca. Vale a chave "Contas a pagar" (grupo "Contas e agenda").
// Sai uma vez só, quando o pedido nasce (o pedido igual que ainda está pendente não chega aqui). O valor só aparece com "Mostrar valores" ligado;
// se as preferências não puderem ser lidas, o aviso sai sem valor (vale mais avisar do que ficar calado, e nunca dinheiro às cegas).

export interface AvisosMuseDeps {
  papel(userId: string): Promise<PapelDaPessoa>
  // Nulo = sem linha guardada (tudo ligado).
  preferencias(userId: string): Promise<PreferenciasDeAviso | null>
  avisar: Avisar
}

// Mesmas regras do pedido (só o dono, adulto, com a chave "Contas a pagar" ligada); o aviso da leitura nunca leva valor.
export async function avisarLeituraDoMuse(dep: AvisosMuseDeps, userId: string, achados: number): Promise<void> {
  try {
    if ((await dep.papel(userId)) !== 'adulto') return
    let prefs: PreferenciasDeAviso = PREFERENCIAS_PADRAO
    try {
      prefs = (await dep.preferencias(userId)) ?? PREFERENCIAS_PADRAO
    } catch {
      // Sem ler as preferências, avisa mesmo assim (o aviso é só uma contagem).
    }
    if (!prefs.contas) return
    await dep.avisar([userId], avisoDaLeituraDoMuse(achados))
  } catch (e) {
    console.error('Falha no aviso da leitura do Muse:', e instanceof Error ? e.message : 'erro desconhecido')
  }
}

export async function avisarPedidoDoMuse(dep: AvisosMuseDeps, userId: string, pedido: PedidoDeAgenda): Promise<void> {
  try {
    if ((await dep.papel(userId)) !== 'adulto') return
    let prefs: PreferenciasDeAviso = PREFERENCIAS_PADRAO
    let lidas = true
    try {
      prefs = (await dep.preferencias(userId)) ?? PREFERENCIAS_PADRAO
    } catch {
      lidas = false
    }
    if (!prefs.contas) return
    const aviso = avisoDoPedidoDoMuse(pedido, lidas && prefs.valores)
    if (aviso) await dep.avisar([userId], aviso)
  } catch (e) {
    // O aviso nunca atrapalha o pedido, que já está gravado. Só o texto vai para o log, nunca o título nem o valor.
    console.error('Falha no aviso de pedido do Muse:', e instanceof Error ? e.message : 'erro desconhecido')
  }
}
