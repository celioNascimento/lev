import type { ItemLista } from './lista-padrao'
import type { PapelQuadro } from './quadro/compras'

// Regras do botão "Atualizar saldos" do ⋮ das telas de Contas. Só regra e texto, sem React nem banco.

export type FaseAtualizarSaldos = 'parado' | 'atualizando' | 'pronto'

// Só adulto vê o botão, e só com a conexão bancária ligada (a versão pública sem Pluggy não tem o que ler).
// Sem papel (sem família ou sem segundo fator), não aparece.
export function podeAtualizarSaldos(papel: PapelQuadro | null, conexaoLigada: boolean): boolean {
  return conexaoLigada && papel === 'adulto'
}

// A linha do menu em cada fase: o texto muda para a pessoa ver que o toque valeu.
export function linhaAtualizarSaldos(fase: FaseAtualizarSaldos): ItemLista {
  if (fase === 'atualizando') return { rotulo: 'Pedindo…', icone: 'atualizar', href: null }
  if (fase === 'pronto') return { rotulo: 'Pedido enviado', descricao: 'Os saldos se atualizam sozinhos em até 1 minuto. Você pode fechar.', icone: 'atualizar', href: null }
  return { rotulo: 'Atualizar saldos', descricao: 'Lê os bancos agora, sem esperar o dia seguinte.', icone: 'atualizar', href: null }
}
