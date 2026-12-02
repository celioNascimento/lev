import { ehOutros, type FatiaRosca } from '@/lib/financas/investimentos-telas'

// Cor de cada parte, pela posição (a mesma na rosca e na lista ao lado). Da 6ª em diante, quando há mais de 6, é o cinza de "Outros".
export function corDaPosicao(posicao: number, quantidade: number): string {
  return ehOutros(posicao, quantidade) ? 'var(--tema-serie-outros)' : `var(--tema-serie-${posicao + 1})`
}

const R = 38
const CIRCUNFERENCIA = 2 * Math.PI * R
const FOLGA = 1.6 // respiro entre uma fatia e outra

// Rosca de proporções em SVG. Os valores e nomes ficam na lista ao lado (quem usa a rosca); aqui só o desenho.
// `descricao` é o que o leitor de tela ouve.
export function RoscaProporcoes({ fatias, descricao }: { fatias: FatiaRosca[]; descricao: string }) {
  // Onde cada fatia começa: a soma das anteriores.
  const inicios = fatias.map((_, i) => fatias.slice(0, i).reduce((s, f) => s + (f.pct / 100) * CIRCUNFERENCIA, 0))
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label={descricao} className="mx-auto size-40">
      <circle cx="50" cy="50" r={R} fill="none" strokeWidth="14" className="stroke-zinc-100" />
      {fatias.map((f, i) => {
        const tamanho = (f.pct / 100) * CIRCUNFERENCIA
        const visivel = Math.max(0, tamanho - (fatias.length > 1 ? FOLGA : 0))
        const deslocamento = -inicios[i]
        return (
          <circle
            key={f.rotulo}
            cx="50"
            cy="50"
            r={R}
            fill="none"
            strokeWidth="14"
            strokeDasharray={`${visivel} ${CIRCUNFERENCIA - visivel}`}
            strokeDashoffset={deslocamento}
            transform="rotate(-90 50 50)"
            style={{ stroke: f.outros ? 'var(--tema-serie-outros)' : `var(--tema-serie-${i + 1})` }}
          >
            <title>{`${f.rotulo}: ${f.pct}%`}</title>
          </circle>
        )
      })}
    </svg>
  )
}
