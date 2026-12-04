import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PerfilCofre } from '@/lib/cofre/formato'
import { PainelCofre } from './PainelCofre'

// Parâmetros leves do Argon2id só nestes testes (o padrão de verdade usa 64 MiB). Senhas e itens aqui são FALSOS.
vi.mock('@/lib/cofre/formato', async (original) => ({ ...(await original<typeof import('@/lib/cofre/formato')>()), KDF_PADRAO: { alg: 'argon2id', m: 1024, t: 1, p: 1 } }))

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }), usePathname: () => '/cofre' }))
vi.mock('@/components/CabecalhoModulo', () => ({ CabecalhoModulo: () => null }))

const acoes = vi.hoisted(() => ({
  criarCofreAcao: vi.fn(),
  trocarEnvelopesAcao: vi.fn(),
  salvarItemCofreAcao: vi.fn(),
  apagarItemCofreAcao: vi.fn(),
  restaurarItemCofreAcao: vi.fn(),
  excluirItemCofreAcao: vi.fn(),
  esvaziarLixeiraCofreAcao: vi.fn(),
  ativarFamiliaCofreAcao: vi.fn(),
  liberarMembroCofreAcao: vi.fn(),
  dispensarAvisoCofreAcao: vi.fn(),
}))
vi.mock('@/app/cofre/acoes', () => acoes)

const CASA = '11111111-1111-4111-8111-111111111111'
const CASAS = [{ id: CASA, tipo: 'pessoal' as const }]
const MESTRA = 'cavalo bateria grampo lua azul'

beforeEach(() => {
  for (const f of Object.values(acoes)) f.mockReset().mockResolvedValue({ ok: true })
  refresh.mockReset()
})

const digitar = (rotulo: RegExp | string, valor: string) => fireEvent.change(screen.getByLabelText(rotulo, { exact: false }), { target: { value: valor } })

describe('PainelCofre: criar o cofre', () => {
  it('mostra a chave, só grava depois de a pessoa digitar o fim dela, e nada em claro vai ao servidor', async () => {
    render(<PainelCofre situacao="ok" casas={CASAS} familia={null} perfil={null} linhas={[]} />)
    expect(screen.getByText('Crie seu cofre de senhas')).toBeTruthy()

    digitar(/^Senha-mestra$/, MESTRA)
    digitar(/Repita a senha-mestra/, MESTRA)
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))

    const grupos = await screen.findByLabelText('Chave de recuperação')
    expect(acoes.criarCofreAcao).not.toHaveBeenCalled()
    const chave = grupos.textContent ?? ''
    expect(chave.length).toBe(52)

    const botao = screen.getByRole('button', { name: 'Criar meu cofre' }) as HTMLButtonElement
    expect(botao.disabled).toBe(true)
    digitar(/dois últimos grupos/, 'ERRO-ERRO')
    expect(botao.disabled).toBe(true)
    digitar(/dois últimos grupos/, `${chave.slice(-8, -4)}-${chave.slice(-4)}`.toLowerCase())
    expect(botao.disabled).toBe(false)
    await act(async () => {
      fireEvent.click(botao)
    })

    await waitFor(() => expect(acoes.criarCofreAcao).toHaveBeenCalledTimes(1))
    const enviado = JSON.stringify(acoes.criarCofreAcao.mock.calls[0][0])
    expect(enviado).not.toContain(MESTRA)
    expect(enviado).not.toContain(chave)
    // Depois de criar, o cofre já fica aberto.
    expect(await screen.findByRole('button', { name: /Novo item/ })).toBeTruthy()
  })

  it('recusa mestra fraca, curta ou diferente da repetição, sem chamar o servidor', async () => {
    render(<PainelCofre situacao="ok" casas={CASAS} familia={null} perfil={null} linhas={[]} />)
    digitar(/^Senha-mestra$/, 'curta')
    digitar(/Repita a senha-mestra/, 'curta')
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/pelo menos 12/)
    digitar(/^Senha-mestra$/, MESTRA)
    digitar(/Repita a senha-mestra/, 'outra coisa diferente')
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/não são iguais/)
    expect(acoes.criarCofreAcao).not.toHaveBeenCalled()
  })
})

// Prepara um cofre real (cifrado de verdade) para os testes de desbloqueio.
async function cofrePronto() {
  const { criarCofre, cifrarItem } = await import('@/lib/cofre/cripto')
  const { montarConteudo } = await import('@/lib/cofre/tipos')
  const c = await criarCofre(MESTRA, { alg: 'argon2id', m: 1024, t: 1, p: 1 })
  const id = '22222222-2222-4222-8222-222222222222'
  const conteudo = montarConteudo({ tipo: 'senha', titulo: 'Netflix', site: 'netflix.com', usuario: 'fulano@falso.com', senha: 'senha-falsa-123', nota: '', categoria: 'Streaming', favorito: false }, null, '2026-12-04T12:00:00.000Z')
  const env = await cifrarItem(c.sessao, conteudo, { casaId: CASA, id })
  const linhas = [{ id, casaId: CASA, iv: env.iv, blob: env.blob, versao: 1, apagadoEm: null, atualizadoEm: '2026-12-04T12:00:00.000Z' }]
  return { perfil: c.perfil as PerfilCofre, linhas, chave: c.chaveRecuperacao, id }
}

describe('PainelCofre: cofre existente', () => {
  it('trancado: mestra errada é recusada; a certa abre e lista o item', async () => {
    const { perfil, linhas } = await cofrePronto()
    render(<PainelCofre situacao="ok" casas={CASAS} familia={null} perfil={perfil} linhas={linhas} />)
    expect(screen.getByText('Cofre trancado')).toBeTruthy()
    expect(screen.queryByText('Netflix')).toBeNull()

    digitar(/Senha-mestra/, 'errada errada errada errada')
    fireEvent.click(screen.getByRole('button', { name: 'Abrir o cofre' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/incorreta/)
    expect(screen.queryByText('Netflix')).toBeNull()

    digitar(/Senha-mestra/, MESTRA)
    fireEvent.click(screen.getByRole('button', { name: 'Abrir o cofre' }))
    expect(await screen.findByText('Netflix')).toBeTruthy()
    expect(screen.getByText('fulano@falso.com')).toBeTruthy()
  })

  it('o item abre com a senha escondida, mostra ao tocar no olho e o botão Travar volta à tela trancada', async () => {
    const { perfil, linhas } = await cofrePronto()
    render(<PainelCofre situacao="ok" casas={CASAS} familia={null} perfil={perfil} linhas={linhas} />)
    digitar(/Senha-mestra/, MESTRA)
    fireEvent.click(screen.getByRole('button', { name: 'Abrir o cofre' }))
    fireEvent.click(await screen.findByText('Netflix'))
    expect(screen.queryByText('senha-falsa-123')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar senha' }))
    expect(screen.getByText('senha-falsa-123')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Segurança' }))
    fireEvent.click(screen.getByRole('button', { name: 'Travar o cofre agora' }))
    expect(screen.getByText('Cofre trancado')).toBeTruthy()
    expect(screen.queryByText('Netflix')).toBeNull()
  })

  it('novo item: o conteúdo é cifrado antes de ir ao servidor (nada em claro)', async () => {
    const { perfil, linhas } = await cofrePronto()
    render(<PainelCofre situacao="ok" casas={CASAS} familia={null} perfil={perfil} linhas={linhas} />)
    digitar(/Senha-mestra/, MESTRA)
    fireEvent.click(screen.getByRole('button', { name: 'Abrir o cofre' }))
    fireEvent.click(await screen.findByRole('button', { name: /Novo item/ }))
    digitar(/^Nome$/, 'Banco Falso')
    digitar(/^Senha$/, 'segredo-super-falso-999')
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    })
    await waitFor(() => expect(acoes.salvarItemCofreAcao).toHaveBeenCalledTimes(1))
    const enviado = acoes.salvarItemCofreAcao.mock.calls[0][0]
    expect(Object.keys(enviado).sort()).toEqual(['blob', 'casaId', 'id', 'iv', 'versao'].filter((k) => k in enviado).sort())
    expect(enviado.casaId).toBe(CASA)
    expect(JSON.stringify(enviado)).not.toMatch(/segredo-super-falso|Banco Falso/)
    expect(enviado.versao).toBeUndefined()
    expect(refresh).toHaveBeenCalled()
  })

  it('item sem nome ou sem senha mostra o erro e não chama o servidor', async () => {
    const { perfil, linhas } = await cofrePronto()
    render(<PainelCofre situacao="ok" casas={CASAS} familia={null} perfil={perfil} linhas={linhas} />)
    digitar(/Senha-mestra/, MESTRA)
    fireEvent.click(screen.getByRole('button', { name: 'Abrir o cofre' }))
    fireEvent.click(await screen.findByRole('button', { name: /Novo item/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/Dê um nome/)
    expect(acoes.salvarItemCofreAcao).not.toHaveBeenCalled()
  })

  it('esqueci a mestra: a chave de recuperação abre o cofre e grava os envelopes novos', async () => {
    const { perfil, linhas, chave } = await cofrePronto()
    render(<PainelCofre situacao="ok" casas={CASAS} familia={null} perfil={perfil} linhas={linhas} />)
    fireEvent.click(screen.getByRole('button', { name: 'Esqueci a senha-mestra' }))
    digitar(/Chave de recuperação/, chave.toLowerCase())
    digitar(/Nova senha-mestra/, 'uma mestra nova bem comprida 42')
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Recuperar e abrir' }))
    })
    await waitFor(() => expect(acoes.trocarEnvelopesAcao).toHaveBeenCalledTimes(1))
    const pedido = acoes.trocarEnvelopesAcao.mock.calls[0][0]
    expect(pedido.esperado).toEqual({ vkMestra: perfil.vkMestra, vkRecuperacao: perfil.vkRecuperacao })
    expect(JSON.stringify(pedido)).not.toContain('uma mestra nova')
    expect(await screen.findByText('Netflix')).toBeTruthy()
  })

  it('chave de recuperação errada é recusada', async () => {
    const { perfil, linhas } = await cofrePronto()
    render(<PainelCofre situacao="ok" casas={CASAS} familia={null} perfil={perfil} linhas={linhas} />)
    fireEvent.click(screen.getByRole('button', { name: 'Esqueci a senha-mestra' }))
    digitar(/Chave de recuperação/, 'ABCD-EFGH')
    digitar(/Nova senha-mestra/, 'uma mestra nova bem comprida 42')
    fireEvent.click(screen.getByRole('button', { name: 'Recuperar e abrir' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/não confere/)
    expect(acoes.trocarEnvelopesAcao).not.toHaveBeenCalled()
  })

  it('item adulterado no servidor é contado como "não pôde ser aberto" e os demais abrem', async () => {
    const { perfil, linhas } = await cofrePronto()
    const ruim = { ...linhas[0], id: '33333333-3333-4333-8333-333333333333' } // bloco de outro id: a AAD não confere
    render(<PainelCofre situacao="ok" casas={CASAS} familia={null} perfil={perfil} linhas={[...linhas, ruim]} />)
    digitar(/Senha-mestra/, MESTRA)
    fireEvent.click(screen.getByRole('button', { name: 'Abrir o cofre' }))
    expect(await screen.findByText('Netflix')).toBeTruthy()
    expect((await screen.findByRole('alert')).textContent).toMatch(/1 item não pôde ser aberto/)
  })

  it('ambiente sem a tabela ou sem casa pessoal avisa e não oferece o cofre', () => {
    const { rerender } = render(<PainelCofre situacao="sem_tabela" casas={[]} familia={null} perfil={null} linhas={[]} />)
    expect(screen.getByText(/ainda não está disponível/)).toBeTruthy()
    expect(screen.queryByText('Crie seu cofre de senhas')).toBeNull()
    rerender(<PainelCofre situacao="sem_casa" casas={[]} familia={null} perfil={null} linhas={[]} />)
    expect(screen.getByText(/espaço pessoal/)).toBeTruthy()
  })
})
