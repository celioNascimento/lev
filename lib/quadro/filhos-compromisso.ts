import { MAX_FILHOS } from '@/lib/familia/filho'
import type { Membro, NovoCompromisso } from './agenda'
import type { PapelQuadro } from './compras'

// Regras puras dos compromissos dos filhos (docs/passagem-compromissos-dos-filhos.md, PR 1). Sem banco, sem rede e sem relógio.
// `filhos` é a lista de ids de login dos filhos da casa a quem o compromisso se refere (um ou mais; aparece UMA vez na agenda dos adultos).
// O filho pode ser dormente (ainda sem acesso): no quadro ele continua com papel "filho", então a regra vale igual.
// Na dúvida a regra recusa (falha fechada): papel desconhecido não é filho nem adulto.
//
// Decisões do Célio (16/12/2026):
//  - só os adultos da casa veem; o filho só vê quando os pais liberam (interruptor por filho na ficha, sem regra por idade);
//  - sem convite e sem "Vou / Não vou" para os adultos: o compromisso só aparece na agenda;
//  - os adultos recebem os mesmos avisos de hoje (1 hora antes, véspera e resumo das 8h), sem o nome da criança no texto;
//  - fica fora do Muse por ora;
//  - custo previsto e categoria valem como nos compromissos dos adultos, e o filho nunca vê custo;
//  - o filho com liberação só vê e pede alteração (pelos pedidos do Quadro); não cria, edita nem apaga direto.

export const ERRO_FILHOS = 'Escolha filhos da família para este compromisso.'
export const ERRO_FILHOS_E_ADULTO = 'Escolha um adulto ou filhos, não os dois, para este compromisso.'
export const ERRO_FILHOS_DEMAIS = `Um compromisso pode ter até ${MAX_FILHOS} filhos.`

export type ValidacaoFilhos = { ok: true; valor: string[] } | { ok: false; erro: string }

// Vazio (ausente, nulo ou lista sem nada) = compromisso sem filhos (comportamento de hoje).
// Preenchido precisa ser uma lista de ids que são filhos da casa. Repetido conta uma vez só; a ordem de quem escolheu é mantida.
export function validarFilhos(bruto: unknown, membros: readonly Membro[]): ValidacaoFilhos {
  if (bruto === undefined || bruto === null) return { ok: true, valor: [] }
  if (!Array.isArray(bruto)) return { ok: false, erro: ERRO_FILHOS }
  const ids: string[] = []
  for (const item of bruto) {
    if (typeof item !== 'string') return { ok: false, erro: ERRO_FILHOS }
    const id = item.trim()
    if (!id) continue
    const membro = membros.find((m) => m.userId === id)
    if (!membro || membro.papel !== 'filho') return { ok: false, erro: ERRO_FILHOS }
    if (!ids.includes(id)) ids.push(id)
  }
  if (ids.length > MAX_FILHOS) return { ok: false, erro: ERRO_FILHOS_DEMAIS }
  return { ok: true, valor: ids }
}

// "Para quem" é um adulto OU filhos. Os dois juntos são recusados (o adulto do `paraQuem` receberia convite; o dos filhos não).
export function validarFilhosEParaQuem(filhos: readonly string[], paraQuem: string | null | undefined): { ok: true } | { ok: false; erro: string } {
  return filhos.length > 0 && typeof paraQuem === 'string' && paraQuem !== '' ? { ok: false, erro: ERRO_FILHOS_E_ADULTO } : { ok: true }
}

export const temFilhos = (c: { filhos?: readonly string[] | null }): boolean => (c.filhos?.length ?? 0) > 0

// Com filhos o compromisso é "só adultos" e deixa de ser "para todos": ninguém é convidado nem responde. Sem filhos nada muda.
export function aplicarFilhos<T extends Pick<NovoCompromisso, 'soAdultos' | 'paraTodos'>>(c: T, filhos: readonly string[]): T {
  return filhos.length > 0 ? { ...c, soAdultos: true, paraTodos: false } : c
}

// Quem é convidado: ninguém (lista vazia). Sem filhos retorna nulo = escolher os convidados como hoje.
export const convidadosDosFilhos = (filhos: readonly string[]): string[] | null => (filhos.length > 0 ? [] : null)

// O criador responde (Vou / Talvez / Não vou)? Não, quando o compromisso é de filhos: só aparece na agenda.
export const criadorResponde = (filhos: readonly string[] | null | undefined): boolean => !(filhos && filhos.length > 0)

// Editar. A lista de filhos de um compromisso de filhos pode mudar (acrescentar o 2º filho é natural), mas sempre com ao menos um.
// Um compromisso que não é de filhos não vira de filhos (ele já tem convites; apaga e cria de novo), e o contrário também não.
// `enviado` ausente = mantém os filhos de agora. Devolve a lista final.
export const ERRO_FILHOS_FIXO = 'Não dá para trocar entre compromisso de filhos e outro tipo. Apague e crie de novo.'
export const ERRO_FILHOS_MINIMO = 'Deixe ao menos um filho neste compromisso. Para tirar todos, apague e crie de novo.'

export function decidirFilhosNaEdicao(atual: readonly string[] | null | undefined, enviado: unknown, membros: readonly Membro[]): ValidacaoFilhos {
  const hoje = [...(atual ?? [])]
  if (enviado === undefined) return { ok: true, valor: hoje }
  const r = validarFilhos(enviado, membros)
  if (!r.ok) return r
  if (hoje.length === 0) return r.valor.length === 0 ? r : { ok: false, erro: ERRO_FILHOS_FIXO }
  return r.valor.length > 0 ? r : { ok: false, erro: ERRO_FILHOS_MINIMO }
}

// O que mudou na lista de filhos: quem entra e quem sai.
export function diferencaDeFilhos(antes: readonly string[], depois: readonly string[]): { adicionar: string[]; remover: string[] } {
  return { adicionar: depois.filter((id) => !antes.includes(id)), remover: antes.filter((id) => !depois.includes(id)) }
}

// ---- quem vê ----

export type Liberacoes = ReadonlySet<string>

// Quem vê um compromisso com filhos:
//  - adulto da casa: sim (o segundo fator é exigido no banco e na leitura do servidor, não aqui);
//  - filho: só se os pais liberaram a ficha dele E ele é um dos filhos do compromisso (só vê os dele);
//  - tablet (quadro) e papel desconhecido: não.
// Compromisso sem filhos não é decidido aqui (vale a regra de hoje): retorna `null` para quem chama não confundir "não vê" com "não é desta regra".
export function quemVeCompromissoDeFilhos(
  c: { filhos?: readonly string[] | null },
  eu: { userId: string; papel: PapelQuadro | string },
  liberados: Liberacoes,
): boolean | null {
  if (!temFilhos(c)) return null
  if (eu.papel === 'adulto') return true
  if (eu.papel === 'filho') return liberados.has(eu.userId) && (c.filhos ?? []).includes(eu.userId)
  return false
}

// Na agenda de quem lê, tira o que essa pessoa não pode ver. Compromisso sem filhos passa direto.
export function visiveisParaMim<T extends { filhos?: readonly string[] | null }>(
  compromissos: readonly T[],
  eu: { userId: string; papel: PapelQuadro | string },
  liberados: Liberacoes,
): T[] {
  return compromissos.filter((c) => quemVeCompromissoDeFilhos(c, eu, liberados) !== false)
}

// O filho vê o que é dele, mas não mexe: criar, editar e apagar compromisso de filho é só de adulto. Ele "pede alteração" (PR 5).
export const podeMexerNoCompromissoDeFilhos = (papel: PapelQuadro | string): boolean => papel === 'adulto'

// ---- avisos e Muse ----

// Quem recebe os avisos de um compromisso de filhos: todos os adultos da casa (convite não existe aqui). Tablet e filhos ficam de fora:
// o filho que viu "liberado" só lê na agenda; aviso no celular dele não entra nesta entrega.
export function adultosQueRecebemAviso(membros: readonly Membro[]): string[] {
  return membros.filter((m) => m.papel === 'adulto').map((m) => m.userId)
}

// O Muse (Meta) não enxerga compromissos de filhos por ora: título de consulta pode ser dado de saúde de menor.
export const visivelAoMuse = (c: { filhos?: readonly string[] | null }): boolean => !temFilhos(c)
export function soOQueOMuseVe<T extends { filhos?: readonly string[] | null }>(compromissos: readonly T[]): T[] {
  return compromissos.filter(visivelAoMuse)
}

// ---- "Para quem" na tela ----

export type OpcaoParaQuem = { id: string; nome: string; tipo: 'adulto' | 'filho'; dormente: boolean }

// A lista de "Para quem": adultos primeiro, depois os filhos (inclusive os que ainda não têm acesso). Tablet nunca aparece.
// `dormentes` diz quais filhos ainda não usam o app: a tela mostra "sem acesso ainda" ao lado do nome.
export function opcoesParaQuem(membros: readonly Membro[], dormentes: ReadonlySet<string> = new Set()): OpcaoParaQuem[] {
  const nome = (m: Membro) => m.nome?.trim() || 'Alguém da família'
  const porNome = (a: OpcaoParaQuem, b: OpcaoParaQuem) => a.nome.localeCompare(b.nome, 'pt-BR')
  const adultos = membros.filter((m) => m.papel === 'adulto').map((m) => ({ id: m.userId, nome: nome(m), tipo: 'adulto' as const, dormente: false })).sort(porNome)
  const filhos = membros.filter((m) => m.papel === 'filho').map((m) => ({ id: m.userId, nome: nome(m), tipo: 'filho' as const, dormente: dormentes.has(m.userId) })).sort(porNome)
  return [...adultos, ...filhos]
}

// "Miguel", "Miguel e Davi", "Miguel, Davi e Ana". Filho que saiu da casa some do rótulo; sem ninguém sobra "Filhos".
export function rotuloDosFilhos(filhos: readonly string[], membros: readonly Membro[]): string {
  const nomes = filhos.map((id) => membros.find((m) => m.userId === id && m.papel === 'filho')).filter((m): m is Membro => !!m).map((m) => m.nome?.trim() || 'Filho')
  if (nomes.length === 0) return 'Filhos'
  if (nomes.length === 1) return nomes[0]
  return `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`
}
