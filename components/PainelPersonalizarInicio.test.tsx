import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest'
import { disposicaoPadrao, type EscolhaBloco } from '@/lib/home/blocos'

vi.mock('@/app/personalizar/acoes', () => ({ salvarDisposicaoDaHomeAcao: vi.fn(), restaurarDisposicaoDaHomeAcao: vi.fn() }))

import { PainelPersonalizarInicio } from './PainelPersonalizarInicio'

afterEach(cleanup)

const PADRAO = disposicaoPadrao('adulto')

type Resp = { ok: true } | { ok: false; erro: string }

function montar(over: { salvar?: Mock<(e: EscolhaBloco[]) => Promise<Resp>>; restaurar?: Mock<() => Promise<Resp>>; inicial?: typeof PADRAO } = {}) {
  const salvar = over.salvar ?? vi.fn<(e: EscolhaBloco[]) => Promise<Resp>>(async () => ({ ok: true }))
  const restaurar = over.restaurar ?? vi.fn(async (): Promise<Resp> => ({ ok: true }))
  render(<PainelPersonalizarInicio inicial={over.inicial ?? PADRAO} padrao={PADRAO} acoes={{ salvar, restaurar }} />)
  return { salvar, restaurar }
}

const ordemNaTela = () => screen.getAllByRole('switch').map((s) => s.getAttribute('aria-label')?.replace('Mostrar ', ''))

describe('PainelPersonalizarInicio', () => {
  it('lista os blocos na ordem da pessoa, cada um com a sua chave', () => {
    montar()
    expect(ordemNaTela()).toEqual(['Como está o mês', 'Próximos dias', 'Saldo das contas', 'Fatura em aberto', 'Falta pagar', 'Investimentos', 'Falta nos projetos', 'Projetos ativos', 'Lista de compras', 'Veículos', 'Cofre de senhas', 'Próximo compromisso', 'Atenção do mês'])
    // O bloco "Como está o mês" (o primeiro) e os de módulos (os cinco últimos) vêm desligados; os demais, ligados.
    expect(screen.getAllByRole('switch').map((s) => s.getAttribute('aria-checked'))).toEqual(['false', 'true', 'true', 'true', 'true', 'true', 'true', 'true', 'false', 'false', 'false', 'false', 'false'])
  })

  it('desligar um bloco salva a lista inteira com ele desligado', async () => {
    const { salvar } = montar()
    await userEvent.click(screen.getByRole('switch', { name: 'Mostrar Investimentos' }))
    await waitFor(() => expect(salvar).toHaveBeenCalledTimes(1))
    const enviada = salvar.mock.calls[0][0]
    expect(enviada.find((e) => e.id === 'investimentos')?.ligado).toBe(false)
    expect(enviada).toHaveLength(PADRAO.length)
    expect(screen.getByRole('switch', { name: 'Mostrar Investimentos' }).getAttribute('aria-checked')).toBe('false')
  })

  it('subir e descer mudam a ordem e salvam; no topo não há como subir', async () => {
    const { salvar } = montar()
    expect((screen.getByRole('button', { name: 'Subir Como está o mês' }) as HTMLButtonElement).disabled).toBe(true)
    await userEvent.click(screen.getByRole('button', { name: 'Subir Falta pagar' }))
    await waitFor(() => expect(ordemNaTela().slice(0, 5)).toEqual(['Como está o mês', 'Próximos dias', 'Saldo das contas', 'Falta pagar', 'Fatura em aberto']))
    expect(salvar.mock.calls[0][0].map((e) => e.id).slice(3, 5)).toEqual(['falta-pagar', 'fatura'])
    await userEvent.click(screen.getByRole('button', { name: 'Descer Falta pagar' }))
    await waitFor(() => expect(ordemNaTela()[4]).toBe('Falta pagar'))
  })

  it('se o servidor recusar, a lista volta ao que era e mostra o motivo', async () => {
    montar({ salvar: vi.fn<(e: EscolhaBloco[]) => Promise<Resp>>(async () => ({ ok: false, erro: 'Escolha o seu nome em Configurações antes de organizar a tela.' })) })
    await userEvent.click(screen.getByRole('switch', { name: 'Mostrar Saldo das contas' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Escolha o seu nome')
    expect(screen.getByRole('switch', { name: 'Mostrar Saldo das contas' }).getAttribute('aria-checked')).toBe('true')
  })

  it('se a chamada falhar de vez, também volta e avisa', async () => {
    montar({ salvar: vi.fn<(e: EscolhaBloco[]) => Promise<Resp>>(async () => Promise.reject(new Error('rede'))) })
    await userEvent.click(screen.getByRole('switch', { name: 'Mostrar Saldo das contas' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível salvar')
    expect(screen.getByRole('switch', { name: 'Mostrar Saldo das contas' }).getAttribute('aria-checked')).toBe('true')
  })

  it('"Ver prévia" abre e fecha um exemplo do bloco', async () => {
    montar()
    const linha = screen.getAllByRole('listitem')[2]
    await userEvent.click(within(linha).getByRole('button', { name: 'Ver prévia' }))
    expect(within(linha).getByText(/Exemplo: Contas · R\$ 3\.402,86/)).toBeTruthy()
    await userEvent.click(within(linha).getByRole('button', { name: 'Esconder prévia' }))
    expect(within(linha).queryByText(/Exemplo/)).toBeNull()
  })

  it('"Voltar ao padrão" só vale quando a pessoa mudou algo, e restaura', async () => {
    const { restaurar } = montar()
    const voltar = screen.getByRole('button', { name: 'Voltar ao padrão' }) as HTMLButtonElement
    expect(voltar.disabled).toBe(true)
    await userEvent.click(screen.getByRole('switch', { name: 'Mostrar Fatura em aberto' }))
    await waitFor(() => expect(voltar.disabled).toBe(false))
    await userEvent.click(voltar)
    await waitFor(() => expect(restaurar).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Mostrar Fatura em aberto' }).getAttribute('aria-checked')).toBe('true'))
  })

  it('avisa que com tudo desligado a tela fica vazia', () => {
    montar({ inicial: PADRAO.map((e) => ({ ...e, ligado: false })) })
    expect(screen.getByText(/a tela inicial fica vazia/)).toBeTruthy()
  })

  it('filho vê só os blocos que pode ter (próximos dias, lista de compras e próximo compromisso)', () => {
    render(<PainelPersonalizarInicio inicial={disposicaoPadrao('filho')} padrao={disposicaoPadrao('filho')} acoes={{ salvar: async () => ({ ok: true }), restaurar: async () => ({ ok: true }) }} />)
    expect(screen.getAllByRole('switch')).toHaveLength(3)
  })

  it('"Ver prévia" mostra o bloco de verdade quando ele vem pronto, e o exemplo escrito quando não vem', async () => {
    render(<PainelPersonalizarInicio inicial={PADRAO} padrao={PADRAO} previas={{ saldo: <p>Contas · R$ 10,00</p> }} acoes={{ salvar: async () => ({ ok: true }), restaurar: async () => ({ ok: true }) }} />)
    const linha = screen.getByRole('switch', { name: 'Mostrar Saldo das contas' }).closest('li')!
    await userEvent.click(within(linha).getByRole('button', { name: 'Ver prévia' }))
    expect(within(linha).getByRole('group', { name: 'Prévia de Saldo das contas' }).textContent).toContain('Contas · R$ 10,00')
    expect(within(linha).queryByText(/Exemplo:/)).toBeNull()
    // Bloco sem prévia pronta: cai no exemplo do catálogo.
    const outra = screen.getByRole('switch', { name: 'Mostrar Fatura em aberto' }).closest('li')!
    await userEvent.click(within(outra).getByRole('button', { name: 'Ver prévia' }))
    expect(within(outra).queryByText(/Exemplo: Fatura em aberto/)).not.toBeNull()
  })

  it('a prévia é só para olhar: não recebe toque (inert)', async () => {
    render(<PainelPersonalizarInicio inicial={PADRAO} padrao={PADRAO} previas={{ saldo: <a href="/contas">Contas</a> }} acoes={{ salvar: async () => ({ ok: true }), restaurar: async () => ({ ok: true }) }} />)
    const linha = screen.getByRole('switch', { name: 'Mostrar Saldo das contas' }).closest('li')!
    await userEvent.click(within(linha).getByRole('button', { name: 'Ver prévia' }))
    expect(within(linha).getByText('Contas').closest('[inert]')).not.toBeNull()
  })
})
