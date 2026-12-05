import { CATEGORIAS_RENDA_SUGERIDAS, GRUPOS, SEM_CATEGORIA_RENDA } from '@/lib/financas/categorias'
import { normalizarTexto } from '@/lib/financas/classificar'
import { contarIguais } from '@/lib/financas/estabelecimento'
import { contarValido, CONTAR_PADRAO, type ConfigFatura, type ContarFatura } from '@/lib/financas/fatura'
import { validarApelido, validarDia, validarNota, validarGrupo, validarMesInicio, validarSub, validarTrecho, validarValor } from '@/lib/financas/validar'

// Regras de negócio de quem corrige categoria, informa renda e define orçamento.
// Fala com o banco só pela interface PersonalizacaoRepo, para testar sem rede.

export interface PersonalizacaoRepo {
  // Casa de quem está logado. Vem de uma consulta com o login da pessoa, então só responde
  // para quem é da casa e passou pelo segundo fator.
  obterCasaId(): Promise<string | null>
  // A casa dona do lançamento, lida com o login da pessoa (RLS): só responde se ela enxerga o lançamento.
  // É por ela que se grava a categoria/nota de um lançamento que já existe, inclusive na visão "Tudo".
  casaDoLancamento(transacaoId: string): Promise<string | null>
  listarDescricoes(): Promise<{ id: string; descricao: string }[]>
  // Confere, com o login da pessoa, que a compra existe e é da casa dela.
  transacaoVisivel(transacaoId: string): Promise<boolean>
  // `natureza` ausente = 'gasto'. 'renda' é a categoria de uma entrada.
  salvarRegraTrecho(casaId: string, trecho: string, grupo: string, sub?: string | null, natureza?: 'gasto' | 'renda'): Promise<void>
  salvarRegraTransacao(casaId: string, transacaoId: string, grupo: string, sub?: string | null, natureza?: 'gasto' | 'renda'): Promise<void>
  // Confere, com o login da pessoa, que a movimentação é uma entrada (crédito em conta corrente) da casa dela.
  entradaVisivel(transacaoId: string): Promise<boolean>
  apagarRegraTransacao(transacaoId: string): Promise<void>
  salvarRenda(casaId: string, desde: string, valor: number): Promise<void>
  salvarOrcamento(casaId: string, grupo: string, teto: number): Promise<void>
  removerOrcamento(casaId: string, grupo: string): Promise<void>
  salvarConfigCartao(casaId: string, config: ConfigFatura, contar: ContarFatura): Promise<void>
  // Datas de UM cartão. O cartão tem de existir (RLS).
  cartaoExiste(id: string): Promise<boolean>
  salvarConfigCartaoConta(casaId: string, contaId: string, config: ConfigFatura): Promise<void>
  // Categorias que a pessoa criou (tabela própria + as que aparecem nas suas regras), sem as do Levia.
  listarCategoriasProprias(): Promise<string[]>
  // Nomes de contas e cartões como vêm do banco (para só aceitar apelido de algo que existe).
  listarNomesBancos(): Promise<string[]>
  salvarApelidoBanco(casaId: string, original: string, apelido: string): Promise<void>
  removerApelidoBanco(casaId: string, original: string): Promise<void>
  salvarNota(casaId: string, transacaoId: string, nota: string): Promise<void>
  removerNota(transacaoId: string): Promise<void>
  criarCategoria(casaId: string, nome: string): Promise<void>
  // Troca o nome nas regras, nos tetos e na lista. As compras seguem a regra, então acompanham.
  renomearCategoria(casaId: string, de: string, para: string): Promise<void>
  // Remove a categoria, as regras e o teto dela. As compras voltam à categoria automática.
  apagarCategoria(casaId: string, nome: string): Promise<void>
  // Categorias de renda que a pessoa criou (tabela própria + as das suas regras de renda), sem as sugeridas.
  listarCategoriasRendaProprias(): Promise<string[]>
  criarCategoriaRenda(casaId: string, nome: string): Promise<void>
  // Troca o nome nas regras de renda e na lista. As entradas seguem a regra, então acompanham.
  renomearCategoriaRenda(casaId: string, de: string, para: string): Promise<void>
  // Remove a categoria e as regras de renda dela. As entradas voltam para "Sem categoria".
  apagarCategoriaRenda(casaId: string, nome: string): Promise<void>
}

export type RespostaAcao = { ok: true; afetadas?: number } | { ok: false; erro: string }

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function tentar(f: () => Promise<RespostaAcao>): Promise<RespostaAcao> {
  try {
    return await f()
  } catch (e) {
    // Só a mensagem técnica no log do servidor; nunca dados da pessoa.
    console.error('falha ao salvar personalização:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' }
  }
}

export type EntradaCorrecao = { transacaoId: unknown; grupo: unknown; trecho?: unknown; sub?: unknown }

// Sem "trecho": corrige só esta compra. Com "trecho": vale para todas as compras com esse nome.
export function corrigirCategoria(repo: PersonalizacaoRepo, e: EntradaCorrecao): Promise<RespostaAcao> {
  return tentar(async () => {
    if (typeof e.transacaoId !== 'string' || !ID.test(e.transacaoId)) return { ok: false, erro: 'Compra não encontrada.' }
    const grupo = validarGrupo(e.grupo)
    if (!grupo.ok) return grupo
    const trecho = e.trecho === undefined || e.trecho === null ? null : validarTrecho(e.trecho)
    if (trecho && !trecho.ok) return trecho
    const sub = validarSub(e.sub)
    if (!sub.ok) return sub

    if (!(await repo.transacaoVisivel(e.transacaoId))) return { ok: false, erro: 'Compra não encontrada.' }
    // Vale a casa do próprio lançamento: assim também funciona em "Tudo".
    const casaId = await repo.casaDoLancamento(e.transacaoId)
    if (!casaId) return NAO_AUTORIZADO

    if (trecho) {
      await repo.salvarRegraTrecho(casaId, trecho.valor, grupo.valor, sub.valor)
      // Se esta compra tinha uma correção só dela, ela passaria na frente da regra nova.
      await repo.apagarRegraTransacao(e.transacaoId)
      const todas = await repo.listarDescricoes()
      return { ok: true, afetadas: contarIguais(todas, trecho.valor) }
    }
    await repo.salvarRegraTransacao(casaId, e.transacaoId, grupo.valor, sub.valor)
    return { ok: true, afetadas: 1 }
  })
}

export type EntradaCorrecaoRenda = { transacaoId: unknown; categoria: unknown; trecho?: unknown }

// Categoria de renda de uma entrada. Sem "trecho": só esta entrada. Com "trecho": vale para todas as entradas com esse nome
// (o salário todo mês). Escolher uma categoria de renda já faz a entrada contar como renda.
export function corrigirCategoriaRenda(repo: PersonalizacaoRepo, e: EntradaCorrecaoRenda): Promise<RespostaAcao> {
  return tentar(async () => {
    if (typeof e.transacaoId !== 'string' || !ID.test(e.transacaoId)) return { ok: false, erro: 'Entrada não encontrada.' }
    const categoria = validarGrupo(e.categoria)
    if (!categoria.ok) return categoria
    if (igual(categoria.valor, SEM_CATEGORIA_RENDA)) return { ok: false, erro: 'Escolha uma categoria de renda.' }
    const trecho = e.trecho === undefined || e.trecho === null ? null : validarTrecho(e.trecho)
    if (trecho && !trecho.ok) return trecho

    if (!(await repo.entradaVisivel(e.transacaoId))) return { ok: false, erro: 'Entrada não encontrada.' }
    const casaId = await repo.casaDoLancamento(e.transacaoId)
    if (!casaId) return NAO_AUTORIZADO

    if (trecho) {
      await repo.salvarRegraTrecho(casaId, trecho.valor, categoria.valor, null, 'renda')
      // Se esta entrada tinha uma categoria só dela, ela passaria na frente da regra nova.
      await repo.apagarRegraTransacao(e.transacaoId)
      const todas = await repo.listarDescricoes()
      return { ok: true, afetadas: contarIguais(todas, trecho.valor) }
    }
    await repo.salvarRegraTransacao(casaId, e.transacaoId, categoria.valor, null, 'renda')
    return { ok: true, afetadas: 1 }
  })
}

export function contarSemelhantes(repo: PersonalizacaoRepo, trecho: unknown): Promise<number> {
  return repo.obterCasaId().then(async (casaId) => {
    const t = validarTrecho(trecho)
    if (!casaId || !t.ok) return 0
    return contarIguais(await repo.listarDescricoes(), t.valor)
  }).catch(() => 0)
}

export function salvarRenda(repo: PersonalizacaoRepo, e: { valor: unknown; desdeMes: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const valor = validarValor(e.valor)
    if (!valor.ok) return valor
    const desde = validarMesInicio(e.desdeMes)
    if (!desde.ok) return desde
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    await repo.salvarRenda(casaId, desde.valor, valor.valor)
    return { ok: true }
  })
}

export function salvarOrcamento(repo: PersonalizacaoRepo, e: { grupo: unknown; teto: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const grupo = validarGrupo(e.grupo)
    if (!grupo.ok) return grupo
    const teto = validarValor(e.teto)
    if (!teto.ok) return teto
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    await repo.salvarOrcamento(casaId, grupo.valor, teto.valor)
    return { ok: true }
  })
}

export function removerOrcamento(repo: PersonalizacaoRepo, grupoEntrada: unknown): Promise<RespostaAcao> {
  return tentar(async () => {
    const grupo = validarGrupo(grupoEntrada)
    if (!grupo.ok) return grupo
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    await repo.removerOrcamento(casaId, grupo.valor)
    return { ok: true }
  })
}

// Fechamento: "ultimo" (último dia do mês) ou um dia de 1 a 31. Vencimento: um dia de 1 a 31.
export function salvarConfigCartao(repo: PersonalizacaoRepo, e: { fechamento: unknown; vencimento: unknown; contar?: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const vencimento = validarDia(e.vencimento, 'de vencimento')
    if (!vencimento.ok) return vencimento
    let fechamento: number | null = null
    if (e.fechamento !== 'ultimo') {
      const f = validarDia(e.fechamento, 'de fechamento')
      if (!f.ok) return f
      fechamento = f.valor
    }
    if (e.contar !== undefined && !contarValido(e.contar)) return { ok: false, erro: 'Escolha como contar a fatura.' }
    const contar = contarValido(e.contar) ? e.contar : CONTAR_PADRAO
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    await repo.salvarConfigCartao(casaId, { fechamento, vencimento: vencimento.valor }, contar)
    return { ok: true }
  })
}

// Fechamento e vencimento de um cartão só (cada cartão tem os seus). Mesma validação da configuração da casa.
export function salvarConfigCartaoConta(repo: PersonalizacaoRepo, e: { contaId: unknown; fechamento: unknown; vencimento: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (typeof e.contaId !== 'string' || !ID.test(e.contaId)) return { ok: false, erro: 'Cartão não encontrado.' }
    const vencimento = validarDia(e.vencimento, 'de vencimento')
    if (!vencimento.ok) return vencimento
    let fechamento: number | null = null
    if (e.fechamento !== 'ultimo') {
      const f = validarDia(e.fechamento, 'de fechamento')
      if (!f.ok) return f
      fechamento = f.valor
    }
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    if (!(await repo.cartaoExiste(e.contaId))) return { ok: false, erro: 'Cartão não encontrado.' }
    await repo.salvarConfigCartaoConta(casaId, e.contaId, { fechamento, vencimento: vencimento.valor })
    return { ok: true }
  })
}

const igual = (a: string, b: string) => normalizarTexto(a) === normalizarTexto(b)
const JA_EXISTE: RespostaAcao = { ok: false, erro: 'Já existe uma categoria com esse nome.' }

export function criarCategoria(repo: PersonalizacaoRepo, e: { nome: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const nome = validarGrupo(e.nome)
    if (!nome.ok) return nome
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const proprias = await repo.listarCategoriasProprias()
    if ([...GRUPOS, ...proprias].some((g) => igual(g, nome.valor))) return JA_EXISTE
    await repo.criarCategoria(casaId, nome.valor)
    return { ok: true }
  })
}

export function renomearCategoria(repo: PersonalizacaoRepo, e: { de: unknown; para: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const de = validarGrupo(e.de)
    if (!de.ok) return de
    const para = validarGrupo(e.para)
    if (!para.ok) return para
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const proprias = await repo.listarCategoriasProprias()
    if (!proprias.includes(de.valor)) return { ok: false, erro: 'Só dá para renomear categorias que você criou.' }
    if (de.valor === para.valor) return { ok: true }
    // Trocar só maiúsculas ou acentos do próprio nome é permitido; qualquer outra coincidência não.
    const outras = [...GRUPOS, ...proprias.filter((g) => g !== de.valor)]
    if (outras.some((g) => igual(g, para.valor))) return JA_EXISTE
    await repo.renomearCategoria(casaId, de.valor, para.valor)
    return { ok: true }
  })
}

export function apagarCategoria(repo: PersonalizacaoRepo, e: { nome: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const nome = validarGrupo(e.nome)
    if (!nome.ok) return nome
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const proprias = await repo.listarCategoriasProprias()
    if (!proprias.includes(nome.valor)) return { ok: false, erro: 'Só dá para apagar categorias que você criou.' }
    await repo.apagarCategoria(casaId, nome.valor)
    return { ok: true }
  })
}

const RESERVADAS_RENDA = [...CATEGORIAS_RENDA_SUGERIDAS, SEM_CATEGORIA_RENDA]

export function criarCategoriaRenda(repo: PersonalizacaoRepo, e: { nome: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const nome = validarGrupo(e.nome)
    if (!nome.ok) return nome
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const proprias = await repo.listarCategoriasRendaProprias()
    if ([...RESERVADAS_RENDA, ...proprias].some((g) => igual(g, nome.valor))) return JA_EXISTE
    await repo.criarCategoriaRenda(casaId, nome.valor)
    return { ok: true }
  })
}

export function renomearCategoriaRenda(repo: PersonalizacaoRepo, e: { de: unknown; para: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const de = validarGrupo(e.de)
    if (!de.ok) return de
    const para = validarGrupo(e.para)
    if (!para.ok) return para
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const proprias = await repo.listarCategoriasRendaProprias()
    if (!proprias.includes(de.valor)) return { ok: false, erro: 'Só dá para renomear categorias de renda que você criou.' }
    if (de.valor === para.valor) return { ok: true }
    // Trocar só maiúsculas ou acentos do próprio nome é permitido; qualquer outra coincidência não.
    const outras = [...RESERVADAS_RENDA, ...proprias.filter((g) => g !== de.valor)]
    if (outras.some((g) => igual(g, para.valor))) return JA_EXISTE
    await repo.renomearCategoriaRenda(casaId, de.valor, para.valor)
    return { ok: true }
  })
}

export function apagarCategoriaRenda(repo: PersonalizacaoRepo, e: { nome: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const nome = validarGrupo(e.nome)
    if (!nome.ok) return nome
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const proprias = await repo.listarCategoriasRendaProprias()
    if (!proprias.includes(nome.valor)) return { ok: false, erro: 'Só dá para apagar categorias de renda que você criou.' }
    await repo.apagarCategoriaRenda(casaId, nome.valor)
    return { ok: true }
  })
}

// Nome curto para um banco, conta ou cartão. Apelido vazio volta ao nome original.
export function salvarApelidoBanco(repo: PersonalizacaoRepo, e: { original: unknown; apelido: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    const apelido = validarApelido(e.apelido)
    if (!apelido.ok) return apelido
    if (typeof e.original !== 'string' || e.original.length === 0) return { ok: false, erro: 'Escolha qual banco renomear.' }
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const existentes = await repo.listarNomesBancos()
    if (!existentes.includes(e.original)) return { ok: false, erro: 'Esse banco não está conectado.' }
    if (apelido.valor === '') await repo.removerApelidoBanco(casaId, e.original)
    else await repo.salvarApelidoBanco(casaId, e.original, apelido.valor)
    return { ok: true }
  })
}

// Observação livre em uma compra. Texto vazio apaga a observação.
export function salvarNota(repo: PersonalizacaoRepo, e: { transacaoId: unknown; nota: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (typeof e.transacaoId !== 'string' || !ID.test(e.transacaoId)) return { ok: false, erro: 'Compra não encontrada.' }
    const nota = validarNota(e.nota)
    if (!nota.ok) return nota
    if (!(await repo.transacaoVisivel(e.transacaoId))) return { ok: false, erro: 'Compra não encontrada.' }
    const casaId = await repo.casaDoLancamento(e.transacaoId)
    if (!casaId) return NAO_AUTORIZADO
    if (nota.valor === '') await repo.removerNota(e.transacaoId)
    else await repo.salvarNota(casaId, e.transacaoId, nota.valor)
    return { ok: true }
  })
}
