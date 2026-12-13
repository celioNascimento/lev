import { recusarSeNaoForCron } from '@/lib/auth/cron'
import { pedirAtualizacaoDosWidgets } from '@/services/widget-push'
import { diaDeHoje } from '@/lib/financas/periodo'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { enviarAvisosDeContas } from '@/services/push'
import { criarEnviador, lerConfigPush } from '@/services/push-envio'
import { criarAvisosRepo } from '@/services/push-repo'
import { montarExtrasDoResumo, type ExtrasDoResumo } from '@/services/avisos-compromissos'
import { criarAvisosCompromissosRepo } from '@/services/avisos-compromissos-repo'
import { criarAvisosCasaRepo } from '@/services/avisos-casa-repo'
import { montarAvisosDeCartao, type ResultadoDeCartao } from '@/services/avisos-cartao'
import { criarAvisosCartaoRepo } from '@/services/avisos-cartao-repo'
import { montarAvisosDeOrcamento } from '@/services/avisos-orcamento'
import { criarAvisosOrcamentoRepo } from '@/services/avisos-orcamento-repo'
import { montarAvisosDeVencimentos } from '@/services/avisos-vencimentos'
import { criarAvisosVencimentosRepo } from '@/services/avisos-vencimentos-repo'
import { montarAvisosDeManutencao } from '@/services/avisos-manutencao'
import { criarAvisosManutencaoRepo } from '@/services/avisos-manutencao-repo'
import { criarAvisadorBasicoDoServidor } from '@/services/quadro-avisos-repo'

// Chamada 1x por dia pelo cron da Vercel (vercel.json), às 8h de Brasília. Também manda os avisos de cartão, fatura e orçamento (docs/passagem-avisos-cartao-orcamento.md). Manda o aviso das contas a pagar
// para o celular de quem ligou o aviso. Os compromissos do dia, as tarefas e os lembretes entram no MESMO aviso (resumo da manhã); se ler os compromissos
// falhar, o aviso de contas sai como sempre saiu. A Vercel envia "Authorization: Bearer <CRON_SECRET>"; sem esse segredo, recusa tudo.

export const maxDuration = 60

export async function GET(request: Request) {
  const recusa = recusarSeNaoForCron(request)
  if (recusa) return recusa

  try {
    const enviar = criarEnviador(lerConfigPush())
    const admin = criarClienteAdmin()
    const hoje = diaDeHoje()
    let extras: ExtrasDoResumo | undefined
    try {
      extras = await montarExtrasDoResumo(criarAvisosCompromissosRepo(admin), hoje, criarAvisosCasaRepo(admin))
    } catch (e) {
      console.error('Falha ao ler os compromissos do resumo:', e instanceof Error ? e.message : 'erro desconhecido')
    }
    // Cartão e fatura: fatura que vence e fatura que fechou sem total saem em avisos próprios; limite alto, fatura que não confere e
    // conferência pendente entram no resumo. Se ler o cartão falhar, o resto do aviso sai como sempre saiu.
    let cartao: ResultadoDeCartao | undefined
    try {
      const envios = criarAvisosCompromissosRepo(admin)
      cartao = await montarAvisosDeCartao(criarAvisosCartaoRepo(admin, { preferencias: envios.preferencias, reservar: envios.reservar }), hoje)
      const avisar = criarAvisadorBasicoDoServidor(admin)
      for (const s of cartao.separados) await avisar(s.userIds, s.aviso)
    } catch (e) {
      console.error('Falha nos avisos de cartão:', e instanceof Error ? e.message : 'erro desconhecido')
    }
    // Orçamento: o que estourou e ainda não foi avisado sai em aviso próprio; perto do teto (80%) entra no resumo, junto com o cartão.
    const resumoDoCartao = new Map(cartao?.resumo)
    try {
      const envios = criarAvisosCompromissosRepo(admin)
      const orcamento = await montarAvisosDeOrcamento(criarAvisosOrcamentoRepo(admin, { preferencias: envios.preferencias, reservar: envios.reservar }), hoje)
      const avisar = criarAvisadorBasicoDoServidor(admin)
      for (const s of orcamento.separados) await avisar(s.userIds, s.aviso)
      for (const [userId, linhas] of orcamento.resumo) resumoDoCartao.set(userId, [...(resumoDoCartao.get(userId) ?? []), ...linhas])
    } catch (e) {
      console.error('Falha nos avisos de orçamento:', e instanceof Error ? e.message : 'erro desconhecido')
    }
    // Vencimentos de veículo (IPVA, licenciamento, seguro, outro): véspera, dia e vencido saem em aviso próprio; 30 e 7 dias entram no resumo.
    let resumoDeVencimentos = new Map<string, string[]>()
    try {
      const envios = criarAvisosCompromissosRepo(admin)
      const vencimentos = await montarAvisosDeVencimentos(criarAvisosVencimentosRepo(admin, { preferencias: envios.preferencias, reservar: envios.reservar }), hoje)
      const avisar = criarAvisadorBasicoDoServidor(admin)
      for (const s of vencimentos.separados) await avisar(s.userIds, s.aviso)
      resumoDeVencimentos = vencimentos.resumo
    } catch (e) {
      console.error('Falha nos avisos de vencimento:', e instanceof Error ? e.message : 'erro desconhecido')
    }
    // CNH e manutenção dos veículos: véspera, dia e atrasada saem em aviso próprio; as frases de antecedência entram no resumo, junto dos vencimentos.
    try {
      const envios = criarAvisosCompromissosRepo(admin)
      const manutencao = await montarAvisosDeManutencao(criarAvisosManutencaoRepo(admin, { preferencias: envios.preferencias, reservar: envios.reservar }), hoje)
      const avisar = criarAvisadorBasicoDoServidor(admin)
      for (const s of manutencao.separados) await avisar(s.userIds, s.aviso)
      for (const [userId, linhas] of manutencao.resumo) resumoDeVencimentos.set(userId, [...(resumoDeVencimentos.get(userId) ?? []), ...linhas])
    } catch (e) {
      console.error('Falha nos avisos de CNH e manutenção:', e instanceof Error ? e.message : 'erro desconhecido')
    }
    if (extras && resumoDoCartao.size > 0) extras = { ...extras, cartao: resumoDoCartao }
    if (extras && resumoDeVencimentos.size > 0) extras = { ...extras, vencimentos: resumoDeVencimentos }
    const relatorio = await enviarAvisosDeContas(criarAvisosRepo(admin), enviar, hoje, extras)
    // As contas do dia mudam o que o widget mostra: pede a releitura (melhor esforço, nunca falha a rota).
    await pedirAtualizacaoDosWidgets()
    return Response.json({ ok: true, ...relatorio })
  } catch (e) {
    // Mensagens dos nossos services não contêm segredos; mesmo assim, só o texto vai para o log.
    console.error('Falha no aviso das contas:', e instanceof Error ? e.message : 'erro desconhecido')
    return Response.json({ ok: false, erro: 'falha no aviso das contas' }, { status: 500 })
  }
}
