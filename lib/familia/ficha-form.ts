import { FICHA_VAZIA_ABERTA, FICHA_VAZIA_SENSIVEL, type FichaAberta, type FichaSensivel } from './ficha-filho'

// Entre a ficha do servidor (valores nulos) e os campos da tela (sempre texto). Só forma de dados; a validação de verdade é do servidor.

export type CamposFicha = {
  apelido: string; nascimento: string; escola: string; serie: string; turno: string; professor: string; contatoEscola: string
  localNascimento: string; tipoSanguineo: string; alergias: string; plano: string; pediatra: string; memorias: string
  saudeLiberada: boolean
}

export const CAMPOS_VAZIOS: CamposFicha = {
  apelido: '', nascimento: '', escola: '', serie: '', turno: '', professor: '', contatoEscola: '',
  localNascimento: '', tipoSanguineo: '', alergias: '', plano: '', pediatra: '', memorias: '',
  saudeLiberada: false,
}

export function fichaParaCampos(f: { aberta: FichaAberta; sensivel: FichaSensivel; saudeLiberada: boolean } | null): CamposFicha {
  if (!f) return { ...CAMPOS_VAZIOS }
  const a = { ...FICHA_VAZIA_ABERTA, ...f.aberta }
  const s = { ...FICHA_VAZIA_SENSIVEL, ...f.sensivel }
  return {
    apelido: a.apelido ?? '', nascimento: a.nascimento ?? '', escola: a.escola ?? '', serie: a.serie ?? '', turno: a.turno ?? '', professor: a.professor ?? '', contatoEscola: a.contatoEscola ?? '',
    localNascimento: s.localNascimento ?? '', tipoSanguineo: s.tipoSanguineo ?? '', alergias: s.alergias ?? '', plano: s.plano ?? '', pediatra: s.pediatra ?? '', memorias: s.memorias ?? '',
    saudeLiberada: f.saudeLiberada,
  }
}

export function camposParaEntrada(c: CamposFicha) {
  return {
    aberta: { apelido: c.apelido, nascimento: c.nascimento, escola: c.escola, serie: c.serie, turno: c.turno, professor: c.professor, contatoEscola: c.contatoEscola },
    sensivel: { localNascimento: c.localNascimento, tipoSanguineo: c.tipoSanguineo, alergias: c.alergias, plano: c.plano, pediatra: c.pediatra, memorias: c.memorias },
    saudeLiberada: c.saudeLiberada,
  }
}
