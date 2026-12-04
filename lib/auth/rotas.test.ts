import { describe, expect, it } from 'vitest'
import { decidirRota, rotaComSegredoProprio, type EstadoDeAcesso } from './rotas'

const semLogin: EstadoDeAcesso = { logado: false, nivel: null, temAparelho: false }
const soSenhaSemAparelho: EstadoDeAcesso = { logado: true, nivel: 'aal1', temAparelho: false }
const soSenhaComAparelho: EstadoDeAcesso = { logado: true, nivel: 'aal1', temAparelho: true }
const completo: EstadoDeAcesso = { logado: true, nivel: 'aal2', temAparelho: true }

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

  it('senha e código: abre tudo, menos as telas de passagem', () => {
    expect(decidirRota('/', completo)).toEqual({ tipo: 'seguir' })
    expect(decidirRota('/seguranca/configurar', completo)).toEqual({ tipo: 'seguir' })
    expect(decidirRota('/entrar', completo)).toEqual({ tipo: 'redirecionar', para: '/' })
    expect(decidirRota('/verificar', completo)).toEqual({ tipo: 'redirecionar', para: '/' })
  })
})

describe('rotaComSegredoProprio', () => {
  it('libera só as rotas do cron', () => {
    expect(rotaComSegredoProprio('/api/cron/sincronizar')).toBe(true)
    expect(rotaComSegredoProprio('/api/cron/outra-coisa')).toBe(true)
  })

  it('não libera telas, outras APIs nem nomes parecidos', () => {
    expect(rotaComSegredoProprio('/')).toBe(false)
    expect(rotaComSegredoProprio('/entrar')).toBe(false)
    expect(rotaComSegredoProprio('/api/outra')).toBe(false)
    expect(rotaComSegredoProprio('/api/cron')).toBe(false)
    expect(rotaComSegredoProprio('/api/cronos/x')).toBe(false)
    expect(rotaComSegredoProprio('/x/api/cron/y')).toBe(false)
  })
})
