'use client'

import { useState } from 'react'
import { ACOES_DAS_CHAVES, useChavesDoMuse, type AcoesDasChaves } from '@/hooks/useChavesDoMuse'
import { LIMITE_DE_CHAVES_ATIVAS, MAX_NOME, VALIDADE_DIAS } from '@/lib/muse/chave'
import { dataEHora } from '@/lib/widget/aparelhos'
import type { ChaveNaLista } from '@/services/chaves-muse'

type Props = { chaves: ChaveNaLista[]; urlDoDocumento: string; acoes?: AcoesDasChaves } // `acoes`: gancho para teste

const classeBotao = 'min-h-12 rounded-xl px-5 text-base font-medium disabled:opacity-60'
const ROTULO_ESTADO = { ativa: 'Ativa', expirada: 'Expirada', revogada: 'Revogada' } as const

// Chaves pessoais do Muse (agente da Meta). Só leitura: contas a pagar, mês, atenção e agenda. A chave aparece UMA vez, ao ser gerada.
export function ChavesDoMuse({ chaves, urlDoDocumento, acoes = ACOES_DAS_CHAVES }: Props) {
  const f = useChavesDoMuse(acoes)
  const [copiou, setCopiou] = useState(false)
  const ativas = chaves.filter((c) => c.estado === 'ativa').length

  async function copiar() {
    if (!f.chaveNova) return
    try {
      await navigator.clipboard.writeText(f.chaveNova)
      setCopiou(true)
    } catch {
      setCopiou(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-base text-zinc-700">
        O Muse é da Meta. Os dados que você liberar saem do Levia e vão para os servidores dela. A chave só deixa o Muse ler contas a pagar, o mês, o que pede atenção e a agenda; ele não consegue lançar nem mudar nada. Nada de filhos, presente oculto, veículos ou investimentos sai daqui.
      </p>

      {f.chaveNova && (
        <section aria-label="Chave nova" className="flex flex-col gap-3 rounded-2xl bg-amber-50 p-4">
          <h2 className="text-base font-semibold text-zinc-900">Sua chave nova</h2>
          <p className="text-base text-zinc-800">Ela aparece só agora. Copie e cole direto no cofre de credenciais do Muse. Não cole em conversa nem em código.</p>
          <code data-testid="chave-nova" className="break-all rounded-xl bg-lev-card p-3 text-sm text-zinc-900">
            {f.chaveNova}
          </code>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void copiar()} className={`${classeBotao} bg-lev-azul text-white`}>
              {copiou ? 'Copiada' : 'Copiar chave'}
            </button>
            <button
              type="button"
              onClick={() => {
                setCopiou(false)
                f.esquecerChave()
              }}
              className={`${classeBotao} border border-zinc-300 text-zinc-900`}
            >
              Já guardei a chave
            </button>
          </div>
        </section>
      )}

      {f.erro && (
        <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">
          {f.erro}
        </p>
      )}

      <section aria-label="Gerar chave" className="flex flex-col gap-3">
        <h2 className="text-base font-semibold text-zinc-900">Gerar chave</h2>
        <p className="text-sm text-zinc-600">
          Vale {VALIDADE_DIAS} dias e você pode ter até {LIMITE_DE_CHAVES_ATIVAS} ativas ({ativas} agora).
        </p>
        <label className="flex flex-col gap-1 text-base text-zinc-900">
          Nome da chave
          <input value={f.nome} onChange={(e) => f.setNome(e.target.value)} maxLength={MAX_NOME} placeholder="Ex.: Muse do Célio" className="min-h-12 rounded-xl border border-zinc-300 px-3" />
        </label>
        <button type="button" disabled={f.ocupado || f.nome.trim() === '' || ativas >= LIMITE_DE_CHAVES_ATIVAS} onClick={() => void f.criar()} className={`${classeBotao} self-start bg-lev-azul text-white`}>
          {f.ocupado ? 'Gerando…' : 'Gerar chave'}
        </button>
      </section>

      <section aria-label="Minhas chaves" className="flex flex-col gap-3">
        <h2 className="text-base font-semibold text-zinc-900">Minhas chaves</h2>
        {chaves.length === 0 ? (
          <p className="text-sm text-zinc-600">Nenhuma chave ainda.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {chaves.map((c) => (
              <li key={c.id} className="flex flex-col gap-2 rounded-2xl bg-lev-card p-4">
                <div className="flex flex-col gap-0.5">
                  <span className="break-words text-base font-medium text-zinc-900">
                    {c.nome} · {ROTULO_ESTADO[c.estado]}
                  </span>
                  <span className="text-sm text-zinc-600">{c.prefixo}…</span>
                  <span className="text-sm text-zinc-600">
                    Criada em {dataEHora(c.criadaEm)} · vale até {dataEHora(c.expiraEm)} · {c.ultimoUsoEm ? `último uso ${dataEHora(c.ultimoUsoEm)}` : 'nunca usada'}
                  </span>
                </div>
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
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Como conectar" className="flex flex-col gap-2">
        <h2 className="text-base font-semibold text-zinc-900">Como conectar</h2>
        <ol className="list-decimal pl-5 text-base text-zinc-800">
          <li>Gere a chave acima e cole só no cofre de credenciais do Muse.</li>
          <li>Peça ao Muse para criar uma integração com o Levia, só leitura, usando o documento OpenAPI deste endereço:</li>
        </ol>
        <code className="break-all rounded-xl bg-lev-card p-3 text-sm text-zinc-900">{urlDoDocumento}</code>
      </section>
    </div>
  )
}
