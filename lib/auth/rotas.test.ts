import { describe, expect, it } from 'vitest'
import { decidirRota, rotaComSegredoProprio, type EstadoDeAcesso } from './rotas'

const semLogin: EstadoDeAcesso = { logado: false, nivel: null, temAparelho: false }
const soSenhaSemAparelho: EstadoDeAcesso = { logado: true, nivel: 'aal1', temAparelho: false }
const soSenhaComAparelho: EstadoDeAcesso = { logado: true, nivel: 'aal1', temAparelho: true }
const completo: EstadoDeAcesso = { logado: true, nivel: 'aal2', temAparelho: true }
const tablet: EstadoDeAcesso = { logado: true, nivel: 'aal1', temAparelho: false, tablet: true }

describe('decidirRota', () => {
  it('sem login, tudo manda para /entrar, menos /entrar', () => {
    expect(decidirRota('/', semLogin)).toEqual({ tipo: 'redirecionar', para: '/entrar' })
    expect(decidirRota('/verificar', semLogin)).toEqual({ tipo: 'redirecionar', para: '/entrar' })
    expect(decidirRota('/seguranca/configurar', semLogin)).toEqual({ tipo: 'redirecionar', para: '/entrar' })
    expect(decidirRota('/entrar', semLogin)).toEqual({ tipo: 'seguir' })
  })

  it('o convite abre sem login, mas só o caminho /convite/<código>', () => {
    expect(decidirRota('/convite/ABCDEFGHJKLMNPQRSTUV', semLogin)).toEqual({ tipo: 'seguir' })
    expect(decidirRota('/convite', semLogin)).toEqual({ tipo: 'redirecionar', para: '/entrar' })
    expect(decidirRota('/convites-falsos', semLogin)).toEqual({ tipo: 'redirecionar', para: '/entrar' })
  })

  it('senha provisória: só a tela de escolher a própria senha, em qualquer estágio', () => {
    for (const e of [{ ...soSenhaSemAparelho }, { ...soSenhaComAparelho }, { ...completo }]) {
      const estado = { ...e, precisaTrocarSenha: true }
      expect(decidirRota('/', estado)).toEqual({ tipo: 'redirecionar', para: '/seguranca/primeira-senha' })
      expect(decidirRota('/quadro', estado)).toEqual({ tipo: 'redirecionar', para: '/seguranca/primeira-senha' })
      expect(decidirRota('/seguranca/primeira-senha', estado)).toEqual({ tipo: 'seguir' })
    }
  })

  it('quem não precisa trocar a senha não abre a tela da primeira senha', () => {
    expect(decidirRota('/seguranca/primeira-senha', completo)).toEqual({ tipo: 'redirecionar', para: '/' })
    expect(decidirRota('/seguranca/primeira-senha', soSenhaSemAparelho)).toEqual({ tipo: 'redirecionar', para: '/seguranca/configurar' })
  })

  it('senha ok mas sem aparelho: só a tela de cadastrar o aparelho', () => {
    expect(decidirRota('/', soSenhaSemAparelho)).toEqual({ tipo: 'redirecionar', para: '/seguranca/configurar' })
    expect(decidirRota('/entrar', soSenhaSemAparelho)).toEqual({ tipo: 'redirecionar', para: '/seguranca/configurar' })
    expect(decidirRota('/verificar', soSenhaSemAparelho)).toEqual({ tipo: 'redirecionar', para: '/seguranca/configurar' })
    expect(decidirRota('/seguranca/configurar', soSenhaSemAparelho)).toEqual({ tipo: 'seguir' })
  })

  it('senha ok com aparelho, sem código: só a tela do código', () => {
    expect(decidirRota('/', soSenhaComAparelho)).toEqual({ tipo: 'redirecionar', para: '/verificar' })
    expect(decidirRota('/seguranca/configurar', soSenhaComAparelho)).toEqual({ tipo: 'redirecionar', para: '/verificar' })
    expect(decidirRota('/verificar', soSenhaComAparelho)).toEqual({ tipo: 'seguir' })
  })

  it('Política de Privacidade e Termos abrem para qualquer pessoa, em qualquer estágio do login', () => {
    const estados = [semLogin, soSenhaSemAparelho, soSenhaComAparelho, completo, tablet, { ...completo, precisaTrocarSenha: true }]
    for (const estado of estados) {
      for (const caminho of ['/privacidade', '/termos', '/versao', '/como-excluir-conta', '/privacidade/', '/termos/', '/como-excluir-conta/']) {
        expect(decidirRota(caminho, estado), `${caminho} em ${JSON.stringify(estado)}`).toEqual({ tipo: 'seguir' })
      }
    }
  })

  it('só os dois caminhos exatos são públicos: nomes parecidos e subcaminhos seguem a regra normal', () => {
    for (const caminho of ['/privacidade-falsa', '/termos-falsos', '/privacidade/x', '/termos/x', '/x/privacidade', '/contas/privacidade', '/como-excluir-conta/x', '/como-excluir-contas']) {
      expect(decidirRota(caminho, semLogin), caminho).toEqual({ tipo: 'redirecionar', para: '/entrar' })
    }
  })

  it('o pareamento do tablet abre sem login, mas só o caminho /tablet', () => {
    expect(decidirRota('/tablet', semLogin)).toEqual({ tipo: 'seguir' })
    expect(decidirRota('/tablet/outra', semLogin)).toEqual({ tipo: 'redirecionar', para: '/entrar' })
    expect(decidirRota('/tabletes', semLogin)).toEqual({ tipo: 'redirecionar', para: '/entrar' })
  })

  it('tablet pareado: só o Quadro, sem segundo fator, em qualquer nível', () => {
    expect(decidirRota('/quadro', tablet)).toEqual({ tipo: 'seguir' })
    expect(decidirRota('/quadro/compras', tablet)).toEqual({ tipo: 'seguir' })
    expect(decidirRota('/quadro', { ...tablet, nivel: 'aal2' })).toEqual({ tipo: 'seguir' })
  })

  it('tablet pareado: o resto volta para o Quadro (dinheiro, família, segurança, entrada, pareamento)', () => {
    for (const caminho of ['/', '/contas', '/projetos', '/cofre', '/familia', '/seguranca/configurar', '/verificar', '/entrar', '/tablet', '/quadrofalso', '/convite/ABCDEFGHJKLMNPQRSTUV']) {
      expect(decidirRota(caminho, tablet)).toEqual({ tipo: 'redirecionar', para: '/quadro' })
    }
  })

  it('a exceção é só de quem tem a marca de tablet: adulto só com senha continua preso ao segundo fator', () => {
    expect(decidirRota('/quadro', soSenhaComAparelho)).toEqual({ tipo: 'redirecionar', para: '/verificar' })
    expect(decidirRota('/quadro', soSenhaSemAparelho)).toEqual({ tipo: 'redirecionar', para: '/seguranca/configurar' })
    expect(decidirRota('/quadro', { ...soSenhaSemAparelho, tablet: false })).toEqual({ tipo: 'redirecionar', para: '/seguranca/configurar' })
  })

  it('adulto completo não abre o pareamento do tablet por cima da própria conta', () => {
    expect(decidirRota('/tablet', completo)).toEqual({ tipo: 'redirecionar', para: '/' })
  })

  it('senha e código: abre tudo, menos as telas de passagem', () => {
    expect(decidirRota('/', completo)).toEqual({ tipo: 'seguir' })
    expect(decidirRota('/seguranca/configurar', completo)).toEqual({ tipo: 'seguir' })
    expect(decidirRota('/entrar', completo)).toEqual({ tipo: 'redirecionar', para: '/' })
    expect(decidirRota('/verificar', completo)).toEqual({ tipo: 'redirecionar', para: '/' })
  })
})

describe('rotaComSegredoProprio', () => {
  it('libera só as rotas do cron e a do widget', () => {
    expect(rotaComSegredoProprio('/api/cron/sincronizar')).toBe(true)
    expect(rotaComSegredoProprio('/api/cron/outra-coisa')).toBe(true)
    expect(rotaComSegredoProprio('/api/widget')).toBe(true)
    expect(rotaComSegredoProprio('/api/widget/aparelho')).toBe(true)
    expect(rotaComSegredoProprio('/api/muse/agenda')).toBe(true)
    expect(rotaComSegredoProprio('/api/muse/openapi')).toBe(true)
    expect(rotaComSegredoProprio('/api/mcp')).toBe(true)
    expect(rotaComSegredoProprio('/api/mcp/recurso')).toBe(true)
  })

  it('não libera telas, outras APIs nem nomes parecidos', () => {
    expect(rotaComSegredoProprio('/')).toBe(false)
    expect(rotaComSegredoProprio('/entrar')).toBe(false)
    expect(rotaComSegredoProprio('/api/outra')).toBe(false)
    expect(rotaComSegredoProprio('/api/widget/aparelhos')).toBe(false)
    expect(rotaComSegredoProprio('/api/widget/outra')).toBe(false)
    expect(rotaComSegredoProprio('/api/muse')).toBe(false)
    expect(rotaComSegredoProprio('/api/musefalso/x')).toBe(false)
    expect(rotaComSegredoProprio('/api/mcp/outra')).toBe(false)
    expect(rotaComSegredoProprio('/api/mcpx')).toBe(false)
    expect(rotaComSegredoProprio('/api/cron')).toBe(false)
    expect(rotaComSegredoProprio('/api/cronos/x')).toBe(false)
    expect(rotaComSegredoProprio('/x/api/cron/y')).toBe(false)
    expect(rotaComSegredoProprio('/api/widget/outra')).toBe(false)
    expect(rotaComSegredoProprio('/api/widgets')).toBe(false)
    expect(rotaComSegredoProprio('/widget')).toBe(false)
  })
})

describe('decidirRota: aceite dos textos legais', () => {
  const pendente: EstadoDeAcesso = { logado: true, nivel: 'aal2', temAparelho: true, precisaAceitar: true }

  it('com senha e código, sem aceitar a versão atual: só /aceite abre', () => {
    expect(decidirRota('/', pendente)).toEqual({ tipo: 'redirecionar', para: '/aceite' })
    expect(decidirRota('/contas', pendente)).toEqual({ tipo: 'redirecionar', para: '/aceite' })
    expect(decidirRota('/quadro', pendente)).toEqual({ tipo: 'redirecionar', para: '/aceite' })
    expect(decidirRota('/aceite', pendente)).toEqual({ tipo: 'seguir' })
  })
  it('as páginas dos textos abrem mesmo com o aceite pendente (a pessoa precisa poder ler)', () => {
    expect(decidirRota('/privacidade', pendente)).toEqual({ tipo: 'seguir' })
    expect(decidirRota('/termos', pendente)).toEqual({ tipo: 'seguir' })
  })
  it('o segundo fator vem antes: sem código, o aceite espera', () => {
    expect(decidirRota('/aceite', { ...soSenhaComAparelho, precisaAceitar: true })).toEqual({ tipo: 'redirecionar', para: '/verificar' })
    expect(decidirRota('/', { ...soSenhaSemAparelho, precisaAceitar: true })).toEqual({ tipo: 'redirecionar', para: '/seguranca/configurar' })
  })
  it('a senha provisória do filho vem antes do aceite', () => {
    expect(decidirRota('/', { ...pendente, precisaTrocarSenha: true })).toEqual({ tipo: 'redirecionar', para: '/seguranca/primeira-senha' })
  })
  it('o tablet não passa pelo aceite', () => {
    expect(decidirRota('/quadro', { ...tablet, precisaAceitar: true })).toEqual({ tipo: 'seguir' })
    expect(decidirRota('/aceite', { ...tablet, precisaAceitar: true })).toEqual({ tipo: 'redirecionar', para: '/quadro' })
  })
  it('quem já aceitou não abre /aceite', () => {
    expect(decidirRota('/aceite', completo)).toEqual({ tipo: 'redirecionar', para: '/' })
  })
  it('sem login, /aceite manda para /entrar', () => {
    expect(decidirRota('/aceite', semLogin)).toEqual({ tipo: 'redirecionar', para: '/entrar' })
  })
})

describe('decidirRota: exclusão de conta pedida (carência)', () => {
  const suspensa: EstadoDeAcesso = { logado: true, nivel: 'aal2', temAparelho: true, exclusaoAgendada: true }

  it('só a tela de exclusão, "Meus dados" e os textos legais abrem', () => {
    expect(decidirRota('/', suspensa)).toEqual({ tipo: 'redirecionar', para: '/excluir-conta' })
    expect(decidirRota('/contas', suspensa)).toEqual({ tipo: 'redirecionar', para: '/excluir-conta' })
    for (const caminho of ['/excluir-conta', '/excluir-conta/', '/meus-dados', '/api/meus-dados', '/titular', '/titular/', '/privacidade', '/termos']) {
      expect(decidirRota(caminho, suspensa), caminho).toEqual({ tipo: 'seguir' })
    }
  })
  it('vem antes do aceite dos textos', () => {
    expect(decidirRota('/aceite', { ...suspensa, precisaAceitar: true })).toEqual({ tipo: 'redirecionar', para: '/excluir-conta' })
  })
  it('senha e código continuam vindo primeiro', () => {
    expect(decidirRota('/contas', { ...suspensa, nivel: 'aal1' })).toEqual({ tipo: 'redirecionar', para: '/verificar' })
  })
  it('sem pedido de exclusão, a tela de exclusão abre normal', () => {
    expect(decidirRota('/excluir-conta', { logado: true, nivel: 'aal2', temAparelho: true })).toEqual({ tipo: 'seguir' })
  })
})
