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
import { ajudaTexto, botaoPrimario, botaoSecundario, cartao } from '@/components/cofre-estilos'
import { useAutoBloqueio } from '@/hooks/useAutoBloqueio'
import { useCofre } from '@/hooks/useCofre'
import { useCopiar } from '@/hooks/useCopiar'
import { FaixasCofre } from '@/components/FaixasCofre'
import type { CasaDoCofre, DadosFamilia } from '@/lib/cofre/familia'
import type { PerfilCofre } from '@/lib/cofre/formato'
import { lerEspacoDoNavegador } from '@/lib/espaco/navegador'
import type { ItemAberto } from '@/lib/cofre/tipos'
import type { LinhaItemCofre } from '@/services/cofre'

export type SituacaoCofre = 'ok' | 'sem_tabela' | 'sem_casa'
type Aba = 'itens' | 'lixeira' | 'seguranca'
type Folhas = { tipo: 'novo' } | { tipo: 'ver'; id: string } | { tipo: 'editar'; id: string } | null

type Props = {
  situacao: SituacaoCofre
  // As casas da pessoa (pessoal e, se houver, família): o espaço de cada item é a casa onde ele vive.
  casas: CasaDoCofre[]
  perfil: PerfilCofre | null
  linhas: LinhaItemCofre[]
  // O cofre da Família (opcional). Nulo se a pessoa não tem casa de família ou a atualização do banco ainda não foi aplicada.
  familia: DadosFamilia | null
  // Quando informado, aparece logo abaixo do título (o seletor Tudo/Meu/Família, que é um componente de servidor).
  seletor?: React.ReactNode
}

// A tela do cofre (Meu e Família). Tudo o que é decifrado vive só nesta tela, na memória; sair da tela ou travar apaga.
// Os dados chegam já cifrados (props serializáveis) e são abertos aqui, no aparelho, com a chave que a senha-mestra libera.
export function PainelCofre({ situacao, casas, perfil, linhas, familia, seletor }: Props) {
  const cofre = useCofre({ casas, perfil, linhas, familia })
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
      {seletor}
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5 pb-24">
        {situacao === 'sem_tabela' && <p className={cartao}>O cofre ainda não está disponível neste ambiente (falta aplicar a atualização do banco).</p>}
        {situacao === 'sem_casa' && <p className={cartao}>Não encontrei o seu espaço pessoal. Entre de novo com o código do aplicativo e tente outra vez.</p>}

        {situacao === 'ok' && cofre.estado === 'sem_cofre' && <TelaCriarCofre cofre={cofre} />}
        {situacao === 'ok' && cofre.estado === 'travado' && <TelaDesbloquearCofre cofre={cofre} />}

        {situacao === 'ok' && cofre.estado === 'aberto' && (
          <>
            <div role="group" aria-label="Seções do cofre" className="grid grid-cols-3 gap-1 rounded-full bg-lev-aba p-1">
              {(
                [
                  ['itens', 'Itens'],
                  ['lixeira', naLixeira.length ? `Lixeira (${naLixeira.length})` : 'Lixeira'],
                  ['seguranca', 'Segurança'],
                ] as const
              ).map(([id, rotulo]) => (
                <button key={id} type="button" aria-pressed={aba === id} onClick={() => setAba(id)} className={`min-h-11 rounded-full px-2 text-base ${aba === id ? 'bg-lev-aba-ativa font-medium text-lev-aba-ativa-texto shadow-sm' : 'text-zinc-600'}`}>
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
                {familia && <FaixasCofre familia={familia} cofre={cofre} verSeguranca={() => setAba('seguranca')} />}
                {familia && !familia.chave && lerEspacoDoNavegador() === 'familia' && (
                  <button type="button" onClick={() => setAba('seguranca')} className={`${botaoSecundario} text-left`}>
                    O cofre da Família ainda não está liberado para você. Toque para ver.
                  </button>
                )}
                <button type="button" onClick={() => setFolha({ tipo: 'novo' })} className={`${botaoPrimario} flex items-center justify-center gap-2`}>
                  <Plus aria-hidden size={20} /> Novo item
                </button>
                <ListaCofre itens={ativos} abrir={(id) => setFolha({ tipo: 'ver', id })} copiarSenha={(i) => void copiar(i.conteudo.senha, `senha-${i.id}`)} copiado={copiado} familiaId={familia?.casaId ?? null} />
              </>
            )}
            {cofre.itens !== null && aba === 'lixeira' && <LixeiraCofre itens={naLixeira} cofre={cofre} />}
            {aba === 'seguranca' && <SegurancaCofre cofre={cofre} travar={travar} familia={familia} perfil={perfil} />}

            {folha?.tipo === 'novo' && (
              <Folha titulo="Novo item" fechar={() => setFolha(null)}>
                <FormItemCofre cofre={cofre} fechar={() => setFolha(null)} />
              </Folha>
            )}
            {folha?.tipo === 'ver' && emFolha && (
              <Folha titulo={emFolha.conteudo.titulo} fechar={() => setFolha(null)}>
                <DetalheItemCofre item={emFolha} espaco={emFolha.casaId === familia?.casaId ? 'Família' : 'Meu'} cofre={cofre} copiar={copiar} copiado={copiado} erroCopia={erroCopia} editar={() => setFolha({ tipo: 'editar', id: emFolha.id })} fechar={() => setFolha(null)} />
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
