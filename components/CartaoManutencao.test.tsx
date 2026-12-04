import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { ManutencaoDaTela } from '@/lib/veiculos/manutencao-tela'
import { CartaoManutencao } from './CartaoManutencao'
import { FormItensManutencao } from './FormItensManutencao'
import { FormServico } from './FormServico'
import { LinhaPlano } from './LinhaPlano'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }))
vi.mock('@/app/veiculos/acoes', () => ({ criarPlanosAcao: vi.fn(), atualizarPlanoAcao: vi.fn(), apagarPlanoAcao: vi.fn(), registrarServicoAcao: vi.fn(), apagarServicoAcao: vi.fn() }))

const vazio: ManutencaoDaTela = { planos: [], servicos: [], sugestoes: [{ nome: 'Óleo e filtro', aCadaKm: 10000, aCadaMeses: 12 }, { nome: 'Bateria', aCadaKm: null, aCadaMeses: 36 }], atencao: 0 }
const plano = { id: 'p1', nome: 'Óleo e filtro', aCadaKm: 10000, aCadaMeses: 12, estado: 'atrasada' as const, texto: 'Passou 500 km', ultimaData: '2026-05-10', ultimoKm: 40000 }

describe('CartaoManutencao', () => {
  it('sem itens, convida a escolher e mostra a lista sugerida para confirmar', () => {
    render(<CartaoManutencao veiculoId="v1" hoje="2026-12-04" manutencao={vazio} />)
    fireEvent.click(screen.getByRole('button', { name: 'Escolher itens' }))
    expect(screen.getByText('Óleo e filtro')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Confirmar 2 itens' })).toBeTruthy()
  })
  it('com itens, mostra o status e o aviso de atenção', () => {
    render(<CartaoManutencao veiculoId="v1" hoje="2026-12-04" manutencao={{ ...vazio, planos: [plano], atencao: 1 }} />)
    expect(screen.getByText('1 pede atenção')).toBeTruthy()
    expect(screen.getByText('Atrasada')).toBeTruthy()
    expect(screen.getByText('Passou 500 km')).toBeTruthy()
  })
})

describe('FormItensManutencao', () => {
  it('confirma só os itens marcados, com os intervalos ajustados', async () => {
    const criar = vi.fn(async () => ({ ok: true as const }))
    render(<FormItensManutencao veiculoId="v1" sugestoes={vazio.sugestoes} acoes={{ criar }} />)
    fireEvent.click(screen.getByLabelText('Usar Bateria'))
    fireEvent.change(screen.getByLabelText('Óleo e filtro: a cada km'), { target: { value: '8.000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar 1 item' }))
    await waitFor(() => expect(criar).toHaveBeenCalledWith({ veiculoId: 'v1', itens: [{ nome: 'Óleo e filtro', aCadaKm: '8.000', aCadaMeses: '12' }] }))
  })
  it('aceita item próprio e mostra o erro do servidor', async () => {
    const criar = vi.fn(async () => ({ ok: false as const, erro: 'Informe a cada quantos km.' }))
    render(<FormItensManutencao veiculoId="v1" sugestoes={[]} acoes={{ criar }} />)
    fireEvent.click(screen.getByRole('button', { name: '+ Item meu' }))
    fireEvent.change(screen.getByLabelText('Nome do item'), { target: { value: 'Alinhamento' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar 1 item' }))
    expect((await screen.findByRole('alert')).textContent).toContain('quantos km')
  })
})

describe('FormServico', () => {
  it('envia itens, avulso, data, km e o valor em dinheiro', async () => {
    const registrar = vi.fn(async () => ({ ok: true as const }))
    render(<FormServico veiculoId="v1" hoje="2026-12-04" planos={[plano]} acoes={{ registrar }} />)
    fireEvent.click(screen.getByLabelText('Óleo e filtro'))
    fireEvent.change(screen.getByLabelText(/Outro serviço/), { target: { value: 'Alinhamento' } })
    fireEvent.change(screen.getByLabelText('Km do painel'), { target: { value: '46.000' } })
    fireEvent.click(screen.getByLabelText(/Dinheiro ou outro/))
    fireEvent.change(screen.getByLabelText(/Valor pago/), { target: { value: '350,00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Registrar serviço' }))
    await waitFor(() => expect(registrar).toHaveBeenCalledWith({ veiculoId: 'v1', data: '2026-12-04', km: '46.000', planoIds: ['p1'], avulso: 'Alinhamento', pagamento: { forma: 'dinheiro', valor: '350,00' } }))
  })
  it('sem valor, não manda pagamento; liga a uma compra do banco', async () => {
    const registrar = vi.fn(async () => ({ ok: true as const }))
    const { unmount } = render(<FormServico veiculoId="v1" hoje="2026-12-04" planos={[plano]} acoes={{ registrar }} />)
    fireEvent.change(screen.getByLabelText('Km do painel'), { target: { value: '46.000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Registrar serviço' }))
    await waitFor(() => expect(registrar).toHaveBeenCalledWith({ veiculoId: 'v1', data: '2026-12-04', km: '46.000', planoIds: [], avulso: '' }))
    unmount()
    render(<FormServico veiculoId="v1" hoje="2026-12-04" planos={[]} compras={[{ id: 't9', descricao: 'Oficina', data: '2026-12-01T10:00:00.000Z', valor: 300, parcelada: false }]} acoes={{ registrar }} />)
    fireEvent.click(screen.getByLabelText(/Já está no banco ou cartão/))
    fireEvent.change(screen.getByLabelText('Qual compra?'), { target: { value: 't9' } })
    fireEvent.change(screen.getByLabelText('Km do painel'), { target: { value: '46.000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Registrar serviço' }))
    await waitFor(() => expect(registrar).toHaveBeenLastCalledWith(expect.objectContaining({ pagamento: { forma: 'banco', transacaoId: 't9' } })))
  })
})

describe('LinhaPlano', () => {
  it('edita o intervalo do item', async () => {
    const atualizar = vi.fn(async () => ({ ok: true as const }))
    render(<ul><LinhaPlano veiculoId="v1" plano={plano} acoes={{ atualizar }} /></ul>)
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    fireEvent.change(screen.getByLabelText('A cada (km)'), { target: { value: '8000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar item' }))
    await waitFor(() => expect(atualizar).toHaveBeenCalledWith({ veiculoId: 'v1', id: 'p1', nome: 'Óleo e filtro', aCadaKm: '8000', aCadaMeses: '12' }))
  })
  it('apagar pede confirmação', async () => {
    const apagar = vi.fn(async () => ({ ok: true as const }))
    render(<ul><LinhaPlano veiculoId="v1" plano={plano} apagar={apagar} /></ul>)
    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))
    expect(apagar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Sim, apagar' }))
    await waitFor(() => expect(apagar).toHaveBeenCalledWith({ veiculoId: 'v1', id: 'p1' }))
  })
})
