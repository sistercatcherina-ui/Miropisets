import { db } from './db';
import { newId } from './ids';
import type { Board, BoardEdge, BoardNode, Card, CardType, NoteColor, Project } from './types';

/**
 * «Демо-мир» — готовый пример проекта, чтобы новичок сразу увидел, как всё устроено.
 * Создаётся как обычный проект: его можно менять и удалить.
 */
const DEMO_SEEN_KEY = 'miropisets.demoCreated';

export function demoWasCreated(): boolean {
  try {
    return localStorage.getItem(DEMO_SEEN_KEY) === '1';
  } catch {
    return true; // хранилище недоступно — не навязываем пример
  }
}

function markDemoCreated() {
  try {
    localStorage.setItem(DEMO_SEEN_KEY, '1');
  } catch {
    /* не страшно */
  }
}

type CardSeed = {
  key: string;
  type: CardType;
  title: string;
  values: Record<string, string>;
  links?: [targetKey: string, label: string][];
};

const CARDS: CardSeed[] = [
  // Персонажи
  {
    key: 'mira', type: 'character', title: 'Мира Вельт',
    values: {
      age: '17',
      appearance: 'Невысокая, веснушчатая, волосы цвета мокрого песка. Всегда в отцовской штормовке не по размеру.',
      personality: 'Упрямая, наблюдательная, не умеет врать. Говорит быстро, когда волнуется.',
      goal: 'Найти пропавшего отца и узнать, почему погас маяк.',
      fear: 'Тёмная вода без единого огонька.',
      secret: 'Слышит, как «поёт» светлая соль, — и никому об этом не говорит.',
      backstory: 'Выросла на маяке с отцом. Мать погибла в шторм, когда Мире было пять.',
      arc: 'От девочки, которая ждёт спасения, — к смотрительнице, которая сама зажигает свет для других.',
    },
    links: [['aren', 'дочь'], ['lighthouse', 'живёт в'], ['olga', 'союзница']],
  },
  {
    key: 'aren', type: 'character', title: 'Арен Вельт',
    values: {
      age: '46',
      appearance: 'Высокий, седая борода, обожжённые солью руки.',
      personality: 'Молчаливый, добрый, упрямый, как его дочь.',
      goal: 'Сохранить вольные маяки и не отдать их Гильдии.',
      fear: 'Что Мира повторит судьбу матери.',
      secret: 'Знает, где на Рифах растёт последняя жила светлой соли.',
      backstory: 'Бывший мастер Гильдии Огня, ушедший из неё после ссоры с Корвином.',
      arc: 'Пропал в начале истории; в финале передаёт маяк дочери.',
    },
    links: [['keepers', 'лидер'], ['korvin', 'бывший друг']],
  },
  {
    key: 'olga', type: 'character', title: 'Капитан Ольга Стриж',
    values: {
      age: '38',
      appearance: 'Короткая стрижка, шрам через бровь, серьга-якорь.',
      personality: 'Насмешливая, азартная, верна своим до конца.',
      goal: 'Расплатиться с долгами и выкупить свой корабль «Ласточка».',
      fear: 'Снова оказаться в долговой тюрьме Солеграда.',
      secret: 'Возит светлую соль мимо Гильдии — она контрабандистка.',
    },
    links: [['keepers', 'союзница']],
  },
  {
    key: 'korvin', type: 'character', title: 'Магистр Корвин Дол',
    values: {
      age: '61',
      appearance: 'Худой, безупречный камзол, очки с дымчатыми стёклами.',
      personality: 'Вежливый, расчётливый, искренне верит, что порядок важнее свободы.',
      goal: 'Взять под контроль все маяки архипелага.',
      fear: 'Хаос и темнота, в которой погибла его семья.',
      secret: 'Это он приказал погасить маяк Вельтов.',
      arc: 'Антагонист. В финале должен сделать выбор: погасить последний свет или уступить.',
    },
    links: [['guild', 'глава']],
  },
  {
    key: 'tim', type: 'character', title: 'Тим «Сверчок»',
    values: {
      age: '12',
      appearance: 'Тощий, вихрастый, вечно в смоле.',
      personality: 'Болтливый, храбрый на словах, трусливый на деле — но в нужный момент не подводит.',
      goal: 'Стать настоящим моряком.',
      fear: 'Что его высадят на первом же острове.',
    },
    links: [['olga', 'юнга на её корабле'], ['mira', 'друг']],
  },
  {
    key: 'niel', type: 'character', title: 'Старая Ниэль',
    values: {
      age: 'за восемьдесят',
      appearance: 'Крошечная, в шали из сетей, глаза почти белые.',
      personality: 'Говорит загадками, любит чай с перцем.',
      goal: 'Передать правду о светлой соли тому, кто не станет её продавать.',
      secret: 'Помнит время, когда маяки горели без соли.',
    },
    links: [['aren', 'наставница'], ['archive', 'хранительница']],
  },
  // Места
  {
    key: 'lighthouse', type: 'place', title: 'Остров Последнего Маяка',
    values: {
      description: 'Скалистый островок на краю архипелага. Белая башня, огород в камнях, сотня ступеней к воде.',
      climate: 'Ветрено круглый год, осенью — недели туманов.',
      inhabitants: 'Семья Вельт и стая крикливых чаек.',
      plotRole: 'Дом Миры. Здесь начинается и заканчивается история.',
    },
  },
  {
    key: 'solegrad', type: 'place', title: 'Порт Солеград',
    values: {
      description: 'Шумная столица архипелага: каналы, склады, башня Гильдии с вечным огнём наверху.',
      climate: 'Сыро и тепло, пахнет рыбой и дымом.',
      inhabitants: 'Купцы, моряки, мастера Гильдии, контрабандисты.',
      plotRole: 'Место второй половины книги и кульминации в башне Гильдии.',
    },
  },
  {
    key: 'archive', type: 'place', title: 'Архив Утонувших Карт',
    values: {
      description: 'Затопленная наполовину библиотека в старой крепости. По залам ходят на лодке.',
      inhabitants: 'Ниэль и её кот Компас.',
      plotRole: 'Здесь Мира узнаёт правду о светлой соли и об отце.',
    },
  },
  // События
  {
    key: 'e1', type: 'event', title: 'Маяк гаснет',
    values: {
      what: 'В ночь бури маяк Вельтов гаснет. Отец уходит на лодке к Рифам и не возвращается.',
      participants: 'Мира, Арен',
      location: 'Остров Последнего Маяка',
      time: 'Глава 1, осень',
      consequences: 'Мира остаётся одна и решает искать отца.',
    },
    links: [['mira', 'участвует'], ['aren', 'участвует'], ['lighthouse', 'место']],
  },
  {
    key: 'e2', type: 'event', title: 'Дневник отца',
    values: {
      what: 'Мира находит под половицей дневник с картой Рифов и словом «Ниэль».',
      participants: 'Мира',
      time: 'Глава 2',
      consequences: 'У героини появляется цель и первая зацепка.',
    },
    links: [['mira', 'участвует']],
  },
  {
    key: 'e3', type: 'event', title: 'Побег на «Ласточке»',
    values: {
      what: 'Гильдия приходит опечатать маяк. Мира убегает с контрабандистами Ольги.',
      participants: 'Мира, Ольга, Тим',
      location: 'Остров → море',
      time: 'Глава 4',
      consequences: 'Мира становится беглянкой; у неё появляются союзники.',
    },
    links: [['olga', 'участвует'], ['tim', 'участвует']],
  },
  {
    key: 'e4', type: 'event', title: 'Встреча в Архиве',
    values: {
      what: 'Ниэль рассказывает, что маяки когда-то горели без соли, и что Корвин боится этой правды.',
      participants: 'Мира, Ниэль',
      location: 'Архив Утонувших Карт',
      time: 'Глава 9',
      consequences: 'Мира понимает, что отец жив и спрятан в Солеграде.',
    },
    links: [['niel', 'участвует'], ['archive', 'место']],
  },
  {
    key: 'e5', type: 'event', title: 'Свет в башне Гильдии',
    values: {
      what: 'Кульминация: Мира зажигает свет без соли на вершине башни, и все маяки архипелага отвечают ей.',
      participants: 'Мира, Корвин, Арен',
      location: 'Порт Солеград',
      time: 'Глава 18',
      consequences: 'Власть Гильдии над светом кончается. Отец свободен.',
    },
    links: [['korvin', 'участвует'], ['solegrad', 'место']],
  },
  // Правила мира
  {
    key: 'salt', type: 'rule', title: 'Светлая соль',
    values: {
      area: 'магия',
      description: 'Кристаллы с Рифов горят холодным светом и отгоняют туманных тварей. Ими заправляют маяки.',
      limits: 'Кристалл сгорает за одну ночь. Добывать соль опасно — Рифы живые и подвижные.',
    },
  },
  {
    key: 'law', type: 'rule', title: 'Закон о маяках',
    values: {
      area: 'законы',
      description: 'С прошлого года все маяки принадлежат Гильдии Огня. Вольный смотритель — преступник.',
      limits: 'Нарушителя лишают острова и отправляют на соляные работы.',
    },
  },
  {
    key: 'sparks', type: 'rule', title: 'Искры — деньги архипелага',
    values: {
      area: 'экономика',
      description: 'Монеты с крошкой светлой соли внутри: светятся в темноте, их невозможно подделать.',
      limits: 'Чем больше соли тратят маяки, тем дороже становятся искры.',
    },
  },
  // Фракции
  {
    key: 'guild', type: 'faction', title: 'Гильдия Огня',
    values: {
      goals: 'Монополия на свет и соль. Порядок любой ценой.',
      leader: 'Магистр Корвин Дол',
      allies: 'Городской совет Солеграда, купцы.',
      enemies: 'Вольные смотрители, контрабандисты.',
    },
  },
  {
    key: 'keepers', type: 'faction', title: 'Вольные смотрители',
    values: {
      goals: 'Чтобы маяки горели для всех, а не для тех, кто платит.',
      leader: 'Арен Вельт (пропал)',
      allies: 'Контрабандисты, рыбаки дальних островов.',
      enemies: 'Гильдия Огня.',
    },
    links: [['guild', 'враги']],
  },
  // Заметка
  {
    key: 'theme', type: 'note', title: 'Тема книги',
    values: {
      text: 'Свет, который нельзя присвоить. Каждая сцена должна задавать вопрос: кому принадлежит свет — и надежда?',
    },
  },
];

type NoteSeed = { key: string; x: number; y: number; text: string; color: NoteColor };
type CardNodeSeed = { key: string; x: number; y: number; card: string };
type EdgeSeed = [from: string, to: string, label: string];

const PLOT_NOTES: NoteSeed[] = [
  { key: 'act1', x: 0, y: 0, text: 'Акт 1. Завязка\nМир Миры рушится: маяк гаснет, отец пропадает.', color: 'blue' },
  { key: 'act2', x: 560, y: 0, text: 'Акт 2. Испытания\nБегство, союзники, правда о соли.', color: 'lilac' },
  { key: 'act3', x: 1120, y: 0, text: 'Акт 3. Развязка\nСвет без соли зажжён — для всех.', color: 'fuchsia' },
  { key: 'q', x: 560, y: 700, text: '❓ Что Корвин скрывает о своей семье? Добавить сцену-подсказку во 2 акте.', color: 'pink' },
];
const PLOT_CARDS: CardNodeSeed[] = [
  { key: 'n1', x: 0, y: 200, card: 'e1' },
  { key: 'n2', x: 0, y: 440, card: 'e2' },
  { key: 'n3', x: 560, y: 200, card: 'e3' },
  { key: 'n4', x: 560, y: 440, card: 'e4' },
  { key: 'n5', x: 1120, y: 200, card: 'e5' },
];
const PLOT_EDGES: EdgeSeed[] = [
  ['n1', 'n2', 'приводит к'],
  ['n2', 'n3', 'приводит к'],
  ['n3', 'n4', 'приводит к'],
  ['n4', 'n5', 'приводит к'],
  ['q', 'n4', ''],
];

const MAP_CARDS: CardNodeSeed[] = [
  { key: 'm1', x: 0, y: 0, card: 'lighthouse' },
  { key: 'm2', x: 520, y: 260, card: 'solegrad' },
  { key: 'm3', x: 0, y: 420, card: 'archive' },
];
const MAP_NOTES: NoteSeed[] = [
  { key: 'reefs', x: 520, y: -140, text: 'Туманные Рифы\nЗдесь добывают светлую соль. Опасно!', color: 'azure' },
];
const MAP_EDGES: EdgeSeed[] = [
  ['m1', 'm2', '2 дня под парусом'],
  ['m2', 'm3', 'полдня на лодке'],
  ['m1', 'reefs', 'ночь пути'],
];

/** Создаёт проект «Демо-мир» и возвращает его id. */
export async function createDemoProject(): Promise<string> {
  const now = Date.now();
  const projectId = newId();
  const project: Project = {
    id: projectId,
    name: 'Демо-мир: Архипелаг Лунных Маяков',
    kind: 'world',
    description:
      'Пример проекта. Морское фэнтези: девочка-смотрительница ищет пропавшего отца и узнаёт тайну светлой соли. Всё можно менять и удалить.',
    createdAt: now,
    updatedAt: now,
  };

  const cardIds = new Map(CARDS.map((c) => [c.key, newId()]));
  const cards: Card[] = CARDS.map((c) => ({
    id: cardIds.get(c.key)!,
    projectId,
    type: c.type,
    title: c.title,
    values: c.values,
    customFields: [],
    links: (c.links ?? []).map(([target, label]) => ({ id: newId(), targetId: cardIds.get(target)!, label })),
    createdAt: now,
    updatedAt: now,
  }));

  const boards: Board[] = [];
  const nodes: BoardNode[] = [];
  const edges: BoardEdge[] = [];
  const addBoard = (name: string, order: number, notes: NoteSeed[], cardNodes: CardNodeSeed[], links: EdgeSeed[]) => {
    const board: Board = { id: newId(), projectId, name, order, createdAt: now, updatedAt: now };
    boards.push(board);
    const ids = new Map<string, string>();
    for (const n of notes) {
      const id = newId();
      ids.set(n.key, id);
      nodes.push({ id, projectId, boardId: board.id, type: 'note', x: n.x, y: n.y, text: n.text, color: n.color });
    }
    for (const n of cardNodes) {
      const id = newId();
      ids.set(n.key, id);
      nodes.push({ id, projectId, boardId: board.id, type: 'card', cardId: cardIds.get(n.card)!, x: n.x, y: n.y, text: '', color: 'sky' });
    }
    for (const [from, to, label] of links) {
      edges.push({ id: newId(), projectId, boardId: board.id, source: ids.get(from)!, target: ids.get(to)!, label });
    }
  };
  addBoard('Сюжет', 0, PLOT_NOTES, PLOT_CARDS, PLOT_EDGES);
  addBoard('Карта мира', 1, MAP_NOTES, MAP_CARDS, MAP_EDGES);

  await db.transaction('rw', [db.projects, db.cards, db.boards, db.boardNodes, db.boardEdges], async () => {
    await db.projects.add(project);
    await db.cards.bulkAdd(cards);
    await db.boards.bulkAdd(boards);
    await db.boardNodes.bulkAdd(nodes);
    await db.boardEdges.bulkAdd(edges);
  });
  markDemoCreated();
  return projectId;
}
