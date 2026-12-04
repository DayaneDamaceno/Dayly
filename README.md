# Dayly

App pessoal de treino, comida, água e progresso. React + TypeScript + Vite, instalável no iPhone e funcionando sem internet.

## Comandos

| Comando | O que faz |
|---|---|
| `npm install` | instala as dependências |
| `npm run dev` | abre em modo de desenvolvimento (aparece um endereço de rede para abrir no celular, na mesma Wi-Fi) |
| `npm test` | testa as regras (progressão de carga, plano, agenda) |
| `npm run build` | gera a versão final em `dist/` |
| `node scripts/smoke.mjs` | depois do build: abre o app num Chrome em tamanho de iPhone e passa pelos fluxos principais |
| `npm run icons` | regera os ícones a partir de `public/favicon.svg` |

## Estrutura

- `src/domain/`: regras puras e testadas: plano de 12 semanas (`plan.ts`), progressão de carga (`progression.ts`), semana e replanejamento (`schedule.ts`), montagem do treino do dia (`workout.ts`).
- `src/db.ts`: banco local (IndexedDB/Dexie). Todo registro tem `updatedAt`, que será usado no backup do Supabase.
- `src/store.tsx`: junta banco, data de hoje e ações das telas.
- `src/screens/`: telas Hoje e Treino e as folhas (opções do dia, exercícios/troca, ajustes).
- `src/device.ts`: bipe, tela acesa durante o treino, armazenamento persistente e registro de erros (aparece em Ajustes → Diagnóstico).
- `public/_headers`: cache para a Cloudflare. O service worker nunca fica preso em cache, então as atualizações chegam.

## Publicar na Cloudflare (uma vez)

1. Criar o repositório no GitHub e enviar o código.
2. Cloudflare → Workers & Pages → Create → Pages → Connect to Git → escolher o repositório.
3. Configuração:
   - Framework preset: **None**
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Root directory: deixe vazio
4. Deploy. O endereço fica `https://<nome>.pages.dev`. A partir daí, cada envio ao GitHub publica sozinho.

No iPhone: abrir o endereço no **Safari**, tocar em Compartilhar e depois em Adicionar à Tela de Início.
O endereço não deve mudar depois que você começar a usar: os dados ficam presos a ele (até o backup na nuvem existir).

## Backup (Supabase)

- O app grava tudo no celular primeiro. Com login, cada alteração vai para a tabela `records` do Supabase em poucos segundos, e o que for mais novo na nuvem desce para o celular (`src/sync/`).
- Login por **e-mail e senha**. Não usamos link nem código por e-mail: o plano grátis exige SMTP próprio para mudar o texto dos e-mails, e o app instalado no iPhone não recebe o clique de links. A senha fica nas Senhas do iCloud.
- Configuração do projeto (uma vez):
  1. SQL Editor → colar `supabase/schema.sql` → Run.
  2. Authentication → Sign In / Providers → Email → desligar **Confirm email**.
  3. Criar a conta no app (Ajustes → Backup na nuvem → Criar conta).
  4. Depois: Authentication → Sign In / Providers → desligar **Allow new users to sign up**.
- A chave publishable fica no código (`src/sync/supabase.ts`); a secret key **nunca** entra no app.

## Fases

1. ✅ Base instalável e offline, Hoje, Treino com o plano real, progressão de carga, descanso com bipe, replanejamento, aparelhos, exportar/restaurar backup.
2. ✅ Cardio guiado: timer por blocos com bipe, calibração da velocidade pela fala, abdominal 20/10, livre (esteira/bike), marca o treino do dia.
3. ✅ Comida com a TACO completa (591 alimentos, offline), medidas caseiras, cadastro pelo rótulo, favoritos, "repetir ontem", lanches que cabem no dia, meta de proteína e água.
4. ✅ Progresso: mapa de constância real, resumo da semana passada com uma dica, gráfico de peso com tendência e dias de retenção, medidas com fita, bioimpedância (recalcula a meta de calorias) e ciclo que aprende (previsão, calendário, sintomas).
5. ✅ Backup automático no Supabase · ✅ lembretes por notificação (Web Push pelo Worker da Cloudflare, ver abaixo).

## Lembretes (notificações)

O app calcula os lembretes dos próximos 7 dias e manda a lista para `/api/push/sync`. O Worker (`worker/index.ts`)
confere o login no Supabase e guarda a lista num Durable Object por conta, que acorda no horário de cada lembrete e
envia o Web Push (`worker/push.ts`, criptografia RFC 8291 + VAPID). Nenhum dado de treino ou comida vai para o servidor.

Configurar uma vez:
1. `npm run vapid` gera `.vapid.json` (fora do git).
2. Cloudflare → Workers & Pages → dayly → Settings → Variables and Secrets → Add → tipo **Secret**,
   nome `VAPID_JWK`, valor = conteúdo inteiro de `.vapid.json`. Salvar e publicar de novo.
3. No iPhone, com o app instalado na Tela de Início e o backup ligado: Ajustes → Lembretes → Ativar.

Testar o Worker local: copie o segredo para `.dev.vars` (`VAPID_JWK='…'`) e rode `npx wrangler dev`.
