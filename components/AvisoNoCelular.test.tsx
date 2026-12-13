import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AcoesAvisoNoCelular } from '@/hooks/useAvisoNoCelular'
import { chaveEmBytes } from '@/hooks/useAvisoNoCelular'
import { AvisoNoCelular } from './AvisoNoCelular'

const CHAVE = 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U'

type Assinatura = { endpoint: string; toJSON: () => unknown; unsubscribe: () => Promise<boolean> }

function navegador(opcoes: { permissao?: NotificationPermission; assinatura?: Assinatura | null; pedir?: NotificationPermission } = {}) {
  let atual: Assinatura | null = opcoes.assinatura ?? null
  const nova: Assinatura = {
    endpoint: 'https://push.exemplo/1',
    toJSON: () => ({ endpoint: 'https://push.exemplo/1', keys: { p256dh: 'p', auth: 'a' } }),
    unsubscribe: vi.fn(async () => { atual = null; return true }),
  }
  const pushManager = {
    getSubscription: vi.fn(async () => atual),
    subscribe: vi.fn(async () => { atual = nova; return nova }),
  }
  Object.defineProperty(navigator, 'serviceWorker', { value: { register: vi.fn(async () => ({ pushManager })) }, configurable: true })
  vi.stubGlobal('PushManager', class {})
  vi.stubGlobal('Notification', Object.assign(class {}, { permission: opcoes.permissao ?? 'default', requestPermission: vi.fn(async () => opcoes.pedir ?? 'granted') }))
  return { pushManager, nova }
}

const acoes = (o: Partial<AcoesAvisoNoCelular> = {}): AcoesAvisoNoCelular => ({
  ligar: vi.fn(async () => ({ ok: true as const })),
  desligar: vi.fn(async () => ({ ok: true as const })),
  ...o,
})

beforeEach(() => {
  // @ts-expect-error limpa o que um teste anterior deixou
  delete navigator.serviceWorker
})
afterEach(() => vi.unstubAllGlobals())

describe('chaveEmBytes', () => {
  it('converte a chave pública (base64 de URL) em 65 bytes', () => {
    const b = chaveEmBytes(CHAVE)
    expect(b).toBeInstanceOf(Uint8Array)
    expect(b.length).toBe(65)
    expect(b[0]).toBe(4)
  })
})

describe('AvisoNoCelular', () => {
  it('não aparece sem a chave do servidor', async () => {
    navegador()
    const { container } = render(<AvisoNoCelular chavePublica={undefined} acoes={acoes()} />)
    await act(async () => {})
    expect(container.innerHTML).toBe('')
  })

  it('não aparece em navegador sem suporte a aviso', async () => {
    const { container } = render(<AvisoNoCelular chavePublica={CHAVE} acoes={acoes()} />)
    await act(async () => {})
    expect(container.innerHTML).toBe('')
  })

  it('desligado: explica de que depende o valor e oferece ligar', async () => {
    navegador()
    render(<AvisoNoCelular chavePublica={CHAVE} acoes={acoes()} />)
    expect(await screen.findByRole('button', { name: 'Ligar avisos' })).toBeTruthy()
    expect(screen.getByText(/Os valores aparecem conforme "Mostrar valores"/)).toBeTruthy()
  })

  it('ligar: pede permissão, assina no navegador e guarda no servidor', async () => {
    const { pushManager } = navegador()
    const a = acoes()
    render(<AvisoNoCelular chavePublica={CHAVE} acoes={a} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Ligar avisos' }))
    expect(await screen.findByRole('button', { name: 'Desligar avisos' })).toBeTruthy()
    expect(pushManager.subscribe).toHaveBeenCalledWith(expect.objectContaining({ userVisibleOnly: true }))
    expect(a.ligar).toHaveBeenCalledWith({ endpoint: 'https://push.exemplo/1', p256dh: 'p', auth: 'a' })
  })

  it('permissão negada na hora: mostra o bloqueio e não assina nada', async () => {
    const { pushManager } = navegador({ pedir: 'denied' })
    const a = acoes()
    render(<AvisoNoCelular chavePublica={CHAVE} acoes={a} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Ligar avisos' }))
    expect(await screen.findByText(/estão bloqueadas neste celular/)).toBeTruthy()
    expect(pushManager.subscribe).not.toHaveBeenCalled()
    expect(a.ligar).not.toHaveBeenCalled()
  })

  it('já bloqueado antes: mostra como liberar', async () => {
    navegador({ permissao: 'denied' })
    render(<AvisoNoCelular chavePublica={CHAVE} acoes={acoes()} />)
    expect(await screen.findByText(/libere-as nas configurações do navegador/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Ligar avisos' })).toBeNull()
  })

  it('servidor recusou: mostra o erro, desfaz a assinatura do celular e continua desligado', async () => {
    const { nova } = navegador()
    const a = acoes({ ligar: vi.fn(async () => ({ ok: false as const, erro: 'Não consegui ligar o aviso agora. Tente de novo.' })) })
    render(<AvisoNoCelular chavePublica={CHAVE} acoes={a} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Ligar avisos' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Não consegui ligar o aviso agora')
    expect(nova.unsubscribe).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Ligar avisos' })).toBeTruthy()
  })

  it('já ligado neste celular: mostra ligado e deixa desligar', async () => {
    const existente: Assinatura = { endpoint: 'https://push.exemplo/9', toJSON: () => ({}), unsubscribe: vi.fn(async () => true) }
    navegador({ assinatura: existente })
    const a = acoes()
    render(<AvisoNoCelular chavePublica={CHAVE} acoes={a} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Desligar avisos' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Ligar avisos' })).toBeTruthy())
    expect(a.desligar).toHaveBeenCalledWith('https://push.exemplo/9')
    expect(existente.unsubscribe).toHaveBeenCalled()
  })

  it('servidor recusou desligar: continua ligado e mostra o erro', async () => {
    const existente: Assinatura = { endpoint: 'https://push.exemplo/9', toJSON: () => ({}), unsubscribe: vi.fn(async () => true) }
    navegador({ assinatura: existente })
    const a = acoes({ desligar: vi.fn(async () => ({ ok: false as const, erro: 'Não consegui desligar o aviso agora. Tente de novo.' })) })
    render(<AvisoNoCelular chavePublica={CHAVE} acoes={a} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Desligar avisos' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Não consegui desligar')
    expect(existente.unsubscribe).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Desligar avisos' })).toBeTruthy()
  })
})

describe('AvisoNoCelular com as chaves', () => {
  const prefs = { contas: true, compromissos: false, casa: true, cartao: true, resumo: true, valores: true }
  const salvar = () => vi.fn(async () => ({ ok: true as const }))

  it('com este celular desligado, as chaves aparecem mesmo assim, com a nota de que só chegam onde o aviso está ligado', async () => {
    navegador()
    render(<AvisoNoCelular chavePublica={CHAVE} acoes={acoes()} preferencias={prefs} chaves={['contas', 'compromissos', 'resumo']} salvar={salvar()} />)
    expect(await screen.findByRole('button', { name: 'Ligar avisos' })).toBeTruthy()
    expect(screen.getAllByRole('switch')).toHaveLength(3)
    expect(screen.getByRole('switch', { name: 'Aviso: Compromissos' }).getAttribute('aria-checked')).toBe('false')
    expect(screen.getByText(/só chegam em celulares onde o aviso estiver ligado/)).toBeTruthy()
  })

  it('com este celular ligado, as chaves aparecem e a nota some', async () => {
    const existente: Assinatura = { endpoint: 'https://push.exemplo/9', toJSON: () => ({}), unsubscribe: vi.fn(async () => true) }
    navegador({ assinatura: existente })
    render(<AvisoNoCelular chavePublica={CHAVE} acoes={acoes()} preferencias={prefs} chaves={['contas', 'compromissos', 'resumo']} salvar={salvar()} />)
    expect(await screen.findByRole('button', { name: 'Desligar avisos' })).toBeTruthy()
    expect(screen.getAllByRole('switch')).toHaveLength(3)
    expect(screen.queryByText(/só chegam em celulares onde/)).toBeNull()
  })

  it('bloqueado neste celular: as chaves continuam disponíveis (valem para os outros celulares)', async () => {
    navegador({ permissao: 'denied' })
    render(<AvisoNoCelular chavePublica={CHAVE} acoes={acoes()} preferencias={prefs} chaves={['compromissos', 'resumo']} salvar={salvar()} />)
    expect(await screen.findByText(/estão bloqueadas neste celular/)).toBeTruthy()
    expect(screen.getAllByRole('switch')).toHaveLength(2)
  })

  it('filho: texto fala só de compromissos e não há chave de contas', async () => {
    navegador()
    render(<AvisoNoCelular chavePublica={CHAVE} acoes={acoes()} preferencias={prefs} chaves={['compromissos', 'resumo']} salvar={salvar()} />)
    expect(await screen.findByText(/aviso dos compromissos/)).toBeTruthy()
    expect(screen.queryByRole('switch', { name: 'Aviso: Contas a pagar' })).toBeNull()
  })

  it('sem as chaves (como antes), só liga e desliga o celular', async () => {
    navegador()
    render(<AvisoNoCelular chavePublica={CHAVE} acoes={acoes()} />)
    expect(await screen.findByRole('button', { name: 'Ligar avisos' })).toBeTruthy()
    expect(screen.queryAllByRole('switch')).toHaveLength(0)
  })

  it('tocar numa chave grava a escolha sem mexer no aviso deste celular', async () => {
    navegador()
    const s = salvar()
    const a = acoes()
    render(<AvisoNoCelular chavePublica={CHAVE} acoes={a} preferencias={prefs} chaves={['contas', 'compromissos', 'resumo']} salvar={s} />)
    await userEvent.click(await screen.findByRole('switch', { name: 'Aviso: Resumo da manhã' }))
    expect(s).toHaveBeenCalledWith({ chave: 'resumo', valor: false })
    expect(a.ligar).not.toHaveBeenCalled()
    expect(a.desligar).not.toHaveBeenCalled()
  })

  it('navegador sem aviso: some na aba Pagar, mas na tela de Configurações mostra o motivo e as chaves', async () => {
    const { container, unmount } = render(<AvisoNoCelular chavePublica={CHAVE} acoes={acoes()} preferencias={prefs} chaves={['contas', 'compromissos', 'resumo']} salvar={salvar()} />)
    await act(async () => {})
    expect(container.innerHTML).toBe('')
    unmount()
    render(<AvisoNoCelular chavePublica={CHAVE} acoes={acoes()} preferencias={prefs} chaves={['contas', 'compromissos', 'resumo']} salvar={salvar()} semprePresente />)
    expect(await screen.findByText(/Este navegador não recebe avisos/)).toBeTruthy()
    expect(screen.getAllByRole('switch')).toHaveLength(3)
    expect(screen.queryByRole('button', { name: 'Ligar avisos' })).toBeNull()
  })
})
