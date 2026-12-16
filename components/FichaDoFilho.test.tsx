import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AcoesFicha } from '@/hooks/useFichaDoFilho'
import { FICHA_VAZIA_ABERTA, FICHA_VAZIA_SENSIVEL } from '@/lib/familia/ficha-filho'
import { FichaDoFilho } from './FichaDoFilho'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@/app/familia/acoes', () => ({ lerFichaAcao: vi.fn(), salvarFichaAcao: vi.fn() }))

afterEach(cleanup)

const ficha = (podeEditar: boolean) => ({
  ok: true as const,
  ficha: { aberta: { ...FICHA_VAZIA_ABERTA, apelido: 'Mig', escola: 'Escola X' }, sensivel: { ...FICHA_VAZIA_SENSIVEL, alergias: 'amendoim-falso' }, saudeLiberada: false, podeEditar },
})

function acoes(o: { pode?: boolean; ler?: AcoesFicha['ler']; salvar?: AcoesFicha['salvar'] } = {}): AcoesFicha {
  return { ler: o.ler ?? vi.fn(async () => ficha(o.pode ?? true)), salvar: o.salvar ?? vi.fn(async () => ({ ok: true as const })) }
}
function abrirDetails() {
  const d = screen.getByText('Ficha de Miguel').closest('details') as HTMLDetailsElement
  d.open = true
  fireEvent(d, new Event('toggle'))
}

describe('FichaDoFilho', () => {
  it('só lê a ficha quando é aberta', async () => {
    const a = acoes()
    render(<FichaDoFilho filhoId="m" nome="Miguel" acoes={a} />)
    expect(a.ler).not.toHaveBeenCalled()
    abrirDetails()
    await waitFor(() => expect(a.ler).toHaveBeenCalledWith('m'))
    expect(((await screen.findByLabelText('Apelido')) as HTMLInputElement).value).toBe('Mig')
    expect((screen.getByLabelText('Alergias') as HTMLTextAreaElement).value).toBe('amendoim-falso')
  })
  it('o adulto edita e salva a ficha inteira', async () => {
    const a = acoes()
    render(<FichaDoFilho filhoId="m" nome="Miguel" acoes={a} />)
    abrirDetails()
    fireEvent.change(await screen.findByLabelText('Escola'), { target: { value: 'Escola Y' } })
    fireEvent.change(screen.getByLabelText('Turno'), { target: { value: 'tarde' } })
    fireEvent.click(screen.getByRole('checkbox', { name: /pode ver esta parte/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar ficha' }))
    await waitFor(() => expect(a.salvar).toHaveBeenCalled())
    const enviado = (a.salvar as ReturnType<typeof vi.fn>).mock.calls[0][0]
    expect(enviado.filhoId).toBe('m')
    expect(enviado.ficha).toMatchObject({ aberta: { escola: 'Escola Y', turno: 'tarde', apelido: 'Mig' }, sensivel: { alergias: 'amendoim-falso' }, saudeLiberada: true })
    expect((await screen.findByText('Ficha salva.')).tagName).toBe('P')
  })
  it('o filho só lê: campos travados e sem botão de salvar', async () => {
    render(<FichaDoFilho filhoId="m" nome="Miguel" acoes={acoes({ pode: false })} />)
    abrirDetails()
    expect(((await screen.findByLabelText('Apelido')) as HTMLInputElement).disabled).toBe(true)
    expect(screen.queryByRole('button', { name: 'Salvar ficha' })).toBeNull()
    expect(screen.queryByRole('checkbox')).toBeNull()
  })
  it('mostra a recusa do servidor ao abrir e deixa tentar de novo', async () => {
    const ler = vi.fn().mockResolvedValueOnce({ ok: false, erro: 'A proteção das fichas ainda não foi configurada. Avise quem cuida do Levia.' }).mockResolvedValueOnce(ficha(true))
    render(<FichaDoFilho filhoId="m" nome="Miguel" acoes={acoes({ ler: ler as AcoesFicha['ler'] })} />)
    abrirDetails()
    expect((await screen.findByRole('alert')).textContent).toContain('proteção')
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByLabelText('Apelido')).toBeTruthy()
  })
  it('mostra o erro ao salvar sem apagar o que foi digitado', async () => {
    const salvar = vi.fn(async () => ({ ok: false as const, erro: 'Nascimento: a data não pode ser no futuro.' }))
    render(<FichaDoFilho filhoId="m" nome="Miguel" acoes={acoes({ salvar: salvar as AcoesFicha['salvar'] })} />)
    abrirDetails()
    fireEvent.change(await screen.findByLabelText('Escola'), { target: { value: 'Escola Z' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar ficha' }))
    expect((await screen.findByRole('alert')).textContent).toContain('futuro')
    expect((screen.getByLabelText('Escola') as HTMLInputElement).value).toBe('Escola Z')
  })
})
