import { describe, expect, it, vi } from 'vitest'
import type { PedidoDeAgenda } from '@/lib/muse/respostas'
import { PREFERENCIAS_PADRAO, type PreferenciasDeAviso } from '@/lib/quadro/avisos-compromissos'
import { avisarLeituraDoMuse, avisarPedidoDoMuse, type AvisosMuseDeps } from './avisos-muse'
import type { PapelDaPessoa } from './chaves-muse'

const conta: PedidoDeAgenda = { id: 'p1', acao: 'conta', titulo: 'Luz', dia: '2026-12-20', horaInicio: null, horaFim: null, local: null, compromissoId: null, valor: 180, grupo: 'Moradia', sub: null, nota: null, expiraEm: '2026-12-25T00:00:00.000Z', decisao: null }

function deps(o: { papel?: PapelDaPessoa; prefs?: PreferenciasDeAviso | null | 'falha'; avisarFalha?: boolean } = {}) {
  const avisar = vi.fn<AvisosMuseDeps['avisar']>(async () => {
    if (o.avisarFalha) throw new Error('fcm fora')
  })
  const d: AvisosMuseDeps = {
    papel: async () => (o.papel === undefined ? 'adulto' : o.papel),
    preferencias: async () => {
      if (o.prefs === 'falha') throw new Error('banco fora')
      return o.prefs ?? null
    },
    avisar,
  }
  return { d, avisar }
}

describe('avisarPedidoDoMuse', () => {
  it('avisa só o dono da chave (adulto), com valor por padrão', async () => {
    const { d, avisar } = deps()
    await avisarPedidoDoMuse(d, 'celio', conta)
    expect(avisar).toHaveBeenCalledTimes(1)
    expect(avisar.mock.calls[0][0]).toEqual(['celio'])
    expect((avisar.mock.calls[0][1] as { corpo: string }).corpo).toContain('180')
  })
  it('filho, tablet ou pessoa sem papel nunca recebem', async () => {
    for (const papel of ['filho', 'quadro', null] as const) {
      const { d, avisar } = deps({ papel })
      await avisarPedidoDoMuse(d, 'x', conta)
      expect(avisar).not.toHaveBeenCalled()
    }
  })
  it('chave "Contas a pagar" desligada = não avisa', async () => {
    const { d, avisar } = deps({ prefs: { ...PREFERENCIAS_PADRAO, contas: false } })
    await avisarPedidoDoMuse(d, 'celio', conta)
    expect(avisar).not.toHaveBeenCalled()
  })
  it('"Mostrar valores" desligado = avisa sem o valor', async () => {
    const { d, avisar } = deps({ prefs: { ...PREFERENCIAS_PADRAO, valores: false } })
    await avisarPedidoDoMuse(d, 'celio', conta)
    expect((avisar.mock.calls[0][1] as { corpo: string }).corpo).not.toContain('180')
  })
  it('preferências ilegíveis: avisa, mas sem valor', async () => {
    const { d, avisar } = deps({ prefs: 'falha' })
    await avisarPedidoDoMuse(d, 'celio', conta)
    expect(avisar).toHaveBeenCalledTimes(1)
    expect((avisar.mock.calls[0][1] as { corpo: string }).corpo).not.toContain('180')
  })
  it('falha no envio ou no papel nunca estoura', async () => {
    await expect(avisarPedidoDoMuse(deps({ avisarFalha: true }).d, 'celio', conta)).resolves.toBeUndefined()
    const quebrado: AvisosMuseDeps = { ...deps().d, papel: async () => { throw new Error('banco fora') } }
    await expect(avisarPedidoDoMuse(quebrado, 'celio', conta)).resolves.toBeUndefined()
  })
})

describe('avisarLeituraDoMuse', () => {
  it('avisa só o dono adulto, só com a contagem (sem título, causa nem valor)', async () => {
    const { d, avisar } = deps()
    await avisarLeituraDoMuse(d, 'u1', 2)
    expect(avisar).toHaveBeenCalledTimes(1)
    const [quem, aviso] = avisar.mock.calls[0]
    expect(quem).toEqual(['u1'])
    expect(aviso.corpo).toBe('O Muse enviou uma análise: 2 pontos')
  })
  it('não avisa filho, quadro nem quem desligou "Contas a pagar"', async () => {
    for (const papel of ['filho', 'quadro'] as const) {
      const { d, avisar } = deps({ papel })
      await avisarLeituraDoMuse(d, 'u1', 2)
      expect(avisar).not.toHaveBeenCalled()
    }
    const { d, avisar } = deps({ prefs: { ...PREFERENCIAS_PADRAO, contas: false } })
    await avisarLeituraDoMuse(d, 'u1', 2)
    expect(avisar).not.toHaveBeenCalled()
  })
  it('se as preferências não puderem ser lidas, avisa mesmo assim; falha do envio nunca estoura', async () => {
    const a = deps({ prefs: 'falha' })
    await avisarLeituraDoMuse(a.d, 'u1', 1)
    expect(a.avisar).toHaveBeenCalledTimes(1)
    const b = deps({ avisarFalha: true })
    await expect(avisarLeituraDoMuse(b.d, 'u1', 1)).resolves.toBeUndefined()
  })
})
