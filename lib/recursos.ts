// Liga e desliga partes do Levia por variável de ambiente, para a versão pública (MVP) poder rodar
// sem a conexão automática com o banco. Só regras puras; vale no servidor e no navegador.
//
// NEXT_PUBLIC_CONEXAO_BANCARIA=desligada  → esconde e bloqueia a conexão (Pluggy) e a leitura automática.
// Qualquer outro valor, ou a variável ausente → tudo como sempre foi. Não é segredo (por isso o prefixo NEXT_PUBLIC_).

export const AVISO_SEM_CONEXAO = 'A conexão automática com o banco não está disponível nesta versão. Use "Importar extratos" ou lance à mão.'

export function conexaoBancariaLigada(valor: string | undefined = process.env.NEXT_PUBLIC_CONEXAO_BANCARIA): boolean {
  return valor?.trim().toLowerCase() !== 'desligada'
}
