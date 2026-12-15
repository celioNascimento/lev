'use client'

import Link from 'next/link'
import { ACOES_DAS_CHAVES, useChavesDoMuse, type AcoesDasChaves } from '@/hooks/useChavesDoMuse'
import { LIMITE_DE_CHAVES_ATIVAS } from '@/lib/muse/chave'
import { ROTA_NOVA_CHAVE_DO_MUSE } from '@/lib/muse/rotas'
import { ESCOPO_NA_TELA } from '@/lib/muse/textos'
import { dataEHora } from '@/lib/widget/aparelhos'
import type { ChaveNaLista } from '@/services/chaves-muse'

type Props = { chaves: ChaveNaLista[]; acoes?: AcoesDasChaves } // `acoes`: gancho para teste

const classeBotao = 'min-h-12 rounded-xl px-5 text-base font-medium disabled:opacity-60'
const ROTULO_ESTADO = { ativa: 'Ativa', expirada: 'Expirada', revogada: 'Revogada' } as const

// O que aparece sem tocar: até quando a chave vale (ou que já não vale). O resto abre ao tocar na chave.
function resumoDaChave(c: ChaveNaLista): string {
  if (c.estado === 'ativa') return `vale até ${dataEHora(c.expiraEm)}`
  if (c.estado === 'expirada') return `expirou em ${dataEHora(c.expiraEm)}`
  return 'sem acesso'
}

// As chaves do Muse da pessoa, compactas: nome, estado e validade. Ao tocar: escopo, prefixo, datas e o Revogar (com confirmação).
export function ListaDeChavesDoMuse({ chaves, acoes = ACOES_DAS_CHAVES }: Props) {
  const f = useChavesDoMuse(acoes)
  const ativas = chaves.filter((c) => c.estado === 'ativa').length

  return (
    <section aria-label="Minhas chaves" className="flex flex-col gap-3">
      {f.erro && (
        <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">
          {f.erro}
        </p>
      )}
      {chaves.length === 0 ? (
        <p className="text-sm text-zinc-600">Nenhuma chave ainda.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {chaves.map((c) => (
            <li key={c.id} className="rounded-2xl bg-lev-card shadow-sm ring-1 ring-zinc-200">
              <details>
                <summary className="flex min-h-14 cursor-pointer list-none flex-col justify-center gap-0.5 p-4">
                  <span className="break-words text-base font-medium text-zinc-900">
                    {c.nome} · {ROTULO_ESTADO[c.estado]}
                  </span>
                  <span className="text-sm text-zinc-600">{resumoDaChave(c)}</span>
                </summary>
                <div className="flex flex-col gap-2 px-4 pb-4">
                  <span className="text-sm text-zinc-600">{c.prefixo}… · {ESCOPO_NA_TELA[c.escopo].rotulo}</span>
                  <span className="text-sm text-zinc-600">
                    Criada em {dataEHora(c.criadaEm)} · vale até {dataEHora(c.expiraEm)} · {c.ultimoUsoEm ? `último uso ${dataEHora(c.ultimoUsoEm)}` : 'nunca usada'}
                  </span>
                  {c.estado === 'ativa' &&
                    (f.confirmando === c.id ? (
                      <div className="flex flex-col gap-2">
                        <p className="text-base text-zinc-900">Revogar “{c.nome}”? O Muse perde o acesso na hora.</p>
                        <div className="flex flex-wrap gap-2">
                          <button type="button" disabled={f.ocupado} onClick={() => void f.revogar()} className={`${classeBotao} bg-red-700 text-white`}>
                            {f.ocupado ? 'Revogando…' : 'Sim, revogar'}
                          </button>
                          <button type="button" disabled={f.ocupado} onClick={f.cancelarRevogar} className={`${classeBotao} border border-zinc-300 text-zinc-900`}>
                            Cancelar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button type="button" onClick={() => f.pedirRevogar(c.id)} aria-label={`Revogar ${c.nome}`} className={`${classeBotao} self-start border border-zinc-300 text-zinc-900`}>
                        Revogar
                      </button>
                    ))}
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
      {ativas < LIMITE_DE_CHAVES_ATIVAS && (
        <Link href={ROTA_NOVA_CHAVE_DO_MUSE} className="self-start text-base font-medium text-lev-destaque">
          Gerar nova chave
        </Link>
      )}
    </section>
  )
}
