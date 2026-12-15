import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { HubDoMuse } from './HubDoMuse'
import { ComoConectarMuse } from './ComoConectarMuse'
import { OQueOMuseVe } from './OQueOMuseVe'
import { AVISO_CURTO_DO_MUSE, SECOES_DO_QUE_O_MUSE_VE } from '@/lib/muse/textos'

describe('HubDoMuse', () => {
  it('mostra o aviso curto e um atalho por assunto, com a contagem de chaves ativas', () => {
    render(<HubDoMuse ativas={1} pedidos={0} />)
    expect(screen.getByText(AVISO_CURTO_DO_MUSE)).toBeTruthy()
    expect(AVISO_CURTO_DO_MUSE).toMatch(/Meta/)
    expect(screen.getByText('1 ativa')).toBeTruthy()
    const href = (nome: RegExp) => screen.getByRole('link', { name: nome }).getAttribute('href')
    expect(href(/Minhas chaves/)).toBe('/seguranca/muse/chaves')
    expect(href(/Gerar nova chave/)).toBe('/seguranca/muse/nova-chave')
    expect(href(/Como conectar/)).toBe('/seguranca/muse/como-conectar')
    expect(href(/O que o Muse pode ver/)).toBe('/seguranca/muse/o-que-ve')
  })
  it('com pedidos esperando, mostra o aviso que leva a Pedidos do Muse', () => {
    render(<HubDoMuse ativas={0} pedidos={2} />)
    expect(screen.getByText('0 ativas')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Ver pedidos/ }).getAttribute('href')).toBe('/pedidos-do-muse')
  })
})

describe('ComoConectarMuse', () => {
  it('mostra o endereço do documento', () => {
    render(<ComoConectarMuse urlDoDocumento="https://levia.exemplo/api/muse/openapi" />)
    expect(screen.getByText('https://levia.exemplo/api/muse/openapi')).toBeTruthy()
  })
})

describe('OQueOMuseVe', () => {
  it('mostra todas as seções, inclusive o que nunca sai', () => {
    render(<OQueOMuseVe />)
    for (const s of SECOES_DO_QUE_O_MUSE_VE) expect(screen.getByRole('region', { name: s.titulo })).toBeTruthy()
    const nunca = SECOES_DO_QUE_O_MUSE_VE.find((s) => s.titulo === 'O que nunca sai')!.itens.join(' ')
    for (const t of ['filhos', 'Presente oculto', 'Investimentos', 'CNH', 'Placa']) expect(nunca).toContain(t)
  })
  it('as seções de leitura e de proposta citam veículos e confirmação', () => {
    const tudo = SECOES_DO_QUE_O_MUSE_VE.map((s) => s.itens.join(' ')).join(' ')
    expect(tudo).toMatch(/Veículos da família/)
    expect(tudo).toMatch(/confirma em Pedidos do Muse/)
  })
})
