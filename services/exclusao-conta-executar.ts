// Execução da exclusão de conta depois da carência (LGPD, PR 4). Chamada pelo cron diário. Cada passo pode ser repetido sem estrago:
// se algo falhar no meio, o pedido continua pendente e a próxima rodada termina o serviço.

export type PedidoVencido = { id: string; userId: string; desconectarBancos: boolean; itensPluggy: string[] }

// dormentesApagados: filhos sem acesso que saíram com a Família apagada; o login bloqueado de cada um é apagado aqui.
export type ResultadoNoBanco = { familiasApagadas: number; itensPluggy: string[]; dormentesApagados?: string[] }

export interface ExecutorRepo {
  vencidas(agora: Date): Promise<PedidoVencido[]>
  // Itens do Pluggy das conexões do Meu da pessoa (somem com a conta).
  itensPluggyDoMeu(userId: string): Promise<string[]>
  // Quem vai herdar a Família (filho mais antigo, quando a pessoa é o último adulto da casa).
  herdeirosPrevistos(userId: string): Promise<string[]>
  guardarItensPluggy(pedidoId: string, itens: string[]): Promise<void>
  // Tira a marca do aceite do herdeiro: sem o responsável, ele precisa aceitar os textos por conta própria.
  limparAceite(userId: string): Promise<void>
  // A função do banco (tudo ou nada): Família, cofre, anonimização.
  executarNoBanco(userId: string, desconectarBancos: boolean): Promise<ResultadoNoBanco>
  // Apaga o login (o espaço Meu sai em cascata).
  apagarConta(userId: string): Promise<void>
  concluir(pedidoId: string, itensPendentes: string[]): Promise<void>
}

// Remove um Item no Pluggy. Falhar aqui não impede a exclusão: o item fica anotado para remoção manual.
export type RemoverItemNoPluggy = (itemId: string) => Promise<void>

const unicos = (l: string[]) => [...new Set(l.filter(Boolean))]

export async function executarExclusao(repo: ExecutorRepo, pedido: PedidoVencido, remover: RemoverItemNoPluggy): Promise<{ pendentes: string[] }> {
  const [meus, herdeiros] = await Promise.all([repo.itensPluggyDoMeu(pedido.userId), repo.herdeirosPrevistos(pedido.userId)])
  // Anota os itens ANTES de apagar qualquer coisa, para não se perderem se algo falhar no meio.
  await repo.guardarItensPluggy(pedido.id, unicos([...pedido.itensPluggy, ...meus]))
  for (const h of herdeiros) await repo.limparAceite(h)

  const feito = await repo.executarNoBanco(pedido.userId, pedido.desconectarBancos)
  const itens = unicos([...pedido.itensPluggy, ...meus, ...feito.itensPluggy])
  if (feito.itensPluggy.length > 0) await repo.guardarItensPluggy(pedido.id, itens)

  // Logins bloqueados dos filhos sem acesso que saíram com a Família: sem eles, ficariam contas órfãs. Um que falhe não trava a exclusão.
  for (const d of feito.dormentesApagados ?? []) await repo.apagarConta(d).catch(() => {})

  await repo.apagarConta(pedido.userId)

  const pendentes: string[] = []
  for (const item of itens) {
    try {
      await remover(item)
    } catch {
      pendentes.push(item)
    }
  }
  await repo.concluir(pedido.id, pendentes)
  return { pendentes }
}

export type ResumoDasExclusoes = { vencidas: number; concluidas: number; falhas: number; itensPendentes: number }

export async function executarVencidas(repo: ExecutorRepo, remover: RemoverItemNoPluggy, agora: Date): Promise<ResumoDasExclusoes> {
  const lista = await repo.vencidas(agora)
  const resumo: ResumoDasExclusoes = { vencidas: lista.length, concluidas: 0, falhas: 0, itensPendentes: 0 }
  for (const pedido of lista) {
    try {
      const { pendentes } = await executarExclusao(repo, pedido, remover)
      resumo.concluidas++
      resumo.itensPendentes += pendentes.length
    } catch (e) {
      // Um pedido com problema não trava os outros. Sem ids nem dados da pessoa no registro.
      resumo.falhas++
      console.error('Falha ao executar uma exclusão de conta:', e instanceof Error ? e.message : 'erro desconhecido')
    }
  }
  return resumo
}
