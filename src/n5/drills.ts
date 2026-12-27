import type { Generator } from '../generation'

type Slot = Generator['slots'][number]
const words = (source: string): Slot =>
  source.split(' / ').map((s) => {
    const [jp, en, extra] = s.split('=')
    if (!jp || !en || extra) throw Error('Check the phrase pair ' + s)
    return [jp, en]
  })

function frame(jp: string, en: string, ...slots: (Slot | string)[]): Generator {
  return { jp, en, slots: slots.map((s) => (typeof s === 'string' ? words(s) : s)) }
}

// Each joint choice must work with every other slot in its frame. Keep
// transitive verbs with their objects, and nouns with their English articles.
const places = words(
  '駅[えき]=the station / 学校[がっこう]=the school / 図書館[としょかん]=the library / 公園[こうえん]=the park / 病院[びょういん]=the hospital / 銀行[ぎんこう]=the bank / 城[しろ]=the castle / 美術館[びじゅつかん]=the art museum',
)
const cities = words(
  '東京[とうきょう]=Tokyo / 大阪[おおさか]=Osaka / 京都[きょうと]=Kyoto / 奈良[なら]=Nara',
)
const animals = words('猫[ねこ]=a cat / 犬[いぬ]=a dog / 鳥[とり]=a bird')
const people = words(
  '母[はは]=my mother / 父[ちち]=my father / 兄[あに]=my older brother / 姉[あね]=my older sister / 弟[おとうと]=my younger brother / 妹[いもうと]=my younger sister',
)
const friends = [...people, ...words('友達[ともだち]=a friend / 仲間[なかま]=a teammate')]
const jobs = words(
  '学生[がくせい]=a student / 先生[せんせい]=a teacher / 医者[いしゃ]=a doctor / 歌手[かしゅ]=a singer / 音楽家[おんがくか]=a musician',
)
const belongings = words(
  '本[ほん]=book / かばん=bag / 傘[かさ]=umbrella / 時計[とけい]=watch / 鍵[かぎ]=key / 辞書[じしょ]=dictionary / 切符[きっぷ]=ticket / 地図[ちず]=map / ギター=guitar',
)
const objects = words(
  '本[ほん]=a book / 鍵[かぎ]=a key / 切符[きっぷ]=a ticket / 写真[しゃしん]=a photo / 手紙[てがみ]=a letter / 地図[ちず]=a map',
)
const drinks = words(
  '水[みず]=water / 緑茶[りょくちゃ]=green tea / 紅茶[こうちゃ]=black tea / 牛乳[ぎゅうにゅう]=milk / コーヒー=coffee / ジュース=juice',
)
const foods = words(
  'パン=bread / 魚[さかな]=fish / 肉[にく]=meat / 卵[たまご]=eggs / 野菜[やさい]=vegetables / すし=sushi / カレー=curry',
)
const fruits = words('りんご=apples / みかん=mandarins / 桃[もも]=peaches / メロン=melons')
const seasons = words('春[はる]=spring / 夏[なつ]=summer / 秋[あき]=autumn / 冬[ふゆ]=winter')
const colors = words(
  '赤[あか]い=red / 青[あお]い=blue / 白[しろ]い=white / 黒[くろ]い=black / 黄色[きいろ]い=yellow',
)
const days = words(
  '月曜日[げつようび]=Monday / 火曜日[かようび]=Tuesday / 水曜日[すいようび]=Wednesday / 木曜日[もくようび]=Thursday / 金曜日[きんようび]=Friday / 土曜日[どようび]=Saturday / 日曜日[にちようび]=Sunday',
)
const past = words(
  '昨日[きのう]=yesterday / 一昨日[おととい]=the day before yesterday / 先週[せんしゅう]=last week',
)
const future = words(
  '明日[あした]=tomorrow / 明後日[あさって]=the day after tomorrow / 来週[らいしゅう]=next week',
)
const times = words(
  '六時[ろくじ]=six / 七時[しちじ]=seven / 八時[はちじ]=eight / 九時[くじ]=nine / 十時[じゅうじ]=ten',
)
const weather = words('雨[あめ]=rainy / 雪[ゆき]=snowy / 晴[は]れ=sunny / 曇[くも]り=cloudy')
const transport = words(
  '電車[でんしゃ]=train / 車[くるま]=car / バス=bus / タクシー=taxi / 自転車[じてんしゃ]=bicycle',
)
const sports = words(
  'サッカー=soccer / テニス=tennis / 野球[やきゅう]=baseball / バスケットボール=basketball',
)
const interests = words(
  '音楽[おんがく]=music / 映画[えいが]=movies / ゲーム=games / 漫画[まんが]=comics / 旅行[りょこう]=travel',
)
const activities = words(
  '歌[うた]=singing / 料理[りょうり]=cooking / 英語[えいご]=English / 日本語[にほんご]=Japanese / ピアノ=playing the piano',
)
const entertainment = words('映画[えいが]=movie / 本[ほん]=book / ゲーム=game / 漫画[まんが]=comic')
const simpleActions = words(
  '本[ほん]|を|読[よ]みます=read a book / 音楽[おんがく]|を|聞[き]きます=listen to music / 手紙[てがみ]|を|書[か]きます=write a letter / お茶[ちゃ]|を|飲[の]みます=drink tea / 絵[え]|を|描[か]きます=draw a picture / ギター|を|弾[ひ]きます=play the guitar / ゲーム|を|します=play a game / 歌[うた]|を|歌[うた]います=sing a song',
)
const demonstratives = words('これ=this / それ=that / あれ=that one over there')
const directions = words('ここ=here / そこ=there / あそこ=over there')
const temperatures = words('暑[あつ]い=hot / 寒[さむ]い=cold / 暖[あたた]かい=warm / 涼[すず]しい=cool')

// The forms are explicit for each conjugation class. Preserve the Japanese
// inflection and its English tense together in the exported pack.
const endings = {
  ぐ: ['ぐ', 'ぎ', 'が', 'いで', 'いだ'],
  う: ['う', 'い', 'わ', 'って', 'った'],
  く: ['く', 'き', 'か', 'いて', 'いた'],
  る: ['る', 'り', 'ら', 'って', 'った'],
  む: ['む', 'み', 'ま', 'んで', 'んだ'],
  ichidan: ['る', '', '', 'て', 'た'],
  suru: ['する', 'し', 'し', 'して', 'した'],
}
const verbs: [string, keyof typeof endings, string, string, string][] = [
  ['泳[およ]', 'ぐ', 'swim', 'swimming', 'swam'],
  ['歌[うた]', 'う', 'sing', 'singing', 'sang'],
  ['歩[ある]', 'く', 'walk', 'walking', 'walked'],
  ['踊[おど]', 'る', 'dance', 'dancing', 'danced'],
  ['走[はし]', 'る', 'run', 'running', 'ran'],
  ['休[やす]', 'む', 'rest', 'resting', 'rested'],
  ['食[た]べ', 'ichidan', 'eat', 'eating', 'ate'],
  ['練習[れんしゅう]', 'suru', 'practice', 'practicing', 'practiced'],
  ['勉強[べんきょう]', 'suru', 'study', 'studying', 'studied'],
  ['働[はたら]', 'く', 'work', 'working', 'worked'],
]
// Keep the lemma and conjugation used to author each form. Memory check
// can verify a substitution without trying to reverse Japanese inflections.
export const verbForms = new Map<string, { word: string; form: string }>()
function form(
  stem: 'plain' | 'polite' | 'negative' | 'te' | 'past',
  suffix = '',
  tense: 'base' | 'ing' | 'past' = 'base',
): Slot {
  const index = { plain: 0, polite: 1, negative: 2, te: 3, past: 4 }[stem]
  return verbs.map(([base, group, present, continuous, past]) => {
    const text = base + endings[group][index] + suffix
    if (stem !== 'plain') verbForms.set(text, { word: base + endings[group][0], form: stem + suffix })
    return [text, { base: present, ing: continuous, past }[tense]]
  })
}
const daily = words(
  '毎朝[まいあさ]=every morning / 毎日[まいにち]=every day / 毎晩[まいばん]=every evening',
)
const ability = words(
  '泳[およ]ぐ=swimming / 歌[うた]う=singing / 踊[おど]る=dancing / 絵[え]|を|描[か]く=drawing / ギター|を|弾[ひ]く=playing the guitar / 料理[りょうり]する=cooking',
)
const indoors = words(
  '家[いえ]=home / 学校[がっこう]=school / 図書館[としょかん]=the library / カフェ=the café',
)
const menu = words('カレー=curry / すし=sushi / ラーメン=ramen / うどん=udon')
const music = words('音楽[おんがく]=music / 歌[うた]=a song / ラジオ=the radio')
const schoolwork = words(
  '宿題[しゅくだい]=homework / 仕事[しごと]=work / 掃除[そうじ]=cleaning / 洗濯[せんたく]=laundry',
)
const task = words(
  '名前[なまえ]|を|書[か]か=write my name / 切符[きっぷ]|を|買[か]わ=buy a ticket / 薬[くすり]|を|飲[の]ま=take my medicine / 宿題[しゅくだい]|を|し=do my homework / 手[て]|を|洗[あら]わ=wash my hands',
)

export const generators: Record<string, Generator> = {
  'N はどこですか': frame('{0}|は|どこ|ですか', 'Where is {0}?', [
    ...places,
    ...words('宝箱[たからばこ]=the treasure chest / 出口[でぐち]=the exit'),
  ]),
  'N をください': frame('{0}|を|ください', '{0}, please', drinks),
  'N を Vます': frame('{0}|{1}', 'I {1} {0}', daily, simpleActions),
  'A は B です': frame('{0}|は|{1}|です', '{0} is {1}', people.slice(0, 4), jobs),
  'N を + counter + ください': frame(
    '{0}|を|{1}|ください',
    '{1} {0}, please',
    '切符[きっぷ]=tickets / 地図[ちず]=maps / はがき=postcards / 写真[しゃしん]=photos',
    '二枚[にまい]=two / 三枚[さんまい]=three / 四枚[よんまい]=four / 五枚[ごまい]=five',
  ),
  'は · topic': frame(
    '{0}|は|{1}|です',
    '{0} is {1}',
    days,
    '休[やす]み=a day off / 試験[しけん]|の|日[ひ]=the day of the exam / 練習[れんしゅう]|の|日[ひ]=practice day',
  ),
  'N です': frame('ここ|は|{0}|です', 'This is {0}', places),
  'N だ': frame('これ|は|{0}|だ', 'This is {0}', [
    ...objects,
    ...words(
      '剣[けん]=a sword / 武器[ぶき]=a weapon / 宝箱[たからばこ]=a treasure chest / 道具[どうぐ]=a tool',
    ),
  ]),
  'N ではありません': frame('{0}|は|{1}|ではありません', '{0} is not {1}', people, jobs),
  'N じゃない': frame(
    '{0}|は|私[わたし]|の|{1}|じゃない',
    '{0} isn’t my {1}',
    demonstratives.slice(0, 2),
    belongings,
  ),
  'N でした': frame('{0}|は|{1}|でした', 'It was {1} {0}', past, weather),
  'N ではありませんでした': frame(
    '{0}|は|{1}|ではありませんでした',
    'It was not {1} {0}',
    past,
    weather,
  ),
  'か · question': frame('あの|人[ひと]|は|{0}|です|か', 'Is that person {0}?', jobs),
  'も · also': frame('{0}|も|{1}|です', '{0} is also {1}', people, jobs),
  'N の N · possession': frame('これ|は|{0}|の|{1}|です', 'This is {0}’s {1}', people, belongings),
  'の · one or mine': frame('{0}|の|が|好[す]きです', 'I like the {0} one', colors),
  'が · subject': frame('{0}|が|来[き]ました', '{0} came', animals),
  'N と N · list': frame('{0}|と|{1}|を|買[か]います', 'I’ll buy {0} and {1}', foods, drinks),
  'N や N · examples': frame(
    '{0}|や|{1}|を|食[た]べます',
    'I eat things like {0} and {1}',
    foods,
    fruits,
  ),
  'N か N · alternatives': frame(
    '{0}|か|{1}|を|ください',
    '{0} or {1}, please',
    drinks.slice(0, 3),
    drinks.slice(3),
  ),
  'か〜か · two questions': frame(
    '{0}|ですか|{1}|ですか',
    'Is it {0} or {1}?',
    days.slice(0, 3),
    days.slice(3),
  ),
  'ね · agreement': frame('今日[きょう]|は|{0}|です|ね', 'It’s {0} today, isn’t it?', temperatures),
  'よ · new information': frame('次[つぎ]|は|{0}|です|よ', 'The next stop is {0}, you know', cities),
  'なあ · exclamation': frame(
    'きれいな|{0}|だ|なあ',
    'What a beautiful {0}!',
    '空[そら]=sky / 花[はな]=flower / 海[うみ]=sea / 景色[けしき]=view',
  ),
  'お・ご · polite prefixes': frame(
    '{0}|は|何[なん]|です|か',
    'What is your {0}?',
    'お|名前[なまえ]=name / お|仕事[しごと]=job / ご|趣味[しゅみ]=hobby',
  ),
  'これ・それ・あれ・どれ': frame(
    '{0}|の|{1}|は|どれ|ですか',
    'Which one is {0}’s {1}?',
    people,
    belongings,
  ),
  'この・その・あの・どの': frame(
    'この|{0}|は|面白[おもしろ]い|です',
    'This {0} is interesting',
    entertainment,
  ),
  'ここ・そこ・あそこ・どこ': frame('{0}|は|{1}|です', '{0} is {1}', places, directions),
  'こちら・そちら・あちら・どちら': frame('{0}|は|こちら|です', '{0} is this way', places),
  '何 · what': frame(
    '何[なに]|を|{0}|か',
    'What will you {0}?',
    '買[か]います=buy / 飲[の]みます=drink / 読[よ]みます=read / 見[み]ます=watch / 歌[うた]います=sing',
  ),
  '誰 · who': frame('誰[だれ]|と|{0}|に|行[い]きます|か', 'Who will you go to {0} with?', places),
  'いつ · when': frame('いつ|{0}|に|来[き]ました|か', 'When did you come to {0}?', cities),
  'どんな N': frame(
    'どんな|{0}|が|好[す]きです|か',
    'What kind of {0} do you like?',
    interests.slice(0, 4),
  ),
  'どうして · why': frame('どうして|{0}|のですか', 'Why didn’t you {0}?', form('negative', 'なかった')),
  'どうやって · how': frame('どうやって|{0}|まで|行[い]きます|か', 'How do I get to {0}?', places),
  'N はどうですか': frame('{0}|は|どう|ですか', 'How about {0}?', days),
  '何か・誰か・どこか': frame(
    '何[なに]か|{0}|か',
    'Would you like to {0} something?',
    '食[た]べます=eat / 飲[の]みます=drink / 読[よ]みます=read / 買[か]います=buy',
  ),
  '何も〜ない': frame(
    '何[なに]も|{0}',
    'I didn’t {0} anything',
    '食[た]べませんでした=eat / 飲[の]みませんでした=drink / 買[か]いませんでした=buy / 見[み]ませんでした=see',
  ),
  '誰も・どこにも〜ない': frame(
    '{0}|に|誰[だれ]も|いません',
    'There is nobody in {0}',
    '部屋[へや]=the room / 教室[きょうしつ]=the classroom / 庭[にわ]=the garden / 店[みせ]=the shop',
  ),
  'に · time': frame(
    '{0}|に|{1}',
    'I {1} at {0}',
    times,
    '起[お]きます=get up / 寝[ね]ます=go to bed / 出[で]かけます=go out / 帰[かえ]ります=go home',
  ),
  'に · destination': frame('{0}|は|{1}|に|行[い]きます', 'I’ll go to {1} on {0}', days, places),
  'へ · direction': frame('{0}|へ|行[い]きたい|です', 'I want to go to {0}', cities),
  'に · location': frame('{0}|は|{1}|に|あります', 'The {0} is {1}', belongings, directions),
  '場所 に N があります': frame(
    '{0}|に|{1}|が|あります',
    'There is {1} {0}',
    '机[つくえ]|の|上[うえ]=on the desk / かばん|の|中[なか]=in the bag / 箱[はこ]|の|中[なか]=in the box',
    objects,
  ),
  '場所 に N がいます': frame(
    '{0}|に|{1}|が|います',
    'There is {1} in {0}',
    '庭[にわ]=the garden / 公園[こうえん]=the park / 部屋[へや]=the room / 車[くるま]=the car',
    animals,
  ),
  'N の上・下・中・前・後ろ': frame(
    '{0}|は|机[つくえ]|の|{1}|に|あります',
    'The {0} is {1} the desk',
    belongings,
    '上[うえ]=on / 下[した]=under / 前[まえ]=in front of / 後[うし]ろ=behind',
  ),
  'に · recipient': frame('{0}|に|{1}|を|送[おく]ります', 'I’ll send {1} to {0}', friends, objects),
  'に · frequency': frame(
    '週[しゅう]|に|{0}|{1}',
    'I {1} {0} a week',
    '一回[いっかい]=once / 二回[にかい]=twice / 三回[さんかい]=three times / 四回[よんかい]=four times',
    form('polite', 'ます').slice(0, 5),
  ),
  'で · place of action': frame('{0}|で|{1}', 'I {1} at {0}', indoors, simpleActions.slice(0, 3)),
  'で · means': frame('{0}|で|{1}|に|行[い]きます', 'I go to {1} by {0}', transport, places),
  'と · companion': frame('{0}|と|{1}|に|行[い]きます', 'I’m going to {1} with {0}', friends, places),
  一緒に: frame('一緒[いっしょ]に|{0}', 'Let’s {0} together', form('polite', 'ましょう')),
  'から · starting point': frame('{0}|から|来[き]ました', 'I came from {0}', cities),
  'まで · endpoint': frame('{0}|まで|{1}', 'I {1} until {0}', times, form('polite', 'ます').slice(7)),
  'から〜まで': frame('{0}|から|{1}|まで|です', 'It’s from {0} to {1}', days.slice(0, 3), days.slice(3)),
  'までに · deadline': frame(
    '{0}|までに|{1}|ください',
    'Please {1} by {0}',
    times,
    '来[き]て=come / 帰[かえ]って=go home / 起[お]きて=get up / 着[つ]いて=arrive',
  ),
  'ごろ · approximate time': frame('{0}|ごろ|起[お]きます', 'I get up around {0}', times),
  'くらい・ぐらい · amount': frame(
    '{0}|ぐらい|待[ま]ちました',
    'I waited about {0}',
    '五分[ごふん]=five minutes / 十分[じゅっぷん]=ten minutes / 二十分[にじゅっぷん]=twenty minutes / 一時間[いちじかん]=an hour',
  ),
  '期間 · duration': frame(
    '毎日[まいにち]|{0}|{1}',
    'I {1} for {0} every day',
    '三十分[さんじゅっぷん]=thirty minutes / 一時間[いちじかん]=an hour / 二時間[にじかん]=two hours',
    form('polite', 'ます').slice(0, 5),
  ),
  '数量 · counters': frame(
    '{0}|を|{1}|買[か]いました',
    'I bought {1} {0}',
    fruits,
    '二[ふた]つ=two / 三[みっ]つ=three / 四[よっ]つ=four / 五[いつ]つ=five',
  ),
  'を · path': frame(
    '{0}|を|歩[ある]きます',
    'I walk through {0}',
    '公園[こうえん]=the park / 森[もり]=the forest / 町[まち]=the town / 駅[えき]=the station',
  ),
  'Vます · polite nonpast': frame('{0}|{1}', 'I {1} {0}', daily, form('polite', 'ます')),
  'Vません · polite negative': frame('{0}|は|{1}', 'I won’t {1} {0}', future, form('polite', 'ません')),
  'Vました · polite past': frame('{0}|{1}', 'I {1} {0}', past, form('polite', 'ました', 'past')),
  'Vませんでした · polite past negative': frame(
    '{0}|は|{1}',
    'I didn’t {1} {0}',
    past,
    form('polite', 'ませんでした'),
  ),
  '辞書形 · dictionary form': frame('{0}|は|{1}', 'I’ll {1} {0}', future, form('plain')),
  'Vない · plain negative': frame('{0}|は|{1}', 'I won’t {1} {0}', future, form('negative', 'ない')),
  'Vた · plain past': frame('もう|{0}', 'I already {0}', form('past', '', 'past')),
  'Vなかった · plain past negative': frame(
    '{0}|は|{1}',
    'I didn’t {1} {0}',
    past,
    form('negative', 'なかった'),
  ),
  'Vて V · sequence': frame(
    '{0}|{1}',
    'I {0} and {1}',
    '顔[かお]|を|洗[あら]って=wash my face / 服[ふく]|を|着[き]て=get dressed / 朝[あさ]ご飯[はん]|を|食[た]べて=eat breakfast',
    '学校[がっこう]|に|行[い]きます=go to school / 出[で]かけます=go out / 散歩[さんぽ]します=take a walk',
  ),
  Vてから: frame(
    '{0}|から|{1}',
    'I’ll {1} after {0}',
    form('te', '', 'ing').slice(0, 5),
    '休[やす]みます=rest / 帰[かえ]ります=go home / 食[た]べます=eat',
  ),
  'Vている · in progress': frame('今[いま]|{0}|います', 'I’m {0} now', form('te', '', 'ing')),
  'Vている · continuing state': frame(
    '{0}|は|{1}|に|住[す]んで|います',
    '{0} lives in {1}',
    friends,
    cities,
  ),
  Vてある: frame(
    '{0}|が|{1}|あります',
    'The {0} has been left {1}',
    '窓[まど]=window / ドア=door / 門[もん]=gate',
    '開[あ]けて=open / 閉[し]めて=closed',
  ),
  'Vたり Vたりする': frame(
    '{0}|{1}|します',
    'I do things like {0} and {1}',
    form('past', 'り').slice(0, 3),
    form('past', 'り').slice(3, 6),
  ),
  Vたことがある: frame('{0}|に|行[い]った|こと|が|あります', 'I have been to {0}', cities),
  Vる前に: frame(
    '{0}|前[まえ]に|{1}',
    'I {1} before {0}',
    form('plain', '', 'ing').slice(0, 5),
    '水[みず]|を|飲[の]みます=drink water / 少[すこ]し|休[やす]みます=rest a little',
  ),
  Vた後で: frame(
    '{0}|後[あと]で|{1}',
    'I {1} after {0}',
    form('past', '', 'ing').slice(0, 5),
    '水[みず]|を|飲[の]みます=drink water / 少[すこ]し|休[やす]みます=rest a little',
  ),
  Vながら: frame(
    '{0}|を|聞[き]き|ながら|{1}',
    'I {1} while listening to {0}',
    music,
    '歩[ある]きます=walk / 走[はし]ります=run / 勉強[べんきょう]します=study / 料理[りょうり]します=cook',
  ),
  'Vに行く · purpose': frame('{0}|を|食[た]べ|に|行[い]きます', 'I’m going out to eat {0}', menu),
  '〜とき': frame('暇[ひま]な|とき|に|{0}', 'I {0} when I have free time', simpleActions),
  'V方 · how to': frame(
    'この|{0}|の|使[つか]い方[かた]|を|教[おし]えて|ください',
    'Please tell me how to use this {0}',
    '鍵[かぎ]=key / 道具[どうぐ]=tool / 辞書[じしょ]=dictionary / 機械[きかい]=machine / 魔法[まほう]=spell',
  ),
  'Vていく・Vてくる': frame('{0}|を|買[か]って|きます', 'I’ll go buy {0} and come back', drinks),
  Vましょう: frame('少[すこ]し|{0}', 'Let’s {0} a little', form('polite', 'ましょう')),
  Vましょうか: frame(
    '{0}|を|持[も]ちましょう|か',
    'Shall I carry your {0}?',
    'かばん=bag / 荷物[にもつ]=luggage / 本[ほん]=books / 傘[かさ]=umbrella',
  ),
  Vませんか: frame(
    '一緒[いっしょ]に|{0}|を|しません|か',
    'Would you like to play {0} together?',
    sports,
  ),
  Vてください: frame('{0}|で|待[ま]って|ください', 'Please wait at {0}', places),
  Vないでください: frame(
    'ここ|で|{0}|ください',
    'Please don’t {0} here',
    form('negative', 'ないで').slice(0, 7),
  ),
  Vてもいい: frame('ここ|で|{0}|も|いいです|か', 'May I {0} here?', form('te')),
  Vてはいけない: frame('ここ|で|{0}|は|いけません', 'You must not {0} here', form('te').slice(0, 7)),
  'ちゃいけない・じゃいけない': frame(
    'ここ|で|{0}|いけない',
    'You can’t {0} here',
    '走[はし]っちゃ=run / 泳[およ]いじゃ=swim / 食[た]べちゃ=eat / 歌[うた]っちゃ=sing',
  ),
  Vなくてもいい: frame(
    '{0}|は|{1}|いいです',
    'You don’t have to {1} {0}',
    future,
    form('negative', 'なくても').slice(7),
  ),
  Vなければならない: frame('{0}|なければ|なりません', 'I have to {0}', task),
  Vなくてはいけない: frame('{0}|なくては|いけません', 'I have to {0}', task),
  Vなくてはならない: frame('{0}|なくては|なりません', 'I must {0}', task),
  Vないといけない: frame(
    '{0}|は|{1}|いけません',
    'I have to {1} {0}',
    future,
    form('negative', 'ないと').slice(7),
  ),
  Vなくちゃ: frame(
    'もう|{0}',
    'I’ve got to {0} now',
    '帰[かえ]らなくちゃ=go home / 寝[ね]なくちゃ=go to bed / 行[い]かなくちゃ=go / 起[お]きなくちゃ=get up',
  ),
  'Vないで · without': frame(
    '{0}|出[で]かけました',
    'I went out without {0}',
    '朝[あさ]ご飯[はん]|を|食[た]べないで=eating breakfast / 傘[かさ]|を|持[も]たないで=taking an umbrella / 鍵[かぎ]|を|持[も]たないで=taking my key / 時計[とけい]|を|見[み]ないで=checking the time',
  ),
  Vたほうがいい: frame('少[すこ]し|{0}|ほう|が|いいです', 'You should {0} a little', form('past')),
  'い-adjective + N': frame(
    '{0}|{1}|を|買[か]いました',
    'I bought a {0} {1}',
    colors,
    'かばん=bag / 時計[とけい]=watch / 自転車[じてんしゃ]=bicycle / シャツ=shirt',
  ),
  'い-adjective + です': frame(
    'この|{0}|は|{1}|です',
    'This {0} is {1}',
    entertainment,
    '面白[おもしろ]い=interesting / 新[あたら]しい=new / 古[ふる]い=old / 長[なが]い=long',
  ),
  '〜くない': frame('この|{0}|は|高[たか]くない|です', 'This {0} isn’t expensive', belongings),
  '〜かった': frame(
    '{0}|は|{1}|です',
    'The {0} was {1}',
    entertainment,
    '長[なが]かった=long / 短[みじか]かった=short / 面白[おもしろ]かった=interesting',
  ),
  '〜くなかった': frame('{0}|は|冷[つめ]たくなかった|です', 'The {0} wasn’t cold', drinks),
  'な-adjective + N': frame(
    '{0}|町[まち]|に|住[す]んで|います',
    'I live in a {0} town',
    '静[しず]かな=quiet / きれいな=beautiful / にぎやかな=lively / 便利[べんり]な=convenient',
  ),
  'な-adjective + じゃなかった': frame(
    '{0}|は|静[しず]か|じゃなかった|です',
    '{0} wasn’t quiet',
    places,
  ),
  '〜くて · joining adjectives': frame(
    'この|{0}|は|安[やす]くて|おいしい|です',
    'This {0} is cheap and delicious',
    menu,
  ),
  '〜で · joining descriptions': frame(
    'この|{0}|は|静[しず]か|で|きれい|です',
    'This {0} is quiet and clean',
    '町[まち]=town / ホテル=hotel / 部屋[へや]=room / 図書館[としょかん]=library',
  ),
  '〜く・〜に · adverbs': frame(
    '{0}|書[か]いて|ください',
    'Please write {0}',
    '大[おお]きく=in large letters / 小[ちい]さく=in small letters / きれいに=neatly / 静[しず]かに=quietly',
  ),
  '〜くなる': frame(
    '{0}|なりました',
    'It got {0}',
    '暑[あつ]く=hotter / 寒[さむ]く=colder / 暖[あたた]かく=warmer / 涼[すず]しく=cooler',
  ),
  '〜になる': frame('{0}|は|{1}|に|なりました', '{0} became {1}', people, jobs),
  'N にする · choose': frame('私[わたし]|は|{0}|に|します', 'I’ll have the {0}', menu),
  '〜すぎる': frame(
    'この|{0}|は|{1}|すぎます',
    'This {0} is too {1}',
    'かばん=bag / 箱[はこ]=box / 傘[かさ]=umbrella / 机[つくえ]=desk',
    '小[ちい]さ=small / 大[おお]き=big / 重[おも]=heavy / 高[たか]=expensive',
  ),
  'とても · very': frame(
    'この|{0}|は|とても|長[なが]い|です',
    'This {0} is very long',
    '道[みち]=road / 橋[はし]=bridge / 川[かわ]=river / 歌[うた]=song',
  ),
  '一番 · superlative': frame('{0}|が|一番[いちばん]|好[す]きです', 'I like {0} best', seasons),
  'A は B より': frame(
    '今日[きょう]|は|昨日[きのう]|より|{0}|です',
    'Today is {0} than yesterday',
    '暑[あつ]い=hotter / 寒[さむ]い=colder / 暖[あたた]かい=warmer / 涼[すず]しい=cooler',
  ),
  'A の方が B より': frame(
    '{0}|の方[ほう]|が|{1}|より|大[おお]きい|です',
    'The {0} is bigger than the {1}',
    '犬[いぬ]=dog / 馬[うま]=horse / 牛[うし]=cow',
    '猫[ねこ]=cat / 鳥[とり]=bird / 魚[さかな]=fish',
  ),
  'A より B の方が': frame(
    '{0}|より|{1}|の方[ほう]|が|好[す]きです',
    'I prefer {1} to {0}',
    seasons.slice(0, 2),
    seasons.slice(2),
  ),
  'A と B とどちらが': frame(
    '{0}|と|{1}|と|どちら|が|好[す]きですか',
    'Which do you prefer, {0} or {1}?',
    sports.slice(0, 2),
    sports.slice(2),
  ),
  'N の中で A が一番': frame(
    '飲[の]み物[もの]|の|中[なか]で|{0}|が|一番[いちばん]|好[す]きです',
    'Of all drinks I like {0} best',
    drinks,
  ),
  'N が好き': frame('私[わたし]|は|{0}|が|好[す]きです', 'I like {0}', [...interests, ...sports]),
  'N が嫌い': frame('{0}|は|{1}|が|嫌[きら]いです', '{0} dislikes {1}', people, foods),
  'N が上手': frame('{0}|は|{1}|が|上手[じょうず]です', '{0} is good at {1}', people, activities),
  'N が下手': frame('{0}|は|{1}|が|下手[へた]です', '{0} is bad at {1}', people, activities),
  Vのが好き: frame('私[わたし]|は|{0}|の|が|好[す]きです', 'I like {0}', ability),
  Vのが上手: frame('{0}|は|{1}|の|が|上手[じょうず]です', '{0} is good at {1}', people, ability),
  Vのが下手: frame('{0}|は|{1}|の|が|下手[へた]です', '{0} is bad at {1}', people, ability),
  Vことができる: frame(
    '{0}|を|{1}|こと|が|できます',
    'I can {1} {0}',
    '英語[えいご]=English / 日本語[にほんご]=Japanese / フランス語[ご]=French / 中国語[ちゅうごくご]=Chinese',
    '話[はな]す=speak / 読[よ]む=read / 書[か]く=write',
  ),
  'N がほしい': frame('新[あたら]しい|{0}|が|ほしい|です', 'I want a new {0}', belongings.slice(0, 6)),
  Vたい: frame('{0}|で|{1}|を|食[た]べたい|です', 'I want to eat {1} in {0}', cities, menu),
  Vつもり: frame('{0}|{1}|に|行[い]く|つもり|です', 'I plan to go to {1} {0}', future, cities),
  'V + N · describing a noun': frame(
    '{0}|買[か]った|{1}|です',
    'It’s the {1} I bought {0}',
    past,
    belongings,
  ),
  '〜という N · called': frame(
    '{0}|という|{1}|です',
    'It’s a {1} called {0}',
    'さくら=Sakura / みどり=Midori / ひかり=Hikari / はる=Haru',
    '歌[うた]=song / 映画[えいが]=movie / ゲーム=game',
  ),
  'まだ · still': frame('まだ|{0}|います', 'I’m still {0}', form('te', '', 'ing')),
  'まだ〜ていません': frame(
    'まだ|{0}|を|食[た]べて|いません',
    'I haven’t had {0} yet',
    '朝[あさ]ご飯[はん]=breakfast / 昼[ひる]ご飯[はん]=lunch / 晩[ばん]ご飯[はん]=dinner',
  ),
  'もう〜た · already': frame('もう|{0}|を|しました', 'I already did my {0}', schoolwork),
  'もう〜ない · no longer': frame('もう|{0}|は|食[た]べません', 'I don’t eat {0} anymore', foods),
  'もう + quantity': frame('{0}|を|もう|一杯[いっぱい]|ください', 'One more cup of {0}, please', drinks),
  'いつも · always': frame(
    '朝[あさ]|は|いつも|{0}|を|飲[の]みます',
    'I always drink {0} in the morning',
    drinks,
  ),
  'よく・時々 · frequency': frame(
    '{0}|{1}|に|行[い]きます',
    'I {0} go to {1}',
    'よく=often / 時々[ときどき]=sometimes',
    places,
  ),
  'あまり〜ない': frame('{0}|は|あまり|飲[の]みません', 'I don’t drink much {0}', drinks),
  '全然〜ない': frame(
    '{0}|は|全然[ぜんぜん]|分[わ]かりません',
    'I don’t understand {0} at all',
    '英語[えいご]=English / 日本語[にほんご]=Japanese / フランス語[ご]=French / 中国語[ちゅうごくご]=Chinese',
  ),
  'だけ · only': frame('{0}|だけ|飲[の]みます', 'I only drink {0}', drinks),
  'しか〜ない': frame(
    '{0}|しか|ありません',
    'I only have {0}',
    '十円[じゅうえん]=ten yen / 百円[ひゃくえん]=a hundred yen / 五百円[ごひゃくえん]=five hundred yen / 千円[せんえん]=a thousand yen',
  ),
  'から · reason': frame(
    '{0}|から|{1}',
    'I’ll {1} because it’s {0}',
    '暑[あつ]い=hot / 暖[あたた]かい=warm',
    '窓[まど]|を|開[あ]けます=open the window / 冷[つめ]たい|水[みず]|を|飲[の]みます=drink cold water / アイスクリーム|を|食[た]べます=eat ice cream',
  ),
  'ので · reason': frame(
    '{0}|ので|{1}|で|行[い]きます',
    'I’ll go by {1} because {0}',
    '雨[あめ]な=it’s raining / 遠[とお]い=it’s far / 寒[さむ]い=it’s cold',
    transport.slice(0, 4),
  ),
  'が · contrast': frame(
    'この|{0}|は|高[たか]い|です|が|便利[べんり]です',
    'This {0} is expensive but useful',
    '道具[どうぐ]=tool / 辞書[じしょ]=dictionary / 電話[でんわ]=phone / かばん=bag',
  ),
  'けど · but': frame(
    'この|{0}|は|難[むずか]しい|けど|面白[おもしろ]い|です',
    'This {0} is difficult but interesting',
    entertainment,
  ),
  'けれども · although': frame(
    '{0}|は|近[ちか]い|けれども|歩[ある]きません',
    'Although {0} is close, I won’t walk',
    places,
  ),
  'でも · but': frame('でも|{0}|に|行[い]きたい|です', 'But I want to go to {0}', places),
  'しかし · however': frame(
    'しかし|{0}|が|ありません',
    'However, I have no {0}',
    '時間[じかん]=time / お金[かね]=money / 切符[きっぷ]=ticket / 地図[ちず]=map',
  ),
  'それから · then': frame('それから|{0}|に|行[い]きました', 'After that I went to {0}', places),
  'そして · and': frame('そして|{0}|が|来[き]ました', 'And then {0} came', seasons),
  '〜でしょう · probability': frame(
    '{0}|は|{1}|でしょう',
    'It will probably be {1} {0}',
    future,
    weather,
  ),
  '〜だろう · probably': frame(
    'もうすぐ|{0}|だろう',
    'It will probably {0} soon',
    '雨[あめ]|が|降[ふ]る=rain / 雪[ゆき]|が|降[ふ]る=snow / 暖[あたた]かく|なる=get warmer / 暗[くら]く|なる=get dark',
  ),
  '〜のです · explanation': frame('{0}|は|休[やす]み|な|のです', 'The thing is, {0} is a day off', days),
  '〜んです · explanation': frame(
    '{0}|が|痛[いた]い|んです',
    'It’s just that my {0} hurts',
    '頭[あたま]=head / 手[て]=hand / 足[あし]=foot / お腹[なか]=stomach / 歯[は]=tooth',
  ),
}
