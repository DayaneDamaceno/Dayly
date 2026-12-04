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

## Fases

1. ✅ Base instalável e offline, Hoje, Treino com o plano real, progressão de carga, descanso com bipe, replanejamento, aparelhos, exportar/restaurar backup.
2. Cardio guiado (timer por blocos, calibração por fala, abdominal 20/10).
3. Comida (TACO), favoritos, proteína e água.
4. Progresso: peso, medidas, bioimpedância, constância e ciclo.
5. Supabase: login, backup automático e lembretes (push).
