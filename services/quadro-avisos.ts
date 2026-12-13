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

// Respeita a chave "Casa e família" de cada pessoa: quem a desligou não recebe. `quemDesligou` devolve esse conjunto;
// se ele falha, ninguém é cortado (o aviso vale mais do que o filtro quebrado, e o padrão é tudo ligado).
export function comChaveDeCasa(avisar: Avisar, quemDesligou: (userIds: string[]) => Promise<ReadonlySet<string>>): Avisar {
  return async (userIds, aviso) => {
    let desligaram: ReadonlySet<string> = new Set()
    try {
      desligaram = await quemDesligou([...new Set(userIds)])
    } catch {
      // Sem o filtro, vale o padrão: tudo ligado.
    }
    await avisar(userIds.filter((u) => !desligaram.has(u)), aviso)
  }
}
