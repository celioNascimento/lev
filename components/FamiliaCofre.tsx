'use client'

import { useState } from 'react'
import { CodigoConferencia } from './CodigoConferencia'
import { ajudaTexto, botaoPrimario, botaoSecundario, cartao, erroTexto } from './cofre-estilos'
import { aguardandoLiberacao, nomeDoMembro, semCofre, situacaoDaFamilia, type DadosFamilia, type MembroCofre } from '@/lib/cofre/familia'
import type { PerfilCofre } from '@/lib/cofre/formato'
import type { Cofre } from '@/hooks/useCofre'

type Props = { cofre: Pick<Cofre, 'ativarFamilia' | 'liberarMembro' | 'ocupado'>; familia: DadosFamilia; perfil: PerfilCofre }

// Liberar uma pessoa: quem libera confere, na tela dela, o código de 4 palavras. Só depois do "É igual" a chave da família é enviada.
function Liberar({ membro, cofre, cancelar }: { membro: MembroCofre; cofre: Props['cofre']; cancelar: () => void }) {
  const [erro, setErro] = useState<string | null>(null)
  return (
    <div className="mt-3 flex flex-col gap-3 rounded-2xl bg-zinc-50 p-3 ring-1 ring-zinc-200">
      <p className="text-base text-zinc-900">
        Peça a {nomeDoMembro(membro)} para abrir o Levia e olhar o código na tela dela (Cofre › Segurança). O código dela é igual a este?
      </p>
      <CodigoConferencia chavePublica={membro.chavePublica} rotulo={`Código de ${nomeDoMembro(membro)}`} />
      <p className={ajudaTexto}>Se o código for diferente, não libere: alguém pode estar se passando por ela.</p>
      {erro ? (
        <p role="alert" className={erroTexto}>
          {erro}
        </p>
      ) : null}
      <div className="flex gap-2">
        <button type="button" onClick={cancelar} className={`${botaoSecundario} flex-1`}>
          Não é igual
        </button>
        <button
          type="button"
          disabled={cofre.ocupado}
          onClick={async () => {
            setErro(null)
            const r = await cofre.liberarMembro(membro)
            if (!r.ok) setErro(r.erro)
          }}
          className={`${botaoPrimario} flex-1`}
        >
          {cofre.ocupado ? 'Liberando…' : 'É igual, liberar'}
        </button>
      </div>
    </div>
  )
}

// O cofre da Família é opcional e cada pessoa escolhe o que compartilhar: aqui se ativa, se vê quem tem acesso e se libera um adulto.
export function FamiliaCofre({ cofre, familia, perfil }: Props) {
  const situacao = situacaoDaFamilia(familia)
  const [liberando, setLiberando] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const comAcesso = familia.membros.filter((m) => m.liberado)
  const esperando = aguardandoLiberacao(familia.membros)
  const sem = semCofre(familia.membros)

  return (
    <section aria-label="Cofre da Família" className={cartao}>
      <h2 className="text-lg font-semibold text-zinc-900">Cofre da Família</h2>

      {situacao === 'inativa' && (
        <div className="mt-2 flex flex-col gap-3">
          <p className="text-base text-zinc-900">Opcional. Se você ativar, poderá escolher quais senhas ficam na Família. Tudo continua cifrado: nem o Levia consegue ler.</p>
          <p className={ajudaTexto}>Ninguém ganha acesso sozinho: cada adulto precisa ser liberado por quem já tem a chave, conferindo um código de 4 palavras. Quem não for liberado (por exemplo, os filhos) não vê nenhuma senha da Família.</p>
          {erro ? (
            <p role="alert" className={erroTexto}>
              {erro}
            </p>
          ) : null}
          <button
            type="button"
            disabled={cofre.ocupado}
            onClick={async () => {
              setErro(null)
              const r = await cofre.ativarFamilia()
              if (!r.ok) setErro(r.erro)
            }}
            className={botaoPrimario}
          >
            {cofre.ocupado ? 'Ativando…' : 'Ativar o cofre da Família'}
          </button>
        </div>
      )}

      {situacao === 'aguardando' && (
        <div className="mt-2 flex flex-col gap-3">
          <p className="text-base text-zinc-900">O cofre da Família já está ativo, mas você ainda não tem acesso. Peça a quem já tem para liberar e mostre este código:</p>
          <CodigoConferencia chavePublica={perfil.chavePublica} rotulo="Seu código de conferência" />
          <p className={ajudaTexto}>Só a pessoa que libera precisa conferir que o código na tela dela é igual a este. Enquanto isso, o seu “Meu” segue normal.</p>
        </div>
      )}

      {situacao === 'liberado' && (
        <div className="mt-2 flex flex-col gap-4">
          <div>
            <h3 className="text-base font-medium text-zinc-900">Quem tem acesso</h3>
            <ul className="mt-1 flex flex-col gap-1">
              {comAcesso.map((m) => (
                <li key={m.userId} className="text-base text-zinc-900">
                  {m.souEu ? 'Você' : nomeDoMembro(m)}
                </li>
              ))}
            </ul>
          </div>

          {esperando.length > 0 && (
            <div>
              <h3 className="text-base font-medium text-zinc-900">Aguardando liberação</h3>
              <ul className="mt-1 flex flex-col gap-2">
                {esperando.map((m) => (
                  <li key={m.userId}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-base text-zinc-900">{nomeDoMembro(m)}</span>
                      {liberando !== m.userId ? (
                        <button type="button" onClick={() => setLiberando(m.userId)} className={botaoSecundario}>
                          Liberar…
                        </button>
                      ) : null}
                    </div>
                    {liberando === m.userId && <Liberar membro={m} cofre={cofre} cancelar={() => setLiberando(null)} />}
                  </li>
                ))}
              </ul>
              <p className={`${ajudaTexto} mt-2`}>Quem for liberado vê todas as senhas da Família. Libere só adultos de confiança.</p>
            </div>
          )}

          {sem.length > 0 && (
            <p className={ajudaTexto}>
              Ainda sem cofre: {sem.map(nomeDoMembro).join(', ')}. Para liberar, a pessoa precisa antes criar o cofre dela.
            </p>
          )}
        </div>
      )}
    </section>
  )
}
