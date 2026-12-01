# Passagem: contas individuais e família (01/12)

## Decisão (Célio)
- Cada pessoa tem login próprio (a Giselle deixa de usar o e-mail do Célio). Cadastro público segue fechado.
- Dois espaços: **pessoal** (só da pessoa) e **família** (compartilhado). Na família os dois veem e editam tudo (contas, cartões, gastos, projetos e planos).
- Seletor **Tudo / Meu / Família** na home e na previsão (Tudo soma sem contar duas vezes).
- Dados de hoje viram a família, sem mexer neles. Pluggy de cada um fica no espaço onde for conectado.
- Convite: o Célio cria o usuário no painel do Supabase com senha provisória; a pessoa troca a senha no Lev.

## Passo 1 (agora, branch feat/home-elegante, PR #125)
- Tela `/seguranca/senha` (☰ → Trocar senha): `lib/auth/senha.ts`, `services/autenticacao.ts` (`trocarSenha`), `hooks/useTrocarSenha.ts`, `components/TelaTrocarSenha.tsx`.
- QR do aparelho corrigido (prefixo duplicado) e links no ☰: Cadastrar outro aparelho, Trocar senha.
- **Entrada da Giselle (manual, sem código):** (1) painel do Supabase `lev-homologacao`, Authentication → Users → Add user, com o e-mail dela, senha provisória e "Auto Confirm User"; (2) SQL: `insert into public.casa_membros (casa_id, user_id) select c.id, u.id from public.casas c, auth.users u where u.email = '<email dela>'` (só com um "pode aplicar" explícito do Célio); (3) ela entra, cadastra o aparelho (QR) e troca a senha.
- Nada muda nas telas: com uma casa só, `obterCasaId()` continua achando a casa.

## Passo 2 (próxima conversa)
Problema: `obterCasaId()` (services/personalizacao-repo.ts) devolve a casa só quando a pessoa tem **exatamente uma**; com duas (pessoal + família) devolve null e as ~94 gravações falham. Leituras por RLS já devolvem a união das casas da pessoa.
1. Migration: `casas.tipo` ('familia' | 'pessoal') e `casas.dono_id` (para a pessoal). Existente vira 'familia'. Criar a pessoal de cada um (aplicar só com "pode aplicar"; testes RLS em `supabase/tests/`).
2. "Casa ativa": preferência da pessoa (cookie) e `obterCasaId()` passa a devolver a ativa (padrão: família). Onde criar/conectar algo, escolher o espaço.
3. Seletor Tudo/Meu/Família: filtra leituras por `casa_id`; "Tudo" soma sem duplicar (transferência entre espaços).
4. Telas, testes e docs; um PR por parte.
Dúvidas a fechar no passo 2: onde fica a conexão Pluggy já existente (família, pelo plano), e o que acontece ao sair da família.
