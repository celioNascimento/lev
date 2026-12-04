import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { FonteAtencao } from '@/lib/home/atencao'

vi.mock('@/app/personalizar/acoes', () => ({ salvarFaixaDaHomeAcao: vi.fn() }))

import { PainelFaixaDeUrgencia } from './PainelFaixaDeUrgencia'

afterEach(cleanup)

type Resp = { ok: true } | { ok: false; erro: string }
const TODAS: FonteAtencao[] = ['conta', 'fatura', 'agenda', 'lembrete', 'tarefa', 'pedido', 'veiculo']
const chaves = () => screen.getAllByRole('switch').map((s) => `${s.getAttribute('aria-label')?.replace('Na faixa: ', '')}=${s.getAttribute('aria-checked')}`)

describe('PainelFaixaDeUrgencia', () => {
  it('mostra só as fontes do papel, ligadas por padrão', () => {
    render(<PainelFaixaDeUrgencia fontes={['agenda', 'lembrete', 'tarefa']} fora={[]} salvar={async () => ({ ok: true })} />)
    expect(chaves()).toEqual(['Agenda=true', 'Lembretes=true', 'Tarefas=true'])
  })

  it('mostra desligadas as que a pessoa tirou', () => {
    render(<PainelFaixaDeUrgencia fontes={TODAS} fora={['veiculo', 'conta']} salvar={async () => ({ ok: true })} />)
    expect(chaves()).toContain('Veículos e CNH=false')
    expect(chaves()).toContain('Contas a pagar=false')
    expect(chaves()).toContain('Agenda=true')
  })

  it('desligar salva a lista das desligadas; ligar de novo tira da lista', async () => {
    const salvar = vi.fn<(f: FonteAtencao[]) => Promise<Resp>>(async () => ({ ok: true }))
    render(<PainelFaixaDeUrgencia fontes={TODAS} fora={[]} salvar={salvar} />)
    await userEvent.click(screen.getByRole('switch', { name: 'Na faixa: Veículos e CNH' }))
    await waitFor(() => expect(salvar).toHaveBeenLastCalledWith(['veiculo']))
    await userEvent.click(screen.getByRole('switch', { name: 'Na faixa: Veículos e CNH' }))
    await waitFor(() => expect(salvar).toHaveBeenLastCalledWith([]))
  })

  it('se o servidor recusar, a chave volta e o motivo aparece', async () => {
    const salvar = vi.fn<(f: FonteAtencao[]) => Promise<Resp>>(async () => ({ ok: false, erro: 'Escolha o seu nome em Configurações antes de organizar a tela.' }))
    render(<PainelFaixaDeUrgencia fontes={TODAS} fora={[]} salvar={salvar} />)
    await userEvent.click(screen.getByRole('switch', { name: 'Na faixa: Agenda' }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByRole('switch', { name: 'Na faixa: Agenda' }).getAttribute('aria-checked')).toBe('true')
  })

  it('falha de rede também desfaz e avisa', async () => {
    render(<PainelFaixaDeUrgencia fontes={TODAS} fora={[]} salvar={async () => { throw new Error('rede') }} />)
    await userEvent.click(screen.getByRole('switch', { name: 'Na faixa: Tarefas' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Tente de novo')
    expect(screen.getByRole('switch', { name: 'Na faixa: Tarefas' }).getAttribute('aria-checked')).toBe('true')
  })
})
