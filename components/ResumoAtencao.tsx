import Link from 'next/link'
import type { ManutencaoDaTela } from '@/lib/veiculos/manutencao-tela'
import type { VencimentosDaTela } from '@/lib/veiculos/vencimentos-tela'

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'

type Item = { chave: string; nome: string; texto: string; urgente: boolean; aba: 'resumo' | 'manutencao' }

// O que pede atenção agora, juntando vencimentos (vencido/perto) e manutenção (atrasada/perto). Só lê o que a tela já calculou.
export function itensDeAtencao(vencimentos?: VencimentosDaTela, manutencao?: ManutencaoDaTela): Item[] {
  const venc = (vencimentos?.itens ?? []).filter((i) => i.estado === 'vencido' || i.estado === 'perto').map((i): Item => ({ chave: `v-${i.id}`, nome: i.nome, texto: i.texto, urgente: i.estado === 'vencido', aba: 'resumo' }))
  const manut = (manutencao?.planos ?? []).filter((p) => p.estado === 'atrasada' || p.estado === 'perto').map((p): Item => ({ chave: `m-${p.id}`, nome: p.nome, texto: p.texto, urgente: p.estado === 'atrasada', aba: 'manutencao' }))
  return [...venc, ...manut].sort((a, b) => Number(b.urgente) - Number(a.urgente))
}

export function ResumoAtencao({ veiculoId, vencimentos, manutencao }: { veiculoId: string; vencimentos?: VencimentosDaTela; manutencao?: ManutencaoDaTela }) {
  const itens = itensDeAtencao(vencimentos, manutencao)
  return (
    <section aria-label="O que pede atenção" className={cartao}>
      <h2 className="text-xl font-medium text-zinc-900">O que pede atenção</h2>
      {itens.length === 0 ? (
        <p className="mt-1 text-base text-zinc-600">Nada pede atenção agora.</p>
      ) : (
        <ul className="mt-2 divide-y divide-zinc-100">
          {itens.map((i) => (
            <li key={i.chave} className="flex items-baseline justify-between gap-3 py-2">
              <span className="text-base text-zinc-900">{i.nome}</span>
              <span className="flex items-baseline gap-3 text-right text-base">
                <span className={i.urgente ? 'font-semibold text-lev-vermelho' : 'text-zinc-700'}>{i.texto}</span>
                {i.aba === 'manutencao' && (
                  <Link href={`/veiculos/${veiculoId}?aba=manutencao`} className="font-semibold text-lev-destaque">
                    Ver
                  </Link>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
