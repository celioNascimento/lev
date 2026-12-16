// Regras puras da ficha da criança (docs/passagem-perfil-dormente-filhos.md): o que os pais preenchem, os limites e a validação.
// A ficha tem duas partes: a ABERTA (nome do dia a dia, nascimento, escola) e a SENSÍVEL (local de nascimento, saúde, memórias),
// que o servidor guarda cifrada (ficha-cripto.ts). Aqui não há banco nem criptografia: só a forma dos dados.

export const TURNOS = ['manha', 'tarde', 'integral', 'noite'] as const
export type Turno = (typeof TURNOS)[number]

export const TIPOS_SANGUINEOS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const
export type TipoSanguineo = (typeof TIPOS_SANGUINEOS)[number]

export const LIMITES = {
  apelido: 30,
  escola: 80,
  serie: 40,
  professor: 60,
  contatoEscola: 80,
  localNascimento: 80,
  alergias: 300,
  plano: 80,
  pediatra: 80,
  memorias: 2000,
  // Uma ficha é de criança e de adolescente: acima disto o nascimento é recusado como engano de digitação.
  idadeMaxima: 25,
} as const

export type FichaAberta = {
  apelido: string | null
  nascimento: string | null // AAAA-MM-DD
  escola: string | null
  serie: string | null
  turno: Turno | null
  professor: string | null
  contatoEscola: string | null
}

export type FichaSensivel = {
  localNascimento: string | null
  tipoSanguineo: TipoSanguineo | null
  alergias: string | null
  plano: string | null
  pediatra: string | null
  memorias: string | null
}

export type FichaValidada = { ok: true; aberta: FichaAberta; sensivel: FichaSensivel } | { ok: false; erro: string }

export const FICHA_VAZIA_ABERTA: FichaAberta = { apelido: null, nascimento: null, escola: null, serie: null, turno: null, professor: null, contatoEscola: null }
export const FICHA_VAZIA_SENSIVEL: FichaSensivel = { localNascimento: null, tipoSanguineo: null, alergias: null, plano: null, pediatra: null, memorias: null }

const REGISTRO = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
// Sem caracteres de controle (menos quebra de linha e tabulação), sem espaço nas pontas. Vazio vira nulo.
const LIMPAR = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g

type Texto = { ok: true; valor: string | null } | { ok: false; erro: string }

function texto(v: unknown, rotulo: string, max: number): Texto {
  if (v === undefined || v === null) return { ok: true, valor: null }
  if (typeof v !== 'string') return { ok: false, erro: `${rotulo}: escreva em texto.` }
  const t = v.replace(LIMPAR, '').trim()
  if (t === '') return { ok: true, valor: null }
  if (t.length > max) return { ok: false, erro: `${rotulo}: no máximo ${max} caracteres.` }
  return { ok: true, valor: t }
}

export function idadeEmAnos(nascimento: string, hoje: Date): number {
  const [a, m, d] = nascimento.split('-').map(Number)
  let idade = hoje.getUTCFullYear() - a
  const antes = hoje.getUTCMonth() + 1 < m || (hoje.getUTCMonth() + 1 === m && hoje.getUTCDate() < d)
  if (antes) idade -= 1
  return idade
}

function validarNascimento(v: unknown, hoje: Date): { ok: true; valor: string | null } | { ok: false; erro: string } {
  if (v === undefined || v === null || v === '') return { ok: true, valor: null }
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return { ok: false, erro: 'Nascimento: use uma data válida.' }
  const [a, m, d] = v.split('-').map(Number)
  const data = new Date(Date.UTC(a, m - 1, d))
  if (data.getUTCFullYear() !== a || data.getUTCMonth() !== m - 1 || data.getUTCDate() !== d) return { ok: false, erro: 'Nascimento: use uma data válida.' }
  const hojeUtc = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate()))
  if (data.getTime() > hojeUtc.getTime()) return { ok: false, erro: 'Nascimento: a data não pode ser no futuro.' }
  if (idadeEmAnos(v, hoje) > LIMITES.idadeMaxima) return { ok: false, erro: `Nascimento: a ficha é de criança ou adolescente (até ${LIMITES.idadeMaxima} anos).` }
  return { ok: true, valor: v }
}

// Valida o que os pais mandam. Campo ausente = vazio. Nada é "corrigido" em silêncio além de aparar espaços.
export function validarFicha(entrada: unknown, hoje: Date = new Date()): FichaValidada {
  if (!REGISTRO(entrada)) return { ok: false, erro: 'Preencha a ficha.' }
  const ab = REGISTRO(entrada.aberta) ? entrada.aberta : {}
  const se = REGISTRO(entrada.sensivel) ? entrada.sensivel : {}

  const apelido = texto(ab.apelido, 'Apelido', LIMITES.apelido)
  const escola = texto(ab.escola, 'Escola', LIMITES.escola)
  const serie = texto(ab.serie, 'Série', LIMITES.serie)
  const professor = texto(ab.professor, 'Professor(a)', LIMITES.professor)
  const contato = texto(ab.contatoEscola, 'Contato da escola', LIMITES.contatoEscola)
  const local = texto(se.localNascimento, 'Local de nascimento', LIMITES.localNascimento)
  const alergias = texto(se.alergias, 'Alergias', LIMITES.alergias)
  const plano = texto(se.plano, 'Plano de saúde', LIMITES.plano)
  const pediatra = texto(se.pediatra, 'Pediatra', LIMITES.pediatra)
  const memorias = texto(se.memorias, 'Marcos e memórias', LIMITES.memorias)
  for (const t of [apelido, escola, serie, professor, contato, local, alergias, plano, pediatra, memorias]) if (!t.ok) return t

  const nasc = validarNascimento(ab.nascimento, hoje)
  if (!nasc.ok) return nasc

  let turno: Turno | null = null
  if (ab.turno !== undefined && ab.turno !== null && ab.turno !== '') {
    if (typeof ab.turno !== 'string' || !(TURNOS as readonly string[]).includes(ab.turno)) return { ok: false, erro: 'Turno: escolha manhã, tarde, integral ou noite.' }
    turno = ab.turno as Turno
  }
  let sangue: TipoSanguineo | null = null
  if (se.tipoSanguineo !== undefined && se.tipoSanguineo !== null && se.tipoSanguineo !== '') {
    if (typeof se.tipoSanguineo !== 'string' || !(TIPOS_SANGUINEOS as readonly string[]).includes(se.tipoSanguineo)) return { ok: false, erro: 'Tipo sanguíneo: escolha um da lista.' }
    sangue = se.tipoSanguineo as TipoSanguineo
  }

  return {
    ok: true,
    aberta: { apelido: (apelido as { valor: string | null }).valor, nascimento: nasc.valor, escola: (escola as { valor: string | null }).valor, serie: (serie as { valor: string | null }).valor, turno, professor: (professor as { valor: string | null }).valor, contatoEscola: (contato as { valor: string | null }).valor },
    sensivel: { localNascimento: (local as { valor: string | null }).valor, tipoSanguineo: sangue, alergias: (alergias as { valor: string | null }).valor, plano: (plano as { valor: string | null }).valor, pediatra: (pediatra as { valor: string | null }).valor, memorias: (memorias as { valor: string | null }).valor },
  }
}

// O filho que já tem acesso lê a ficha (só leitura). A Saúde só aparece se os pais liberaram; o resto da parte sensível vem junto.
export function sensivelParaOFilho(s: FichaSensivel, saudeLiberada: boolean): FichaSensivel {
  if (saudeLiberada) return s
  return { ...s, tipoSanguineo: null, alergias: null, plano: null, pediatra: null }
}

// O nascimento da ficha (AAAA-MM-DD) vira o aniversário usado nos avisos e no Quadro ({ dia, mes, ano }); sem nascimento, tira a data.
export function aniversarioDoNascimento(nascimento: unknown): { dia: number; mes: number; ano: number } | null {
  const m = typeof nascimento === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(nascimento.trim()) : null
  return m ? { ano: Number(m[1]), mes: Number(m[2]), dia: Number(m[3]) } : null
}
