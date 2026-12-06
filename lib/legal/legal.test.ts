import { describe, expect, it } from 'vitest'
import { CONTROLADOR, fraseDoCanal, nomeDoControlador, type Controlador } from './controlador'
import { CAMINHO_EXCLUSAO_PUBLICA, montarExclusaoPublica } from './exclusao-publica'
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
  it('o canal de privacidade tem e-mail definido', () => {
    expect(CONTROLADOR.emailPrivacidade).toMatch(/^[^@\s]+@[^@\s]+\.[^@\s]+$/)
  })

  it('sem e-mail definido, a frase não inventa um endereço', () => {
    const frase = fraseDoCanal({ ...CONTROLADOR, emailPrivacidade: null })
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
  it('a versão tem o formato AAAA-MM-DD e a data por extenso bate com ela', () => {
    expect(VERSAO_DOCUMENTOS).toMatch(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/)
    const [ano, mes, dia] = VERSAO_DOCUMENTOS.split('-')
    expect(DATA_ATUALIZACAO.startsWith(`${Number(dia)} de `)).toBe(true)
    const meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
    expect(DATA_ATUALIZACAO).toContain(meses[Number(mes) - 1])
    expect(DATA_ATUALIZACAO).toContain(ano)
  })
})

describe('versão pública, com a conexão bancária desligada', () => {
  const politica = textoTodo(montarPolitica(CONTROLADOR, false))
  const termos = textoTodo(montarTermos(CONTROLADOR, false))

  it('não promete Open Finance nem Pluggy em nenhum dos dois textos', () => {
    for (const t of [politica, termos]) {
      expect(t).not.toMatch(/Pluggy|Open Finance/)
    }
  })

  it('explica a importação de extratos e continua dizendo que não movimenta dinheiro', () => {
    expect(politica).toContain('Importação de extratos')
    expect(politica).toContain('não movimenta o seu dinheiro')
    expect(termos).toContain('Importação de extratos')
    expect(termos).toContain('não movimenta o seu dinheiro')
  })

  it('mantém as demais obrigações da LGPD (bases legais, crianças, direitos, ANPD)', () => {
    for (const trecho of ['Lei 13.709/2018', 'art. 7º, V', 'art. 14, §1º', 'portabilidade', 'Autoridade Nacional de Proteção de Dados', 'Supabase', 'Vercel']) {
      expect(politica, trecho).toContain(trecho)
    }
  })

  it('numera as seções em ordem e mantém âncoras únicas', () => {
    for (const t of [montarPolitica(CONTROLADOR, false), montarTermos(CONTROLADOR, false)]) {
      t.secoes.forEach((s, i) => expect(s.titulo.startsWith(`${i + 1}. `), s.titulo).toBe(true))
      const ids = t.secoes.map((s) => s.id)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })

  it('os termos avisam que é uma versão de teste', () => {
    expect(termos).toContain('versão de teste (MVP)')
  })
})

describe('versão com a conexão bancária ligada (padrão)', () => {
  it('continua falando do Pluggy e do Open Finance', () => {
    expect(textoTodo(montarPolitica(CONTROLADOR))).toContain('Pluggy')
    expect(textoTodo(montarTermos(CONTROLADOR))).toContain('Open Finance')
  })
})

describe('página pública de exclusão da conta', () => {
  const t = montarExclusaoPublica(comEmail)
  const todo = textoTodo(t)

  it('numera as seções em ordem, com âncoras únicas e sem frases repetidas', () => {
    t.secoes.forEach((s, i) => expect(s.titulo.startsWith(`${i + 1}. `), s.titulo).toBe(true))
    const ids = t.secoes.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const s of t.secoes) {
      const frases = [...s.paragrafos, ...(s.itens ?? [])]
      expect(new Set(frases).size, s.id).toBe(frases.length)
    }
    expect(todo).not.toMatch(/TODO|FIXME|XXX|lorem|\[\s*preencher/i)
  })

  it('diz como excluir pelo app e por e-mail, o prazo de desistência e o que é apagado', () => {
    for (const trecho of ['Excluir minha conta', 'EXCLUIR', 'privacidade@exemplo.com.br', '30 dias', 'Passado o prazo', 'espaço "Meu"', 'sem o seu nome']) {
      expect(todo, trecho).toContain(trecho)
    }
  })

  it('o prazo de resposta do e-mail vem do controlador', () => {
    expect(textoTodo(montarExclusaoPublica({ ...comEmail, prazoRespostaDias: 10 }))).toContain('em até 10 dias')
  })

  it('sem e-mail definido, não promete um endereço que não existe', () => {
    const sem = textoTodo(montarExclusaoPublica({ ...CONTROLADOR, emailPrivacidade: null }))
    expect(sem).toContain('será publicado aqui antes do lançamento público')
    expect(sem).not.toContain('Envie um e-mail')
  })

  it('com a conexão bancária desligada, não fala de bancos conectados', () => {
    expect(textoTodo(montarExclusaoPublica(comEmail, false))).not.toMatch(/Pluggy|Open Finance|bancos que você conectou/)
    expect(textoTodo(montarExclusaoPublica(comEmail, true))).toContain('bancos que você conectou')
  })

  it('a Política e os Termos apontam para a página pública, e o caminho é o da rota', () => {
    expect(CAMINHO_EXCLUSAO_PUBLICA).toBe('/como-excluir-conta')
    expect(textoTodo(montarPolitica(CONTROLADOR))).toContain(CAMINHO_EXCLUSAO_PUBLICA)
    expect(textoTodo(montarTermos(CONTROLADOR))).toContain(CAMINHO_EXCLUSAO_PUBLICA)
  })
})
