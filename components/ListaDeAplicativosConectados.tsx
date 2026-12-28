'use client'

import { ACOES_DAS_CONEXOES, useAplicativosConectados, type AcoesDasConexoes } from '@/hooks/useAplicativosConectados'
import { ROTULO_DA_PERMISSAO } from '@/lib/mcp/permissao'
import { dataEHora } from '@/lib/widget/aparelhos'
import type { ConexaoNaLista } from '@/services/conexoes-mcp'

type Props = { conexoes: ConexaoNaLista[]; acoes?: AcoesDasConexoes } // `acoes`: gancho para teste

const classeBotao = 'min-h-12 rounded-xl px-5 text-base font-medium disabled:opacity-60'

// As conexões ativas, compactas: nome e permissão. Ao tocar: endereço, datas e o Desligar (com confirmação).
export function ListaDeAplicativosConectados({ conexoes, acoes = ACOES_DAS_CONEXOES }: Props) {
  const f = useAplicativosConectados(acoes)

  return (
    <section aria-label="Conexões" className="flex flex-col gap-3">
      {f.erro && (
        <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">
          {f.erro}
        </p>
      )}
      {conexoes.length === 0 ? (
        <p className="text-sm text-zinc-600">Nenhum aplicativo conectado.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {conexoes.map((c) => (
            <li key={c.id} className="rounded-2xl bg-lev-card shadow-sm ring-1 ring-zinc-200">
              <details>
                <summary className="flex min-h-14 cursor-pointer list-none flex-col justify-center gap-0.5 p-4">
                  <span className="break-words text-base font-medium text-zinc-900">{c.cliente}</span>
                  <span className="text-sm text-zinc-600">{ROTULO_DA_PERMISSAO[c.permissao]}</span>
                </summary>
                <div className="flex flex-col gap-2 px-4 pb-4">
                  <span className="break-words text-sm text-zinc-600">
                    Volta para {c.host} · conectado em {dataEHora(c.criadaEm)} · {c.ultimoUsoEm ? `último uso ${dataEHora(c.ultimoUsoEm)}` : 'ainda não usado'}
                  </span>
                  {f.confirmando === c.id ? (
                    <div className="flex flex-col gap-2">
                      <p className="text-base text-zinc-900">Desligar “{c.cliente}”? Ele perde o acesso ao Levia na hora.</p>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" disabled={f.ocupado} onClick={() => void f.desligar()} className={`${classeBotao} bg-red-700 text-white`}>
                          {f.ocupado ? 'Desligando…' : 'Sim, desligar'}
                        </button>
                        <button type="button" disabled={f.ocupado} onClick={f.cancelar} className={`${classeBotao} border border-zinc-300 text-zinc-900`}>
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" onClick={() => f.pedirDesligar(c.id)} aria-label={`Desligar ${c.cliente}`} className={`${classeBotao} self-start border border-zinc-300 text-zinc-900`}>
                      Desligar
                    </button>
                  )}
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
