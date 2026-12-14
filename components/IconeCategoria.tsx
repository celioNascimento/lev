import { Banknote, Car, Clock, Cpu, GraduationCap, HeartPulse, Home, Landmark, ShoppingBag, ShoppingCart, Tag, Utensils, Wrench, Sparkles } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { corDoGrupo, iconeDoGrupo, type IconeCategoriaId } from '@/lib/financas/icone-categoria'

const ICONES: Record<IconeCategoriaId, LucideIcon> = {
  mercado: ShoppingCart,
  saude: HeartPulse,
  carro: Car,
  casa: Home,
  comer: Utensils,
  compras: ShoppingBag,
  assinaturas: Cpu,
  servicos: Wrench,
  bemestar: Sparkles,
  educacao: GraduationCap,
  impostos: Landmark,
  pix: Banknote,
  processando: Clock,
  outros: Tag,
}

// Círculo colorido com o ícone da categoria. Decorativo: o nome da categoria aparece em texto ao lado.
export function IconeCategoria({ grupo, tamanho = 40 }: { grupo: string; tamanho?: number }) {
  const Icone = ICONES[iconeDoGrupo(grupo)]
  return (
    <span aria-hidden className="flex shrink-0 items-center justify-center rounded-full text-[#1b1b22]" style={{ width: tamanho, height: tamanho, backgroundColor: corDoGrupo(grupo) }}>
      <Icone size={Math.round(tamanho * 0.5)} strokeWidth={1.75} />
    </span>
  )
}
