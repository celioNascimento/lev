import type { Aviso } from '@/lib/financas/contas-a-pagar-push'
import type { Assinatura, Enviar } from './push'

// Aviso no celular para pessoas do Quadro. Reaproveita as assinaturas e o envio das Contas a pagar.
// Aviso nunca atrapalha o que a pessoa fez: se algo falha (ou as chaves VAPID ainda não existem), só não chega.

export type Avisar = (userIds: string[], aviso: Aviso) => Promise<void>

// Sem as chaves do aviso (ou em teste), ninguém é avisado e nada quebra.
export const semAviso: Avisar = async () => {}

export interface AssinaturasDePessoasRepo {
  assinaturasDe(userIds: string[]): Promise<Assinatura[]>
  removerAssinaturas(ids: string[]): Promise<void>
}

export function criarAvisador(repo: AssinaturasDePessoasRepo, enviar: Enviar): Avisar {
  return async (userIds, aviso) => {
    try {
      const unicos = [...new Set(userIds)]
      if (unicos.length === 0) return
      const assinaturas = await repo.assinaturasDe(unicos)
      const vencidas: string[] = []
      await Promise.all(
        assinaturas.map(async (a) => {
          if ((await enviar(a, aviso)) === 'expirada') vencidas.push(a.id)
        }),
      )
      await repo.removerAssinaturas(vencidas)
    } catch {
      // Só o aviso falhou; o que a pessoa fez já está gravado.
    }
  }
}
