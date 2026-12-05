# Plano de resposta a incidente de segurança (LGPD, PR 6)

> Desenho técnico e operacional, não parecer jurídico. Revisar com o advogado antes do lançamento público. Campos entre `[colchetes]` ainda precisam ser preenchidos pelo Célio.

## Base legal e prazos
- **LGPD art. 48** e **Resolução CD/ANPD nº 15/2024** (conferida em 04/12/2026).
- Incidente que **possa acarretar risco ou dano relevante** aos titulares: comunicar a **ANPD e os titulares afetados em até 3 dias úteis**, contados do momento em que o controlador **soube** que o incidente afetou dado pessoal.
- **Complemento** da comunicação: até **20 dias úteis** depois da primeira.
- **Registro do incidente**: guardar por **no mínimo 5 anos** (art. 10), mesmo quando não houve comunicação.
- Agentes de tratamento de pequeno porte podem ter prazos em dobro. **O Lev usa os 3 dias úteis por segurança** até o advogado confirmar o enquadramento.

## Quem decide
| Papel | Quem | Contato |
|---|---|---|
| Controlador e quem decide | Célio | [e-mail e telefone] |
| Encarregado (canal com titulares e ANPD) | [nome] | [e-mail do canal de privacidade] |
| Advogado | [nome] | [contato] |

Hoje o Célio acumula os papéis. Mesmo assim: **escreva cada decisão e a hora dela** (registro abaixo).

## Linha do tempo
| Quando | O que fazer |
|---|---|
| **Hora 0** (suspeita) | Anote a hora e quem avisou. Abra o registro (modelo no fim). Não apague nada que possa servir de prova. |
| **Até 4 h** | Conter: ver "Contenção". Reunir os fatos: o que vazou ou foi alterado, de quem, desde quando. |
| **Até 24 h** | Decidir: há **risco ou dano relevante**? (dado financeiro, de menores, cofre, login, saúde = presumir que sim). Anote a decisão e o motivo. |
| **Dia útil 1 a 2** | Se sim: rascunhar as comunicações (modelos abaixo) e falar com o advogado. |
| **Até o 3º dia útil** | Enviar à ANPD (formulário do site da ANPD) e aos titulares (e-mail e aviso dentro do Lev). |
| **Até 20 dias úteis** | Enviar o complemento (causa, medidas, titulares afetados). |
| **Fim** | Causa raiz, correção, lições, atualização do RIPD (`docs/lgpd-inventario.md`). Guardar o registro por 5 anos. |

## Contenção (checklist técnico)
Faça só o que o caso pede; anote cada passo no registro.

1. **Pausar a leitura de todos os bancos** (se o risco envolver Open Finance ou o Pluggy). Em homologação/produção, SQL de emergência, **só com decisão consciente** (pausa todas as famílias; cada família volta a ler quando autorizar de novo, ver PR 2b):
   ```sql
   update public.conexoes_bancarias set leitura_pausada_em = now() where leitura_pausada_em is null;
   ```
   Para voltar a ler uma conexão específica depois de resolvido: `update public.conexoes_bancarias set leitura_pausada_em = null where id = '<id>';`
2. **Girar chaves** (nunca colar o valor em chat, doc ou código; trocar no painel de cada serviço e na Vercel, depois redeploy):
   - `SUPABASE_SERVICE_ROLE_KEY` e chaves da API (painel do Supabase › Project Settings › API).
   - `PLUGGY_CLIENT_SECRET` (painel do Pluggy; os itens conectados podem ser removidos por lá).
   - `CRON_SECRET`.
   - Chaves de aviso no celular (VAPID/FCM), se existirem.
3. **Encerrar sessões**: Supabase › Authentication › Users (forçar saída) ou girar o segredo JWT, se o login estiver comprometido.
4. **Isolar**: Vercel › pausar o projeto ou reverter para o último deploy bom (Deployments › Promote). Supabase: restringir acesso se necessário.
5. **Cofre**: o conteúdo é cifrado no aparelho (o servidor não lê). Mesmo assim, registre se blobs ou envelopes foram expostos.
6. **Preservar evidências**: logs da Vercel e do Supabase (exportar antes de expirarem), horários, ids afetados.

## O que avaliar para decidir "risco ou dano relevante"
- Quais dados: financeiros (Open Finance), de menores (Quadro, filhos), cofre (cifrado), identificação, login.
- Quantos titulares; se há menores; se o dado estava cifrado ou ilegível.
- Probabilidade de uso indevido (fraude, exposição, discriminação).
Na dúvida, **comunique**: o custo de comunicar sem precisar é menor que o de não comunicar quando devia.

## O que comunicar
**À ANPD** (pelo formulário oficial): natureza do incidente; categorias e quantidade de titulares e de dados; medidas técnicas e de segurança usadas; riscos; motivos da demora (se passou do prazo); medidas adotadas; contato do encarregado.

**Aos titulares** (linguagem simples, sem jargão):
> Assunto: Aviso importante sobre a segurança dos seus dados no Lev
>
> Em [data], identificamos [o que aconteceu, em uma frase]. Isso pode ter afetado [quais dados, de quem]. Já fizemos [medidas tomadas]. O que recomendamos que você faça: [passos, por exemplo trocar a senha ou revisar a autorização dos bancos]. Para tirar dúvidas, fale com [nome do encarregado] em [e-mail do canal de privacidade]. Pedimos desculpas pelo transtorno.

Para **menores**: avisar o **adulto responsável** da família.

## Registro do incidente (guardar 5 anos, fora do banco do Lev)
Guarde em um documento privado do Célio (um arquivo por incidente, sem dado pessoal desnecessário). Modelo:

| Campo | Conteúdo |
|---|---|
| Identificador e datas | Quando começou, quando soubemos (hora 0), quando contivemos, quando comunicamos |
| O que aconteceu | Descrição objetiva |
| Dados e titulares afetados | Categorias e quantidade |
| Decisão sobre risco relevante | Sim/não e o motivo, com data e hora |
| Comunicações | ANPD (data e protocolo) e titulares (data e meio) |
| Medidas adotadas | Contenção e correção |
| Causa raiz e lições | O que muda para não repetir |

**Simulado:** rever este plano e treinar a contenção (`pausar bancos` em homologação e voltar) a cada 6 meses.
