import { words, type Card } from './cards'

type NumberRow = [
  jp: string,
  value: string,
  note: string,
  usage: string,
  compound: string,
  total: string,
]

function digit([jp, value, note, usage, compound, total]: NumberRow): Card {
  const numeral = value === 'Ten thousand' ? '一万[いちまん]' : '~'
  return [
    jp,
    value,
    note,
    usage,
    '答[こた]えは' + numeral + 'です。|The answer is ' + value.toLowerCase() + '.',
    'ここに' + numeral + 'と書[か]いてください。|Please write ' + value.toLowerCase() + ' here.',
    value === 'Zero'
      ? '今日[きょう]の朝[あさ]は零度[れいど]でした。|It was zero degrees this morning.'
      : compound + '円[えん]の切符[きっぷ]を買[か]いました。|I bought a ticket for ' + total + ' yen.',
    value === 'Zero' ? '朝' : '切符',
  ]
}

const numbers: NumberRow[] = [
  [
    '零[れい]',
    'Zero',
    '零 is often read れい in careful speech. ゼロ is common too.',
    '零時[れいじ]に寝[ね]ました。|I went to bed at midnight.',
    '零[れい]',
    '0',
  ],
  [
    '一[いち]',
    'One',
    'One horizontal line. Before some counters the final ち becomes a short pause, as in 一分 (いっぷん).',
    '~から十[じゅう]まで数[かぞ]えます。|I count from one to ten.',
    '一万二千[いちまんにせん]',
    '12,000',
  ],
  [
    '二[に]',
    'Two',
    'Compare the two lines of 二 with the katakana ニ. The lower line is longer.',
    '二番[にばん]のバスに乗[の]ります。|I’ll take bus number two.',
    '二百[にひゃく]',
    '200',
  ],
  [
    '三[さん]',
    'Three',
    'Give ん a whole beat. Listen for び in 三百 (さんびゃく).',
    '三時[さんじ]に会[あ]いましょう。|Let’s meet at three.',
    '三百[さんびゃく]',
    '300',
  ],
  [
    '四[し]',
    'Four',
    'Use し when counting in sequence or in 四月 (しがつ). よん is very common on its own.',
    '四月[しがつ]に学校[がっこう]が始[はじ]まります。|School starts in April.',
    '四百[よんひゃく]',
    '400',
  ],
  [
    '五[ご]',
    'Five',
    'The same ご begins 五十 (ごじゅう) and 五百 (ごひゃく).',
    '猫[ねこ]が五匹[ごひき]います。|There are five cats.',
    '五百[ごひゃく]',
    '500',
  ],
  [
    '六[ろく]',
    'Six',
    '六 becomes ろっ in 六百 (ろっぴゃく), six hundred.',
    '六人[ろくにん]で行[い]きます。|Six of us are going together.',
    '六百[ろっぴゃく]',
    '600',
  ],
  [
    '七[しち]',
    'Seven',
    '七時 is しちじ. なな is common in prices and when reading individual digits.',
    '七時[しちじ]の電車[でんしゃ]です。|It’s the seven o’clock train.',
    '七百[ななひゃく]',
    '700',
  ],
  [
    '八[はち]',
    'Eight',
    'Think of two strokes opening out. Listen for the pause in 八百 (はっぴゃく).',
    '弟[おとうと]は八歳[はっさい]です。|My little brother is eight years old.',
    '八百[はっぴゃく]',
    '800',
  ],
  [
    '九[きゅう]',
    'Nine',
    'Hold the vowel in きゅう. 九時 and 九月 use the shorter く.',
    '九番[きゅうばん]の人[ひと]は誰[だれ]ですか。|Who’s number nine?',
    '九百[きゅうひゃく]',
    '900',
  ],
  [
    '十[じゅう]',
    'Ten',
    'Put units after 十 for teens, as in 十五 (じゅうご), and before it for tens.',
    'この歌[うた]を一日[いちにち]に十回[じゅっかい]聞[き]きます。|I listen to this song ten times a day.',
    '百五十[ひゃくごじゅう]',
    '150',
  ],
  [
    '百[ひゃく]',
    'One hundred',
    'Say 百 for 100. 三百, 六百 and 八百 have sound changes.',
    'このペンは百円[ひゃくえん]です。|This pen costs a hundred yen.',
    '百八十[ひゃくはちじゅう]',
    '180',
  ],
  [
    '千[せん]',
    'One thousand',
    'Say 千 for 1,000. 三千 is さんぜん and 八千 is はっせん.',
    '千円[せんえん]あります。|I have a thousand yen.',
    '三千[さんぜん]',
    '3,000',
  ],
  [
    '万[まん]',
    'Ten thousand',
    'Japanese groups large numbers in units of ten thousand. For 10,000 say 一万 (いちまん).',
    'この町[まち]には一万人[いちまんにん]います。|Ten thousand people live in this town.',
    '一万[いちまん]',
    '10,000',
  ],
]

const things = [
  ['一[ひと]つ', 'one'],
  ['二[ふた]つ', 'two'],
  ['三[みっ]つ', 'three'],
  ['四[よっ]つ', 'four'],
  ['五[いつ]つ', 'five'],
  ['六[むっ]つ', 'six'],
  ['七[なな]つ', 'seven'],
  ['八[やっ]つ', 'eight'],
  ['九[ここの]つ', 'nine'],
  ['十[とお]', 'ten'],
]

const dates = [
  [
    '一日[ついたち]',
    '1st',
    '来月[らいげつ]の~は何曜日[なんようび]ですか。|What day of the week is the first of next month?',
    'The first of a month is ついたち. A full day is いちにち.',
  ],
  ['二日[ふつか]', '2nd', '~間[かん]、学校[がっこう]を休[やす]みました。|I took two days off school.'],
  ['三日[みっか]', '3rd', 'あと~です。|There are three days left.'],
  ['四日[よっか]', '4th', '~間[かん]、京都[きょうと]にいました。|I spent four days in Kyoto.'],
  ['五日[いつか]', '5th', '~前[まえ]に来[き]ました。|I arrived five days ago.'],
  ['六日[むいか]', '6th', '~間[かん]、雨[あめ]が降[ふ]りました。|It rained for six days.'],
  ['七日[なのか]', '7th', '~間[かん]の旅行[りょこう]です。|It’s a seven-day trip.'],
  ['八日[ようか]', '8th', '試験[しけん]まであと~です。|There are eight days until the exam.'],
  [
    '九日[ここのか]',
    '9th',
    '~間[かん]、毎朝[まいあさ]泳[およ]ぎました。|I swam every morning for nine days.',
  ],
  ['十日[とおか]', '10th', 'この本[ほん]を~で読[よ]みました。|I read this book in ten days.'],
  ['十四日[じゅうよっか]', '14th', '~間[かん]は二週間[にしゅうかん]です。|Fourteen days is two weeks.'],
  ['二十日[はつか]', '20th', '夏休[なつやす]みは~間[かん]です。|Summer vacation is twenty days long.'],
  [
    '二十四日[にじゅうよっか]',
    '24th',
    '日本[にほん]に~間[かん]いました。|I spent twenty-four days in Japan.',
  ],
]
const months = [
  ['一月[いちがつ]', 'January', '~に雪[ゆき]がたくさん降[ふ]りました。|It snowed a lot in January.'],
  ['二月[にがつ]', 'February', '今年[ことし]の~は寒[さむ]かったです。|This February was cold.'],
  [
    '三月[さんがつ]',
    'March',
    '姉[あね]は~に大学[だいがく]を出[で]ます。|My older sister graduates from university in March.',
  ],
  ['四月[しがつ]', 'April', '~から高校生[こうこうせい]です。|I start high school in April.'],
  ['五月[ごがつ]', 'May', '~に山[やま]に登[のぼ]りました。|I climbed a mountain in May.'],
  ['六月[ろくがつ]', 'June', '~は雨[あめ]が多[おお]いです。|It rains a lot in June.'],
  ['七月[しちがつ]', 'July', '夏休[なつやす]みは~からです。|Summer vacation starts in July.'],
  ['八月[はちがつ]', 'August', '~に海[うみ]で泳[およ]ぎます。|I’ll swim in the sea in August.'],
  ['九月[くがつ]', 'September', '~もまだ暑[あつ]いです。|It’s still hot in September.'],
  ['十月[じゅうがつ]', 'October', '~に友達[ともだち]が来[き]ます。|A friend is visiting in October.'],
  [
    '十一月[じゅういちがつ]',
    'November',
    '~の京都[きょうと]はきれいです。|Kyoto is beautiful in November.',
  ],
  [
    '十二月[じゅうにがつ]',
    'December',
    '~に家族[かぞく]に会[あ]います。|I’ll see my family in December.',
  ],
]
const weekdays = [
  ['月曜日[げつようび]', 'Monday', 'moon'],
  ['火曜日[かようび]', 'Tuesday', 'fire'],
  ['水曜日[すいようび]', 'Wednesday', 'water'],
  ['木曜日[もくようび]', 'Thursday', 'tree'],
  ['金曜日[きんようび]', 'Friday', 'gold'],
  ['土曜日[どようび]', 'Saturday', 'earth'],
  ['日曜日[にちようび]', 'Sunday', 'sun'],
]
export const counting = [
  ...words('Numbers', numbers.map(digit)),
  ...words(
    'Counting things',
    things.map(([jp, value], i) => {
      const apples = i ? 'apples' : 'apple'
      return [
        jp,
        value[0].toUpperCase() + value.slice(1) + ' (things)',
        i === 9
          ? 'The general count for ten is とお, with no final つ.'
          : 'Use this general counter for ' +
            value +
            ' ' +
            (i ? 'things' : 'thing') +
            '. Place it after the object and its particle.',
        'りんごを~ください。|I’d like ' + value + ' ' + apples + ', please.',
        'あと~です。|There ' + (i ? 'are ' : 'is ') + value + ' left.',
        '箱[はこ]が~あります。|There ' + (i ? 'are ' : 'is ') + value + ' ' + (i ? 'boxes.' : 'box.'),
        '店[みせ]でパンを~買[か]いました。|I bought ' +
          value +
          ' ' +
          (i ? 'rolls' : 'roll') +
          ' at the shop.',
        '店',
      ]
    }),
  ),
  ...words(
    'Days of the month',
    dates.map(([jp, value, usage, note]) => [
      jp,
      'The ' + value + ' of the month',
      note ??
        'This irregular day reading also counts a duration of ' +
          parseInt(value) +
          ' days. The last か stands for 日.',
      '今日[きょう]は~です。|Today is the ' + value + '.',
      '~に会[あ]いましょう。|Let’s meet on the ' + value + '.',
      usage,
      '来月[らいげつ]の~に日本[にほん]に行[い]きます。|I’m going to Japan on the ' +
        value +
        ' of next month.',
      '来月',
    ]),
  ),
  ...words(
    'Months',
    months.map(([jp, value, usage], i) => [
      jp,
      value,
      'Use the number ' +
        (i + 1) +
        ' with 月 (がつ) to name this month. ' +
        (i === 3
          ? 'Read 四 as し here.'
          : i === 6
            ? 'Read 七 as しち here.'
            : i === 8
              ? 'Read 九 as く here.'
              : 'For the length of a month use か月 (かげつ).'),
      usage,
      '誕生日[たんじょうび]は~です。|My birthday is in ' + value + '.',
      '~に帰[かえ]ります。|I’ll go home in ' + value + '.',
      '来年[らいねん]の~に旅行[りょこう]します。|I’ll travel in ' + value + ' next year.',
      '来年',
    ]),
  ),
  ...words(
    'Days of the week',
    weekdays.map(([jp, value, element]) => [
      jp,
      value,
      'The first kanji means “' + element + '.” The ending 曜日 (ようび) names a day of the week.',
      '今日[きょう]は~です。|Today is ' + value + '.',
      '~に会[あ]いましょう。|Let’s meet on ' + value + '.',
      '店[みせ]は~が休[やす]みです。|The shop is closed on ' + value + 's.',
      '来週[らいしゅう]の~に駅[えき]で待[ま]っています。|I’ll be waiting at the station next ' +
        value +
        '.',
      '来週',
    ]),
  ),
  ...words('Counting people', [
    [
      '一人[ひとり]',
      'One person or alone',
      'An irregular count. Add で for “on my own.”',
      '~で行[い]きます。|I’ll go alone.',
      'あと~です。|One more person.',
      '子供[こども]が~います。|There’s one child.',
      '初[はじ]めて~で電車[でんしゃ]に乗[の]りました。|I rode the train by myself for the first time.',
      '電車',
    ],
    [
      '二人[ふたり]',
      'Two people',
      'After ひとり and ふたり, most counts of people end in にん.',
      '~で歌[うた]います。|The two of us will sing.',
      '大人[おとな]は~です。|There are two adults.',
      '友達[ともだち]が~来[き]ました。|Two friends came.',
      '駅[えき]で学生[がくせい]を~見[み]ました。|I saw two students at the station.',
      '学生',
    ],
    [
      '三人[さんにん]',
      'Three people',
      'Count people with 人 (にん) from three onward. Four people is よにん.',
      '~で行[い]きます。|Three of us will go.',
      '家族[かぞく]は~です。|There are three people in my family.',
      '~とも学生[がくせい]です。|All three are students.',
      '友達[ともだち]が~遊[あそ]びに来[き]ました。|Three friends came over to hang out.',
      '友達',
    ],
    [
      '何人[なんにん]',
      'How many people',
      'Read 人 as にん to ask for a count. With じん, 何人 asks about nationality.',
      '全部[ぜんぶ]で~ですか。|How many people in all?',
      '~来[き]ますか。|How many people are coming?',
      '子供[こども]は~ですか。|How many children?',
      '教室[きょうしつ]に学生[がくせい]が~いますか。|How many students are in the classroom?',
      '学生',
    ],
    [
      '二十歳[はたち]',
      'Twenty years old',
      'Age twenty has its own reading. There is no need to add さい after はたち.',
      '私[わたし]は~です。|I’m twenty years old.',
      'もう~ですか。|Are you twenty already?',
      '姉[あね]は~です。|My older sister is twenty.',
      '来月[らいげつ]、弟[おとうと]は~になります。|My younger brother turns twenty next month.',
      '来月',
    ],
    [
      '何歳[なんさい]',
      'How old',
      '歳 counts years of age. おいくつ is a more polite way to ask.',
      '今[いま]、~ですか。|How old are you now?',
      '犬[いぬ]は~ですか。|How old is the dog?',
      '弟[おとうと]は~ですか。|How old is your little brother?',
      '来年[らいねん]、お子[こ]さんは~になりますか。|How old will your child be next year?',
      '来年',
    ],
  ]),
  ...words('Money and measures', [
    [
      'ゼロ',
      'Zero (loanword)',
      'Used for zero in scores and phone numbers. 零 (れい) is another reading of zero.',
      '答[こた]えは~です。|The answer is zero.',
      '~から始[はじ]めます。|I’ll start from zero.',
      '今日[きょう]は~度[ど]です。|It’s zero degrees today.',
      '電話番号[でんわばんごう]は~から始[はじ]まります。|The phone number starts with zero.',
      '電話',
    ],
    [
      '円[えん]',
      'Yen',
      'Put 円 directly after an amount of money. In Japanese its first sound is え.',
      '百[ひゃく]~です。|It’s one hundred yen.',
      '五十[ごじゅう]~あります。|I have fifty yen.',
      '千[せん]~ください。|A thousand yen, please.',
      '駅[えき]まで二百[にひゃく]~かかります。|It costs two hundred yen to get to the station.',
      '駅',
    ],
    [
      'キロ',
      'Kilo (kilogram or kilometer)',
      'Use context to distinguish weight from distance. The full forms are キログラム and キロメートル.',
      '駅[えき]まで一[いち]~です。|It’s a kilometer to the station.',
      '二[に]~ください。|Two kilos, please.',
      '毎日[まいにち]三[さん]~走[はし]ります。|I run three kilometers every day.',
      'この荷物[にもつ]は五[ご]~あります。|This luggage weighs five kilos.',
      '荷物',
    ],
    [
      'グラム',
      'Gram',
      'Use グラム for the weight of food or other small amounts.',
      '百[ひゃく]~ください。|One hundred grams, please.',
      '何[なん]~ですか。|How many grams?',
      '五十[ごじゅう]~入[い]れます。|I’ll add fifty grams.',
      '牛肉[ぎゅうにく]を二百[にひゃく]~買[か]いました。|I bought two hundred grams of beef.',
      '牛肉',
    ],
    [
      'メートル',
      'Meter',
      'The long mark stretches the first vowel. Use this unit for distance or height.',
      'あと百[ひゃく]~です。|Another hundred meters to go.',
      '二[に]~あります。|It measures two meters.',
      '何[なん]~ですか。|How many meters?',
      'あの橋[はし]は長[なが]さが五十[ごじゅう]~です。|That bridge is fifty meters long.',
      '橋',
    ],
    [
      '半分[はんぶん]',
      'Half of something',
      'Use 半分 to divide an amount into two equal parts. Use 半 after an hour for half past.',
      '~ください。|Half, please.',
      'パンを~食[た]べました。|I ate half the bread.',
      'まだ~あります。|There’s still half left.',
      'このりんごを~に切[き]ってください。|Please cut this apple in half.',
      '切る',
    ],
    [
      'いくら',
      'How much money',
      'いくら asks a price. いくつ asks a count.',
      'それは~ですか。|How much is that?',
      '全部[ぜんぶ]で~ですか。|How much altogether?',
      '一[ひと]つ~ですか。|How much for one?',
      'ここから駅[えき]まで~かかりますか。|How much does it cost from here to the station?',
      '駅',
    ],
    [
      'いくつ',
      'How many things',
      'Ask for a number of items with いくつ. For someone’s age, おいくつ is polite.',
      '~ありますか。|How many are there?',
      'りんごは~ですか。|How many apples?',
      '~買[か]いますか。|How many will you buy?',
      '箱[はこ]の中[なか]に卵[たまご]が~ありますか。|How many eggs are in the box?',
      '卵',
    ],
    [
      '数[かず]',
      'Number or quantity',
      'The ず in かず is voiced. Use の to say what is being counted.',
      '~が多[おお]いです。|There are a lot.',
      '人[ひと]の~です。|It’s the number of people.',
      '~を書[か]きます。|I write the number.',
      '教室[きょうしつ]のいすの~を数[かぞ]えましょう。|Let’s count the chairs in the classroom.',
      '教室',
    ],
    [
      '一番[いちばん]',
      'Number one or most',
      '一番 before an adjective picks out the highest degree. Often written いちばん.',
      '春[はる]が~好[す]きです。|I like spring best.',
      '~は誰[だれ]ですか。|Who’s number one?',
      '~大[おお]きいです。|It’s the largest.',
      'この店[みせ]で~安[やす]いのはどれですか。|Which one is the cheapest in this shop?',
      '店',
    ],
    [
      '番号[ばんごう]',
      'Identifying number',
      '番号 labels something with a number. The last vowel in ごう is long.',
      '~は何番[なんばん]ですか。|What’s the number?',
      '~を書[か]きます。|I’ll write the number.',
      'この~です。|It’s this number.',
      '電話[でんわ]の~を教[おし]えてください。|Please tell me your phone number.',
      '電話',
    ],
    [
      '一枚[いちまい]',
      'One flat item',
      '枚 counts flat things such as tickets, paper, shirts and photos.',
      '切符[きっぷ]を~ください。|One ticket, please.',
      '紙[かみ]が~あります。|There is one sheet of paper.',
      'あと~です。|One more sheet.',
      '駅[えき]の前[まえ]で写真[しゃしん]を~撮[と]りました。|I took one photo in front of the station.',
      '写真',
    ],
    [
      '一本[いっぽん]',
      'One long object',
      'Use 本 to count long objects. It changes sound in いっぽん, にほん and さんぼん.',
      'ペンが~あります。|There’s one pen.',
      '水[みず]を~ください。|A bottle of water, please.',
      'あと~です。|One more bottle.',
      'かばんの中[なか]に鉛筆[えんぴつ]が~あります。|There is a pencil in my bag.',
      '鉛筆',
    ],
    [
      '一冊[いっさつ]',
      'One bound volume',
      '冊 counts books, notebooks and magazines. Pause on the small っ in いっさつ.',
      '本[ほん]を~読[よ]みました。|I read one book.',
      'ノートを~ください。|One notebook, please.',
      'もう~あります。|There’s another volume.',
      '図書館[としょかん]で雑誌[ざっし]を~借[か]りました。|I borrowed a magazine at the library.',
      '図書館',
    ],
    [
      '一杯[いっぱい]',
      'One cupful',
      '杯 counts cups and glasses of a drink. いっぱい can also mean full.',
      'お茶[ちゃ]を~ください。|A cup of tea, please.',
      'もう~どうですか。|How about another glass?',
      '~だけです。|Just one cup.',
      '朝[あさ]ご飯[はん]の前[まえ]に水[みず]を~飲[の]みます。|I drink a glass of water before breakfast.',
      '水',
    ],
    [
      '一匹[いっぴき]',
      'One small animal',
      '匹 counts many animals. Compare 一匹 (いっぴき), 二匹 (にひき) and 三匹 (さんびき).',
      '猫[ねこ]が~います。|There is one cat.',
      '犬[いぬ]が~来[き]ました。|One dog came.',
      'もう~います。|There’s one more animal.',
      '川[かわ]で魚[さかな]を~見[み]ました。|I saw one fish in the river.',
      '川',
    ],
    [
      '一台[いちだい]',
      'One vehicle or machine',
      'Use 台 for machines, including cars and computers.',
      '車[くるま]が~あります。|There is one car.',
      'テレビを~買[か]います。|I’ll buy a TV.',
      'タクシーを~お願[ねが]いします。|One taxi, please.',
      '門[もん]の前[まえ]に自転車[じてんしゃ]が~あります。|There is one bicycle in front of the gate.',
      '自転車',
    ],
    [
      '一回[いっかい]',
      'One time',
      '回 counts occurrences. Add もう to ask for a repeat.',
      'もう~！|One more time!',
      'まだ~です。|Only once so far.',
      '~だけ行[い]きました。|I went just once.',
      '週[しゅう]に~、友達[ともだち]と泳[およ]ぎます。|I swim with a friend once a week.',
      '友達',
    ],
    [
      '一階[いっかい]',
      'First floor',
      '階 counts building floors. In Japan the floor at street level is normally 一階.',
      'ここは~です。|This is the ground floor.',
      '~に行[い]きます。|I’m going to the first floor.',
      '店[みせ]は~です。|The shop is on the first floor.',
      'ホテルの~に喫茶店[きっさてん]があります。|There’s a cafe on the ground floor of the hotel.',
      'ホテル',
    ],
  ]),
]
