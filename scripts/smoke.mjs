// Teste de fumaça: abre o build num Chrome em tamanho de iPhone e passa pelos fluxos principais.
// Uso: npm run build && node scripts/smoke.mjs
import { preview } from 'vite';
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

const OUT = process.env.SHOTS || 'smoke-shots';
mkdirSync(OUT, { recursive: true });
const server = await preview({ preview: { port: 4317, strictPort: true } });
const url = 'http://localhost:4317/';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errors = [];
page.on('dialog', d => d.accept(d.type() === 'prompt' ? d.defaultValue() : undefined));
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

const sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = async name => { await sleep(300); await page.screenshot({ path: `${OUT}/${name}.png` }); };
const clickText = async (text, sel = 'button, a') => {
  const ok = await page.evaluate((text, sel) => {
    const el = [...document.querySelectorAll(sel)].find(e => e.textContent.replace(/\s+/g, ' ').trim().includes(text));
    if (!el) return false; el.click(); return true;
  }, text, sel);
  if (!ok) throw new Error('não achei: ' + text);
  await sleep(250);
};
const text = () => page.evaluate(() => document.body.innerText);

try {
  await page.goto(url, { waitUntil: 'networkidle0' });
  await shot('01-hoje');
  console.log('hoje tem pendência:', (await text()).includes('ficou pendente'));
  if ((await text()).includes('Entendi')) await clickText('Entendi');
  if ((await text()).includes('Pular esta semana')) await clickText('Pular esta semana');
  await shot('02-hoje-pulado');
  await clickText('Começar treino');
  await shot('03-aquecimento');
  await clickText('Feito, próximo');
  await shot('04-bloco1');
  for (let k = 1; k <= 3; k++) { await page.click(`button[aria-label^="Série ${k}"]`); await sleep(150); }
  await clickText('Pular', '.rest button');
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('05-series');
  await clickText('Leve');
  await sleep(300);
  const t1 = await text();
  console.log('conselho:', (t1.match(/Semana que vem[^\n]*/) || [''])[0]);
  await page.evaluate(() => document.querySelector('.main').scrollTo(0, 9999));
  await shot('06-feel');
  await clickText('Trocar', 'button.ghost');
  await shot('07-troca');
  await page.evaluate(() => document.querySelector('.sheet .body > div:last-child > button').click()); await sleep(250);
  await clickText('Usar este');
  console.log('trocado:', (await text()).includes('Você trocou'));
  await clickText('Desfazer');
  // persistência
  await page.reload({ waitUntil: 'networkidle0' });
  await clickText('Treino', 'nav button');
  await sleep(300);
  console.log('após recarregar, séries:', ((await text()).match(/\d+\/\d+ séries/) || [''])[0]);
  await shot('08-recarregado');
  // carga manual
  await clickText('Hoje', 'nav button');
  await page.click('button[aria-label="Ajustes"]');
  await shot('09-ajustes');
  await page.evaluate(() => document.querySelector('.sheet .body').scrollTo(0, 99999));
  await shot('09b-backup');
  await page.evaluate(() => [...document.querySelectorAll('.sheet .lbl')].find(e => e.textContent === 'Onde você treina').scrollIntoView());
  await shot('09c-academia');
  await clickText('Academia grande', '.sheet button');
  await shot('09d-academia-grande');
  await clickText('Prédio', '.sheet button');
  await clickText('Hack', '.sheet button');
  await page.click('button[aria-label="Fechar"]');
  await clickText('Hoje não rola');
  await shot('10-opcoes');
  await clickText('Treino leve');
  await shot('11-leve');
  // cardio guiado
  await clickText('Cardio', 'nav button');
  await clickText('Corrida', '.seg button');
  await shot('13-cardio');
  await clickText('Começar');
  await sleep(1200);
  console.log('cardio contando:', (await text()).includes('Pausar'));
  await clickText('Pular bloco'); await clickText('Pular bloco');
  console.log('pergunta do tiro:', (await text()).includes('Como foi esse tiro?'));
  await shot('14-cardio-tiro');
  await clickText('Fácil');
  console.log('calibrou:', ((await text()).match(/Próximos tiros a [\d,]+ km\/h/) || [''])[0]);
  await clickText('Hoje', 'nav button');
  console.log('mini-barra do cardio:', (await text()).includes('CARDIO ·'));
  await shot('15-mini-barra');
  await clickText('Abrir', '.floating button');
  await shot('15b-cardio-andamento');
  await clickText('Pausar');
  await clickText('Zerar e trocar o cardio');
  await clickText('Livre', '.seg button');
  await clickText('10 min');
  for (let k = 0; k < 20 && !(await text()).includes('Encerrar'); k++) await clickText('Pular bloco');
  await clickText('Encerrar');
  await sleep(400);
  console.log('cardio concluído:', (await text()).includes('Feito!'));
  await shot('16-cardio-feito');
  // comida
  await clickText('Comida', 'nav button');
  await clickText('Almoço', '.scroll button');
  await shot('17-comida');
  await page.type('#busca', 'arroz branco'); await sleep(200);
  await shot('18-busca');
  await clickText('Arroz, tipo 1, cozido');
  await page.evaluate(() => { const i = document.querySelector('#qtd'); i.select(); });
  await page.type('#qtd', '3');
  await shot('19-quantidade');
  await clickText('Adicionar ao almoço');
  await clickText('+ Feijão');
  await clickText('Adicionar ao almoço');
  const tc = await text();
  console.log('prato:', (tc.match(/\d+ itens · \d+ g proteína/) || [''])[0], '| dia:', (tc.match(/\d+\s*\/ 1500 kcal/) || [''])[0]);
  await clickText('Salvar como favorito');
  await page.type('#busca', 'barra xyz'); await sleep(200);
  await clickText('Cadastrar alimento pelo rótulo');
  const inputs = await page.$$('.sheet input');
  for (const [k, v] of [[0, 'Barra xyz'], [1, 'barra'], [2, '45'], [3, '180'], [4, '15']]) await inputs[k].type(v);
  await shot('20-cadastro');
  await clickText('Salvar e adicionar');
  await clickText('Adicionar ao almoço');
  console.log('cadastro:', (await text()).includes('Barra xyz'));
  await clickText('+ Copo');
  await clickText('Finalizar almoço');
  await sleep(300);
  await shot('21-lanche');
  console.log('lanche sugerido:', (await text()).includes('Bateu fome'));
  await clickText('Hoje', 'nav button');
  console.log('hoje comida:', ((await text()).match(/Comeu hoje\s*\d+/) || [''])[0].replace(/\s+/g, ' '), '| água:', ((await text()).match(/Água\s*[\d,]+/) || [''])[0].replace(/\s+/g, ' '));
  await shot('22-hoje-comida');
  await clickText('Água', 'button');
  await shot('23-agua');
  await page.click('button[aria-label="Fechar"]');
  await clickText('Progresso', 'nav button');
  await shot('12-progresso');
  // peso: duas pesagens para o gráfico aparecer
  await page.evaluate(async () => {
    const open = indexedDB.open('dayly');
    await new Promise(r => { open.onsuccess = r; });
    const tx = open.result.transaction('weights', 'readwrite');
    const d = new Date(); d.setDate(d.getDate() - 14);
    const iso = x => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
    tx.objectStore('weights').put({ date: iso(d), kg: 65.4, updatedAt: Date.now() });
    d.setDate(d.getDate() + 7); tx.objectStore('weights').put({ date: iso(d), kg: 65.0, updatedAt: Date.now() });
    await new Promise(r => { tx.oncomplete = r; });
  });
  await page.reload({ waitUntil: 'networkidle0' });
  await clickText('Progresso', 'nav button');
  await page.type('#peso-p', '64,7');
  await clickText('Salvar', '.card button');
  await sleep(300);
  console.log('peso:', ((await text()).match(/[\d,]+ kg\s*tendência atual/) || [''])[0].replace(/\s+/g, ' '));
  // medidas
  await clickText('Preencher');
  await page.type('#fitacintura', '72');
  await page.type('#fitaquadril', '98');
  const saveIn = t => page.evaluate(t => [...document.querySelectorAll('.card')].find(c => c.textContent.includes(t)).querySelector('button.chip').click(), t);
  await saveIn('Medidas com fita'); await sleep(200);
  await saveIn('Bioimpedância');
  await sleep(200);
  await page.type('#biomagra', '45');
  await page.type('#biogordura', '28');
  await saveIn('Bioimpedância');
  await sleep(300);
  console.log('meta pela bio:', ((await text()).match(/Meta recalculada: \d+ kcal/) || ['(sem)'])[0]);
  await page.evaluate(() => document.querySelector('.main').scrollTo(0, 99999));
  await shot('24-medidas');
  // ciclo
  await clickText('Abrir o calendário do ciclo');
  await shot('25-ciclo-vazio');
  await clickText('Menstruação começou hoje');
  await sleep(300);
  console.log('ciclo:', ((await text()).match(/Dia 1 de menstruação/) || ['(sem)'])[0]);
  await clickText('Cólica', '.sheet button');
  console.log('sugere leve:', (await text()).includes('Quer trocar o treino de hoje'));
  await page.evaluate(() => document.querySelector('.sheet .body').scrollTo(0, 0));
  await shot('26-ciclo');
  await page.click('button[aria-label="Fechar"]');
  await page.evaluate(() => document.querySelector('.main').scrollTo(0, 0));
  await shot('27-progresso-cheio');
  await clickText('Hoje', 'nav button');
  console.log('pílula:', ((await text()).match(/Dia \d+ da menstruação/) || ['(sem)'])[0]);
  await shot('28-hoje-pilula');
  console.log('SW registrado:', await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())));
} catch (e) {
  errors.push('script: ' + e.message);
  await shot('erro');
}
console.log(errors.length ? 'ERROS:\n' + errors.join('\n') : 'SEM ERROS');
await browser.close();
await new Promise(r => server.httpServer.close(r));
