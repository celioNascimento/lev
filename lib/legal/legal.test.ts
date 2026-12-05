import { describe, expect, it } from 'vitest'
import { CONTROLADOR, fraseDoCanal, nomeDoControlador, type Controlador } from './controlador'
import { montarPolitica } from './politica-privacidade'
import { montarTermos } from './termos-de-uso'
import type { TextoLegal } from './tipos'
import { DATA_ATUALIZACAO, VERSAO_DOCUMENTOS } from './versoes'

const comEmail: Controlador = { ...CONTROLADOR, emailPrivacidade: 'privacidade@exemplo.com.br' }
const comEmpresa: Controlador = { ...comEmail, razaoSocial: 'Levia Tecnologia Ltda', cnpj: '00.000.000/0001-00' }

function textoTodo(t: TextoLegal): string {
  return t.secoes.flatMap((s) => [s.titulo, ...s.paragrafos, ...(s.itens ?? [])]).join('\n')
}

describe.each([
  ['Política de Privacidade', montarPolitica],
  ['Termos de Uso', montarTermos],
])('%s: estrutura', (_nome, montar) => {
  const texto = montar(CONTROLADOR)

  it('tem título e seções com âncoras únicas e conteúdo', () => {
    expect(texto.titulo.length).toBeGreaterThan(5)
    expect(texto.secoes.length).toBeGreaterThanOrEqual(10)
    const ids = texto.secoes.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const s of texto.secoes) {
      expect(s.id).toMatch(/^[a-z-]+$/)
      expect(s.titulo.trim().length).toBeGreaterThan(3)
      expect(s.paragrafos.length).toBeGreaterThan(0)
      for (const p of [...s.paragrafos, ...(s.itens ?? [])]) expect(p.trim().length).toBeGreaterThan(10)
    }
  })

  it('numera as seções em ordem', () => {
    texto.secoes.forEach((s, i) => expect(s.titulo.startsWith(`${i + 1}. `), s.titulo).toBe(true))
  })

  it('não repete frases dentro de uma seção (a página usa o texto como chave)', () => {
    for (const s of texto.secoes) {
      const frases = [...s.paragrafos, ...(s.itens ?? [])]
      expect(new Set(frases).size, s.id).toBe(frases.length)
    }
  })

  it('não deixa marca de rascunho nem texto de preencher', () => {
    expect(textoTodo(texto)).not.toMatch(/TODO|FIXME|XXX|lorem|\[\s*preencher/i)
  })
})

describe('Política de Privacidade: o que ela precisa dizer', () => {
  const t = textoTodo(montarPolitica(CONTROLADOR))

  it('cita a LGPD e a base legal de cada uso importante', () => {
    expect(t).toContain('Lei 13.709/2018')
    expect(t).toMatch(/art\. 7º, V/)
    expect(t).toMatch(/art\. 7º, I/)
    expect(t).toMatch(/art\. 14, §1º/)
  })

  it('trata Open Finance, crianças, cofre, operadores, transferência internacional e prazo', () => {
    for (const trecho of ['Open Finance', 'Pluggy', 'Crianças e adolescentes', 'senha-mestra', 'Supabase', 'Vercel', 'art. 33', 'enquanto a sua conta existir', '30 dias']) {
      expect(t, trecho).toContain(trecho)
    }
  })

  it('lista os direitos do art. 18 e aponta a ANPD', () => {
    for (const trecho of ['portabilidade', 'retirar o consentimento', 'anonimização', 'Autoridade Nacional de Proteção de Dados']) {
      expect(t, trecho).toContain(trecho)
    }
  })

  it('diz que não vende dados nem usa publicidade', () => {
    expect(t).toContain('Não vendemos os seus dados')
  })

  it('o filho não vê dinheiro nem cofre', () => {
    expect(t).toMatch(/não vê o dinheiro da casa nem o cofre/)
  })
})

describe('Termos de Uso: o que eles precisam dizer', () => {
  const t = textoTodo(montarTermos(CONTROLADOR))

  it('diz que o Levia não é banco nem consultoria e que não movimenta dinheiro', () => {
    expect(t).toContain('não é banco')
    expect(t).toContain('não movimenta')
  })

  it('trata menores, família, cofre e a lei aplicável', () => {
    for (const trecho of ['18 anos', 'adulto responsável', 'Família', 'chave de recuperação', 'lei brasileira']) {
      expect(t, trecho).toContain(trecho)
    }
  })

  it('não tira direito do consumidor', () => {
    expect(t).toMatch(/direitos que a lei garante[^.]*consumidor/)
  })
})

describe('controlador e canal de privacidade', () => {
  it('sem e-mail definido, a frase não inventa um endereço', () => {
    expect(CONTROLADOR.emailPrivacidade).toBeNull()
    const frase = fraseDoCanal(CONTROLADOR)
    expect(frase).toContain('será publicado')
    expect(frase).not.toContain('@')
  })

  it('com e-mail, mostra o endereço e o prazo de resposta', () => {
    const frase = fraseDoCanal(comEmail)
    expect(frase).toContain('privacidade@exemplo.com.br')
    expect(frase).toContain('15 dias')
  })

  it('o canal aparece na política e nos termos', () => {
    expect(textoTodo(montarPolitica(comEmail))).toContain('privacidade@exemplo.com.br')
    expect(textoTodo(montarTermos(comEmail))).toContain('privacidade@exemplo.com.br')
  })

  it('mostra a pessoa física, ou a empresa quando houver', () => {
    expect(nomeDoControlador(CONTROLADOR)).toBe('Célio Roberto Ramos do Nascimento')
    expect(nomeDoControlador(comEmpresa)).toBe('Levia Tecnologia Ltda (CNPJ 00.000.000/0001-00)')
    expect(textoTodo(montarPolitica(comEmpresa))).toContain('Levia Tecnologia Ltda')
    expect(textoTodo(montarTermos(comEmpresa))).toContain('Levia Tecnologia Ltda')
    expect(textoTodo(montarPolitica(comEmpresa))).not.toContain('Célio Roberto')
  })

  it('empresa sem CNPJ ainda mostra só o nome da empresa', () => {
    expect(nomeDoControlador({ ...comEmpresa, cnpj: null })).toBe('Levia Tecnologia Ltda')
  })

  it('o prazo de resposta é de 15 dias (LGPD, art. 19, II)', () => {
    expect(CONTROLADOR.prazoRespostaDias).toBe(15)
  })
})

describe('versão dos documentos', () => {
  it('a versão tem o formato AAAA-MM e a data por extenso bate com ela', () => {
    expect(VERSAO_DOCUMENTOS).toMatch(/^\d{4}-(0[1-9]|1[0-2])$/)
    const [ano, mes] = VERSAO_DOCUMENTOS.split('-')
    const meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
    expect(DATA_ATUALIZACAO).toContain(meses[Number(mes) - 1])
    expect(DATA_ATUALIZACAO).toContain(ano)
  })
})
