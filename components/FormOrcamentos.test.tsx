import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ salvarOrcamentosAcao: vi.fn(), removerOrcamentoAcao: vi.fn(), removerOrcamentoSubAcao: vi.fn(), excluirOrcamentoLinhaAcao: vi.fn(), incluirOrcamentoLinhaAcao: vi.fn() }))

import type { LinhaGrupoOrcamento } from '@/lib/financas/orcamentos'
import { FormOrcamentos } from './FormOrcamentos'
import { PainelOrcamentos } from './PainelOrcamentos'

const linhas: LinhaGrupoOrcamento[] = [
  {
    grupo: 'Casa e contas', media: 1500, mesesUsados: 3, sugerido: 1500, salvo: null, aberto: true,
    subs: [
      { sub: 'Condomínio', media: 600, sugerido: 600, salvo: null },
      { sub: 'Energia', media: 201.5, sugerido: 210, salvo: 220 },
    ],
  },
  { grupo: 'Mercado', media: 912.34, mesesUsados: 3, sugerido: 920, salvo: 900, aberto: true, subs: [] },
  { grupo: 'Pet', media: null, mesesUsados: 0, sugerido: null, salvo: null, aberto: false, subs: [] },
]

const campo = (nome: string | RegExp) => screen.getByLabelText(nome) as HTMLInputElement
const ok = async () => ({ ok: true as const })

describe('FormOrcamentos', () => {
  it('vem pré-preenchido: o valor salvo vale mais que a sugestão, e sem média o campo fica vazio', () => {
    render(<FormOrcamentos linhas={linhas} acao={ok} />)
    expect(campo('Teto mensal de Casa e contas').value).toBe('1500')
    expect(campo(/^Condomínio/).value).toBe('600')
    expect(campo(/^Energia/).value).toBe('220') // salvo 220, sugestão seria 210
    expect(campo('Teto mensal de Mercado').value).toBe('900')
    expect(campo('Teto mensal de Pet').value).toBe('')
  })

  it('grupo com média vem aberto; sem média fica recolhido', () => {
    const { container } = render(<FormOrcamentos linhas={linhas} acao={ok} />)
    const abertos = [...container.querySelectorAll('details')].map((d) => d.open)
    expect(abertos).toEqual([true, true, false])
  })

  it('mostra a média e o valor já salvo', () => {
    render(<FormOrcamentos linhas={linhas} acao={ok} />)
    expect(screen.getByText(/Média dos últimos 3 meses completos: R\$\s*1\.500,00/)).toBeTruthy()
    expect(screen.getByText('Ainda não há média dos meses anteriores.')).toBeTruthy()
    expect(screen.getByText(/Salvo\s+R\$\s*900,00/)).toBeTruthy()
  })

  it('nada é gravado antes de confirmar; Confirmar todos manda só o que é novo ou mudou', async () => {
    const acao = vi.fn(ok)
    const u = userEvent.setup()
    render(<FormOrcamentos linhas={linhas} acao={acao} />)
    expect(acao).not.toHaveBeenCalled()
    // Casa e contas (sugerido, não salvo) e Condomínio (sugerido, não salvo) vão; Energia (220) e Mercado (900) já estão salvos.
    await u.click(screen.getByRole('button', { name: 'Confirmar todos (2)' }))
    expect(acao).toHaveBeenCalledTimes(1)
    expect(acao).toHaveBeenCalledWith({
      itens: [
        { grupo: 'Casa e contas', sub: null, teto: '1500' },
        { grupo: 'Casa e contas', sub: 'Condomínio', teto: '600' },
      ],
    })
    expect((await screen.findByRole('status')).textContent).toBe('Salvo.')
  })

  it('ajuste linha a linha: valor alterado entra, valor igual ao salvo não', async () => {
    const acao = vi.fn(ok)
    const u = userEvent.setup()
    render(<FormOrcamentos linhas={linhas} acao={acao} />)
    await u.clear(campo('Teto mensal de Mercado'))
    await u.type(campo('Teto mensal de Mercado'), '1.000,50')
    await u.clear(campo('Teto mensal de Casa e contas'))
    await u.type(campo('Teto mensal de Pet'), '120')
    await u.click(screen.getByRole('button', { name: /Confirmar todos/ }))
    expect(acao).toHaveBeenCalledWith({
      itens: [
        { grupo: 'Casa e contas', sub: 'Condomínio', teto: '600' },
        { grupo: 'Mercado', sub: null, teto: '1.000,50' },
        { grupo: 'Pet', sub: null, teto: '120' },
      ],
    })
  })

  it('sem nada novo, avisa e não chama o servidor', async () => {
    const acao = vi.fn(ok)
    const u = userEvent.setup()
    const tudoSalvo = linhas.map((l) => ({ ...l, salvo: l.salvo ?? l.sugerido, subs: l.subs.map((s) => ({ ...s, salvo: s.salvo ?? s.sugerido })) }))
    render(<FormOrcamentos linhas={tudoSalvo} acao={acao} />)
    await u.click(screen.getByRole('button', { name: 'Confirmar todos' }))
    expect(screen.getByText('Nada novo para salvar.')).toBeTruthy()
    expect(acao).not.toHaveBeenCalled()
  })

  it('mostra o erro do servidor e mantém o que foi digitado', async () => {
    const acao = vi.fn(async () => ({ ok: false as const, erro: 'Pet: Informe um valor maior que zero.' }))
    const u = userEvent.setup()
    render(<FormOrcamentos linhas={linhas} acao={acao} />)
    await u.type(campo('Teto mensal de Pet'), 'abc')
    await u.click(screen.getByRole('button', { name: /Confirmar todos/ }))
    expect((await screen.findByRole('alert')).textContent).toContain('Pet: Informe um valor')
    expect(campo('Teto mensal de Pet').value).toBe('abc')
  })

  it('remover teto aparece só onde há teto salvo e chama a ação certa', async () => {
    const removerGrupo = vi.fn(ok)
    const removerSub = vi.fn(ok)
    const u = userEvent.setup()
    render(<FormOrcamentos linhas={linhas} acao={ok} removerGrupo={removerGrupo} removerSub={removerSub} />)
    expect(screen.getAllByRole('button', { name: /Remover teto/ })).toHaveLength(2) // Mercado e Energia
    await u.click(screen.getByRole('button', { name: /Remover teto de Mercado/ }))
    expect(removerGrupo).toHaveBeenCalledWith('Mercado')
    expect(campo('Teto mensal de Mercado').value).toBe('')
    await u.click(screen.getByRole('button', { name: /Remover teto de Energia em Casa e contas/ }))
    expect(removerSub).toHaveBeenCalledWith({ grupo: 'Casa e contas', sub: 'Energia' })
  })
})

describe('FormOrcamentos: excluir linha', () => {
  it('pede confirmação, chama a ação certa e a linha some na hora', async () => {
    const excluirLinha = vi.fn(ok)
    const u = userEvent.setup()
    render(<FormOrcamentos linhas={linhas} acao={ok} excluirLinha={excluirLinha} />)
    await u.click(screen.getByRole('button', { name: /Excluir linha de Mercado/ }))
    expect(excluirLinha).not.toHaveBeenCalled() // só depois do "Sim"
    await u.click(screen.getByRole('button', { name: 'Sim, excluir' }))
    expect(excluirLinha).toHaveBeenCalledWith({ grupo: 'Mercado' })
    expect(screen.queryByLabelText('Teto mensal de Mercado')).toBeNull()
    expect(screen.getByLabelText('Teto mensal de Pet')).toBeTruthy()
  })
  it('"Não" desiste sem chamar nada', async () => {
    const excluirLinha = vi.fn(ok)
    const u = userEvent.setup()
    render(<FormOrcamentos linhas={linhas} acao={ok} excluirLinha={excluirLinha} />)
    await u.click(screen.getByRole('button', { name: /Excluir linha de Pet/ }))
    await u.click(screen.getByRole('button', { name: 'Não' }))
    expect(excluirLinha).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Teto mensal de Pet')).toBeTruthy()
  })
  it('categoria com subcategorias avisa que elas vão junto', async () => {
    const u = userEvent.setup()
    render(<FormOrcamentos linhas={linhas} acao={ok} excluirLinha={vi.fn(ok)} />)
    await u.click(screen.getByRole('button', { name: /Excluir linha de Casa e contas$/ }))
    expect(screen.getByText('Excluir Casa e contas e as subcategorias da lista?')).toBeTruthy()
  })
  it('subcategoria: exclui só ela', async () => {
    const excluirLinha = vi.fn(ok)
    const u = userEvent.setup()
    render(<FormOrcamentos linhas={linhas} acao={ok} excluirLinha={excluirLinha} />)
    await u.click(screen.getByRole('button', { name: /Excluir linha de Energia em Casa e contas/ }))
    await u.click(screen.getByRole('button', { name: 'Sim, excluir' }))
    expect(excluirLinha).toHaveBeenCalledWith({ grupo: 'Casa e contas', sub: 'Energia' })
    expect(screen.queryByLabelText(/^Energia/)).toBeNull()
    expect(screen.getByLabelText(/^Condomínio/)).toBeTruthy()
  })
  it('se o servidor recusar, a linha continua e o erro aparece', async () => {
    const u = userEvent.setup()
    render(<FormOrcamentos linhas={linhas} acao={ok} excluirLinha={async () => ({ ok: false as const, erro: 'Falhou ao excluir.' })} />)
    await u.click(screen.getByRole('button', { name: /Excluir linha de Mercado/ }))
    await u.click(screen.getByRole('button', { name: 'Sim, excluir' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Falhou ao excluir.')
    expect(screen.getByLabelText('Teto mensal de Mercado')).toBeTruthy()
  })
})

describe('FormOrcamentos: recolher e abrir todas', () => {
  const abertas = (c: HTMLElement) => [...c.querySelectorAll('details')].map((d) => d.open)
  it('"Recolher todas" fecha tudo e vira "Abrir todas", que abre tudo', async () => {
    const u = userEvent.setup()
    const { container } = render(<FormOrcamentos linhas={linhas} acao={ok} />)
    expect(abertas(container)).toEqual([true, true, false])
    await u.click(screen.getByRole('button', { name: 'Recolher todas' }))
    expect(abertas(container)).toEqual([false, false, false])
    await u.click(screen.getByRole('button', { name: 'Abrir todas' }))
    expect(abertas(container)).toEqual([true, true, true])
  })
  it('o que foi digitado não se perde ao recolher', async () => {
    const u = userEvent.setup()
    render(<FormOrcamentos linhas={linhas} acao={ok} />)
    await u.clear(campo('Teto mensal de Mercado'))
    await u.type(campo('Teto mensal de Mercado'), '950')
    await u.click(screen.getByRole('button', { name: 'Recolher todas' }))
    await u.click(screen.getByRole('button', { name: 'Abrir todas' }))
    expect(campo('Teto mensal de Mercado').value).toBe('950')
  })
})

describe('FormOrcamentos: incluir linha', () => {
  it('incluir categoria: pede nome e teto, grava na hora e fecha o mini formulário', async () => {
    const incluirLinha = vi.fn(ok)
    const u = userEvent.setup()
    render(<FormOrcamentos linhas={linhas} acao={ok} incluirLinha={incluirLinha} />)
    await u.click(screen.getByRole('button', { name: 'Incluir categoria' }))
    await u.type(screen.getByLabelText('Nome da categoria'), '  Pets ')
    await u.type(screen.getByLabelText('Teto mensal (R$)'), '150,50')
    await u.click(screen.getByRole('button', { name: 'Incluir' }))
    expect(incluirLinha).toHaveBeenCalledWith({ grupo: 'Pets', teto: '150,50' })
    expect(screen.queryByLabelText('Nome da categoria')).toBeNull()
  })
  it('incluir subcategoria: vai com a categoria da linha onde foi pedido', async () => {
    const incluirLinha = vi.fn(ok)
    const u = userEvent.setup()
    render(<FormOrcamentos linhas={linhas} acao={ok} incluirLinha={incluirLinha} />)
    await u.click(screen.getAllByRole('button', { name: 'Incluir subcategoria' })[1]) // Mercado
    await u.type(screen.getByLabelText('Nome da subcategoria em Mercado'), 'Feira')
    await u.type(screen.getByLabelText('Teto mensal (R$)'), '90')
    await u.click(screen.getByRole('button', { name: 'Incluir' }))
    expect(incluirLinha).toHaveBeenCalledWith({ grupo: 'Mercado', sub: 'Feira', teto: '90' })
  })
  it('Enter no campo inclui a linha e não confirma todos os tetos', async () => {
    const incluirLinha = vi.fn(ok)
    const acao = vi.fn(ok)
    const u = userEvent.setup()
    render(<FormOrcamentos linhas={linhas} acao={acao} incluirLinha={incluirLinha} />)
    await u.click(screen.getByRole('button', { name: 'Incluir categoria' }))
    await u.type(screen.getByLabelText('Nome da categoria'), 'Pets')
    await u.type(screen.getByLabelText('Teto mensal (R$)'), '100{Enter}')
    expect(incluirLinha).toHaveBeenCalledTimes(1)
    expect(acao).not.toHaveBeenCalled()
  })
  it('erro do servidor aparece e o formulário continua aberto com o que foi digitado', async () => {
    const u = userEvent.setup()
    render(<FormOrcamentos linhas={linhas} acao={ok} incluirLinha={async () => ({ ok: false as const, erro: 'Informe um valor maior que zero.' })} />)
    await u.click(screen.getByRole('button', { name: 'Incluir categoria' }))
    await u.type(screen.getByLabelText('Nome da categoria'), 'Pets')
    await u.click(screen.getByRole('button', { name: 'Incluir' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Informe um valor maior que zero.')
    expect((screen.getByLabelText('Nome da categoria') as HTMLInputElement).value).toBe('Pets')
  })
  it('Cancelar fecha sem chamar nada', async () => {
    const incluirLinha = vi.fn(ok)
    const u = userEvent.setup()
    render(<FormOrcamentos linhas={linhas} acao={ok} incluirLinha={incluirLinha} />)
    await u.click(screen.getByRole('button', { name: 'Incluir categoria' }))
    await u.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(incluirLinha).not.toHaveBeenCalled()
    expect(screen.queryByLabelText('Nome da categoria')).toBeNull()
  })
  it('linha que chega depois (incluída) mostra o teto dela e fica aberta; uma excluída e incluída de novo volta', async () => {
    const u = userEvent.setup()
    const nova: LinhaGrupoOrcamento = { grupo: 'Pets', media: null, mesesUsados: 0, sugerido: null, salvo: 150, aberto: false, subs: [] }
    const { rerender, container } = render(<FormOrcamentos linhas={linhas} acao={ok} excluirLinha={ok} incluirLinha={ok} />)
    await u.click(screen.getByRole('button', { name: /Excluir linha de Mercado/ }))
    await u.click(screen.getByRole('button', { name: 'Sim, excluir' }))
    expect(screen.queryByLabelText('Teto mensal de Mercado')).toBeNull()
    await u.click(screen.getByRole('button', { name: 'Incluir categoria' }))
    await u.type(screen.getByLabelText('Nome da categoria'), 'Mercado')
    await u.type(screen.getByLabelText('Teto mensal (R$)'), '800')
    await u.click(screen.getByRole('button', { name: 'Incluir' }))
    expect(screen.getByLabelText('Teto mensal de Mercado')).toBeTruthy()
    rerender(<FormOrcamentos linhas={[...linhas, nova]} acao={ok} excluirLinha={ok} incluirLinha={ok} />)
    expect((screen.getByLabelText('Teto mensal de Pets') as HTMLInputElement).value).toBe('150')
    void container
  })
})

describe('PainelOrcamentos', () => {
  it('título, voltar para a Saúde e as linhas', () => {
    render(<PainelOrcamentos linhas={linhas} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Orçamentos' })).toBeTruthy()
    expect(screen.getByRole('link', { name: /Voltar para Saúde financeira/ }).getAttribute('href')).toBe('/contas/saude')
    expect(within(screen.getByRole('main')).getByText('Mercado')).toBeTruthy()
  })
  it('sem nenhuma média, explica em vez de prometer sugestão', () => {
    render(<PainelOrcamentos linhas={[linhas[2]]} />)
    expect(screen.getByText(/Ainda não há meses completos/)).toBeTruthy()
  })
})
