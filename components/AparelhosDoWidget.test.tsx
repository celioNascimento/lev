import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AparelhosDoWidget } from './AparelhosDoWidget'
import type { AcoesDosAparelhos } from '@/hooks/useDesconectarAparelho'
import type { AparelhoNaLista } from '@/services/aparelhos-widget'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/seguranca/widget/acoes', () => ({ revogarAparelhoAcao: vi.fn() }))

const acoes = (r: { ok: true } | { ok: false; erro: string } = { ok: true }): AcoesDosAparelhos & { desconectar: ReturnType<typeof vi.fn> } => ({ desconectar: vi.fn(async () => r) })

const aparelho = (extra: Partial<AparelhoNaLista> = {}): AparelhoNaLista => ({
  id: 'a1',
  nome: 'Celular do Célio',
  modelo: 'Pixel 8',
  criadoEm: '2026-12-09T15:00:00Z',
  ultimoAcessoEm: '2026-12-09T15:30:00Z',
  donoId: 'u1',
  donoNome: null,
  meu: true,
  podeDesconectar: true,
  ...extra,
})

describe('AparelhosDoWidget', () => {
  it('lista nome, modelo e datas, e mostra o limite', () => {
    render(<AparelhosDoWidget aparelhos={[aparelho()]} acoes={acoes()} />)
    expect(screen.getByText('Celular do Célio')).toBeTruthy()
    expect(screen.getByText('Pixel 8')).toBeTruthy()
    expect(screen.getByText(/09\/12 às 12:00/)).toBeTruthy()
    expect(screen.getByText(/até 5/)).toBeTruthy()
  })

  it('sem aparelhos: diz que não há nenhum', () => {
    render(<AparelhosDoWidget aparelhos={[]} acoes={acoes()} />)
    expect(screen.getByText('Nenhum aparelho conectado.')).toBeTruthy()
  })

  it('tocar em Desconectar só pede confirmação; nada é desconectado ainda', () => {
    const a = acoes()
    render(<AparelhosDoWidget aparelhos={[aparelho()]} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Desconectar Celular do Célio' }))
    expect(screen.getByRole('button', { name: 'Sim, desconectar' })).toBeTruthy()
    expect(a.desconectar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('button', { name: 'Sim, desconectar' })).toBeNull()
    expect(a.desconectar).not.toHaveBeenCalled()
  })

  it('confirmar desconecta aquele aparelho e atualiza a tela', async () => {
    const a = acoes()
    render(<AparelhosDoWidget aparelhos={[aparelho()]} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Desconectar Celular do Célio' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sim, desconectar' }))
    await waitFor(() => expect(refresh).toHaveBeenCalled())
    expect(a.desconectar).toHaveBeenCalledWith('a1')
  })

  it('erro do servidor aparece na tela e a confirmação continua aberta', async () => {
    render(<AparelhosDoWidget aparelhos={[aparelho()]} acoes={acoes({ ok: false, erro: 'Não foi possível desconectar agora.' })} />)
    fireEvent.click(screen.getByRole('button', { name: 'Desconectar Celular do Célio' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sim, desconectar' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível desconectar agora.')
    expect(screen.getByRole('button', { name: 'Sim, desconectar' })).toBeTruthy()
  })

  it('aparelho da família aparece em outra seção, com o nome do dono e o aviso de que a pessoa será avisada', () => {
    render(<AparelhosDoWidget aparelhos={[aparelho(), aparelho({ id: 'a2', nome: 'Celular do Léo', meu: false, donoNome: 'Léo', donoId: 'u2' })]} acoes={acoes()} />)
    expect(screen.getByRole('region', { name: 'Aparelhos da família' })).toBeTruthy()
    expect(screen.getByText('De Léo')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Desconectar Celular do Léo' }))
    expect(screen.getByText(/será avisada/)).toBeTruthy()
  })

  it('sem permissão, não há botão de desconectar', () => {
    render(<AparelhosDoWidget aparelhos={[aparelho({ podeDesconectar: false })]} acoes={acoes()} />)
    expect(screen.queryByRole('button', { name: /Desconectar/ })).toBeNull()
  })
})
