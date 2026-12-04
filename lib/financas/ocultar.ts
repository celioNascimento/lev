// Presente oculto, regras puras da folha "Ocultar por um tempo": datas, textos e a conferência antes de chamar o servidor.
// Sem rede e sem relógio: o "hoje" vem sempre de fora (do servidor), para o componente não ler o relógio.

// Quem divide a casa com a pessoa. `nome` é nulo enquanto a pessoa não escolheu o nome (primeiro acesso a Contas).
export type MembroDaCasa = { id: string; nome: string | null }

export type EscolhaOcultar = { casaToda: boolean; usuarios: string[]; ate: string }

const DIA = /^\d{4}-\d{2}-\d{2}$/
const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'] as const

const partes = (d: string) => d.split('-').map(Number) as [number, number, number]

// AAAA-MM-DD que existe no calendário (rejeita 2026-02-30).
export function diaExiste(d: string): boolean {
  if (!DIA.test(d)) return false
  const [a, m, dia] = partes(d)
  const x = new Date(Date.UTC(a, m - 1, dia))
  return x.getUTCFullYear() === a && x.getUTCMonth() === m - 1 && x.getUTCDate() === dia
}

export function somarDias(d: string, n: number): string {
  const [a, m, dia] = partes(d)
  return new Date(Date.UTC(a, m - 1, dia + n)).toISOString().slice(0, 10)
}

// Soma meses mantendo o dia; se o mês de chegada é mais curto, vai para o último dia dele (31/01 + 1 mês = 28/02).
export function somarMeses(d: string, n: number): string {
  const [a, m, dia] = partes(d)
  const ultimo = new Date(Date.UTC(a, m - 1 + n + 1, 0)).getUTCDate()
  return new Date(Date.UTC(a, m - 1 + n, Math.min(dia, ultimo))).toISOString().slice(0, 10)
}

// O lançamento volta a aparecer às 00:00 do dia escolhido: de amanhã em diante, até 1 ano (a mesma regra do servidor e do banco).
export const primeiroDia = (hoje: string): string => somarDias(hoje, 1)
export const ultimoDia = (hoje: string): string => somarDias(hoje, 365)

export function atalhosDeData(hoje: string): { rotulo: string; dia: string }[] {
  return [
    { rotulo: '1 semana', dia: somarDias(hoje, 7) },
    { rotulo: '1 mês', dia: somarMeses(hoje, 1) },
    { rotulo: '3 meses', dia: somarMeses(hoje, 3) },
  ]
}

// "domingo", "sexta-feira"... ('' se a data não existe).
export function diaDaSemana(d: string): string {
  if (!diaExiste(d)) return ''
  const [a, m, dia] = partes(d)
  return SEMANA[new Date(Date.UTC(a, m - 1, dia)).getUTCDay()]
}

// "20/12" e "20/12/2026".
export function dataCurta(d: string): string {
  const [, m, dia] = partes(d)
  return `${String(dia).padStart(2, '0')}/${String(m).padStart(2, '0')}`
}
export function dataCompleta(d: string): string {
  return `${dataCurta(d)}/${partes(d)[0]}`
}

export const nomeDoMembro = (m: MembroDaCasa): string => m.nome?.trim() || 'Sem nome ainda'

// "Giselle", "Giselle e Pedro", "Giselle, Pedro e Ana".
function juntarNomes(nomes: string[]): string {
  if (nomes.length <= 1) return nomes[0] ?? ''
  return `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`
}

// Selo curto, só para quem marcou e sem nomes: "Oculta até 20/12".
export const seloOculta = (ate: string): string => `Oculta até ${dataCurta(ate)}`

// "Oculta de Giselle até 20/12 (dom.)" / "Oculta da casa toda até 20/12 (dom.)".
export function resumoOcultacao(o: { ate: string; casaToda: boolean; usuarios: string[] }, membros: MembroDaCasa[]): string {
  const quando = `até ${dataCurta(o.ate)} (${diaDaSemana(o.ate).slice(0, 3)}.)`
  if (o.casaToda) return `Oculta da casa toda ${quando}`
  const nomes = o.usuarios.flatMap((id) => {
    const m = membros.find((x) => x.id === id)
    return m ? [nomeDoMembro(m)] : []
  })
  return nomes.length > 0 ? `Oculta de ${juntarNomes(nomes)} ${quando}` : `Oculta de outra pessoa ${quando}`
}

// Confere antes de chamar o servidor. null = pode salvar.
export function erroDaOcultacao(e: EscolhaOcultar, hoje: string): string | null {
  if (!e.casaToda && e.usuarios.length === 0) return 'Escolha de quem ocultar (a casa toda ou alguém).'
  if (!e.ate || !diaExiste(e.ate)) return 'Escolha a data em que o lançamento volta a aparecer.'
  if (e.ate < primeiroDia(hoje) || e.ate > ultimoDia(hoje)) return `Escolha uma data entre ${dataCompleta(primeiroDia(hoje))} e ${dataCompleta(ultimoDia(hoje))}.`
  return null
}

// Aviso de compra parcelada: a ocultação vale para a série inteira, inclusive parcelas que o banco trouxer depois.
export function avisoDeParcelas(parcelas: number | null): string | null {
  return parcelas && parcelas > 1 ? `Compra parcelada: vale para todas as ${parcelas} parcelas, até as que o banco trouxer depois.` : null
}
