// Cada fonte da tela inicial vira `ItemAtencao`. Tudo puro: recebe os dados já lidos e devolve os itens.
// O que a pessoa pode ver já foi decidido pelo banco (RLS); aqui só se filtra o que é para a tela inicial.

import { SELO_DO_CLAUDE } from '@/lib/mcp/origem'
import { atrasadasAntes, ocorrenciasDoMes, rotuloDaSituacao, type ContaAPagar, type PagamentoConta } from '@/lib/financas/contas-a-pagar'
import type { FaturaPendente } from '@/lib/financas/confirmar-fatura'
import { anosNaProxima, aniversariosParaAvisar, avisoDoAniversario, proximaOcorrencia, diasAte, type AniversarioDeMembro, type DataDaFamilia } from '@/lib/familia/datas'
import { deslocarMes } from '@/lib/financas/periodo'
import { jaPassou, nomeDoMembro, ocorrenciasEntre, somarDias, type Compromisso, type Convite, type Membro } from '@/lib/quadro/agenda'
import { ROTA_PEDIDOS_DO_MUSE } from '@/lib/muse/rotas'
import type { PapelQuadro } from '@/lib/quadro/compras'
import type { Lembrete } from '@/lib/quadro/lembretes'
import { abertoOuConversa, type Pedido } from '@/lib/quadro/pedidos'
import { estadoDaTarefa, podeVerTarefa, precisaConferir, type Tarefa } from '@/lib/quadro/tarefas'
import type { VencimentoVisto } from '@/lib/veiculos/vencimentos-tela'
import { DIAS_DA_SEMANA, dentroDoHorizonte, type ItemAtencao } from './atencao'

// Contas cadastradas: atrasadas (inclusive de meses antes), as de hoje e as que vencem em breve (também na virada do mês).
export function itensDeContas(e: { contas: readonly ContaAPagar[]; pagamentos: readonly PagamentoConta[]; hoje: string }): ItemAtencao[] {
  const contas = [...e.contas]
  const pagamentos = [...e.pagamentos]
  const mes = e.hoje.slice(0, 7)
  const todas = [
    ...atrasadasAntes(contas, pagamentos, mes, e.hoje),
    ...ocorrenciasDoMes(contas, pagamentos, mes, e.hoje),
    ...ocorrenciasDoMes(contas, pagamentos, deslocarMes(mes, 1), e.hoje),
  ]
  return todas
    .filter((o) => o.situacao === 'atrasada' || o.situacao === 'hoje' || o.situacao === 'em_breve')
    .map((o) => ({
      id: `conta:${o.contaId}:${o.competencia}`,
      fonte: 'conta' as const,
      titulo: o.nome,
      detalhe: rotuloDaSituacao(o, e.hoje),
      dia: o.vencimento,
      hora: null,
      dependeDela: true,
      agora: false,
      href: '/contas/pagar',
      icone: 'contas' as const,
    }))
}

// Fatura que fechou e cujo total o Levia ainda não recebeu: pede confirmação agora (por isso o dia é hoje).
export function itensDeFaturas(e: { pendentes: readonly FaturaPendente[]; nomes: Readonly<Record<string, string>>; hoje: string }): ItemAtencao[] {
  return e.pendentes.map((p) => ({
    id: `fatura:${p.contaId}:${p.mes}`,
    fonte: 'fatura' as const,
    titulo: `Fatura ${e.nomes[p.contaId] ?? 'do cartão'}`,
    detalhe: 'Fechou: confirme o total',
    dia: e.hoje,
    hora: null,
    dependeDela: true,
    agora: true,
    href: '/contas/cartao',
    icone: 'cartao' as const,
  }))
}

// Compromissos dos próximos dias. Convite que a pessoa ainda não respondeu depende dela.
// Com `agora` ("HH:MM", São Paulo), o compromisso de hoje que já terminou não entra; sem `agora`, entra o dia todo.
export function itensDeAgenda(e: { compromissos: readonly Compromisso[]; convites: readonly Convite[]; eu: string; hoje: string; agora?: string }): ItemAtencao[] {
  const agora = e.agora
  return ocorrenciasEntre([...e.compromissos], e.hoje, somarDias(e.hoje, DIAS_DA_SEMANA)).filter((o) => agora === undefined || !jaPassou(o, e.hoje, agora)).map(({ dia, compromisso: c }) => {
    const semResposta = e.convites.some((v) => v.compromissoId === c.id && v.userId === e.eu && v.resposta === null)
    return {
      id: `agenda:${c.id}:${dia}`,
      fonte: 'agenda' as const,
      titulo: c.titulo,
      detalhe: semResposta ? 'Convite sem resposta' : (c.local ?? 'Compromisso'),
      dia,
      hora: c.horaInicio,
      dependeDela: semResposta,
      agora: semResposta,
      href: '/quadro',
      icone: 'quadro' as const,
    }
  })
}

// Lembretes ainda abertos: os da família e os pessoais, atrasados ou da semana. Só quem recebeu pode marcar como feito (o tablet só lê).
export function itensDeLembretes(e: { lembretes: readonly Lembrete[]; papel: PapelQuadro; eu: string; hoje: string }): ItemAtencao[] {
  return e.lembretes
    .filter((l) => !l.feitoEm && dentroDoHorizonte(l.dia, e.hoje) && (l.responsavelId === e.eu || l.daFamilia))
    .map((l) => ({
      id: `lembrete:${l.id}`,
      fonte: 'lembrete' as const,
      titulo: l.titulo,
      detalhe: l.daFamilia ? 'Lembrete da família' : 'Seu lembrete',
      dia: l.dia,
      hora: l.hora,
      dependeDela: e.papel !== 'quadro' && l.responsavelId === e.eu,
      agora: false,
      href: '/quadro/lembretes',
      icone: 'quadro' as const,
    }))
}

// Tarefas da própria pessoa que ainda não foram feitas, e (para o adulto) as de filho feitas que esperam conferência.
export function itensDeTarefas(e: { tarefas: readonly Tarefa[]; membros: readonly Membro[]; papel: PapelQuadro; eu: string; hoje: string }): ItemAtencao[] {
  const papelDe = new Map(e.membros.map((m) => [m.userId, m.papel]))
  const itens: ItemAtencao[] = []
  for (const t of e.tarefas) {
    if (!podeVerTarefa(t, e.papel, e.eu)) continue
    const estado = estadoDaTarefa(t, e.hoje)
    if ((estado === 'a_fazer' || estado === 'atrasada') && t.responsavelId === e.eu && dentroDoHorizonte(t.prazo, e.hoje)) {
      itens.push({ id: `tarefa:${t.id}`, fonte: 'tarefa', titulo: t.titulo, detalhe: t.materia ?? 'Tarefa', dia: t.prazo, hora: null, dependeDela: true, agora: false, href: '/quadro/tarefas', icone: 'quadro' })
    } else if (estado === 'feita' && e.papel === 'adulto' && precisaConferir(papelDe.get(t.responsavelId) ?? 'adulto')) {
      const quem = nomeDoMembro(e.membros.find((m) => m.userId === t.responsavelId))
      itens.push({ id: `tarefa:${t.id}`, fonte: 'tarefa', titulo: t.titulo, detalhe: `Conferir: feita por ${quem}`, dia: e.hoje, hora: null, dependeDela: true, agora: true, href: '/quadro/tarefas', icone: 'quadro' })
    }
  }
  return itens
}

// Pedidos de permissão dos filhos que o adulto ainda não abriu ou não respondeu (ou que pedem conversa entre os adultos).
export function itensDePedidos(e: { pedidos: readonly Pedido[]; vistos: readonly { pedidoId: string; userId: string }[]; respostas: readonly { pedidoId: string; userId: string }[]; membros: readonly Membro[]; papel: PapelQuadro; eu: string; hoje: string }): ItemAtencao[] {
  if (e.papel !== 'adulto') return []
  return e.pedidos
    .filter((p) => abertoOuConversa(p.situacao))
    .filter((p) => {
      const viu = e.vistos.some((v) => v.pedidoId === p.id && v.userId === e.eu)
      const respondeu = e.respostas.some((r) => r.pedidoId === p.id && r.userId === e.eu)
      return !viu || !respondeu || p.situacao === 'conversar'
    })
    .map((p) => ({
      id: `pedido:${p.id}`,
      fonte: 'pedido' as const,
      titulo: p.titulo,
      detalhe: p.situacao === 'conversar' ? 'Vocês precisam conversar' : `${nomeDoMembro(e.membros.find((m) => m.userId === p.filhoId))} pediu: responda`,
      dia: e.hoje,
      hora: null,
      dependeDela: true,
      agora: true,
      href: '/quadro/pedidos',
      icone: 'quadro' as const,
    }))
}

// Pedidos do Muse (criar ou excluir compromisso, criar conta, lançar gasto ou registrar algo de um veículo) esperando a confirmação do dono da chave. Pedem resposta AGORA e valem 24 h, por isso o dia é hoje.
function tituloDoPedido(quem: 'Muse' | 'Claude', acao: string, titulo: string): string {
  const texto: Record<string, string> = {
    excluir: `${quem} quer excluir`,
    conta: `${quem} propõe uma conta`,
    gasto: `${quem} propõe um gasto`,
    plano: `${quem} propõe um plano`,
    km: `${quem} propõe registrar o km`,
    abastecimento: `${quem} propõe um abastecimento`,
    servico: `${quem} propõe um serviço feito`,
    vencimento: `${quem} propõe renovar`,
    valor_conta: `${quem} propõe um novo valor`,
  }
  return `${texto[acao] ?? `${quem} propõe`}: ${titulo}`
}

// `selo` "via Claude" marca o pedido do Claude conectado (docs/passagem-mcp.md, PR 4): o texto diz "Claude" no lugar de "Muse".
export function itensDePedidosDoMuse(e: { pedidos: readonly { id: string; acao: 'criar' | 'excluir' | 'conta' | 'gasto' | 'plano' | 'km' | 'abastecimento' | 'servico' | 'vencimento' | 'valor_conta'; titulo: string; validade: string; selo?: string }[]; hoje: string }): ItemAtencao[] {
  return e.pedidos.map((p) => ({
    id: `muse:${p.id}`,
    fonte: 'muse' as const,
    titulo: tituloDoPedido(p.selo === SELO_DO_CLAUDE ? 'Claude' : 'Muse', p.acao, p.titulo),
    detalhe: `Confirmar ou recusar · ${p.validade}`,
    dia: e.hoje,
    hora: null,
    dependeDela: true,
    agora: true,
    href: ROTA_PEDIDOS_DO_MUSE,
    icone: 'quadro' as const,
  }))
}

// IPVA, licenciamento, seguro e CNH vencidos ou perto (e não pagos). `veiculo` é o apelido do veículo; a CNH não tem.
export function itensDeVeiculos(e: { vencimentos: readonly { veiculo: string | null; vencimento: VencimentoVisto }[] }): ItemAtencao[] {
  return e.vencimentos
    .filter(({ vencimento: v }) => v.estado === 'vencido' || v.estado === 'perto')
    .map(({ veiculo, vencimento: v }) => ({
      id: `veiculo:${v.id}`,
      fonte: 'veiculo' as const,
      titulo: veiculo ? `${v.nome} · ${veiculo}` : v.nome,
      detalhe: v.texto,
      dia: v.venceEm,
      hora: null,
      dependeDela: true,
      agora: false,
      href: '/veiculos',
      icone: 'veiculo' as const,
    }))
}

const quando = (faltam: number) => (faltam === 1 ? 'Amanhã' : `Faltam ${faltam} dias`)

// Aniversários da família (e o de casamento, só para adulto). No dia: urgente para todos. Até 7 dias antes: só adulto, em "Próximos dias", com o lembrete do presente.
// Ninguém recebe o aviso do próprio aniversário. O filho e o tablet nunca veem o casamento nem o lembrete de presente.
export function itensDeAniversarios(e: { membros: readonly Membro[]; datas: Readonly<Record<string, DataDaFamilia>>; casamento: DataDaFamilia | null; papel: PapelQuadro; eu: string; hoje: string }): ItemAtencao[] {
  const aniversarios: AniversarioDeMembro[] = e.membros.flatMap((m) => {
    const data = e.datas[m.userId]
    return data && (m.papel === 'adulto' || m.papel === 'filho') ? [{ userId: m.userId, nome: nomeDoMembro(m), papel: m.papel, data }] : []
  })
  const itens: ItemAtencao[] = []
  for (const a of aniversarios.length > 0 ? aniversariosParaAvisar(aniversarios, e.eu, e.hoje) : []) {
    const aviso = avisoDoAniversario(a.faltam, e.papel)
    if (!aviso) continue
    const anos = e.papel === 'adulto' ? anosNaProxima(a.data, e.hoje) : null
    const idade = anos !== null ? ` · ${anos} ${anos === 1 ? 'ano' : 'anos'}` : ''
    itens.push({
      id: `aniversario:${a.userId}:${a.dia}`,
      fonte: 'aniversario',
      titulo: `Aniversário de ${a.nome}`,
      detalhe: aviso === 'no_dia' ? `É hoje${idade}` : `${quando(a.faltam)}${idade} · pense no presente`,
      dia: a.dia,
      hora: null,
      dependeDela: false,
      agora: false,
      href: '/quadro',
      icone: 'quadro',
    })
  }
  if (e.papel === 'adulto' && e.casamento) {
    const faltam = diasAte(e.casamento, e.hoje)
    if (avisoDoAniversario(faltam, 'adulto')) {
      const anos = anosNaProxima(e.casamento, e.hoje)
      const idade = anos !== null ? ` · ${anos} ${anos === 1 ? 'ano' : 'anos'}` : ''
      itens.push({
        id: `aniversario:casamento:${proximaOcorrencia(e.casamento, e.hoje)}`,
        fonte: 'aniversario',
        titulo: 'Aniversário de casamento',
        detalhe: faltam === 0 ? `É hoje${idade}` : `${quando(faltam)}${idade}`,
        dia: proximaOcorrencia(e.casamento, e.hoje),
        hora: null,
        dependeDela: false,
        agora: false,
        href: '/quadro',
        icone: 'quadro',
      })
    }
  }
  return itens
}

// Lançamentos feitos à mão que o banco parece ter trazido também (ver Conferência). Um item só, sem dia: nunca é urgente, nunca vai à faixa nem ao widget.
export function itensDeConciliacao(e: { pares: number; hoje: string }): ItemAtencao[] {
  if (e.pares <= 0) return []
  return [
    {
      id: 'conciliacao:pares',
      fonte: 'conciliacao',
      titulo: e.pares === 1 ? '1 lançamento parece repetido' : `${e.pares} lançamentos parecem repetidos`,
      detalhe: 'Você lançou à mão e o banco trouxe também',
      dia: somarDias(e.hoje, 1),
      hora: null,
      dependeDela: true,
      agora: false,
      href: '/contas/conferencia',
      icone: 'contas',
      semDia: true,
    },
  ]
}
