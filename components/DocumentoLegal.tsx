import { ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import { DATA_ATUALIZACAO, REVISADO_POR_ADVOGADO, VERSAO_DOCUMENTOS } from '@/lib/legal/versoes'
import type { TextoLegal } from '@/lib/legal/tipos'

type Props = {
  texto: TextoLegal
  // O outro documento (a política aponta para os termos e vice-versa).
  outro: { href: string; rotulo: string }
  // Padrão: o valor de lib/legal/versoes.ts. Só os testes passam outro.
  revisado?: boolean
}

// Página pública de um texto legal (Política de Privacidade ou Termos de Uso). Abre sem login.
export function DocumentoLegal({ texto, outro, revisado = REVISADO_POR_ADVOGADO }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-5 py-8">
      <nav aria-label="Voltar">
        <Link href="/" className="inline-flex items-center gap-1 text-base text-lev-destaque hover:underline">
          <ChevronLeft aria-hidden size={18} />
          Início
        </Link>
      </nav>

      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold text-zinc-900">{texto.titulo}</h1>
        <p className="text-sm text-zinc-500">
          Versão {VERSAO_DOCUMENTOS} · atualizada em {DATA_ATUALIZACAO}
        </p>
      </header>

      {!revisado && (
        <p role="note" className="rounded-2xl bg-amber-50 px-4 py-3 text-base text-amber-900">
          Este texto ainda será revisado por um advogado antes do lançamento público do Levia.
        </p>
      )}

      {texto.secoes.map((secao) => (
        <section key={secao.id} id={secao.id} aria-labelledby={`${secao.id}-titulo`} className="flex scroll-mt-6 flex-col gap-3">
          <h2 id={`${secao.id}-titulo`} className="text-xl font-medium text-zinc-900">
            {secao.titulo}
          </h2>
          {secao.paragrafos.map((p) => (
            <p key={p} className="text-base leading-relaxed text-zinc-700">
              {p}
            </p>
          ))}
          {secao.itens && (
            <ul className="flex list-disc flex-col gap-2 pl-5 text-base leading-relaxed text-zinc-700">
              {secao.itens.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </section>
      ))}

      <footer className="border-t border-zinc-200 pt-4 text-base">
        <Link href={outro.href} className="text-lev-destaque hover:underline">
          {outro.rotulo}
        </Link>
      </footer>
    </main>
  )
}
