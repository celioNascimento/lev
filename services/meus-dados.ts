import { AVISOS_DO_ARQUIVO, removerColunas, ROTULO_DO_GRUPO, type GrupoDeDados, type TabelaDaCasa, type TabelaDaPessoa, TABELAS_DA_CONTA, TABELAS_DA_PESSOA_NA_FAMILIA, TABELAS_DO_MEU } from '@/lib/privacidade/exportacao'

// "Meus dados" (LGPD art. 18, II e V): reúne o que o Levia guarda sobre a pessoa, para ver e baixar.
// Só lê, e só com o id da sessão: o id nunca vem do pedido.

export type Linhas = Record<string, unknown>[]

export type MeusDadosRepo = {
  // As casas da pessoa: a pessoal (Meu) e as da família.
  casas(usuarioId: string): Promise<{ pessoalId: string | null; familiaIds: string[] }>
  // Uma página de linhas (ordem fixa), de uma tabela inteira de uma casa.
  paginaDaCasa(t: TabelaDaCasa, casaId: string, de: number, ate: number): Promise<Linhas>
  // Uma página das linhas de uma tabela que apontam para a pessoa (nas casas da família, ou sem casa).
  paginaDaPessoa(t: TabelaDaPessoa, usuarioId: string, casaIds: string[] | null, de: number, ate: number): Promise<Linhas>
  email(usuarioId: string): Promise<string | null>
}

export type SecaoDoArquivo = { tabela: string; rotulo: string; grupo: GrupoDeDados; total: number; linhas: Linhas }

export type ArquivoMeusDados = {
  geradoEm: string
  titular: { id: string; email: string | null }
  avisos: string[]
  conta: SecaoDoArquivo[]
  meu: SecaoDoArquivo[]
  familia: SecaoDoArquivo[]
}

export const TAMANHO_DA_PAGINA = 1000
// Trava de segurança: nenhuma tabela passa disto (evita laço sem fim se a ordem falhar).
export const MAXIMO_DE_PAGINAS = 500

async function lerTudo(pagina: (de: number, ate: number) => Promise<Linhas>): Promise<Linhas> {
  const tudo: Linhas = []
  for (let p = 0; p < MAXIMO_DE_PAGINAS; p++) {
    const de = p * TAMANHO_DA_PAGINA
    const linhas = await pagina(de, de + TAMANHO_DA_PAGINA - 1)
    tudo.push(...linhas)
    if (linhas.length < TAMANHO_DA_PAGINA) return tudo
  }
  throw new Error('Tabela grande demais para exportar de uma vez')
}

const secao = (t: { tabela: string; rotulo: string; grupo: GrupoDeDados; omitir?: string[] }, linhas: Linhas): SecaoDoArquivo => ({
  tabela: t.tabela,
  rotulo: t.rotulo,
  grupo: t.grupo,
  total: linhas.length,
  linhas: removerColunas(linhas, t.omitir),
})

export async function reunirMeusDados(repo: MeusDadosRepo, usuarioId: string, agora: Date): Promise<ArquivoMeusDados> {
  const { pessoalId, familiaIds } = await repo.casas(usuarioId)

  const conta: SecaoDoArquivo[] = []
  for (const t of TABELAS_DA_CONTA) conta.push(secao(t, await lerTudo((de, ate) => repo.paginaDaPessoa(t, usuarioId, null, de, ate))))

  const meu: SecaoDoArquivo[] = []
  if (pessoalId) for (const t of TABELAS_DO_MEU) meu.push(secao(t, await lerTudo((de, ate) => repo.paginaDaCasa(t, pessoalId, de, ate))))

  const familia: SecaoDoArquivo[] = []
  if (familiaIds.length > 0) {
    for (const t of TABELAS_DA_PESSOA_NA_FAMILIA) familia.push(secao(t, await lerTudo((de, ate) => repo.paginaDaPessoa(t, usuarioId, familiaIds, de, ate))))
  }

  return { geradoEm: agora.toISOString(), titular: { id: usuarioId, email: await repo.email(usuarioId) }, avisos: AVISOS_DO_ARQUIVO, conta, meu, familia }
}

// O resumo da tela: quantas linhas em cada grupo, sem trazer o conteúdo.
export type ResumoPorGrupo = { grupo: GrupoDeDados; rotulo: string; total: number }

export function resumirPorGrupo(arquivo: ArquivoMeusDados): ResumoPorGrupo[] {
  const soma = new Map<GrupoDeDados, number>()
  for (const s of [...arquivo.conta, ...arquivo.meu, ...arquivo.familia]) soma.set(s.grupo, (soma.get(s.grupo) ?? 0) + s.total)
  return [...soma.entries()].filter(([, total]) => total > 0).map(([grupo, total]) => ({ grupo, rotulo: ROTULO_DO_GRUPO[grupo], total }))
}
