import { describe, expect, it, vi } from 'vitest'
import type { Aviso } from '@/lib/financas/contas-a-pagar-push'
import type { Assinatura } from './push'
import { comChaveDeCasa, criarAvisador, semAviso, type AssinaturasDePessoasRepo } from './quadro-avisos'

const AVISO: Aviso = { titulo: 't', corpo: 'c', url: '/quadro/pedidos', tag: 'x' }
const ass = (id: string, userId: string): Assinatura => ({ id, userId, endpoint: `https://push/${id}`, p256dh: 'p', auth: 'a' })

function repo(assinaturas: Assinatura[]): AssinaturasDePessoasRepo & { removerAssinaturas: ReturnType<typeof vi.fn> } {
  return { assinaturasDe: vi.fn(async (ids: string[]) => assinaturas.filter((a) => ids.includes(a.userId))), removerAssinaturas: vi.fn(async () => {}) }
}

describe('criarAvisador', () => {
  it('envia um aviso para cada celular das pessoas pedidas, sem repetir a pessoa', async () => {
    const r = repo([ass('1', 'ana'), ass('2', 'ana'), ass('3', 'beto'), ass('4', 'leo')])
    const enviar = vi.fn(async () => 'ok' as const)
    await criarAvisador(r, enviar)(['ana', 'beto', 'ana'], AVISO)
    expect(r.assinaturasDe).toHaveBeenCalledWith(['ana', 'beto'])
    expect(enviar).toHaveBeenCalledTimes(3)
  })
  it('remove as assinaturas que o celular não aceita mais', async () => {
    const r = repo([ass('1', 'ana'), ass('2', 'beto')])
    await criarAvisador(r, async (a) => (a.id === '2' ? 'expirada' : 'ok'))(['ana', 'beto'], AVISO)
    expect(r.removerAssinaturas).toHaveBeenCalledWith(['2'])
  })
  it('nunca lança erro: uma falha no banco ou no envio só deixa o aviso de fora', async () => {
    const quebrado: AssinaturasDePessoasRepo = { assinaturasDe: async () => { throw new Error('banco fora') }, removerAssinaturas: async () => {} }
    await expect(criarAvisador(quebrado, async () => 'ok')(['ana'], AVISO)).resolves.toBeUndefined()
    const r = repo([ass('1', 'ana')])
    await expect(criarAvisador(r, async () => { throw new Error('rede') })(['ana'], AVISO)).resolves.toBeUndefined()
  })
  it('sem ninguém para avisar, nem consulta o banco', async () => {
    const r = repo([])
    await criarAvisador(r, async () => 'ok')([], AVISO)
    expect(r.assinaturasDe).not.toHaveBeenCalled()
  })
  it('semAviso não faz nada', async () => {
    await expect(semAviso(['ana'], AVISO)).resolves.toBeUndefined()
  })
})

describe('comChaveDeCasa', () => {
  it('tira quem desligou a chave e avisa os outros', async () => {
    const avisar = vi.fn(async () => {})
    await comChaveDeCasa(avisar, async () => new Set(['beto']))(['ana', 'beto', 'leo'], AVISO)
    expect(avisar).toHaveBeenCalledWith(['ana', 'leo'], AVISO)
  })
  it('se não dá para saber quem desligou, avisa todo mundo (o padrão é tudo ligado)', async () => {
    const avisar = vi.fn(async () => {})
    await comChaveDeCasa(avisar, async () => { throw new Error('banco fora') })(['ana', 'beto'], AVISO)
    expect(avisar).toHaveBeenCalledWith(['ana', 'beto'], AVISO)
  })
})
