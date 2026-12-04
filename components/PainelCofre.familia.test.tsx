import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { codigoDaChavePublica } from '@/lib/cofre/codigo'
import type { DadosFamilia, MembroCofre } from '@/lib/cofre/familia'
import { abrirChaveDaCasa, abrirItem, cifrarItem, criarCofre, gerarChaveDaCasa, selarChaveDaCasa, sessaoDaCasa } from '@/lib/cofre/cripto'
import { montarConteudo } from '@/lib/cofre/tipos'
import { PainelCofre } from './PainelCofre'

// Parâmetros leves do Argon2id só nestes testes. Senhas, chaves e itens aqui são FALSOS.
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

const PESSOAL = '11111111-1111-4111-8111-111111111111'
const FAM = '44444444-4444-4444-8444-444444444444'
const EU = '55555555-5555-4555-8555-555555555555'
const ELA = '66666666-6666-4666-8666-666666666666'
const ID_FAM = '88888888-8888-4888-8888-888888888888'
const CASAS = [{ id: PESSOAL, tipo: 'pessoal' as const }, { id: FAM, tipo: 'familia' as const }]
const KDF = { alg: 'argon2id' as const, m: 1024, t: 1, p: 1 }
const MESTRA = 'cavalo bateria grampo lua azul'

const definirEspaco = (e: 'tudo' | 'meu' | 'familia') => {
  document.cookie = `lev_espaco=${e}; path=/`
}

beforeEach(() => {
  for (const f of Object.values(acoes)) f.mockReset().mockResolvedValue({ ok: true })
  refresh.mockReset()
  definirEspaco('familia')
})

const digitar = (rotulo: RegExp | string, valor: string) => fireEvent.change(screen.getByLabelText(rotulo, { exact: false }), { target: { value: valor } })

const membro = (sobre: Partial<MembroCofre>): MembroCofre => ({ userId: ELA, nome: 'Giselle', chavePublica: null, liberado: false, souEu: false, ...sobre })

// Duas pessoas com cofre de verdade e, se pedido, a chave da família já ativada por quem é "eu".
async function cenario({ ativada = true, avisos = [] as DadosFamilia['avisos'], elaLiberada = false } = {}) {
  const eu = await criarCofre(MESTRA, KDF)
  const ela = await criarCofre('outra frase falsa de teste do cofre', KDF)
  const ck = gerarChaveDaCasa()
  const copia = new Uint8Array(ck)
  const envelope = ativada ? await selarChaveDaCasa(eu.sessao, eu.perfil, { userId: EU, chavePublica: eu.perfil.chavePublica }, FAM, ck) : null
  const familia: DadosFamilia = {
    casaId: FAM,
    usuarioId: EU,
    chave: envelope ? { envelope, dePublica: eu.perfil.chavePublica } : null,
    membros: [membro({ userId: EU, nome: 'Célio', chavePublica: eu.perfil.chavePublica, liberado: ativada, souEu: true }), membro({ chavePublica: ela.perfil.chavePublica, liberado: elaLiberada })],
    avisos,
  }
  return { eu, ela, familia, ck: copia }
}

async function abrirCofre() {
  digitar(/Senha-mestra/, MESTRA)
  fireEvent.click(screen.getByRole('button', { name: 'Abrir o cofre' }))
  await screen.findByRole('button', { name: 'Segurança' })
}

describe('PainelCofre: cofre da Família', () => {
  it('ativar: cria a chave da família no aparelho e envia só o envelope (que a própria pessoa consegue abrir)', async () => {
    const { eu, familia, ck } = await cenario({ ativada: false })
    render(<PainelCofre situacao="ok" casas={CASAS} perfil={eu.perfil} linhas={[]} familia={familia} />)
    await abrirCofre()
    fireEvent.click(screen.getByRole('button', { name: 'Segurança' }))
    expect(screen.getByText(/Opcional/)).toBeTruthy()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Ativar o cofre da Família' }))
    })
    await waitFor(() => expect(acoes.ativarFamiliaCofreAcao).toHaveBeenCalledTimes(1))
    const pedido = acoes.ativarFamiliaCofreAcao.mock.calls[0][0]
    expect(Object.keys(pedido).sort()).toEqual(['casaId', 'envelope'])
    expect(pedido.casaId).toBe(FAM)
    const sessao = (await import('@/lib/cofre/cripto')).abrirComMestra
    const aberta = await abrirChaveDaCasa(await sessao(MESTRA, eu.perfil), eu.perfil, { envelope: pedido.envelope, dePublica: eu.perfil.chavePublica }, FAM, EU)
    expect(aberta.length).toBe(32)
    expect([...aberta]).not.toEqual([...ck]) // é uma chave nova, gerada agora
    expect(refresh).toHaveBeenCalled()
  })

  it('liberar: mostra o código de 4 palavras da pessoa, só envia depois do "É igual", e ela abre a mesma chave', async () => {
    const { eu, ela, familia, ck } = await cenario()
    render(<PainelCofre situacao="ok" casas={CASAS} perfil={eu.perfil} linhas={[]} familia={familia} />)
    await abrirCofre()
    fireEvent.click(screen.getByRole('button', { name: 'Segurança' }))
    fireEvent.click(screen.getByRole('button', { name: 'Liberar…' }))
    const codigo = await codigoDaChavePublica(ela.perfil.chavePublica)
    await waitFor(() => expect(screen.getByLabelText('Código de Giselle').textContent).toBe(codigo))

    // "Não é igual" cancela sem enviar nada.
    fireEvent.click(screen.getByRole('button', { name: 'Não é igual' }))
    expect(acoes.liberarMembroCofreAcao).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Liberar…' }))
    await act(async () => {
      fireEvent.click(await screen.findByRole('button', { name: 'É igual, liberar' }))
    })
    await waitFor(() => expect(acoes.liberarMembroCofreAcao).toHaveBeenCalledTimes(1))
    const pedido = acoes.liberarMembroCofreAcao.mock.calls[0][0]
    expect(pedido).toMatchObject({ casaId: FAM, destinoId: ELA, destinoChavePublica: ela.perfil.chavePublica })
    expect(JSON.stringify(pedido)).not.toContain(MESTRA)
    // Quem recebeu abre a MESMA chave da família.
    const dela = await abrirChaveDaCasa(ela.sessao, ela.perfil, { envelope: pedido.envelope, dePublica: eu.perfil.chavePublica }, FAM, ELA)
    expect([...dela]).toEqual([...ck])
  })

  it('quem ainda não tem acesso vê o próprio código e nenhum botão de liberar; os itens da Família não aparecem', async () => {
    const { eu, familia } = await cenario({ ativada: true })
    const semAcesso = { ...familia, chave: null, membros: [{ ...familia.membros[0], liberado: false }, { ...familia.membros[1], liberado: true }] }
    render(<PainelCofre situacao="ok" casas={CASAS} perfil={eu.perfil} linhas={[]} familia={semAcesso} />)
    await abrirCofre()
    expect(await screen.findByRole('button', { name: /ainda não está liberado para você/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Segurança' }))
    const codigo = await codigoDaChavePublica(eu.perfil.chavePublica)
    await waitFor(() => expect(screen.getByLabelText('Seu código de conferência').textContent).toBe(codigo))
    expect(screen.queryByRole('button', { name: /Liberar/ })).toBeNull()
  })

  it('item da Família abre com a chave da família e leva a etiqueta; quem não é da Família não vê o cartão', async () => {
    const { eu, familia, ck } = await cenario()
    const chave = await sessaoDaCasa(new Uint8Array(ck))
    const conteudo = montarConteudo({ tipo: 'senha', titulo: 'Wi-Fi da casa', site: '', usuario: 'roteador', senha: 'falsa-777', nota: '', categoria: 'Casa', favorito: false }, null, '2026-12-04T12:00:00.000Z')
    const env = await cifrarItem(chave, conteudo, { casaId: FAM, id: ID_FAM })
    const linhas = [{ id: ID_FAM, casaId: FAM, iv: env.iv, blob: env.blob, versao: 1, apagadoEm: null, atualizadoEm: '2026-12-04T12:00:00.000Z' }]
    const { unmount } = render(<PainelCofre situacao="ok" casas={CASAS} perfil={eu.perfil} linhas={linhas} familia={familia} />)
    await abrirCofre()
    expect(await screen.findByText('Wi-Fi da casa')).toBeTruthy()
    expect(screen.getByText('Família')).toBeTruthy()
    unmount()

    // Sem familia (casa sem o cofre da Família): nada de seção da Família na Segurança.
    render(<PainelCofre situacao="ok" casas={[CASAS[0]]} perfil={eu.perfil} linhas={[]} familia={null} />)
    await abrirCofre()
    fireEvent.click(screen.getByRole('button', { name: 'Segurança' }))
    expect(screen.queryByLabelText('Cofre da Família')).toBeNull()
  })

  it('novo item no espaço Família é cifrado com a chave da família; em Meu, com a chave pessoal', async () => {
    const { eu, familia, ck } = await cenario()
    render(<PainelCofre situacao="ok" casas={CASAS} perfil={eu.perfil} linhas={[]} familia={familia} />)
    await abrirCofre()

    const salvar = async (nome: string) => {
      fireEvent.click(await screen.findByRole('button', { name: /Novo item/ }))
      digitar(/^Nome$/, nome)
      digitar(/^Senha$/, 'segredo-falso-555')
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
      })
    }

    definirEspaco('familia')
    await salvar('Conta de luz')
    await waitFor(() => expect(acoes.salvarItemCofreAcao).toHaveBeenCalledTimes(1))
    const naFamilia = acoes.salvarItemCofreAcao.mock.calls[0][0]
    expect(naFamilia.casaId).toBe(FAM)
    expect(JSON.stringify(naFamilia)).not.toMatch(/segredo-falso|Conta de luz/)
    const aberto = await abrirItem<{ titulo: string }>(await sessaoDaCasa(new Uint8Array(ck)), { iv: naFamilia.iv, blob: naFamilia.blob }, { casaId: FAM, id: naFamilia.id })
    expect(aberto.titulo).toBe('Conta de luz')

    definirEspaco('meu')
    await salvar('Banco pessoal')
    await waitFor(() => expect(acoes.salvarItemCofreAcao).toHaveBeenCalledTimes(2))
    const meu = acoes.salvarItemCofreAcao.mock.calls[1][0]
    expect(meu.casaId).toBe(PESSOAL)
    // A chave da família NÃO abre o item pessoal.
    await expect(abrirItem(await sessaoDaCasa(new Uint8Array(ck)), { iv: meu.iv, blob: meu.blob }, { casaId: PESSOAL, id: meu.id })).rejects.toBeTruthy()
  })

  it('sem a chave da família, criar item na Família é recusado antes de ir ao servidor', async () => {
    const { eu, familia } = await cenario({ ativada: false })
    render(<PainelCofre situacao="ok" casas={CASAS} perfil={eu.perfil} linhas={[]} familia={familia} />)
    await abrirCofre()
    definirEspaco('familia')
    fireEvent.click(await screen.findByRole('button', { name: /Novo item/ }))
    digitar(/^Nome$/, 'Qualquer')
    digitar(/^Senha$/, 'segredo-falso-555')
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    })
    expect((await screen.findAllByRole('alert'))[0].textContent).toMatch(/Família ainda não foi liberado/)
    expect(acoes.salvarItemCofreAcao).not.toHaveBeenCalled()
  })

  it('em "Tudo" só dá para ver e criar: criar pergunta o espaço (sem resposta, não salva) e alterar/apagar é recusado', async () => {
    const { eu, familia, ck } = await cenario()
    const chave = await sessaoDaCasa(new Uint8Array(ck))
    const conteudo = montarConteudo({ tipo: 'senha', titulo: 'Seguro do carro', site: '', usuario: '', senha: 'falsa-1', nota: '', categoria: '', favorito: false }, null, '2026-12-04T12:00:00.000Z')
    const env = await cifrarItem(chave, conteudo, { casaId: FAM, id: ID_FAM })
    const linhas = [{ id: ID_FAM, casaId: FAM, iv: env.iv, blob: env.blob, versao: 1, apagadoEm: null, atualizadoEm: '2026-12-04T12:00:00.000Z' }]
    render(<PainelCofre situacao="ok" casas={CASAS} perfil={eu.perfil} linhas={linhas} familia={familia} />)
    await abrirCofre()
    definirEspaco('tudo')

    // Criar: não há a folha "Em qual espaço?" montada neste teste, então não escolhe e não grava.
    fireEvent.click(await screen.findByRole('button', { name: /Novo item/ }))
    digitar(/^Nome$/, 'Novo')
    digitar(/^Senha$/, 'segredo-falso-555')
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    })
    expect((await screen.findAllByRole('alert'))[0].textContent).toMatch(/Escolha onde salvar/)
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))

    // Apagar: recusado em "Tudo".
    fireEvent.click(await screen.findByText('Seguro do carro'))
    fireEvent.click(screen.getByRole('button', { name: 'Mandar para a lixeira' }))
    const confirmar = within(screen.getByRole('dialog'))
    await act(async () => {
      fireEvent.click(confirmar.getAllByRole('button').find((b) => /lixeira|Mandar|Sim/i.test(b.textContent ?? '') && b.textContent !== 'Mandar para a lixeira')!)
    })
    await waitFor(() => expect(screen.getAllByText(/dá para ver e criar/).length).toBeGreaterThan(0))
    expect(acoes.apagarItemCofreAcao).not.toHaveBeenCalled()
    expect(acoes.salvarItemCofreAcao).not.toHaveBeenCalled()
  })

  it('avisos: saída de quem tinha a chave e pessoa aguardando liberação; dispensar o aviso chama o servidor', async () => {
    const { eu, familia } = await cenario({ avisos: [{ id: '99999999-9999-4999-8999-999999999999', nome: 'Ex-membro', saiuEm: '2026-12-05T15:00:00Z' }] })
    render(<PainelCofre situacao="ok" casas={CASAS} perfil={eu.perfil} linhas={[]} familia={familia} />)
    await abrirCofre()
    expect(await screen.findByText(/Ex-membro saiu da Família em 05\/12/)).toBeTruthy()
    expect(await screen.findByText('Giselle aguarda liberação no cofre da Família.')).toBeTruthy()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Entendi, dispensar' }))
    })
    await waitFor(() => expect(acoes.dispensarAvisoCofreAcao).toHaveBeenCalledWith('99999999-9999-4999-8999-999999999999'))
  })
})
