# Passagem — Chip do espaço (Tudo / Meu / Família)

## O que é
O seletor Tudo/Meu/Família deixou de ser uma faixa de largura total acima do cabeçalho. Agora é um **chip só com o ícone** do espaço atual, no canto direito da barra de cima, ao lado do ⋮. A tela ganha a faixa inteira de volta.

## Decisões (com o Célio)
- **Visual:** chip redondo só com ícone (grade = Tudo, pessoa = Meu, casa = Família), na cor das abas do tema (claro e escuro).
- **Ao tocar no chip:** abre uma lista com ícone e nome de cada espaço, o atual marcado com ✓. Fecha ao escolher, ao tocar de novo no chip, ao tocar fora e com Esc.
- **Ao trocar:** o nome aparece por 2 segundos embaixo do chip e some (não empurra a barra). O ícone troca com uma animação curta.
- **Movimento reduzido:** quem pediu menos movimento no aparelho vê tudo sem animação.
- **Onde aparece:** Início, Mês, Pagar, Cartão, Investimentos, Saúde e Cofre. Não aparece nas telas de configuração e de detalhe (elas não leem o espaço).
- **Quem vê:** só quem tem a família **e** o espaço pessoal (regra de sempre: `temVariosEspacos`). Com uma casa só, nada aparece.
- **Escolha salva no aparelho e vale no app todo:** já era assim (cookie `lev_espaco`, 1 ano). Nada mudou aqui.

## Como está feito (separação de responsabilidades)
| Camada | Arquivo | Papel |
|---|---|---|
| Regras puras | `lib/espaco/espaco.ts`, `navegador.ts` | Sem mudança |
| Estado da escolha | `hooks/useEspaco.ts` | Sem mudança (cookie + `router.refresh()`) |
| Estado do chip | `hooks/useChipEspaco.ts` | **Novo.** Lista aberta, aviso de 2 s, fechar fora/Esc |
| Interface | `components/SeletorEspaco.tsx` | **Reescrito.** O chip e a lista |
| Servidor | `components/ChipEspaco.tsx` | **Novo** (substitui `FaixaEspaco`). Confere as casas e o cookie |
| Encaixe | `components/EspacoNaBarra.tsx` | **Novo.** Chip já atrás do Suspense |
| Barras | `CabecalhoModulo`, `CabecalhoSaldos`, `CabecalhoHome` | Prop `espaco` (encaixe) |

- `FaixaEspaco.tsx` foi **removido**; a faixa saiu de `app/page.tsx`, `app/contas/page.tsx` e `CofreDaPessoa.tsx`.
- **Por que um encaixe (`espaco={<EspacoNaBarra />}`) e não um import dentro do cabeçalho:** o `ChipEspaco` é de servidor (lê sessão e cookie). O `PainelCofre` é de cliente e usa o `CabecalhoModulo`; importar o chip ali quebra o build. O Cofre recebe o chip pronto de `CofreDaPessoa`, como o seletor antigo.
- **Telas novas que leem os dados pelo espaço:** passe `espaco={<EspacoNaBarra />}` no cabeçalho.
- **Testes:** `vitest.setup.ts` troca o `ChipEspaco` por nada (é assíncrono e de servidor, não monta em teste de tela). O comportamento do chip é testado em `SeletorEspaco.test.tsx`; o encaixe, em `CabecalhoModulo.test.tsx`.

## O que NÃO mudou
- Nenhuma migration, nenhum dado, nenhuma regra de gravação. Em "Tudo", só ver e criar; alterar e apagar pedem Meu ou Família.
- O servidor continua conferindo tudo pelo login; o cookie é só preferência de tela.

## Validado
`tsc`, `eslint`, `next build` e a suíte inteira (356 arquivos, 3098 testes) passaram.

## Conferir em homologação (no celular)
1. Início, Mês, Pagar, Cartão, Investimentos, Saúde e Cofre: o chip aparece no canto direito, ao lado do ⋮, e o mês continua centralizado.
2. Toque no chip: a lista desce com os 3 espaços e o atual marcado. Toque fora e Esc fecham.
3. Trocar de espaço: o ícone muda, o nome aparece e some em 2 s, e os números da tela mudam.
4. Navegar para outra aba: o espaço escolhido continua. Fechar e abrir o app: continua.
5. Tema claro e escuro: o chip e a lista legíveis nos dois.
6. Conta com uma casa só: o chip não aparece.
7. Telas estreitas (celular pequeno): a barra não quebra; o mês pode deslocar poucos pixels quando o chip aparece.

## Ideias de depois (não feitas)
- Reservar o espaço do chip enquanto ele carrega, para o mês não se mover alguns pixels quando ele aparece.
- Ícones por espaço escolhidos pela pessoa (hoje são fixos).
