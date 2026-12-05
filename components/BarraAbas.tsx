"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { BotaoLancar } from "@/components/BotaoLancar";

const icone = (d: string): ReactNode => (
  <svg
    viewBox="0 0 24 24"
    width="24"
    height="24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d={d} />
  </svg>
);

const ABAS = [
  {
    href: "/contas",
    rotulo: "Mês",
    mantemMes: true,
    icone: icone("M4 20V10M10 20V4M16 20v-7M22 20H2"),
  },
  {
    href: "/contas/pagar",
    rotulo: "Pagar",
    mantemMes: true,
    icone: icone(
      "M9 11l3 3 8-8M20 12v7a2 2 0 01-2 2H6a2 2 0 01-2-2V7a2 2 0 012-2h9",
    ),
  },
  {
    href: "/contas/cartao",
    rotulo: "Cartão",
    mantemMes: false,
    icone: icone("M3 7h18v10H3zM3 11h18M7 15h3"),
  },
  {
    href: "/contas/investimentos",
    rotulo: "Investimentos",
    mantemMes: false,
    icone: icone("M3 17l6-6 4 4 8-8M15 7h6v6"),
  },
  {
    href: "/contas/saude",
    rotulo: "Saúde",
    mantemMes: false,
    icone: icone(
      "M20.8 8.6a5 5 0 00-8.8-3.2 5 5 0 00-8.8 3.2c0 5.6 8.8 11 8.8 11s8.8-5.4 8.8-11z",
    ),
  },
] as const;

// Barra fixa embaixo, como num app. Carrega o mês escolhido de uma aba para a outra.
// Nas telas das próprias abas (não nas telas de dentro, como o formulário de lançamento) também mostra o botão redondo "+" de lançar à mão.
// `marcas`: endereços das abas que ganham um ponto (algo espera a pessoa lá dentro).
export function BarraAbas({ marcas = [] }: { marcas?: readonly string[] }) {
  const caminho = usePathname();
  const mes = useSearchParams().get("mes");

  const naTelaDeAba = ABAS.some((a) => a.href === caminho);

  return (
    <>
      {naTelaDeAba && <BotaoLancar />}
      <nav
        aria-label="Seções de Contas"
        className="fixed inset-x-0 bottom-0 z-10 border-t border-zinc-200 bg-lev-card/95 backdrop-blur pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="mx-auto flex max-w-2xl">
          {ABAS.map((a) => {
            const ativa =
              caminho === a.href ||
              (a.href !== "/contas" && caminho.startsWith(`${a.href}/`));
            const href = a.mantemMes && mes ? `${a.href}?mes=${mes}` : a.href;
            return (
              <li key={a.href} className="flex-1">
                <Link
                  href={href}
                  aria-current={ativa ? "page" : undefined}
                  className={`flex flex-col items-center gap-0.5 px-1 py-2.5 text-xs sm:px-2 sm:text-sm ${ativa ? "font-semibold text-lev-destaque" : "text-zinc-600"}`}
                >
                  <span className="relative">
                    {a.icone}
                    {marcas.includes(a.href) && (
                      <span
                        role="img"
                        aria-label="Há algo para confirmar"
                        className="absolute -right-1 top-0 size-2.5 rounded-full bg-lev-ouro ring-2 ring-white"
                      />
                    )}
                  </span>
                  <span>{a.rotulo}</span>
                  <span
                    aria-hidden
                    className={`mt-0.5 h-0.5 w-6 rounded-full ${ativa ? "bg-lev-ouro" : "bg-transparent"}`}
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
