import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PainelConfiguracoes } from './PainelConfiguracoes'
import { ROTAS_CONFIG, SECOES_CONFIG } from '@/lib/configuracoes'

describe('PainelConfiguracoes (lista)', () => {
  it('mostra só a lista, em cinco seções, com o caminho de cada assunto', () => {
    render(<PainelConfiguracoes />)
    expect(screen.getByRole('heading', { name: 'Configurações' })).toBeTruthy()
    for (const nome of ['Perfil e segurança', 'Contas e cartões', 'Categorias e tags']) expect(screen.getByRole('region', { name: nome })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Dados' })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Privacidade' })).toBeTruthy()
    const caminhos: Record<string, string> = {
      'Meu perfil': '/contas/configuracoes/meu-nome',
      'Avisos no celular': '/contas/configuracoes/avisos',
      'Trocar senha': '/seguranca/senha',
      'Cadastrar outro aparelho': '/seguranca/configurar',
      Tags: '/contas/tags',
      'Cartão: fechamento e vencimento': '/contas/configuracoes/cartao',
      'Nomes dos bancos': '/contas/configuracoes/nomes-dos-bancos',
      'Espaço de cada conta': '/contas/configuracoes/espaco-das-contas',
      'Contas que aparecem': '/contas/configuracoes/contas-que-aparecem',
      Categorias: '/contas/categorias',
      'Adicionar outro banco': '/contas/configuracoes/adicionar-banco',
      'Conferir fatura com o app': '/contas/configuracoes/conferir-fatura',
      'Importar extratos': '/contas/importar',
      'Política de Privacidade': '/privacidade',
      'Termos de Uso': '/termos',
      'Meus dados': '/meus-dados',
      'Pedidos sobre meus dados': '/titular',
      'Excluir minha conta': '/excluir-conta',
      'Aplicativos conectados': '/seguranca/conexoes',
    }
    for (const [nome, href] of Object.entries(caminhos)) {
      expect(screen.getByRole('link', { name: new RegExp(`^${nome}`) }).getAttribute('href'), nome).toBe(href)
    }
    expect(screen.getAllByRole('listitem')).toHaveLength(21)
  })
  it('não traz nenhum formulário: cada assunto tem a sua tela', () => {
    render(<PainelConfiguracoes />)
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Atualizar agora' })).toBeNull()
  })
  it('"Gerir a família" só aparece em Perfil e segurança para quem pode gerir', () => {
    const { unmount } = render(<PainelConfiguracoes />)
    expect(screen.queryByRole('link', { name: /^Gerir a família/ })).toBeNull()
    unmount()
    render(<PainelConfiguracoes gerirFamilia />)
    const link = screen.getByRole('link', { name: /^Gerir a família/ })
    expect(link.getAttribute('href')).toBe('/familia')
    expect(within(screen.getByRole('region', { name: 'Perfil e segurança' })).getByRole('link', { name: /^Gerir a família/ })).toBe(link)
    expect(screen.getAllByRole('listitem')).toHaveLength(22)
  })
  it('volta para o Mês', () => {
    render(<PainelConfiguracoes />)
    expect(screen.getByRole('link', { name: /Mês/ }).getAttribute('href')).toBe('/contas')
  })
  it('a lista e as rotas combinam (nenhum caminho repetido)', () => {
    const hrefs = SECOES_CONFIG.flatMap((s) => s.itens.map((i) => i.href))
    expect(new Set(hrefs).size).toBe(hrefs.length)
    for (const h of hrefs) expect(Object.values(ROTAS_CONFIG)).toContain(h)
  })
  it('a linha do Muse mostra o número de pedidos esperando e continua levando às chaves', () => {
    render(<PainelConfiguracoes pedidosDoMuse={3} />)
    const linha = screen.getByRole('link', { name: /^Muse \(agente da Meta\)/ })
    expect(linha.getAttribute('href')).toBe('/seguranca/muse')
    expect(within(linha).getByText('3')).toBeTruthy()
  })
  it('sem pedidos, a linha do Muse fica sem número', () => {
    render(<PainelConfiguracoes pedidosDoMuse={0} />)
    const linha = screen.getByRole('link', { name: /^Muse \(agente da Meta\)/ })
    expect(within(linha).queryByText('0')).toBeNull()
  })
})
