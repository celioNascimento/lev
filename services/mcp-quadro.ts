import { validarAdicionarItem, validarCriarLembrete, validarCriarTarefa, validarMarcarFeito, validarMarcarItem } from '@/lib/mcp/entradas'
import { podeEscreverDireto } from '@/lib/mcp/limite'
import { ErroDeUso, type Entrada } from './mcp-leituras'
import type { RespostaAcao } from './personalizacao'
import { adicionarCompra, marcarCompra, type ComprasRepo } from './quadro-compras'
import { marcarLembrete, criarLembrete, type LembretesRepo } from './quadro-lembretes'
import { criarTarefa, marcarTarefa, type TarefasRepo } from './quadro-tarefas'

// Conector do Claude, PR 5: compras, tarefas e lembretes entram DIRETO no Quadro (decisão do Célio, 28/12).
// Cada ferramenta valida a entrada com lib/mcp/entradas.ts (só os campos do catálogo) e grava pelas MESMAS funções do app, com as
// mesmas regras (lista cheia, quem pode marcar, lembrete que repete vai para a vez seguinte). A pessoa e a casa vêm do login.
// Tarefa e lembrete são sempre da própria pessoa conectada. Nada apaga. Teto de 30 mudanças por hora por conexão (lib/mcp/limite.ts).

export type ContextoDoQuadroDoClaude = { userId: string; casaId: string }

// Os repositórios do Quadro presos à casa da conexão (services/mcp-quadro-repo.ts) e o contador de mudanças da conexão.
export interface QuadroDoClaude {
  compras: ComprasRepo
  tarefas: TarefasRepo
  lembretes: LembretesRepo
  // O item é da lista de compras desta casa? (marcar um id que não existe não pode responder "feito").
  itemDaCasa(id: string): Promise<boolean>
  // Conta esta mudança e devolve o total da última hora, já com ela.
  contarEscrita(): Promise<number>
}

export const ESCRITAS_NO_QUADRO = ['adicionar_item_de_compra', 'marcar_item_comprado', 'criar_tarefa', 'marcar_tarefa_feita', 'criar_lembrete', 'marcar_lembrete_feito'] as const
export const FERRAMENTAS_DO_QUADRO: ReadonlySet<string> = new Set(ESCRITAS_NO_QUADRO)

export const TEXTOS_DE_FEITO: Readonly<Record<(typeof ESCRITAS_NO_QUADRO)[number], string>> = {
  adicionar_item_de_compra: 'Entrou na lista de compras da família.',
  marcar_item_comprado: 'Lista de compras atualizada.',
  criar_tarefa: 'Tarefa criada para a pessoa conectada.',
  marcar_tarefa_feita: 'Tarefa marcada como feita.',
  criar_lembrete: 'Lembrete criado.',
  marcar_lembrete_feito: 'Lembrete marcado como feito. Se ele repete, já foi para a próxima vez.',
}

const ehEscritaNoQuadro = (nome: string): nome is (typeof ESCRITAS_NO_QUADRO)[number] => FERRAMENTAS_DO_QUADRO.has(nome)

// Recusa do app (lista cheia, não é dela, não encontrada) volta como texto para o Claude.
function conferir(r: RespostaAcao): void {
  if (!r.ok) throw new ErroDeUso(r.erro)
}

function valido<T>(v: { ok: true; valor: T } | { ok: false; erro: string }): T {
  if (!v.ok) throw new ErroDeUso(v.erro)
  return v.valor
}

async function dentroDoLimite(q: QuadroDoClaude): Promise<void> {
  const total = await q.contarEscrita()
  const limite = podeEscreverDireto(total - 1)
  if (!limite.ok) throw new ErroDeUso(limite.erro)
}

export async function escreverNoQuadro(q: QuadroDoClaude, nome: string, ctx: ContextoDoQuadroDoClaude, e: Entrada, hoje: string, agora: Date): Promise<Record<string, unknown>> {
  if (!ehEscritaNoQuadro(nome)) throw new Error(`Ferramenta do Quadro desconhecida: ${nome}`)
  const eu = ctx.userId
  const quando = agora.toISOString()
  // Valida antes de contar: entrada errada não gasta o limite.
  switch (nome) {
    case 'adicionar_item_de_compra': {
      const item = valido(validarAdicionarItem(e))
      await dentroDoLimite(q)
      conferir(await adicionarCompra(q.compras, eu, item))
      break
    }
    case 'marcar_item_comprado': {
      const m = valido(validarMarcarItem(e))
      if (!(await q.itemDaCasa(m.id))) throw new ErroDeUso('Item não encontrado na lista de compras.')
      await dentroDoLimite(q)
      conferir(await marcarCompra(q.compras, eu, m))
      break
    }
    case 'criar_tarefa': {
      const t = valido(validarCriarTarefa(e, hoje))
      await dentroDoLimite(q)
      conferir(await criarTarefa(q.tarefas, eu, { ...t, responsavelId: eu }, hoje))
      break
    }
    case 'marcar_tarefa_feita': {
      const { id } = valido(validarMarcarFeito('marcar_tarefa_feita', e))
      await dentroDoLimite(q)
      conferir(await marcarTarefa(q.tarefas, eu, { id, feita: true }, hoje, quando))
      break
    }
    case 'criar_lembrete': {
      const l = valido(validarCriarLembrete(e, hoje))
      await dentroDoLimite(q)
      conferir(await criarLembrete(q.lembretes, eu, { ...l, responsavelId: eu }, hoje))
      break
    }
    case 'marcar_lembrete_feito': {
      const { id } = valido(validarMarcarFeito('marcar_lembrete_feito', e))
      await dentroDoLimite(q)
      conferir(await marcarLembrete(q.lembretes, eu, id, hoje, quando))
      break
    }
  }
  return { feito: true, mensagem: TEXTOS_DE_FEITO[nome] }
}
