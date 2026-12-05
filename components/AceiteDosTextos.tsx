'use client'

import Link from 'next/link'
import { BotaoSair } from '@/components/BotaoSair'
import { ACAO_ACEITAR_TEXTOS, useAceiteDosTextos, type AcaoAceitarTextos } from '@/hooks/useAceiteDosTextos'
import type { SituacaoDoAceite } from '@/services/aceite'

type Props = { situacao: SituacaoDoAceite; acao?: AcaoAceitarTextos } // `acao`: gancho para teste

const classeCaixa = 'mt-1 h-5 w-5 shrink-0 rounded border-zinc-300'
const classeLink = 'font-medium text-lev-destaque underline'

// Tela que cobre o Levia até a pessoa aceitar a versão atual dos Termos de Uso e da Política de Privacidade.
// Filho (menor) não aceita: a tela explica que o responsável precisa abrir o Levia e aceitar por ele.
export function AceiteDosTextos({ situacao, acao = ACAO_ACEITAR_TEXTOS }: Props) {
  const c = useAceiteDosTextos(acao)

  if (situacao.papel === 'filho') {
    return (
      <section aria-label="Aceite pendente" className="flex flex-col gap-4">
        <p className="text-base text-zinc-700">
          Os textos do Levia foram atualizados. Como você é menor de idade, um adulto responsável precisa abrir o Levia e aceitar por você. Depois disso, você volta a usar tudo normalmente.
        </p>
        <p className="text-base text-zinc-700">
          Se quiser, você pode ler os <Link href="/termos" className={classeLink}>Termos de Uso</Link> e a <Link href="/privacidade" className={classeLink}>Política de Privacidade</Link>.
        </p>
        <div>
          <BotaoSair />
        </div>
      </section>
    )
  }

  const nomes = situacao.filhosPendentes.map((f) => f.nome?.trim() || 'Filho')
  return (
    <form
      aria-label="Aceite dos textos"
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault()
        void c.enviar()
      }}
    >
      <p className="text-base text-zinc-700">
        Antes de continuar, leia os <Link href="/termos" className={classeLink}>Termos de Uso</Link> e a <Link href="/privacidade" className={classeLink}>Política de Privacidade</Link> do Levia. Eles explicam quais dados o Levia guarda, para quê, e como você pode pedir a exclusão.
      </p>
      <label className="flex items-start gap-3 text-base text-zinc-900">
        <input type="checkbox" checked={c.aceito} onChange={(e) => c.setAceito(e.target.checked)} className={classeCaixa} />
        <span>Li e concordo com os Termos de Uso e a Política de Privacidade.</span>
      </label>
      {situacao.podeAceitarPelosFilhos && nomes.length > 0 && (
        <label className="flex items-start gap-3 text-base text-zinc-900">
          <input type="checkbox" checked={c.pelosFilhos} onChange={(e) => c.setPelosFilhos(e.target.checked)} className={classeCaixa} />
          <span>Sou responsável por {nomes.join(', ')} e aceito os textos por {nomes.length > 1 ? 'eles' : 'ele(a)'}. Sem isso, {nomes.length > 1 ? 'eles não conseguem' : 'ele(a) não consegue'} usar o Levia.</span>
        </label>
      )}
      {c.erro && (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-base text-red-800">
          {c.erro}
        </p>
      )}
      <button
        type="submit"
        disabled={c.enviando}
        className="rounded-2xl bg-lev-azul px-4 py-3.5 text-lg font-semibold text-white shadow-md shadow-lev-azul/20 transition hover:bg-lev-azul-escuro focus:outline-none focus-visible:ring-4 focus-visible:ring-lev-azul/30 disabled:opacity-60"
      >
        {c.enviando ? 'Registrando…' : 'Aceitar e continuar'}
      </button>
    </form>
  )
}
