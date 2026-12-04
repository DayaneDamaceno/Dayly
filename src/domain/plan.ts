// Plano "Time Híbrido" — 12 semanas (fonte: docs/plano-treino-hibrido.md)

export type EquipKey =
  | 'halteres' | 'banco' | 'colchonete' | 'barra' | 'gaiola' | 'polia' | 'graviton' | 'extensora'
  | 'mesaflexora' | 'cadeiraflexora' | 'legpress' | 'hack' | 'abdutora' | 'panturrilha';

export const EQUIP: [EquipKey, string][] = [
  ['halteres', 'Halteres'], ['banco', 'Banco'], ['colchonete', 'Colchonete'], ['barra', 'Barra e anilhas'],
  ['gaiola', 'Gaiola (rack)'], ['polia', 'Polia / puxada'], ['graviton', 'Graviton'], ['extensora', 'Cadeira extensora'],
  ['mesaflexora', 'Mesa flexora'], ['cadeiraflexora', 'Cadeira flexora'], ['legpress', 'Leg press'], ['hack', 'Hack'],
  ['abdutora', 'Cadeira abdutora'], ['panturrilha', 'Máquina de panturrilha']
];

/** Lista provisória da academia do prédio (ajustável em Ajustes). */
export const DEFAULT_EQUIP: Partial<Record<EquipKey, boolean>> = { halteres: true, banco: true, polia: true, colchonete: true };

export type Group = 'Peito' | 'Costas' | 'Ombro' | 'Bíceps' | 'Tríceps' | 'Pernas' | 'Glúteos' | 'Panturrilha' | 'Abdômen' | 'Mobilidade' | 'Cardio';

export interface ExDef {
  n: string;
  g: Group;
  req: EquipKey[];
  kg: number;          // carga inicial (0 = peso do corpo)
  unit: string;        // "cada halter", "na máquina"…
  step: number;        // incremento do aparelho
  video: string;
  cue: string;
  assist?: boolean;    // graviton: kg = ajuda
  subs?: ExDef[];      // substitutos se faltar aparelho
}

export const yt = (id: string) => 'https://www.youtube.com/watch?v=' + id;
const search = (n: string) => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(n + ' execução');

const E = (n: string, g: Group, req: EquipKey[], kg: number, unit: string, step: number, vid: string, cue: string, subs?: ExDef[], o?: Partial<ExDef>): ExDef =>
  ({ n, g, req, kg, unit, step, video: yt(vid), cue, subs, ...o });
const S = (n: string, g: Group, req: EquipKey[], kg: number, unit: string, step: number, cue: string): ExDef =>
  ({ n, g, req, kg, unit, step, video: search(n), cue });

const goblet = S('Agachamento goblet', 'Pernas', ['halteres'], 10, 'halter', 2, 'Halter colado ao peito, desce em 3 s. Mais estável que barra.');
const stiff = S('Stiff com halteres', 'Pernas', ['halteres'], 6, 'cada halter', 1, 'Quadril para trás, costas retas, halteres rente às pernas.');

export const EX: Record<string, ExDef> = {
  cruc: E('Crucifixo reto', 'Peito', ['halteres', 'banco'], 5, 'cada halter', 1, 'XwT-yKjAcvI', 'Deitada no banco, cotovelos levemente dobrados, abre até sentir alongar o peito e fecha como num abraço.'),
  elat: E('Elevação lateral', 'Ombro', ['halteres'], 3, 'cada halter', 1, 'XwT-yKjAcvI', 'Sobe os braços para os lados até a altura do ombro, sem balançar o tronco.'),
  rbaixa: E('Remada baixa', 'Costas', ['polia'], 25, 'na máquina', 2.5, 'KuQ1dIEfDIk', 'Tronco parado, puxa até a barriga apertando as escápulas.', [S('Remada unilateral com halter', 'Costas', ['halteres', 'banco'], 8, 'halter', 1, 'Joelho e mão no banco, puxa o halter em direção ao quadril.')]),
  puxada: E('Puxada alta', 'Costas', ['polia'], 25, 'na máquina', 2.5, '2rXo5RgfUwk', 'Puxa a barra até o queixo levando os cotovelos para baixo, peito aberto.', [S('Remada curvada com halteres', 'Costas', ['halteres'], 6, 'cada halter', 1, 'Tronco inclinado à frente, costas retas, puxa os halteres até a cintura.')]),
  efront: E('Elevação frontal', 'Ombro', ['halteres'], 3, 'cada halter', 1, '2rXo5RgfUwk', 'Sobe os braços à frente até a linha dos olhos, alternando ou juntos.'),
  arnold: E('Desenvolvimento Arnold', 'Ombro', ['halteres', 'banco'], 5, 'cada halter', 1, 'W9YyGiSkmQI', 'Começa com as palmas viradas para você e gira enquanto empurra para cima.'),
  supino: E('Supino reto', 'Peito', ['barra', 'banco'], 16, 'no total', 2, 'Fdb6lfKW8EU', 'Escápulas encaixadas no banco, desce a barra até o peito e empurra.', [S('Supino com halteres', 'Peito', ['halteres', 'banco'], 6, 'cada halter', 1, 'Mesmo movimento com halteres; mais fácil de controlar.')]),
  rsup: E('Remada supinada', 'Costas', ['barra'], 20, 'no total', 2, 'UNTmHu6zctU', 'Palmas para cima, tronco inclinado, puxa a barra até o umbigo.', [S('Remada curvada supinada com halteres', 'Costas', ['halteres'], 6, 'cada halter', 1, 'Palmas para cima, puxa os halteres até a cintura.')]),
  martelo: E('Bíceps martelo', 'Bíceps', ['halteres'], 5, 'cada halter', 1, '64MVKBH1QS8', 'Palmas viradas uma para a outra, cotovelos colados no corpo.'),
  graviton: E('Puxada alta graviton', 'Costas', ['graviton'], 45, 'de ajuda', 5, 'QhcP1XXhISY', 'A máquina ajuda a subir. Menos ajuda = mais força.', [S('Puxada alta', 'Costas', ['polia'], 25, 'na máquina', 2.5, 'Puxa a barra até o queixo.'), S('Remada curvada com halteres', 'Costas', ['halteres'], 6, 'cada halter', 1, 'Costas retas, puxa até a cintura.')], { assist: true }),
  ttesta: E('Tríceps testa', 'Tríceps', ['barra', 'banco'], 10, 'no total', 2, 'hD3oI0Iyplg', 'Deitada, desce a barra até a testa dobrando só os cotovelos.', [S('Tríceps francês com halter', 'Tríceps', ['halteres'], 6, 'halter', 1, 'Halter atrás da cabeça, só o antebraço se move.')]),
  hack: E('Agachamento hack', 'Pernas', ['hack'], 10, 'por lado', 2.5, 'rRts63f3lpg', 'Costas apoiadas, desce até a coxa passar da linha do joelho.', [S('Leg press 45°', 'Pernas', ['legpress'], 20, 'por lado', 5, 'Lombar colada, não trave os joelhos.'), goblet]),
  ext: E('Cadeira extensora', 'Pernas', ['extensora'], 25, 'na máquina', 2.5, 'I_s_nJzuIt0', 'Sobe em 1 s, segura 1 s, desce em 3 s.', [S('Agachamento búlgaro', 'Pernas', ['banco'], 0, '', 1, 'Pé de trás no banco, desce devagar. Comece sem peso.')]),
  mflex: E('Mesa flexora', 'Pernas', ['mesaflexora'], 20, 'na máquina', 2.5, '0puAmlxM_i8', 'Quadril colado no banco, puxa o rolo até o glúteo.', [S('Cadeira flexora', 'Pernas', ['cadeiraflexora'], 25, 'na máquina', 2.5, 'Puxa o rolo para baixo e volta devagar.'), stiff]),
  cflex: E('Cadeira flexora', 'Pernas', ['cadeiraflexora'], 25, 'na máquina', 2.5, 'coa9kOmCyY8', 'Puxa o rolo para baixo e volta em 3 s.', [S('Mesa flexora', 'Pernas', ['mesaflexora'], 20, 'na máquina', 2.5, 'Quadril colado no banco.'), stiff]),
  leg: E('Leg press 45°', 'Pernas', ['legpress'], 20, 'por lado', 5, 'XrwFXYahprI', 'Lombar colada no encosto, pés na largura do quadril, não trave o joelho.', [goblet]),
  abd: E('Cadeira abdutora', 'Glúteos', ['abdutora'], 35, 'na máquina', 2.5, 'Rg25JFpGLGg', 'Abre as pernas contra a resistência; tronco levemente à frente pega mais glúteo.', [S('Abdução deitada de lado', 'Glúteos', ['colchonete'], 0, '', 1, 'Deitada de lado, sobe a perna de cima reta, devagar.')]),
  pant: E('Panturrilha em pé', 'Panturrilha', ['panturrilha'], 30, 'na máquina', 5, 'SsNlVHY15Xs', 'Sobe alto, segura 1 s e desce até alongar.', [S('Panturrilha no degrau com halter', 'Panturrilha', ['halteres'], 6, 'halter', 2, 'Ponta dos pés num degrau, segurando um halter.')]),
  sumo: E('Agachamento sumô', 'Glúteos', ['halteres'], 12, '1 halter', 2, 'tEksXMG96lA', 'Pés bem afastados e virados para fora, halter entre as pernas.'),
  pelv: E('Elevação pélvica', 'Glúteos', ['barra', 'banco'], 30, 'no total', 5, 'gYsf4QlZTT8', 'Costas no banco, sobe o quadril até alinhar e aperta o glúteo 1 s.', [S('Elevação pélvica com halter', 'Glúteos', ['halteres', 'banco'], 12, 'halter', 2, 'Mesma posição com um halter no quadril.')]),
  afront: E('Agachamento frontal c/ halteres', 'Pernas', ['halteres'], 5, 'cada halter', 1, '8aVapC7mMNA', 'Halteres apoiados nos ombros, tronco reto, desce controlando.'),
  recuo: E('Recuo alternado', 'Pernas', ['halteres'], 4, 'cada halter', 1, 'NXiskp5I3rc', 'Dá um passo para trás e desce o joelho quase até o chão; alterna as pernas.'),
  livre: E('Agachamento livre', 'Pernas', ['gaiola', 'barra'], 20, 'no total', 5, 'X-xhu-WD2Zg', 'Barra no trapézio, desce até a coxa ficar paralela ao chão.', [goblet])
};

export interface LibEx extends ExDef { reps: number | string; rest: number; cardio?: 'esteira' | 'bike' }
const L = (n: string, g: Group, req: EquipKey[], kg: number, unit: string, step: number, reps: number | string, rest: number, cue: string, o?: Partial<LibEx>): LibEx =>
  ({ n, g, req, kg, unit, step, reps, rest, cue, video: search(n), ...o });

export const LIB: LibEx[] = [
  L('Supino com halteres', 'Peito', ['halteres', 'banco'], 6, 'cada halter', 1, 12, 75, 'Escápulas encaixadas, desce até o cotovelo passar da linha do peito.'),
  L('Crucifixo reto', 'Peito', ['halteres', 'banco'], 5, 'cada halter', 1, 12, 60, 'Cotovelos levemente dobrados, abre até alongar o peito.'),
  L('Flexão inclinada no banco', 'Peito', ['banco'], 0, '', 1, 10, 60, 'Mãos no banco: quanto mais alto, mais fácil.'),
  L('Remada unilateral com halter', 'Costas', ['halteres', 'banco'], 8, 'halter', 1, 10, 60, 'Joelho e mão no banco, puxa o halter até o quadril.'),
  L('Remada curvada com halteres', 'Costas', ['halteres'], 6, 'cada halter', 1, 12, 60, 'Tronco inclinado, costas retas, puxa até a cintura.'),
  L('Puxada alta', 'Costas', ['polia'], 25, 'na máquina', 2.5, 12, 75, 'Puxa até o queixo, cotovelos para baixo.'),
  L('Remada baixa', 'Costas', ['polia'], 25, 'na máquina', 2.5, 12, 75, 'Puxa até a barriga apertando as escápulas.'),
  L('Desenvolvimento com halteres', 'Ombro', ['halteres', 'banco'], 5, 'cada halter', 1, 12, 75, 'Sentada com encosto, empurra para cima sem arquear a lombar.'),
  L('Elevação lateral', 'Ombro', ['halteres'], 3, 'cada halter', 1, 15, 60, 'Sobe até a altura do ombro, sem balançar.'),
  L('Elevação frontal', 'Ombro', ['halteres'], 3, 'cada halter', 1, 12, 60, 'Sobe até a linha dos olhos.'),
  L('Bíceps martelo', 'Bíceps', ['halteres'], 5, 'cada halter', 1, 12, 60, 'Palmas viradas uma para a outra.'),
  L('Rosca alternada', 'Bíceps', ['halteres'], 4, 'cada halter', 1, 10, 60, 'Gira a palma para cima enquanto sobe.'),
  L('Tríceps francês com halter', 'Tríceps', ['halteres'], 6, 'halter', 1, 12, 60, 'Halter atrás da cabeça, só o antebraço se move.'),
  L('Mergulho no banco', 'Tríceps', ['banco'], 0, '', 1, 10, 60, 'Mãos no banco atrás de você; pernas dobradas deixam mais fácil.'),
  L('Agachamento goblet', 'Pernas', ['halteres'], 10, 'halter', 2, 12, 90, 'Halter no peito, desce em 3 s.'),
  L('Agachamento búlgaro', 'Pernas', ['banco'], 0, '', 1, 10, 75, 'Pé de trás no banco; comece sem peso.'),
  L('Recuo alternado', 'Pernas', ['halteres'], 4, 'cada halter', 1, 10, 75, 'Passo para trás, joelho quase no chão.'),
  L('Stiff com halteres', 'Pernas', ['halteres'], 6, 'cada halter', 1, 10, 90, 'Quadril para trás, costas retas.'),
  L('Leg press 45°', 'Pernas', ['legpress'], 20, 'por lado', 5, 12, 90, 'Lombar colada, não trave os joelhos.'),
  L('Cadeira extensora', 'Pernas', ['extensora'], 25, 'na máquina', 2.5, 12, 60, 'Desce em 3 s.'),
  L('Elevação pélvica com halter', 'Glúteos', ['halteres', 'banco'], 12, 'halter', 2, 12, 90, 'Aperta o glúteo 1 s no topo.'),
  L('Ponte de glúteo no chão', 'Glúteos', ['colchonete'], 0, '', 1, 15, 60, 'Segura 2 s no topo.'),
  L('Agachamento sumô', 'Glúteos', ['halteres'], 12, '1 halter', 2, 12, 75, 'Pés afastados e virados para fora.'),
  L('Abdução deitada de lado', 'Glúteos', ['colchonete'], 0, '', 1, 15, 45, 'Sobe a perna de cima reta, devagar.'),
  L('Panturrilha no degrau com halter', 'Panturrilha', ['halteres'], 6, 'halter', 2, 15, 45, 'Sobe alto e desce até alongar.'),
  L('Prancha', 'Abdômen', ['colchonete'], 0, '', 1, '30 s', 45, 'Quadril alinhado, aperta abdômen e glúteo.'),
  L('Abdominal crunch', 'Abdômen', ['colchonete'], 0, '', 1, 15, 45, 'Sobe só até tirar as escápulas do chão.'),
  L('Gato-camelo', 'Mobilidade', ['colchonete'], 0, '', 1, '10 lentos', 20, 'Arredonda e arqueia a coluna devagar. Alivia lombar e cólica.'),
  L('Alongamento de quadril (90/90)', 'Mobilidade', ['colchonete'], 0, '', 1, '40 s cada lado', 20, 'Pernas em 90°, inclina o tronco sobre a da frente.'),
  L('Respiração com joelhos no peito', 'Mobilidade', ['colchonete'], 0, '', 1, '1 min', 20, 'Deitada, abraça os joelhos e respira fundo pela barriga.'),
  L('Esteira', 'Cardio', [], 0, '', 1, '', 0, 'Caminhada ou intervalado leve.', { cardio: 'esteira' }),
  L('Bike', 'Cardio', [], 0, '', 1, '', 0, 'Pedal leve a moderado.', { cardio: 'bike' })
];

// Exercícios do plano (e os substitutos) que ainda não estão na biblioteca entram no fim,
// para não mudar os índices já salvos nos treinos.
for (const d of Object.values(EX).flatMap(x => [x, ...(x.subs || [])])) {
  if (!LIB.some(x => x.n === d.n)) LIB.push({ ...d, subs: undefined, reps: 12, rest: 75 });
}

export const REPS = [15, 12, 10, 15, 12, 10, 8, 12, 10, 10, 8, 15];
export const etapa = (w: number) => (w < 4 ? 'Base' : w < 8 ? 'Consolidação' : 'Alvo');

export type SessionKey = 'A' | 'B' | 'C' | 'D' | 'R1' | 'R2' | 'R3';
export const isStrength = (k: string) => k === 'A' || k === 'B' || k === 'D';
export const SNAME: Record<SessionKey, string> = { A: 'Treino A · Superiores', B: 'Treino B · Inferiores', C: 'Treino C · Abdominal HIIT', D: 'Treino D · Inferiores', R1: 'Corrida 1', R2: 'Corrida 2', R3: 'Corrida 3' };
export const SSHORT: Record<SessionKey, string> = { A: 'A', B: 'B', C: 'Abd', D: 'D', R1: 'Corr', R2: 'Corr', R3: 'Corr' };

/** Semana adaptada: Seg B · Ter/Qua livres · Qui A + Corrida 1 · Sex D · Sáb Corrida 2 + C · Dom Corrida 3 */
export const DEFAULT_WEEK: SessionKey[][] = [['B'], [], [], ['A', 'R1'], ['D'], ['R2', 'C'], ['R3']];

export type BlockType = 'warm' | 'meta' | 'bi' | 'drop' | 'pir';
export interface PlanBlock { t: BlockType; ex: string[]; rest: number; warm?: 'A' | 'L' }

export const WARM = {
  A: { name: 'Aquecimento e mobilidade de superiores', note: '~5 min, siga o vídeo.', videos: [['Ver vídeo', 'M8goKw7_-tU']] },
  L: { name: 'Mobilidade de inferiores + agachamento', note: 'Mobilidade pelo vídeo e depois 3 × 15 agachamentos com o peso do corpo (45 s de descanso).', videos: [['Mobilidade', 'sBJK1MU1JGg'], ['Agachamento', 'oM4dQnw2r44']] }
} as const;

type B0 = { t: BlockType; ex: string[]; warm?: 'A' | 'L' };
const b = (t: BlockType, ...ex: string[]): B0 => ({ t, ex });
const wA: B0 = { t: 'warm', ex: [], warm: 'A' };
const wL: B0 = { t: 'warm', ex: [], warm: 'L' };

const RESTS: Record<'A' | 'B' | 'D', number[][]> = {
  A: [[60, 90, 45, 90, 45], [60, 60, 60, 60, 60], [60, 120, 120, 120, 120], [60, 90, 45, 90, 45], [60, 120, 120, 120, 120], [60, 120, 120, 120, 120], [60, 120, 120, 120, 120], [60, 120, 120, 120, 120], [60, 180, 180, 180, 180], [60, 120, 180, 120, 120], [60, 120, 120, 120, 120], [60, 90, 45, 45, 45]],
  B: [[45, 45, 45, 45, 45, 90], [45, 45, 45, 45, 45, 90], [45, 120, 120, 120, 120, 120], [45, 45, 45, 45, 45, 90], [45, 90, 120, 120, 120, 60], [45, 120, 120, 120, 120, 120], [45, 120, 120, 120, 120, 120], [45, 90, 120, 120, 120, 60], [45, 120, 120, 120, 120, 120], [45, 120, 120, 120, 120, 120], [45, 120, 120, 120, 120, 120], [45, 90, 45, 120, 90, 90]],
  D: [[45, 45, 45, 45, 45], [45, 120, 120, 120, 120], [45, 120, 120, 120, 120], [45, 45, 45, 45, 45], [45, 120, 120, 120, 120], [45, 120, 120, 120, 120], [45, 120, 120, 120, 120], [45, 120, 120, 120, 120], [45, 120, 120, 120, 120], [45, 120, 120, 120, 120], [45, 120, 120, 120, 120], [45, 45, 90, 90, 90]]
};

export function session(key: 'A' | 'B' | 'D', w: number): PlanBlock[] {
  const ph = w < 4 ? 0 : w < 8 ? 1 : 2;
  const plans: Record<'A' | 'B' | 'D', B0[][]> = {
    A: [
      [wA, b('bi', 'cruc', 'elat'), b('meta', 'rbaixa'), b('bi', 'puxada', 'efront'), b('meta', 'arnold')],
      [wA, b('bi', 'supino', 'efront'), b('bi', 'cruc', 'elat'), b('bi', 'puxada', 'efront'), b('drop', 'rsup')],
      [wA, b('bi', 'supino', 'efront'), b('meta', 'martelo'), b('meta', 'graviton'), b('meta', 'ttesta')]
    ],
    B: [
      [wL, b('meta', 'hack'), b('meta', 'ext'), b('meta', 'mflex'), b('meta', 'leg'), b('bi', 'abd', 'pant')],
      [wL, b('meta', 'hack'), b('bi', 'ext', 'afront'), b('meta', 'leg'), b(w === 4 ? 'drop' : 'meta', 'cflex'), b('bi', 'recuo', 'pelv')],
      [wL, b('bi', 'ext', 'afront'), b('meta', 'livre'), b('pir', 'leg'), b('drop', 'cflex'), b('bi', 'abd', 'sumo')]
    ],
    D: [
      [wL, b('meta', 'sumo'), b('meta', 'pelv'), b('meta', 'abd'), b('meta', 'cflex')],
      [wL, b('meta', 'recuo'), b('meta', 'pelv'), b('meta', 'abd'), b('bi', 'mflex', 'pant')],
      [wL, b('meta', 'recuo'), b('drop', 'cflex'), b('bi', 'abd', 'sumo'), b('bi', 'mflex', 'pant')]
    ]
  };
  return plans[key][ph].map((x, i) => ({ ...x, rest: RESTS[key][w][i] }));
}

export const HIIT = ['Abdominal crunch', 'Elevação de pernas c/ joelho flexionado', 'Abdominal remador', 'Prancha abdominal'];
export const HIIT_VIDEO = yt('dL8YAQLmKDY');
export const hiitRounds = (w: number) => (w < 6 ? 2 : 3);
export const RUN_WARM_VIDEO = yt('n3oSXWHxRZc');

export interface RunPlan { prova?: boolean; work: number; rest: number; n: number; name: string; video: string; structure: string }

const dec = (v: number) => String(v).replace('.', ',');
const sx = (x: number) => (x < 60 ? x + ' s' : x % 60 ? dec(x / 60) + ' min' : x / 60 + ' min');

export function run(key: 'R1' | 'R2' | 'R3', w: number): RunPlan {
  const ph = w < 4 ? 0 : w < 8 ? 1 : 2, wi = w % 4;
  if (key === 'R3' && w === 11) return { prova: true, work: 0, rest: 0, n: 0, name: 'Prova alvo: 3 km', video: yt('DzKRjcp-aHo'), structure: '5 min Z1 → 3 km contínuos em Z3 → 5 min Z1' };
  const T: Record<'R1' | 'R2' | 'R3', [number, number, string, string]>[] = [
    { R1: [30, 90, '1:3', 'l458UMWaUZY'], R2: [45, 90, '1:2', 'PMMe4m4A7jI'], R3: [60, 60, '1:1', 'XXKGgbXsSYk'] },
    { R1: [60, 120, '1:2', 'o8huEc-Vjeo'], R2: [90, 90, '1:1', 'fWolIbNOfdA'], R3: [120, 60, '2:1', 'c_Xq6ktvHhg'] },
    { R1: [120, 180, '2:3', 'avQPsjftleg'], R2: [180, 120, '3:2', 'PbrwxoseaQE'], R3: [240, 60, '4:1', 'mPTuAPAgw3k'] }
  ];
  const N = [[7, 8, 9, 7], [5, 6, 7, 5], { R1: [4, 5, 6, 5], R2: [4, 5, 6, 6], R3: [4, 5, 6, 0] }] as const;
  const [work, rest, ratio, vid] = T[ph][key];
  const n = ph < 2 ? (N[ph] as readonly number[])[wi] : (N[2] as Record<string, readonly number[]>)[key][wi];
  return { work, rest, n, name: 'Intervalado ' + ratio + ' moderado', video: yt(vid), structure: '5 min Z1 → ' + n + '× (' + sx(work) + ' correndo em Z3 + ' + sx(rest) + ' em Z1) → 5 min Z1' };
}
