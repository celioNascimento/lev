import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ChavesDoMuse } from './ChavesDoMuse'
import type { AcoesDasChaves } from '@/hooks/useChavesDoMuse'
import type { ChaveNaLista } from '@/services/chaves-muse'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/seguranca/muse/acoes', () => ({ criarChaveAcao: vi.fn(), revogarChaveAcao: vi.fn() }))

const CHAVE = 'lev_muse_ABCDEFghijklmnopqrstuvwxyz0123456789_-ABCDE'
const acoes = (criar: unknown = { ok: true, chave: CHAVE, item: {} }, revogar: unknown = { ok: true }) => ({ criar: vi.fn(async () => criar), revogar: vi.fn(async () => revogar) }) as unknown as AcoesDasChaves & { criar: ReturnType<typeof vi.fn>; revogar: ReturnType<typeof vi.fn> }
const chave = (extra: Partial<ChaveNaLista> = {}): ChaveNaLista => ({ id: 'k1', nome: 'Muse do Célio', prefixo: 'lev_muse_a1B2c3', escopo: 'leitura', criadaEm: '2026-12-12T15:00:00Z', expiraEm: '2027-01-11T15:00:00Z', ultimoUsoEm: null, estado: 'ativa', ...extra })
const URL_DOC = 'https://levia.exemplo/api/muse/openapi'

beforeEach(() => refresh.mockReset())

describe('ChavesDoMuse', () => {
  it('avisa que o Muse é da Meta e que os dados saem do Levia', () => {
    render(<ChavesDoMuse chaves={[]} urlDoDocumento={URL_DOC} acoes={acoes()} />)
    expect(screen.getByText(/O Muse é da Meta/)).toBeTruthy()
    expect(screen.getByText(/saem do Levia e vão para os servidores dela/)).toBeTruthy()
    expect(screen.getByText('Nenhuma chave ainda.')).toBeTruthy()
    expect(screen.getByText(URL_DOC)).toBeTruthy()
  })
  it('lista nome, prefixo e datas, e nunca mostra a chave inteira nem o hash', () => {
    render(<ChavesDoMuse chaves={[chave()]} urlDoDocumento={URL_DOC} acoes={acoes()} />)
    expect(screen.getByText(/Muse do Célio · Ativa/)).toBeTruthy()
    expect(screen.getByText('lev_muse_a1B2c3… · Só leitura')).toBeTruthy()
    expect(screen.getByText(/nunca usada/)).toBeTruthy()
    expect(screen.queryByTestId('chave-nova')).toBeNull()
  })
  it('o botão de gerar só liga com nome e fica desligado no limite de 2 ativas', () => {
    const { rerender } = render(<ChavesDoMuse chaves={[]} urlDoDocumento={URL_DOC} acoes={acoes()} />)
    const gerar = screen.getByRole('button', { name: 'Gerar chave' }) as HTMLButtonElement
    expect(gerar.disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('Nome da chave'), { target: { value: 'Teste' } })
    expect(gerar.disabled).toBe(false)
    rerender(<ChavesDoMuse chaves={[chave({ id: 'a' }), chave({ id: 'b' })]} urlDoDocumento={URL_DOC} acoes={acoes()} />)
    expect((screen.getByRole('button', { name: 'Gerar chave' }) as HTMLButtonElement).disabled).toBe(true)
  })
  it('gerar mostra a chave uma vez e "Já guardei" a apaga da tela', async () => {
    const a = acoes()
    render(<ChavesDoMuse chaves={[]} urlDoDocumento={URL_DOC} acoes={a} />)
    fireEvent.change(screen.getByLabelText('Nome da chave'), { target: { value: 'Muse' } })
    fireEvent.click(screen.getByRole('button', { name: 'Gerar chave' }))
    await waitFor(() => expect(screen.getByTestId('chave-nova').textContent).toBe(CHAVE))
    expect(a.criar).toHaveBeenCalledWith('Muse', 'leitura')
    expect(refresh).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Já guardei a chave' }))
    expect(screen.queryByTestId('chave-nova')).toBeNull()
    expect(document.body.textContent).not.toContain(CHAVE)
  })
  it('o escopo começa em "só leitura"; marcar "leitura e agenda" vai para a ação e volta ao padrão depois', async () => {
    const a = acoes()
    render(<ChavesDoMuse chaves={[]} urlDoDocumento={URL_DOC} acoes={a} />)
    expect((screen.getByRole('radio', { name: /Só leitura/ }) as HTMLInputElement).checked).toBe(true)
    expect(screen.getAllByText(/O Muse só propõe\. Nada entra na agenda, nem vira conta, sem você confirmar/).length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('radio', { name: /Leitura e agenda/ }))
    fireEvent.change(screen.getByLabelText('Nome da chave'), { target: { value: 'Muse' } })
    fireEvent.click(screen.getByRole('button', { name: 'Gerar chave' }))
    await waitFor(() => expect(a.criar).toHaveBeenCalledWith('Muse', 'agenda'))
    await screen.findByTestId('chave-nova')
    expect((screen.getByRole('radio', { name: /Só leitura/ }) as HTMLInputElement).checked).toBe(true)
  })
  it('mostra o escopo de cada chave na lista', () => {
    render(<ChavesDoMuse chaves={[chave({ id: 'a', escopo: 'agenda', prefixo: 'lev_muse_zzzzzz' })]} urlDoDocumento={URL_DOC} acoes={acoes()} />)
    expect(screen.getByText('lev_muse_zzzzzz… · Leitura e agenda')).toBeTruthy()
  })
  it('copiar usa a área de transferência', async () => {
    const escrever = vi.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: escrever }, configurable: true })
    render(<ChavesDoMuse chaves={[]} urlDoDocumento={URL_DOC} acoes={acoes()} />)
    fireEvent.change(screen.getByLabelText('Nome da chave'), { target: { value: 'Muse' } })
    fireEvent.click(screen.getByRole('button', { name: 'Gerar chave' }))
    await screen.findByTestId('chave-nova')
    fireEvent.click(screen.getByRole('button', { name: 'Copiar chave' }))
    await waitFor(() => expect(escrever).toHaveBeenCalledWith(CHAVE))
    expect(await screen.findByRole('button', { name: 'Copiada' })).toBeTruthy()
  })
  it('erro ao gerar aparece e nenhuma chave é mostrada', async () => {
    render(<ChavesDoMuse chaves={[]} urlDoDocumento={URL_DOC} acoes={acoes({ ok: false, erro: 'Você já tem 2 chaves do Muse ativas. Revogue uma antes de criar outra.' })} />)
    fireEvent.change(screen.getByLabelText('Nome da chave'), { target: { value: 'Muse' } })
    fireEvent.click(screen.getByRole('button', { name: 'Gerar chave' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/2 chaves/)
    expect(screen.queryByTestId('chave-nova')).toBeNull()
  })
  it('revogar pede confirmação antes; só o "Sim, revogar" revoga', async () => {
    const a = acoes()
    render(<ChavesDoMuse chaves={[chave()]} urlDoDocumento={URL_DOC} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Revogar Muse do Célio' }))
    expect(a.revogar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Sim, revogar' }))
    await waitFor(() => expect(a.revogar).toHaveBeenCalledWith('k1'))
    expect(refresh).toHaveBeenCalled()
  })
  it('cancelar a revogação não revoga; chave expirada ou revogada não tem botão', () => {
    const a = acoes()
    render(<ChavesDoMuse chaves={[chave(), chave({ id: 'k2', nome: 'Velha', estado: 'expirada' }), chave({ id: 'k3', nome: 'Cortada', estado: 'revogada' })]} urlDoDocumento={URL_DOC} acoes={a} />)
    expect(screen.getAllByRole('button', { name: /^Revogar / })).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Revogar Muse do Célio' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(a.revogar).not.toHaveBeenCalled()
    expect(screen.getByText(/Velha · Expirada/)).toBeTruthy()
    expect(screen.getByText(/Cortada · Revogada/)).toBeTruthy()
  })
})
