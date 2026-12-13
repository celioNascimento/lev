// Datas da família (aniversários e aniversário de casamento): só regras puras, sem banco, sem rede e sem React.
// Dia e mês são sempre obrigatórios juntos; o ano é opcional (com ele o Levia mostra a idade). Dias são textos AAAA-MM-DD.
// Plano e decisões em docs/passagem-datas-da-familia.md.

export type DataDaFamilia = { dia: number; mes: number; ano: number | null }

export const ANO_MINIMO = 1900

export type ResultadoData = { ok: true; data: DataDaFamilia } | { ok: false; erro: string }

const DIAS_DO_MES = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

export const ehBissexto = (ano: number): boolean => ano % 4 === 0 && (ano % 100 !== 0 || ano % 400 === 0)

const inteiro = (v: unknown): number | null => {
  if (typeof v === 'number') return Number.isInteger(v) ? v : null
  if (typeof v === 'string' && /^\d{1,4}$/.test(v.trim())) return Number(v.trim())
  return null
}

const doisDigitos = (n: number) => String(n).padStart(2, '0')

// Confere o que veio da tela: dia e mês obrigatórios e coerentes; ano opcional (vazio = sem ano), nunca no futuro nem antes de 1900.
// `hoje` é AAAA-MM-DD (quem chama passa o dia de hoje em São Paulo).
export function validarData(entrada: { dia: unknown; mes: unknown; ano?: unknown }, hoje: string): ResultadoData {
  const dia = inteiro(entrada.dia)
  const mes = inteiro(entrada.mes)
  if (mes === null || mes < 1 || mes > 12) return { ok: false, erro: 'Escolha o mês.' }
  if (dia === null || dia < 1 || dia > DIAS_DO_MES[mes - 1]) return { ok: false, erro: 'Esse dia não existe nesse mês.' }
  const vazio = entrada.ano === undefined || entrada.ano === null || (typeof entrada.ano === 'string' && entrada.ano.trim() === '')
  if (vazio) return { ok: true, data: { dia, mes, ano: null } }
  const ano = inteiro(entrada.ano)
  if (ano === null || ano < ANO_MINIMO) return { ok: false, erro: `O ano deve ter 4 dígitos, a partir de ${ANO_MINIMO}.` }
  if (mes === 2 && dia === 29 && !ehBissexto(ano)) return { ok: false, erro: `${ano} não foi bissexto: não existe 29/02.` }
  const diaCompleto = `${ano}-${doisDigitos(mes)}-${doisDigitos(dia)}`
  if (diaCompleto > hoje) return { ok: false, erro: 'Essa data ainda não chegou.' }
  return { ok: true, data: { dia, mes, ano } }
}

// Aniversário em ano não bissexto: 29/02 é comemorado em 28/02.
function diaDaOcorrencia(data: DataDaFamilia, ano: number): string {
  const dia = data.mes === 2 && data.dia === 29 && !ehBissexto(ano) ? 28 : data.dia
  return `${ano}-${doisDigitos(data.mes)}-${doisDigitos(dia)}`
}

// A próxima vez que a data cai, contando hoje (aniversário hoje = hoje).
export function proximaOcorrencia(data: DataDaFamilia, hoje: string): string {
  const ano = Number(hoje.slice(0, 4))
  const neste = diaDaOcorrencia(data, ano)
  return neste >= hoje ? neste : diaDaOcorrencia(data, ano + 1)
}

const emDias = (dia: string) => Date.UTC(Number(dia.slice(0, 4)), Number(dia.slice(5, 7)) - 1, Number(dia.slice(8, 10))) / 86_400_000

// Quantos dias faltam para a próxima ocorrência (0 = hoje).
export const diasAte = (data: DataDaFamilia, hoje: string): number => Math.round(emDias(proximaOcorrencia(data, hoje)) - emDias(hoje))

// Quantos anos a pessoa (ou o casal) faz na próxima ocorrência. Sem ano guardado, não há como saber.
export function anosNaProxima(data: DataDaFamilia, hoje: string): number | null {
  if (data.ano === null) return null
  return Number(proximaOcorrencia(data, hoje).slice(0, 4)) - data.ano
}

// Idade hoje: os anos completos. Sem ano guardado, nulo.
export function idadeHoje(data: DataDaFamilia, hoje: string): number | null {
  if (data.ano === null) return null
  const feita = diaDaOcorrencia(data, Number(hoje.slice(0, 4))) <= hoje
  return Number(hoje.slice(0, 4)) - data.ano - (feita ? 0 : 1)
}

export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'] as const

// "12 de março" (sem ano, para não expor a idade onde não precisa).
export const rotuloDaData = (data: DataDaFamilia): string => `${data.dia} de ${MESES[data.mes - 1]}`

// "4 de dezembro · 8 anos" (a idade só aparece quando o ano está guardado e `hoje` foi informado). No dia do aniversário já conta o ano novo.
export function descreverData(data: DataDaFamilia, hoje: string | null): string {
  const idade = hoje ? idadeHoje(data, hoje) : null
  if (idade === null) return rotuloDaData(data)
  return `${rotuloDaData(data)} · ${idade} ${idade === 1 ? 'ano' : 'anos'}`
}

export type PapelDaData = 'adulto' | 'filho'

// Uma data de aniversário de um membro, como a função `datas_da_familia` devolve (o ano só vem para adulto).
export type AniversarioDeMembro = { userId: string; nome: string; papel: PapelDaData; data: DataDaFamilia }

// Os aniversários dos membros que entram no aviso de quem lê: ninguém recebe o aviso do próprio aniversário.
// Ordenados do mais próximo para o mais distante (empate: pelo nome, para a ordem nunca mudar sozinha).
export function aniversariosParaAvisar(membros: readonly AniversarioDeMembro[], eu: string, hoje: string): (AniversarioDeMembro & { dia: string; faltam: number })[] {
  return membros
    .filter((m) => m.userId !== eu)
    .map((m) => ({ ...m, dia: proximaOcorrencia(m.data, hoje), faltam: diasAte(m.data, hoje) }))
    .sort((a, b) => a.faltam - b.faltam || a.nome.localeCompare(b.nome, 'pt-BR') || a.userId.localeCompare(b.userId))
}

// Antecedência dos avisos (decidido em 04/12): no dia, para todos; 7 dias antes, só para adultos (com o lembrete de presente).
export const ANTECEDENCIA_DO_PRESENTE = 7

export type TipoDeAviso = 'no_dia' | 'presente'

// Aniversário de casamento (só adultos, decidido em 13/12): além do dia e dos 7 últimos dias, avisa 14 e 30 dias antes, para dar tempo de planejar.
export const ANTECEDENCIAS_DO_CASAMENTO = [30, 14] as const

// Verdadeiro quando o aniversário de casamento deve aparecer hoje (home e push): no dia, nos 7 dias antes e aos 14 e 30 dias.
export function avisarCasamento(faltam: number): boolean {
  if (avisoDoAniversario(faltam, 'adulto')) return true
  return (ANTECEDENCIAS_DO_CASAMENTO as readonly number[]).includes(faltam)
}

// Que aviso o aniversário gera para quem lê, hoje. Nenhum quando ainda não é a hora.
export function avisoDoAniversario(faltam: number, papelDeQuemLe: 'adulto' | 'filho' | 'quadro'): TipoDeAviso | null {
  if (faltam === 0) return 'no_dia'
  if (papelDeQuemLe === 'adulto' && faltam > 0 && faltam <= ANTECEDENCIA_DO_PRESENTE) return 'presente'
  return null
}
