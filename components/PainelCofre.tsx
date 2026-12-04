'use client'

import { Plus } from 'lucide-react'
import { useCallback, useState } from 'react'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { DetalheItemCofre } from '@/components/DetalheItemCofre'
import { Folha } from '@/components/Folha'
import { FormItemCofre } from '@/components/FormItemCofre'
import { ListaCofre } from '@/components/ListaCofre'
import { LixeiraCofre } from '@/components/LixeiraCofre'
import { SegurancaCofre } from '@/components/SegurancaCofre'
import { TelaCriarCofre } from '@/components/TelaCriarCofre'
import { TelaDesbloquearCofre } from '@/components/TelaDesbloquearCofre'
import { ajudaTexto, botaoPrimario, cartao } from '@/components/cofre-estilos'
import { useAutoBloqueio } from '@/hooks/useAutoBloqueio'
import { useCofre } from '@/hooks/useCofre'
import { useCopiar } from '@/hooks/useCopiar'
import type { PerfilCofre } from '@/lib/cofre/formato'
import type { ItemAberto } from '@/lib/cofre/tipos'
import type { LinhaItemCofre } from '@/services/cofre'

export type SituacaoCofre = 'ok' | 'sem_tabela' | 'sem_casa'
type Aba = 'itens' | 'lixeira' | 'seguranca'
type Folhas = { tipo: 'novo' } | { tipo: 'ver'; id: string } | { tipo: 'editar'; id: string } | null

type Props = { situacao: SituacaoCofre; casaId: string | null; perfil: PerfilCofre | null; linhas: LinhaItemCofre[] }

// A tela do cofre (Meu cofre). Tudo o que é decifrado vive só nesta tela, na memória; sair da tela ou travar apaga.
// Os dados chegam já cifrados (props serializáveis) e são abertos aqui, no aparelho, com a chave que a senha-mestra libera.
export function PainelCofre({ situacao, casaId, perfil, linhas }: Props) {
  const cofre = useCofre({ casaId, perfil, linhas })
  const { copiar, copiado, erro: erroCopia, limparAgora } = useCopiar()
  const [aba, setAba] = useState<Aba>('itens')
  const [folha, setFolha] = useState<Folhas>(null)

  const { bloquear } = cofre
  const travar = useCallback(() => {
    limparAgora()
    setFolha(null)
    setAba('itens')
    bloquear()
  }, [bloquear, limparAgora])
  useAutoBloqueio(cofre.estado === 'aberto', travar)

  const todos = cofre.itens ?? []
  const ativos = todos.filter((i) => !i.apagadoEm)
  const naLixeira = todos.filter((i) => i.apagadoEm)
  const emFolha: ItemAberto | undefined = folha && folha.tipo !== 'novo' ? todos.find((i) => i.id === folha.id) : undefined

  return (
    <>
      <CabecalhoModulo rotulo="Cofre de senhas" modulo="cofre" />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5 pb-24">
        {situacao === 'sem_tabela' && <p className={cartao}>O cofre ainda não está disponível neste ambiente (falta aplicar a atualização do banco).</p>}
        {situacao === 'sem_casa' && <p className={cartao}>Não encontrei o seu espaço pessoal. Entre de novo com o código do aplicativo e tente outra vez.</p>}

        {situacao === 'ok' && cofre.estado === 'sem_cofre' && <TelaCriarCofre cofre={cofre} />}
        {situacao === 'ok' && cofre.estado === 'travado' && <TelaDesbloquearCofre cofre={cofre} />}

        {situacao === 'ok' && cofre.estado === 'aberto' && (
          <>
            <div role="group" aria-label="Seções do cofre" className="grid grid-cols-3 gap-1 rounded-full bg-zinc-100 p-1">
              {(
                [
                  ['itens', 'Itens'],
                  ['lixeira', naLixeira.length ? `Lixeira (${naLixeira.length})` : 'Lixeira'],
                  ['seguranca', 'Segurança'],
                ] as const
              ).map(([id, rotulo]) => (
                <button key={id} type="button" aria-pressed={aba === id} onClick={() => setAba(id)} className={`min-h-11 rounded-full px-2 text-base ${aba === id ? 'bg-lev-card font-medium text-zinc-900 shadow-sm' : 'text-zinc-600'}`}>
                  {rotulo}
                </button>
              ))}
            </div>

            {cofre.itens === null && <p role="status" className={ajudaTexto}>Abrindo o cofre…</p>}
            {cofre.falhasDeLeitura > 0 && (
              <p role="alert" className="rounded-2xl bg-lev-card p-4 text-base text-lev-vermelho ring-1 ring-lev-vermelho">
                {cofre.falhasDeLeitura === 1 ? '1 item não pôde ser aberto' : `${cofre.falhasDeLeitura} itens não puderam ser abertos`} (dado alterado ou de outra versão). Os demais estão normais.
              </p>
            )}

            {cofre.itens !== null && aba === 'itens' && (
              <>
                <button type="button" onClick={() => setFolha({ tipo: 'novo' })} className={`${botaoPrimario} flex items-center justify-center gap-2`}>
                  <Plus aria-hidden size={20} /> Novo item
                </button>
                <ListaCofre itens={ativos} abrir={(id) => setFolha({ tipo: 'ver', id })} copiarSenha={(i) => void copiar(i.conteudo.senha, `senha-${i.id}`)} copiado={copiado} />
              </>
            )}
            {cofre.itens !== null && aba === 'lixeira' && <LixeiraCofre itens={naLixeira} cofre={cofre} />}
            {aba === 'seguranca' && <SegurancaCofre cofre={cofre} travar={travar} />}

            {folha?.tipo === 'novo' && (
              <Folha titulo="Novo item" fechar={() => setFolha(null)}>
                <FormItemCofre cofre={cofre} fechar={() => setFolha(null)} />
              </Folha>
            )}
            {folha?.tipo === 'ver' && emFolha && (
              <Folha titulo={emFolha.conteudo.titulo} fechar={() => setFolha(null)}>
                <DetalheItemCofre item={emFolha} cofre={cofre} copiar={copiar} copiado={copiado} erroCopia={erroCopia} editar={() => setFolha({ tipo: 'editar', id: emFolha.id })} fechar={() => setFolha(null)} />
              </Folha>
            )}
            {folha?.tipo === 'editar' && emFolha && (
              <Folha titulo="Editar item" fechar={() => setFolha(null)}>
                <FormItemCofre cofre={cofre} existente={emFolha} fechar={() => setFolha(null)} />
              </Folha>
            )}
          </>
        )}
      </main>
    </>
  )
}
