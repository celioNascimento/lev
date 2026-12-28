// Conector do Claude, PR 1: validação da entrada das ferramentas de escrita direta (Quadro). Regras puras.
// Reaproveita as regras do Quadro (lib/quadro) que o app já usa, e acrescenta o que vale só para o Claude:
// só os campos do catálogo (campo a mais recusa), letras invisíveis viram espaço, e a tarefa e o lembrete são sempre
// da própria pessoa conectada (o Claude não escolhe responsável, nem filho). Na dúvida, recusa.

import { INVISIVEIS } from '@/lib/muse/chave'
import { validarNovoItem, type NovoItemCompra } from '@/lib/quadro/compras'
import { validarNovoLembrete, type NovoLembrete } from '@/lib/quadro/lembretes'
import { validarNovaTarefa } from '@/lib/quadro/tarefas'
import { acharFerramenta } from './ferramentas'

export type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: string }

export const ERRO_ENTRADA_INVALIDA = 'Entrada inválida.'
export const ERRO_CAMPO_A_MAIS = 'Há um campo que esta ferramenta não aceita.'
export const ERRO_ID = 'Informe o id como aparece na ferramenta de leitura.'
export const ERRO_COMPRADO = 'Informe comprado como true ou false.'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const semInvisiveis = (v: unknown): unknown => (typeof v === 'string' ? v.replace(INVISIVEIS, ' ') : v)

// A entrada tem de ser um objeto só com os campos que o catálogo da ferramenta declara.
export function camposConhecidos(nome: string, entrada: unknown): Resultado<Record<string, unknown>> {
  const f = acharFerramenta(nome)
  if (!f || !ehObjeto(entrada)) return { ok: false, erro: ERRO_ENTRADA_INVALIDA }
  const permitidos = Object.keys(f.entrada.properties)
  if (Object.keys(entrada).some((k) => !permitidos.includes(k))) return { ok: false, erro: ERRO_CAMPO_A_MAIS }
  return { ok: true, valor: entrada }
}

const idDaEntrada = (v: unknown): Resultado<string> => (typeof v === 'string' && UUID.test(v) ? { ok: true, valor: v.toLowerCase() } : { ok: false, erro: ERRO_ID })

export function validarAdicionarItem(entrada: unknown): Resultado<NovoItemCompra> {
  const c = camposConhecidos('adicionar_item_de_compra', entrada)
  if (!c.ok) return c
  return validarNovoItem({ nome: semInvisiveis(c.valor.nome), loja: semInvisiveis(c.valor.loja), quantidade: semInvisiveis(c.valor.quantidade) })
}

export function validarMarcarItem(entrada: unknown): Resultado<{ id: string; comprado: boolean }> {
  const c = camposConhecidos('marcar_item_comprado', entrada)
  if (!c.ok) return c
  const id = idDaEntrada(c.valor.id)
  if (!id.ok) return id
  if (typeof c.valor.comprado !== 'boolean') return { ok: false, erro: ERRO_COMPRADO }
  return { ok: true, valor: { id: id.valor, comprado: c.valor.comprado } }
}

// Tarefa do Claude: sempre da própria pessoa e pública na casa (sem matéria, que é coisa de escola, e sem "privada").
export type TarefaDoClaude = { titulo: string; prazo: string; repeteSemanal: boolean; materia: null; privada: false }

export function validarCriarTarefa(entrada: unknown, hoje: string): Resultado<TarefaDoClaude> {
  const c = camposConhecidos('criar_tarefa', entrada)
  if (!c.ok) return c
  if (c.valor.repeteSemanal !== undefined && typeof c.valor.repeteSemanal !== 'boolean') return { ok: false, erro: ERRO_ENTRADA_INVALIDA }
  const v = validarNovaTarefa({ titulo: semInvisiveis(c.valor.titulo), prazo: c.valor.prazo, repeteSemanal: c.valor.repeteSemanal }, hoje)
  if (!v.ok) return v
  return { ok: true, valor: { titulo: v.valor.titulo, prazo: v.valor.prazo, repeteSemanal: v.valor.repeteSemanal, materia: null, privada: false } }
}

export function validarCriarLembrete(entrada: unknown, hoje: string): Resultado<NovoLembrete> {
  const c = camposConhecidos('criar_lembrete', entrada)
  if (!c.ok) return c
  if (c.valor.daFamilia !== undefined && typeof c.valor.daFamilia !== 'boolean') return { ok: false, erro: ERRO_ENTRADA_INVALIDA }
  return validarNovoLembrete({ titulo: semInvisiveis(c.valor.titulo), dia: c.valor.dia, hora: c.valor.hora, repete: c.valor.repete, daFamilia: c.valor.daFamilia }, hoje)
}

export function validarMarcarFeito(nome: 'marcar_tarefa_feita' | 'marcar_lembrete_feito', entrada: unknown): Resultado<{ id: string }> {
  const c = camposConhecidos(nome, entrada)
  if (!c.ok) return c
  const id = idDaEntrada(c.valor.id)
  return id.ok ? { ok: true, valor: { id: id.valor } } : id
}

// Marcar como feito: só o que é da própria pessoa (a mesma regra do app: quem recebeu é quem marca).
export const podeMarcarComoFeito = (item: { responsavelId: string | null | undefined }, eu: string): boolean => !!eu && item.responsavelId === eu
