import { toHiragana, toKatakana } from 'wanakana'
import {
  choiceKey,
  identity,
  readyFor,
  packSchema,
  packLevel,
  withinTarget,
  quizSize,
  type Item,
  type LibraryItem,
  type Level,
  type Pack,
  type Profile,
} from './model'
import { samples } from './samples'
import { foundations } from './n5'
import { exercises } from './n5/exercises'
import { generators } from './n5/drills'

const topics: Record<string, [string, string]> = {
  land: ['Nature', 'Landscapes'],
  town: ['Travel', 'Getting around'],
  trip: ['Travel', 'Everyday phrases'],
  food: ['Everyday life', 'Food and drink'],
  people: ['Everyday life', 'People'],
  actions: ['Everyday life', 'Actions'],
  battle: ['JRPGs', 'Battle commands'],
  gear: ['JRPGs', 'Equipment'],
  quest: ['JRPGs', 'Exploration'],
  sound: ['Music', 'Sound'],
  lyrics: ['Music', 'Images in songs'],
  location: ['Travel', 'Asking where'],
  basics: ['Everyday life', 'Basic sentences'],
  request: ['Travel', 'Making requests'],
}
type Source = [string, Item['kind'], string, string, string, string, string, string]
const rows: Source[] = [
  [
    'land',
    'kanji',
    '山',
    'やま',
    'Mountain',
    'Picture three peaks. Turn a яма (pit) upside down to remember やま. In 火山 (かざん, volcano), 山 is read ざん.',
    '山が見えます。',
    'I can see a mountain.',
  ],
  [
    'people',
    'kanji',
    '人',
    'ひと',
    'Person',
    'Picture two legs walking. 人 is ひと on its own and じん in 日本人 (にほんじん, Japanese person).',
    'あの人はだれですか。',
    'Who is that person?',
  ],
  [
    'land',
    'kanji',
    '木',
    'き',
    'Tree',
    'Find the trunk, branches and roots. Imagine a key hanging from the tree to remember き. 木 is もく in 木曜日 (もくようび, Thursday).',
    '大きい木です。',
    'It’s a big tree.',
  ],
  [
    'land',
    'kanji',
    '林',
    'はやし',
    'Grove',
    'Two 木 stand side by side. 林 is はやし by itself and りん in 森林 (しんりん, woodland).',
    '林の中です。',
    'It’s inside the grove.',
  ],
  [
    'land',
    'kanji',
    '森',
    'もり',
    'Forest',
    'Three 木 fill a forest. Imagine more trees for もり. In 森林 (しんりん), 森 is read しん.',
    '森を歩きます。',
    'I walk through the forest.',
  ],
  [
    'town',
    'word',
    '駅',
    'えき',
    'Station',
    'Look for 馬 (horse) on the left. Imagine a horse waiting for the train.',
    '駅はどこですか。',
    'Where is the station?',
  ],
  [
    'town',
    'word',
    '電車',
    'でんしゃ',
    'Train',
    '電 means electricity and 車 means vehicle. Listen for the short しゃ at the end.',
    '電車で行きます。',
    'I’m going by train.',
  ],
  [
    'location',
    'word',
    'どこ',
    'どこ',
    'Where',
    'Use どこ to ask about a place.',
    'ここはどこですか。',
    'Where am I?',
  ],
  [
    'town',
    'word',
    '出口',
    'でぐち',
    'Exit',
    '出 is going out. 口 is an opening. Here くち becomes ぐち.',
    '出口はあそこです。',
    'The exit is over there.',
  ],
  [
    'location',
    'construction',
    '駅|は|どこ|ですか',
    'えきはどこですか',
    'Where is the station?',
    'Put the place first, then the topic particle は (pronounced わ). どこですか asks where it is.',
    '出口はどこですか。',
    'Where is the exit?',
  ],
  [
    'trip',
    'phrase',
    'すみません',
    'すみません',
    'Excuse me',
    'Use this to get someone’s attention or to apologize politely.',
    'すみません、駅はどこですか。',
    'Excuse me, where is the station?',
  ],
  [
    'trip',
    'phrase',
    'ありがとうございます',
    'ありがとうございます',
    'Thank you',
    'A polite way to thank someone. Hold the final vowel in とう for two beats.',
    'どうもありがとうございます。',
    'Thank you very much.',
  ],
  [
    'quest',
    'word',
    '宝箱',
    'たからばこ',
    'Treasure chest',
    '宝 (たから) is treasure. 箱 (はこ) becomes ばこ in this compound.',
    '宝箱を開けます。',
    'I open the treasure chest.',
  ],
  [
    'quest',
    'word',
    '鍵',
    'かぎ',
    'Key',
    'The left side of 鍵 suggests metal. Picture the key to a locked chest.',
    '鍵があります。',
    'There is a key.',
  ],
  [
    'location',
    'construction',
    '宝箱|は|どこ|ですか',
    'たからばこはどこですか',
    'Where is the treasure chest?',
    'Put 宝箱 before は. Keep the question word どこ after the topic.',
    '鍵はどこですか。',
    'Where is the key?',
  ],
  [
    'food',
    'kanji',
    '水',
    'みず',
    'Water',
    'Picture water splashing outward. The reading is みず alone and すい in 水曜日 (すいようび, Wednesday).',
    '水を飲みます。',
    'I drink water.',
  ],
  [
    'food',
    'word',
    'お茶',
    'おちゃ',
    'Tea',
    'お is a polite prefix. The small ゃ joins ち to make one sound, ちゃ.',
    'お茶をどうぞ。',
    'Have some tea.',
  ],
  [
    'request',
    'construction',
    '水|を|ください',
    'みずをください',
    'Water, please',
    'Put the item before をください to make a request. The particle を sounds like お.',
    'お茶をください。',
    'Tea, please.',
  ],
  [
    'food',
    'word',
    'ご飯',
    'ごはん',
    'Cooked rice or a meal',
    'ご飯 can name cooked rice or a meal. 朝ご飯 (あさごはん) means breakfast.',
    'ご飯を食べます。',
    'I eat a meal.',
  ],
  [
    'actions',
    'word',
    '食べる',
    'たべる',
    'To eat',
    'The dictionary form is 食べる. Drop る and add ます for polite 食べます.',
    'パンを食べます。',
    'I eat bread.',
  ],
  [
    'actions',
    'word',
    '飲む',
    'のむ',
    'To drink',
    'For the polite form, change the final む to み and add ます.',
    '水を飲みます。',
    'I drink water.',
  ],
  [
    'basics',
    'construction',
    'ご飯|を|食べます',
    'ごはんをたべます',
    'I eat a meal',
    'The object comes before を. Put the verb at the end. The subject can be left out when it is understood.',
    'パンを食べます。',
    'I eat bread.',
  ],
  [
    'people',
    'kanji',
    '女',
    'おんな',
    'Woman',
    'Remember the two beats ん and な. 女 is じょ in 女性 (じょせい).',
    '女の人です。',
    'She is a woman.',
  ],
  [
    'people',
    'word',
    '友達',
    'ともだち',
    'Friend',
    '友 means friend. 友達 can refer to one friend or several.',
    '友達と行きます。',
    'I’m going with a friend.',
  ],
  [
    'people',
    'word',
    '私',
    'わたし',
    'I or me',
    'A useful neutral first-person pronoun. You can often leave it out.',
    '私は学生です。',
    'I’m a student.',
  ],
  [
    'people',
    'word',
    '学生',
    'がくせい',
    'Student',
    '学 relates to learning. In せい the vowel often sounds like a long え.',
    '学生ですか。',
    'Are you a student?',
  ],
  [
    'basics',
    'construction',
    '私|は|学生|です',
    'わたしはがくせいです',
    'I am a student',
    'A は B です identifies A as B. Pronounce は as わ here.',
    '友達は学生です。',
    'My friend is a student.',
  ],
  [
    'sound',
    'word',
    '音',
    'おと',
    'Sound',
    'Think of a note standing over the sun. 音 is おと alone and おん in 音楽.',
    '何の音ですか。',
    'What is that sound?',
  ],
  [
    'sound',
    'word',
    '音楽',
    'おんがく',
    'Music',
    'Pair 音 (sound) with 楽 (enjoyment). Give ん a full beat.',
    '音楽を聞きます。',
    'I listen to music.',
  ],
  [
    'sound',
    'word',
    '曲',
    'きょく',
    'A piece of music',
    'The small ょ turns き into きょ. 曲 can refer to a track even without vocals.',
    'この曲が好きです。',
    'I like this track.',
  ],
  [
    'actions',
    'word',
    '聞く',
    'きく',
    'To listen or ask',
    'The ear 耳 inside a gate 門 can help you remember 聞. Context distinguishes listening from asking.',
    '音楽を聞きます。',
    'I listen to music.',
  ],
  [
    'sound',
    'word',
    'リズム',
    'リズム',
    'Rhythm',
    'Feel three beats in the loanword リ・ズ・ム.',
    'リズムが速いです。',
    'The rhythm is fast.',
  ],
  [
    'sound',
    'word',
    '歌',
    'うた',
    'Song',
    'The noun is うた. Add う to form 歌う (うたう), to sing.',
    '好きな歌です。',
    'It’s a song I like.',
  ],
  [
    'basics',
    'construction',
    '音楽|を|聞きます',
    'おんがくをききます',
    'I listen to music',
    'Use を after 音楽 to mark what you listen to. 聞きます is the polite form of 聞く.',
    'この曲を聞きます。',
    'I listen to this track.',
  ],
  [
    'battle',
    'word',
    '戦う',
    'たたかう',
    'Fight',
    'A common battle command. Separate the repeated た sounds.',
    '敵と戦う。',
    'Fight the enemy.',
  ],
  [
    'battle',
    'word',
    '逃げる',
    'にげる',
    'Flee',
    'Look for the sweeping movement component 辶. Imagine running out of battle.',
    'ここから逃げる。',
    'Flee from here.',
  ],
  [
    'battle',
    'word',
    '守る',
    'まもる',
    'Defend',
    'Imagine a hand under the roof 宀 protecting the house.',
    '仲間を守る。',
    'Protect a teammate.',
  ],
  [
    'battle',
    'word',
    '魔法',
    'まほう',
    'Magic',
    'Hold the final お sound in ほう for two beats.',
    '魔法を使う。',
    'Use magic.',
  ],
  [
    'battle',
    'word',
    '回復',
    'かいふく',
    'Recovery',
    '回 suggests a return. Think of health returning to its original level.',
    '体力が回復した。',
    'Health recovered.',
  ],
  [
    'gear',
    'word',
    '武器',
    'ぶき',
    'Weapon',
    'Remember the sound ぶき as a two-beat inventory label.',
    '武器を選ぶ。',
    'Choose a weapon.',
  ],
  [
    'gear',
    'word',
    '装備',
    'そうび',
    'Equipment',
    'The long vowel in そう takes two beats. Add する for the verb to equip.',
    '装備を変える。',
    'Change equipment.',
  ],
  [
    'gear',
    'word',
    '道具',
    'どうぐ',
    'Tool or item',
    'In a menu this often labels usable items.',
    '道具を使う。',
    'Use an item.',
  ],
  [
    'quest',
    'word',
    '仲間',
    'なかま',
    'Companion',
    'Think of someone in your party. 仲 hints at a relationship.',
    '仲間がいる。',
    'There is a companion.',
  ],
  [
    'quest',
    'word',
    '町',
    'まち',
    'Town',
    'Look for the field 田 on the left. Picture a town beside a field.',
    '町に戻る。',
    'Return to town.',
  ],
  [
    'town',
    'word',
    '切符',
    'きっぷ',
    'Ticket',
    'Pause briefly on small っ before ぷ.',
    '切符を買います。',
    'I buy a ticket.',
  ],
  [
    'town',
    'word',
    '入口',
    'いりぐち',
    'Entrance',
    '入 means enter. Pair 入口 with its opposite 出口.',
    '入口はこちらです。',
    'The entrance is this way.',
  ],
  [
    'town',
    'word',
    '右',
    'みぎ',
    'Right',
    'Look for 口 below the crossing strokes.',
    '右に曲がります。',
    'Turn right.',
  ],
  [
    'town',
    'word',
    '左',
    'ひだり',
    'Left',
    'Look for 工 below the crossing strokes. Compare it with 右.',
    '左に曲がります。',
    'Turn left.',
  ],
  [
    'town',
    'word',
    'ホテル',
    'ホテル',
    'Hotel',
    'Say each katakana clearly, ホ・テ・ル.',
    'ホテルに着きました。',
    'I arrived at the hotel.',
  ],
  [
    'trip',
    'phrase',
    'いくらですか',
    'いくらですか',
    'How much is it?',
    'Use いくら to ask a price. Add これは to ask about this particular item.',
    'これはいくらですか。',
    'How much is this?',
  ],
  [
    'request',
    'construction',
    '切符|を|一枚|ください',
    'きっぷをいちまいください',
    'One ticket, please',
    '一枚 (いちまい) counts one flat object. Put the quantity before ください.',
    '切符を二枚ください。',
    'Two tickets, please.',
  ],
  [
    'trip',
    'phrase',
    'もう一度お願いします',
    'もういちどおねがいします',
    'One more time, please',
    'もう一度 means once more. Add お願いします to ask politely.',
    'すみません、もう一度お願いします。',
    'Sorry, one more time please.',
  ],
  [
    'lyrics',
    'word',
    '夢',
    'ゆめ',
    'Dream',
    'Picture the evening moon 夕 at the bottom of 夢.',
    '夢を見ました。',
    'I had a dream.',
  ],
  [
    'lyrics',
    'word',
    '空',
    'そら',
    'Sky',
    'Imagine a window opening onto the sky. In 空港 (くうこう, airport) it is read くう.',
    '空が青いです。',
    'The sky is blue.',
  ],
  [
    'lyrics',
    'word',
    '夜',
    'よる',
    'Night',
    'よる can refer to the evening or night.',
    '夜の町を歩く。',
    'Walk through town at night.',
  ],
  [
    'lyrics',
    'word',
    '光',
    'ひかり',
    'Light',
    'Picture rays streaming from the top of 光.',
    '光が見える。',
    'I can see light.',
  ],
  [
    'lyrics',
    'word',
    '声',
    'こえ',
    'Voice',
    'Give こ and え one beat each.',
    '声が聞こえる。',
    'I can hear a voice.',
  ],
  [
    'lyrics',
    'word',
    '心',
    'こころ',
    'Heart or mind',
    'The repeated こ can remind you of a heartbeat.',
    '心に残る曲です。',
    'It’s a track that stays with you.',
  ],
]
const patterns: Record<string, string> = {
  駅はどこですか: 'N はどこですか',
  宝箱はどこですか: 'N はどこですか',
  水をください: 'N をください',
  切符を一枚ください: 'N を + counter + ください',
  ご飯を食べます: 'N を Vます',
  音楽を聞きます: 'N を Vます',
  私は学生です: 'A は B です',
}
// Readings are specific to these examples. Packs supply their own annotations.
const exampleReadings: Record<string, string> = {
  山: 'やま',
  見: 'み',
  人: 'ひと',
  大: 'おお',
  木: 'き',
  林: 'はやし',
  中: 'なか',
  森: 'もり',
  歩: 'ある',
  駅: 'えき',
  電車: 'でんしゃ',
  行: 'い',
  出口: 'でぐち',
  宝箱: 'たからばこ',
  開: 'あ',
  鍵: 'かぎ',
  水: 'みず',
  飲: 'の',
  茶: 'ちゃ',
  飯: 'はん',
  食: 'た',
  女: 'おんな',
  友達: 'ともだち',
  私: 'わたし',
  学生: 'がくせい',
  何: 'なん',
  音: 'おと',
  音楽: 'おんがく',
  聞: 'き',
  曲: 'きょく',
  好: 'す',
  速: 'はや',
  歌: 'うた',
  敵: 'てき',
  戦: 'たたか',
  逃: 'に',
  仲間: 'なかま',
  守: 'まも',
  魔法: 'まほう',
  使: 'つか',
  体力: 'たいりょく',
  回復: 'かいふく',
  武器: 'ぶき',
  選: 'えら',
  装備: 'そうび',
  変: 'か',
  道具: 'どうぐ',
  町: 'まち',
  戻: 'もど',
  切符: 'きっぷ',
  買: 'か',
  入口: 'いりぐち',
  右: 'みぎ',
  左: 'ひだり',
  着: 'つ',
  二枚: 'にまい',
  一枚: 'いちまい',
  一度: 'いちど',
  願: 'ねが',
  夢: 'ゆめ',
  空: 'そら',
  青: 'あお',
  夜: 'よる',
  光: 'ひかり',
  声: 'こえ',
  心: 'こころ',
  残: 'のこ',
}
const core: Item[] = rows.map(([topic, kind, word, kana, en, note, example, translation]) => {
  const [domain, theme] = topics[topic]
  const parts = word.split('|')
  const jp = parts.join('')
  const groups = jp.match(/\p{Script=Han}+/gu) ?? []
  const readings = example.match(/\p{Script=Han}+/gu)?.map((token) => exampleReadings[token])
  return {
    domain,
    theme,
    kind,
    jp,
    kana,
    ...(groups.length > 1 ? { jpReadings: groups.map((token) => exampleReadings[token]) } : {}),
    en,
    note,
    example,
    translation,
    readings,
    ...(parts.length > 1 ? { parts, pattern: patterns[jp] } : {}),
  }
})
function prerequisite(name: string) {
  if (Object.values(patterns).includes(name)) return { pattern: name }
  const entry = core.find((item) => item.jp === name)
  if (!entry) throw Error('Unknown example prerequisite: ' + name)
  return { kind: entry.kind, jp: entry.jp, kana: entry.kana }
}
for (const item of core) {
  if (item.kind !== 'word' && item.kind !== 'kanji') continue
  item.examples = samples[item.jp].map(([example, translation, readings, requires]) => ({
    example,
    translation,
    readings,
    requires: requires?.map(prerequisite),
  }))
}
const symbols =
  'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん'
const sounds =
  'a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa wo n'.split(
    ' ',
  )
const kana: Item[] = [...symbols].flatMap((a, i) =>
  [a, toKatakana(a)].map((jp, index) => ({
    kind: 'kana',
    jp,
    kana: jp,
    en: sounds[i],
    domain: 'Kana',
    theme: index ? 'Katakana' : 'Hiragana',
    note:
      'This ' +
      (index ? 'katakana' : 'hiragana') +
      ' character is written “' +
      sounds[i] +
      '” in romaji.' +
      (a === 'を' ? ' As a particle it sounds like お.' : ''),
    example: a + '　' + toKatakana(a),
    translation: 'Hiragana and katakana for ' + sounds[i],
  })),
)
export const starter: Pack = packSchema.parse({
  format: 'japanese-pack/2',
  level: 'N5',
  id: 'foundations',
  title: 'Japanese foundations',
  version: 5,
  items: foundations(core, kana).map((item) => ({
    ...item,
    ...((item.kind === 'word' || item.kind === 'construction') &&
      exercises[item.jp] && { exercises: exercises[item.jp] }),
    ...(item.kind === 'construction' && item.pattern && { generator: generators[item.pattern] }),
  })),
})
export const placement = ['き', 'シ', '木', '駅', '音楽', '水をください'].map((jp) =>
  starter.items.find((i) => i.jp === jp)!,
)

// Compile each definition once, including those a newer pack overrides. The
// best definition depends on the selected level and current prerequisites.
export function catalog(packs: Pack[]) {
  const sources = new Map([starter, ...packs].map((p) => [p.id, p]))
  const entries: LibraryItem[] = []
  for (const pack of sources.values()) {
    const level = packLevel(pack)
    const recordings = pack.format === 'japanese-pack/2' ? pack.recordings : undefined
    for (const item of pack.items as Item[]) {
      const key = identity(item)
      const entry: LibraryItem = { ...item, key, level: item.level ?? level, sourcePack: pack.id }
      if (recordings && item.exercises) entry.recordings = recordings
      entries.push(entry)
    }
  }
  return entries
}

export function resolveEntries(entries: LibraryItem[], include?: (entry: LibraryItem) => boolean) {
  const items = new Map<string, LibraryItem>()
  for (const entry of entries) {
    if (include && !include(entry)) continue
    const key = entry.key ?? identity(entry)
    // Replacement entries follow their new pack's order, even when they
    // previously appeared near the beginning of the starter pack.
    items.delete(key)
    items.set(key, entry)
  }
  return [...items.values()]
}
export function library(packs: Pack[], target?: Level) {
  return resolveEntries(catalog(packs), (entry) => !target || withinTarget(entry, target))
}
export function preparePractice(entries: LibraryItem[], target: Level) {
  const available = entries.filter((i) => withinTarget(i, target))
  // Resolve only after checking prerequisites, so locked editions never
  // displace already playable lessons. Reuse the pool when nothing is gated.
  if (available.some((i) => i.requires))
    return (profile: Profile) => resolveEntries(available, (i) => readyFor(profile, i))
  const pool = resolveEntries(available)
  return () => pool
}
export function shuffled<T>(arr: T[]) {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

// Exclude near-synonyms even when the cards teach different registers or
// spellings. A learner may hear the prompt without seeing any kanji.
const related = [
  '私 僕',
  '父 お父さん',
  '母 お母さん',
  '兄 お兄さん',
  '姉 お姉さん',
  '祖父 お祖父さん',
  '祖母 おばあさん',
  '夫 ご主人',
  '妻 奥さん',
  '先生 教師',
  '学生 生徒',
  '学校 校',
  'テスト 試験',
  '警官 おまわりさん',
  '皆さん みんな',
  '誰 どなた',
  '車 自動車',
  '戸 ドア',
  'トイレ お手洗い',
  '家 うち',
  'お風呂 ふろ',
  '晩ご飯 夕飯',
  'ご飯 食事',
  '零 ゼロ',
  'コップ カップ',
  '夜 晩',
  'こちら こっち',
  'そちら そっち',
  'あちら あっち あそこ',
  'どちら どっち',
  'どうして なぜ',
  'どう いかが',
  '隣 横',
  '大きい 大きな',
  '小さい 小さな',
  'ええ はい',
  'どうも ありがとう ありがとうございます',
  'ごめんなさい すみません',
  'じゃ それでは では',
  'そして そうして それから',
  'しかし でも',
  'すぐ すぐに',
  'する やる',
  '働く 勤める',
  '始まる 始める',
  '開く 開ける',
  '閉まる 閉める 閉じる',
  '終わる 終わり',
  'あげる くれる',
  '思う 考える',
  '話 話す',
  'また もう一度',
  'ください お願いします',
  '辞書 字引',
  '服 洋服',
  'シャツ ワイシャツ',
  'ボールペン ペン 万年筆',
  '携帯電話 スマホ 電話',
  '音楽 曲 歌',
  '始まり 初め',
  '少し ちょっと',
  '多い たくさん',
  'とても たいへん',
  '細い 薄い',
  '厚い 太い',
  'お茶 茶 緑茶',
  '朝 今朝',
  '晩 今晩 夕 夕方',
  'キロ キロメートル キログラム',
  '近い 近く そば',
  '嫌い 嫌',
  '着る 履く かぶる',
  '好き 大好き',
].map((group) => group.split(' '))

// An English option may give two senses or a qualifier, e.g. "blue or green"
// and "blue (color)". Don't offer either as a wrong answer to the other.
function meanings(value: string) {
  return value
    .toLowerCase()
    .replace(/\s*\([^)]*\)/gu, '')
    .split(' or ')
    .map((s) => choiceKey(s.replace(/^(to |the |a |an )/u, '')))
    .filter(Boolean)
}

export function distinctMeaning(item: Item) {
  const senses = new Set(meanings(item.en))
  const prompt = choiceKey(item.jp)
  const excluded = new Set(
    [
      prompt,
      item.kana,
      ...(item.alternatives ?? []),
      toHiragana(item.kana),
      toKatakana(item.kana),
      ...related.filter((g) => g.includes(prompt)).flat(),
    ].map(choiceKey),
  )
  const matchesPrompt = (text: string) => excluded.has(choiceKey(text))
  return (other: Item) =>
    !matchesPrompt(other.jp) &&
    !matchesPrompt(other.kana) &&
    !other.alternatives?.some(matchesPrompt) &&
    !meanings(other.en).some((s) => senses.has(s))
}

export function answers(item: Item, pool: Item[]) {
  const size = item.optionCount ?? quizSize
  // Keep author-supplied distractors, even in older two- and three-option packs.
  const choices = new Map<string, string>([[choiceKey(item.en), item.en]])
  function add(value: string) {
    const key = choiceKey(value)
    if (key && !choices.has(key)) choices.set(key, value)
  }
  item.choices?.forEach(add)
  const valid = distinctMeaning(item)
  function fill(items: Item[]) {
    const groups: Item[][] = [[], [], []]
    for (const i of items) {
      groups[i.kind !== item.kind ? 2 : i.theme === item.theme ? 0 : 1].push(i)
    }
    for (const group of groups) {
      for (const i of shuffled(group)) {
        if (choices.size === size) return
        if (valid(i)) add(i.en)
      }
    }
  }
  if (choices.size < size) fill(pool)
  if (choices.size < size) fill(starter.items)
  return shuffled([...choices.values()])
}
