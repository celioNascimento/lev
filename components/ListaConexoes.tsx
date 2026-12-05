'use client'

import { removerConexaoAcao } from '@/app/contas/acoes'
import { ConsentimentoDaConexao } from '@/components/ConsentimentoDaConexao'
import { useRecarregarEnquanto } from '@/hooks/useRecarregarEnquanto'
import { useRemoverConexao, type AcaoRemoverConexao } from '@/hooks/useRemoverConexao'
import type { ConexaoParaTela } from '@/lib/financas/conexoes'

type Props = { conexoes: ConexaoParaTela[]; remover?: AcaoRemoverConexao } // `remover`: gancho para teste

const cor = { carregando: 'text-zinc-600', pronto: 'text-lev-verde', reconectar: 'text-red-800', vencida: 'text-red-800', pausada: 'text-zinc-600' } as const

// Bancos conectados e em que pé está cada um. Enquanto algum carrega, a tela se atualiza sozinha.
// Conexão que nunca carregou nada pode ser removida (por exemplo, um Item ID colado errado).
export function ListaConexoes({ conexoes, remover = removerConexaoAcao }: Props) {
  useRecarregarEnquanto(conexoes.some((c) => c.estado === 'carregando'))
  const { confirmando, removendo, erro, pedirConfirmacao, remover: executar } = useRemoverConexao(remover)
  if (conexoes.length === 0) return null
  return (
    <div className="mb-3">
      <ul className="divide-y divide-zinc-100">
        {conexoes.map((c) => (
          <li key={c.id} className="py-3">
            <p className="break-words text-base text-zinc-900">{c.titulo}</p>
            <p role={c.estado === 'carregando' ? 'status' : undefined} className={`text-sm ${cor[c.estado]}`}>{c.texto}</p>
            {c.consentimento && <ConsentimentoDaConexao conexaoId={c.id} estado={c.consentimento} />}
            {c.podeRemover && confirmando !== c.id && (
              <button type="button" onClick={() => pedirConfirmacao(c.id)} className="mt-1 min-h-12 text-sm font-medium text-red-800 underline">
                Remover esta conexão
              </button>
            )}
            {c.podeRemover && confirmando === c.id && (
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <span className="text-sm text-zinc-700">Remover? Nenhum dado seu é apagado.</span>
                <button type="button" disabled={removendo === c.id} onClick={() => void executar(c.id)} className="min-h-12 text-sm font-medium text-red-800 underline disabled:opacity-60">
                  {removendo === c.id ? 'Removendo…' : 'Sim, remover'}
                </button>
                <button type="button" onClick={() => pedirConfirmacao(null)} className="min-h-12 text-sm text-zinc-700 underline">Cancelar</button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {erro && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{erro}</p>}
    </div>
  )
}
