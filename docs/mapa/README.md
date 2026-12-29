# Mapa de processos do Levia

Fonte da verdade dos fluxos do app, para implementar e auditar. Cada processo está em três níveis: o geral (processos em raias), as etapas de cada processo (em raias) e cada etapa com regras, código, banco, documentos e testes. O mapa visual é gerado destes arquivos; não edite a página à mão.

## Arquivos

- `geral.json`: endereço do repositório, a lista de documentos (`docs`, chave = nome do arquivo em `docs/` sem `.md`), o fluxograma geral (`geral`: raias, caixas, setas, observações) e a ordem dos processos.
- `processos/NN-id.json`: um arquivo por processo, com `etapas`, `setas`, `testes` e, quando existe, `estados` (os valores de uma coluna de situação e quem muda de um para outro).
- `pagina.html`: o desenho do mapa visual, com o marcador `/*__DADOS__*/null` no lugar dos dados.
- `montar.mjs`: junta os arquivos e gera a página (`node docs/mapa/montar.mjs > mapa.html`).

## Campos de uma etapa

| Campo | O que é |
|---|---|
| `id`, `titulo` | Nome curto e único dentro do processo |
| `raia`, `linha` | Quem age (uma das `raias` do processo) e a linha do desenho, de cima para baixo |
| `regras` | O que a pessoa vê e o que o app ou o banco garantem, em frases curtas |
| `codigo` | Arquivos e pastas onde mexer (caminhos a partir da raiz) |
| `banco` | Tabelas e funções do Supabase (nomes que existem em `supabase/migrations`) |
| `docs` | Documentos da pasta `docs/` |
| `decisao` | A etapa é uma pergunta (aparece como caixa cheia) |
| `pendente` | O que ainda **não vale no app que a família usa**: migration por aplicar, variável ou passo manual que falta |
| `atencao` | Um risco conhecido e atual |
| `vaiPara` | O processo em que o fluxo continua |

Não existe produção separada do Levia: o app da família é a `main` publicada na Vercel, ligada ao `lev-homologacao`. Por isso o mapa usa `pendente`, e não "só na homologação" como o mapa do PQF.

## Regra: o mapa anda junto com o código

Toda PR que muda um fluxo (tela, regra, tabela, função, permissão, aviso ou teste de um processo) atualiza, **na mesma PR**:

1. os arquivos de `docs/mapa` (etapa, regras, código, banco, testes, setas; `pendente` quando algo ainda não vale no app);
2. o mapa visual: gerar com `node docs/mapa/montar.mjs > mapa.html` e publicar o HTML na página do mapa do Célio (página privada no claude.ai, "Mapa de processos do Levia": https://claude.ai/artifact/59a3p9MsoozLPeGQYrAn8F).

O teste `tests/mapa-de-processos.test.ts` confere que todo caminho de código e de teste existe, que todo nome do banco aparece nas migrations, que os documentos existem e que as setas ligam etapas que existem. Se ele falhar depois de mover ou renomear um arquivo, o mapa ficou para trás.

## Auditoria

Para auditar um processo: abrir o arquivo dele, ler as regras de cada etapa e conferir no código e no banco citados se a regra continua valendo. Regra que não vale mais é corrigida no mapa ou vira tarefa de código, nunca é apagada sem explicação na PR.
