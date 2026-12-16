import type { SupabaseClient, User } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ItemAtencao } from '@/lib/home/atencao'
import { VERSAO_DOCUMENTOS } from '@/lib/legal/versoes'

const lerItens = vi.fn()
const listarCasas = vi.fn()
const lerFichas = vi.fn()
const lerProjetos = vi.fn()
const compras = vi.fn()
const veiculos = vi.fn()
const cofre = vi.fn()
const proximo = vi.fn()
const caixaDoMes = vi.fn()
vi.mock('@/services/home-itens', () => ({ lerItensDaHome: (...a: unknown[]) => lerItens(...a) }))
vi.mock('@/services/home-resumo', () => ({ lerDadosDasFichas: (...a: unknown[]) => lerFichas(...a), lerResumoDosProjetos: (...a: unknown[]) => lerProjetos(...a) }))
vi.mock('@/services/home-modulos', () => ({
  secoesDaListaDeCompras: (...a: unknown[]) => compras(...a),
  secoesDosVeiculosDaHome: (...a: unknown[]) => veiculos(...a),
  secoesDoCofreDaHome: (...a: unknown[]) => cofre(...a),
  secoesDoProximoCompromissoDaHome: (...a: unknown[]) => proximo(...a),
}))
vi.mock('@/services/home-mes', () => ({ lerCaixaDoMes: (...a: unknown[]) => caixaDoMes(...a) }))
vi.mock('@/services/casas-repo', () => ({ listarCasas: (...a: unknown[]) => listarCasas(...a) }))

import { lerPayloadDoWidget, type DependenciasDoWidget } from './widget'

const jwt = (aal: string) => `h.${Buffer.from(JSON.stringify({ aal })).toString('base64url')}.s`
const TOTP = { factor_type: 'totp', status: 'verified' }
const usuario = (extra: Partial<User> = {}): User => ({ id: 'u1', app_metadata: { aceite_versao: VERSAO_DOCUMENTOS }, factors: [TOTP], ...extra }) as unknown as User

const item: ItemAtencao = { id: 'conta:1', fonte: 'conta', titulo: 'Luz', detalhe: 'Vence hoje · R$ 120,00', dia: '2026-12-06', hora: null, dependeDela: true, agora: false, href: '/contas/pagar', icone: 'contas' }

const aparelhoAtivo = vi.fn()

function dependencias(retorno: { user: User | null; error?: unknown }): { dep: DependenciasDoWidget; getUser: ReturnType<typeof vi.fn> } {
  const getUser = vi.fn().mockResolvedValue({ data: { user: retorno.user }, error: retorno.error ?? null })
  const cliente = { auth: { getUser } } as unknown as SupabaseClient
  return { getUser, dep: { criarClienteDoToken: () => cliente, criarAdmin: () => ({}) as SupabaseClient, agora: () => new Date('2026-12-06T18:00:00.000Z'), aparelhoAtivo } }
}
const opcoes = { espaco: 'familia' as const, esconderValores: false, blocos: null as string[] | null }

beforeEach(() => {
  aparelhoAtivo.mockReset().mockResolvedValue(true)
  lerItens.mockReset().mockResolvedValue({ itens: [item], hoje: '2026-12-06', fora: [], papel: 'adulto' })
  listarCasas.mockReset().mockResolvedValue([{ id: 'c1', tipo: 'familia' }])
  lerFichas.mockReset().mockResolvedValue({ saldoContas: 3402.86, fatura: null, investimentos: null, projetos: null, contasAPagar: null })
  lerProjetos.mockReset().mockResolvedValue(null)
  compras.mockReset().mockResolvedValue([{ titulo: 'Lista de compras · 1 item', itens: [{ rotulo: 'Leite', href: '/quadro/compras', icone: 'lista' }] }])
  veiculos.mockReset().mockResolvedValue([{ titulo: 'Veículos', itens: [{ rotulo: 'Onix', href: '/veiculos/v1', icone: 'veiculo' }] }])
  cofre.mockReset().mockResolvedValue([{ titulo: null, itens: [{ rotulo: 'Cofre de senhas', descricao: '3 itens guardados', href: '/cofre', icone: 'cofre' }] }])
  proximo.mockReset().mockResolvedValue(null)
  caixaDoMes.mockReset().mockResolvedValue({ mes: '2026-12', entrou: 5000, saiu: 3000.5, fatura: 1250, faturaPaga: false, faturaAberta: true, sobrou: 749.5, pagamentos: [] })
})

describe('lerPayloadDoWidget', () => {
  it('token que o Supabase não reconhece: sem-login, e nada é lido', async () => {
    const { dep, getUser } = dependencias({ user: null, error: new Error('jwt expired') })
    expect(await lerPayloadDoWidget(jwt('aal2'), opcoes, dep)).toEqual({ ok: false, erro: 'sem-login' })
    expect(getUser).toHaveBeenCalledWith(jwt('aal2'))
    expect(lerItens).not.toHaveBeenCalled()
  })

  it('aparelho revogado ou sem registro: aparelho-desconectado, sem ler dados', async () => {
    aparelhoAtivo.mockResolvedValue(false)
    const { dep } = dependencias({ user: usuario() })
    const token = `h.${Buffer.from(JSON.stringify({ aal: 'aal2', session_id: '3f2b8c1e-9d4a-4b6e-8a21-5c7d9e0f1a2b' })).toString('base64url')}.s`
    expect(await lerPayloadDoWidget(token, opcoes, dep)).toEqual({ ok: false, erro: 'aparelho-desconectado' })
    expect(aparelhoAtivo).toHaveBeenCalledWith('3f2b8c1e-9d4a-4b6e-8a21-5c7d9e0f1a2b', expect.any(Date))
    expect(lerItens).not.toHaveBeenCalled()
  })

  it('só senha (aal1): acesso-bloqueado, sem ler dados', async () => {
    const { dep } = dependencias({ user: usuario() })
    expect(await lerPayloadDoWidget(jwt('aal1'), opcoes, dep)).toEqual({ ok: false, erro: 'acesso-bloqueado' })
    expect(lerItens).not.toHaveBeenCalled()
  })

  it.each([
    ['conta de tablet', { app_metadata: { tablet: true } }],
    ['exclusão agendada', { app_metadata: { aceite_versao: VERSAO_DOCUMENTOS, exclusao_agendada_em: '2026-12-01T00:00:00Z' } }],
    ['termos sem aceitar', { app_metadata: {} }],
    ['senha provisória', { app_metadata: { aceite_versao: VERSAO_DOCUMENTOS, trocar_senha: true } }],
  ])('%s: acesso-bloqueado, como no app', async (_nome, extra) => {
    const { dep } = dependencias({ user: usuario(extra as Partial<User>) })
    expect(await lerPayloadDoWidget(jwt('aal2'), opcoes, dep)).toEqual({ ok: false, erro: 'acesso-bloqueado' })
    expect(lerItens).not.toHaveBeenCalled()
  })

  it('conta em dia com senha e código: monta o payload com a hora do servidor', async () => {
    const { dep } = dependencias({ user: usuario() })
    const r = await lerPayloadDoWidget(jwt('aal2'), opcoes, dep)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.payload).toMatchObject({ versao: 1, geradoEm: '2026-12-06T18:00:00.000Z', hoje: '2026-12-06', espaco: 'familia', valoresEscondidos: false })
    expect(r.payload.urgentes.map((i) => i.id)).toEqual(['conta:1'])
    expect(lerItens).toHaveBeenCalledWith(expect.objectContaining({ usuarioId: 'u1', espaco: 'familia' }))
  })

  it('esconde os valores quando pedido', async () => {
    const { dep } = dependencias({ user: usuario() })
    const r = await lerPayloadDoWidget(jwt('aal2'), { ...opcoes, espaco: 'meu', esconderValores: true }, dep)
    expect(r.ok && r.payload.urgentes[0].detalhe).toBe('Vence hoje · R$ ••••')
    expect(r.ok && r.payload.espaco).toBe('meu')
  })

  it('leva as fichas do resumo, lendo só as pedidas', async () => {
    const { dep } = dependencias({ user: usuario() })
    const r = await lerPayloadDoWidget(jwt('aal2'), { ...opcoes, blocos: ['saldo'] }, dep)
    expect(r.ok && r.payload.fichas.map((f) => f.id)).toEqual(['saldo'])
    expect(lerFichas).toHaveBeenCalledWith(expect.anything(), ['saldo'])
  })

  it('valores escondidos: a ficha sai sem número', async () => {
    const { dep } = dependencias({ user: usuario() })
    const r = await lerPayloadDoWidget(jwt('aal2'), { ...opcoes, esconderValores: true }, dep)
    expect(r.ok && r.payload.fichas[0].valor).toBe('R$ ••••')
    expect(JSON.stringify(r)).not.toContain('3.402')
  })

  it('filho (sem acesso a finanças): não lê as fichas', async () => {
    lerItens.mockResolvedValue({ itens: [], hoje: '2026-12-06', fora: [], papel: 'filho' })
    const { dep } = dependencias({ user: usuario() })
    const r = await lerPayloadDoWidget(jwt('aal2'), opcoes, dep)
    expect(r.ok && r.payload.fichas).toEqual([])
    expect(lerFichas).not.toHaveBeenCalled()
  })

  it('oferece só os blocos que o papel pode ter, mesmo quando a pessoa pediu poucos', async () => {
    lerItens.mockResolvedValue({ itens: [], hoje: '2026-12-06', fora: [], papel: 'filho' })
    const { dep } = dependencias({ user: usuario() })
    const r = await lerPayloadDoWidget(jwt('aal2'), { ...opcoes, blocos: ['lista-de-compras'] }, dep)
    expect(r.ok && r.payload.disponiveis.map((b) => b.id)).toEqual(['proximos-dias', 'lista-de-compras', 'proximo-compromisso'])
  })

  it('leva os cartões pedidos, na ordem, e só lê o que foi pedido', async () => {
    const { dep } = dependencias({ user: usuario() })
    const r = await lerPayloadDoWidget(jwt('aal2'), { ...opcoes, blocos: ['cofre', 'lista-de-compras'] }, dep)
    expect(r.ok && r.payload.cartoes.map((c) => c.id)).toEqual(['cofre', 'lista-de-compras'])
    expect(veiculos).not.toHaveBeenCalled()
    expect(lerProjetos).not.toHaveBeenCalled()
    expect(lerFichas).not.toHaveBeenCalled()
  })

  it('o cartão de projetos ativos vem no padrão do adulto', async () => {
    lerProjetos.mockResolvedValue({ projetos: [{ id: 'p1', nome: 'Reforma', previsto: 1000, gasto: 400, falta: 600 }], faltaNoMes: 100 })
    const { dep } = dependencias({ user: usuario() })
    const r = await lerPayloadDoWidget(jwt('aal2'), opcoes, dep)
    expect(r.ok && r.payload.cartoes.map((c) => c.id)).toEqual(['projetos-ativos'])
  })

  it('um cartão que falha some sozinho, sem derrubar o resto', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    veiculos.mockRejectedValue(new Error('tabela não existe'))
    const { dep } = dependencias({ user: usuario() })
    const r = await lerPayloadDoWidget(jwt('aal2'), { ...opcoes, blocos: ['veiculos', 'cofre'] }, dep)
    expect(r.ok && r.payload.cartoes.map((c) => c.id)).toEqual(['cofre'])
  })

  it('cartão sem nada para mostrar (próximo compromisso sem casa de família) não aparece', async () => {
    const { dep } = dependencias({ user: usuario() })
    const r = await lerPayloadDoWidget(jwt('aal2'), { ...opcoes, blocos: ['proximo-compromisso'] }, dep)
    expect(r.ok && r.payload.cartoes).toEqual([])
  })

  it('o próximo compromisso é lido para quem está olhando (o que ele marcou para outro adulto fica de fora)', async () => {
    const { dep } = dependencias({ user: usuario() })
    await lerPayloadDoWidget(jwt('aal2'), { ...opcoes, blocos: ['proximo-compromisso'] }, dep)
    expect(proximo).toHaveBeenCalledTimes(1)
    expect(proximo.mock.calls[0][3]).toBe('u1')
  })

  it('"Próximos dias" fora do pedido: lista vazia', async () => {
    lerItens.mockResolvedValue({ itens: [{ ...item, dia: '2026-12-08' }], hoje: '2026-12-06', fora: [], papel: 'adulto' })
    const { dep } = dependencias({ user: usuario() })
    const com = await lerPayloadDoWidget(jwt('aal2'), opcoes, dep)
    const sem = await lerPayloadDoWidget(jwt('aal2'), { ...opcoes, blocos: ['saldo'] }, dep)
    expect(com.ok && com.payload.proximos).toHaveLength(1)
    expect(sem.ok && sem.payload.proximos).toEqual([])
  })

  it('valores escondidos chegam também aos cartões', async () => {
    lerProjetos.mockResolvedValue({ projetos: [{ id: 'p1', nome: 'Reforma', previsto: 1000, gasto: 400, falta: 600 }], faltaNoMes: 100 })
    const { dep } = dependencias({ user: usuario() })
    const r = await lerPayloadDoWidget(jwt('aal2'), { ...opcoes, esconderValores: true }, dep)
    expect(JSON.stringify(r)).not.toMatch(/\d,\d{2}/)
  })
  describe('Como está o mês', () => {
    it('não vem no padrão e só é lido quando pedido', async () => {
      const { dep } = dependencias({ user: usuario() })
      const r = await lerPayloadDoWidget(jwt('aal2'), opcoes, dep)
      expect(r.ok && r.payload.cartoes.map((c) => c.id)).not.toContain('como-esta-o-mes')
      expect(caixaDoMes).not.toHaveBeenCalled()
      expect(r.ok && r.payload.disponiveis.find((b) => b.id === 'como-esta-o-mes')).toEqual({ id: 'como-esta-o-mes', rotulo: 'Como está o mês', padrao: false })
    })

    it('pedido: lê o caixa do mês de hoje com o dia de hoje e devolve o cartão com as quatro linhas', async () => {
      const { dep } = dependencias({ user: usuario() })
      const r = await lerPayloadDoWidget(jwt('aal2'), { ...opcoes, blocos: ['como-esta-o-mes'] }, dep)
      expect(caixaDoMes).toHaveBeenCalledWith(expect.anything(), expect.stringMatching(/^\d{4}-\d{2}$/), '2026-12-06')
      const cartao = r.ok ? r.payload.cartoes[0] : null
      expect(cartao?.id).toBe('como-esta-o-mes')
      expect(cartao?.linhas.map((l) => l.rotulo)).toEqual(['Entrou', 'Saiu da conta', 'Fatura', 'Sobrou'])
    })

    it('valores escondidos: nenhum número do caixa sai do servidor', async () => {
      const { dep } = dependencias({ user: usuario() })
      const r = await lerPayloadDoWidget(jwt('aal2'), { ...opcoes, esconderValores: true, blocos: ['como-esta-o-mes'] }, dep)
      const texto = JSON.stringify(r)
      expect(texto).toContain('R$ ••••')
      expect(texto).not.toMatch(/5\.000|3\.000|1\.250|749/)
    })

    it('falha na leitura: o cartão some e o resto do widget segue', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      caixaDoMes.mockRejectedValue(new Error('tabela não existe'))
      const { dep } = dependencias({ user: usuario() })
      const r = await lerPayloadDoWidget(jwt('aal2'), { ...opcoes, blocos: ['como-esta-o-mes', 'cofre'] }, dep)
      expect(r.ok && r.payload.cartoes.map((c) => c.id)).toEqual(['cofre'])
    })

    it('filho e tablet não recebem o bloco, nem se pedirem, e o caixa nem é lido', async () => {
      lerItens.mockResolvedValue({ itens: [], hoje: '2026-12-06', fora: [], papel: 'filho' })
      const { dep } = dependencias({ user: usuario() })
      const r = await lerPayloadDoWidget(jwt('aal2'), { ...opcoes, blocos: ['como-esta-o-mes', 'lista-de-compras'] }, dep)
      expect(r.ok && r.payload.cartoes.map((c) => c.id)).toEqual(['lista-de-compras'])
      expect(r.ok && r.payload.disponiveis.map((b) => b.id)).not.toContain('como-esta-o-mes')
      expect(caixaDoMes).not.toHaveBeenCalled()
    })
  })
})
