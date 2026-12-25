import type { Exercise } from '../pack'

// Context practice for existing N5 cards. Every answer is credited to the
// word or construction identified here, including when a passage has two parts.
export const exercises: Record<string, Exercise[]> = {
  公園で遊びます: [
    {
      type: 'cloze',
      title: 'A place to study',
      questions: [
        {
          prompt: '図書館___日本語を勉強します。',
          answer: 'で',
          distractors: ['を', 'に', 'と'],
          hint: 'Which particle marks where an action takes place?',
          explanation:
            '図書館で tells us where the studying happens. The sentence means “I study Japanese at the library.”',
        },
      ],
    },
  ],
  七時に起きます: [
    {
      type: 'cloze',
      title: 'The first train',
      questions: [
        {
          prompt: '朝、六時___電車に乗ります。',
          answer: 'に',
          distractors: ['を', 'で', 'が'],
          hint: 'The train ride starts at a specific time.',
          explanation: '六時に means “at six.” The second に marks the train you get on.',
        },
      ],
    },
  ],
  食べてから出かけます: [
    {
      type: 'cloze',
      title: 'Before the game',
      text: 'I’ll do my homework first and then play a game.',
      questions: [
        {
          prompt: '宿題を___、ゲームをします。',
          answer: 'してから',
          distractors: ['する前に', 'しないで', 'しながら'],
          hint: 'Finish the first action before starting the second.',
          explanation: 'してから puts homework first. する前に would put the game first.',
        },
      ],
    },
  ],
  借りる: [
    {
      type: 'usage',
      title: 'A book from the library',
      questions: [
        {
          prompt: 'Which sentence says you borrowed a book from the library?',
          answer: '図書館で本を借りました。',
          distractors: [
            '図書館で本を読みました。',
            '図書館に本を返しました。',
            '図書館で本を貸しました。',
          ],
          hint: 'The book comes to you for a while.',
          explanation: '借りる means to borrow. 貸す means to lend, and 返す means to return something.',
        },
      ],
    },
  ],
  聞く: [
    {
      type: 'usage',
      title: 'Asking the way',
      text: '駅で道を聞きました。',
      questions: [
        {
          prompt: 'What does 聞きました mean here?',
          answer: 'Asked',
          distractors: ['Listened to music', 'Walked', 'Showed'],
          hint: 'Think about why a traveler might need help.',
          explanation:
            '道を聞く means to ask for directions. In 音楽を聞く, the same verb means to listen.',
        },
      ],
    },
  ],
  入口: [
    {
      type: 'usage',
      title: 'Signs at the station',
      questions: [
        {
          prompt: 'Which sign shows where to go in?',
          answer: '入口',
          distractors: ['出口', '駅前', 'お手洗い'],
          explanation:
            '入口 is the entrance. 出口 is the exit, and 駅前 is the area in front of the station.',
        },
      ],
    },
  ],
  鍵: [
    {
      type: 'reading',
      title: 'The key to the chest',
      text: '部屋に赤い箱と青い箱があります。赤い箱の中に小さい鍵があります。その鍵で青い箱を開けてください。地図は青い箱の中です。',
      readings: [
        'へや',
        'あか',
        'はこ',
        'あお',
        'はこ',
        'あか',
        'はこ',
        'なか',
        'ちい',
        'かぎ',
        'かぎ',
        'あお',
        'はこ',
        'あ',
        'ちず',
        'あお',
        'はこ',
        'なか',
      ],
      translation:
        'There are red and blue boxes in the room. A small key is inside the red one. Use the key to open the blue one. The map is inside the blue box.',
      questions: [
        {
          prompt: '鍵はどこにありますか。',
          answer: '赤い箱の中',
          distractors: ['青い箱の中', '部屋の外', '地図の下'],
          hint: 'Look for the sentence ending in 鍵があります。',
          explanation: '赤い箱の中 means “inside the red box.” That is where the key starts.',
        },
        {
          prompt: 'What can you get by using the key?',
          answer: 'A map',
          distractors: ['A second key', 'A red box', 'A book'],
          explanation: '鍵で means “with the key.” You open the blue box to find the map.',
        },
      ],
    },
  ],
  友達: [
    {
      type: 'reading',
      title: 'Messages after class',
      turns: [
        {
          speaker: 'Mika',
          text: '今日、学校の後で、いっしょに映画を見ませんか。',
          translation: 'Would you like to watch a movie together after school today?',
        },
        {
          speaker: 'Ren',
          text: '今日はちょっと。明日はどうですか。',
          translation: 'Today is a little difficult. How about tomorrow?',
        },
        {
          speaker: 'Mika',
          text: 'いいですね。じゃあ、明日の午後三時に駅の前で会いましょう。',
          translation:
            'Sounds good. Let’s meet in front of the station tomorrow at three in the afternoon.',
        },
      ],
      questions: [
        {
          prompt: 'When will the friends meet?',
          answer: 'Tomorrow at 3 p.m.',
          distractors: ['Today at 3 p.m.', 'Tomorrow at 3 a.m.', 'Today after school'],
          hint: '今日はちょっと is a gentle way to decline.',
          explanation: 'Ren suggests tomorrow. Mika agrees and gives the time as 午後三時, or 3 p.m.',
        },
        {
          prompt: '二人はどこで会いますか。',
          answer: '駅の前',
          distractors: ['学校の前', '駅の中', '映画館の中'],
          explanation: 'The last message says 駅の前で, “in front of the station.”',
        },
      ],
    },
  ],
  切符: [
    {
      type: 'listening',
      title: 'At the ticket window',
      turns: [
        {
          speaker: 'Traveler',
          text: 'すみません。京都までの切符を二枚ください。',
          translation: 'Excuse me. Two tickets to Kyoto, please.',
        },
        { speaker: 'Clerk', text: '大人二人ですか。', translation: 'Two adults?' },
        {
          speaker: 'Traveler',
          text: 'いいえ、大人一人と子ども一人です。',
          translation: 'No, one adult and one child.',
        },
        { speaker: 'Clerk', text: 'はい。千五百円です。', translation: 'All right. That’s 1,500 yen.' },
      ],
      questions: [
        {
          prompt: 'Who are the tickets for?',
          answer: 'One adult and one child',
          distractors: ['Two adults', 'Two children', 'One adult'],
          hint: 'Listen for いいえ before the correction.',
          explanation: 'The traveler corrects the clerk with 大人一人と子ども一人.',
        },
        {
          prompt: 'いくらですか。',
          answer: '1,500円',
          distractors: ['500円', '1,050円', '5,000円'],
          explanation: '千 is one thousand and 五百 is five hundred. Together they make 1,500 yen.',
        },
      ],
    },
  ],
  歌: [
    {
      type: 'listening',
      title: 'Music at school',
      turns: [
        {
          speaker: 'Aya',
          text: '土曜日に学校で歌を歌います。聞きに来ませんか。',
          translation: 'I’m singing at school on Saturday. Would you like to come and listen?',
        },
        {
          speaker: 'Haru',
          text: 'いいですね。何時からですか。',
          translation: 'Sounds good. What time does it start?',
        },
        { speaker: 'Aya', text: '二時からです。', translation: 'It starts at two.' },
      ],
      questions: [
        {
          prompt: 'What is the first speaker inviting a friend to do?',
          answer: 'Come and listen',
          distractors: ['Sing together', 'Go to a movie', 'Buy a ticket'],
          hint: 'The invitation ends with 来ませんか。',
          explanation:
            '聞きに来ませんか invites someone to come and listen. The first speaker will sing.',
        },
        {
          prompt: 'Type the starting time in Japanese. Give just the hour, including 時.',
          input: 'japanese',
          answer: '二時',
          alternatives: ['にじ', '2時'],
          hint: 'Listen to Aya’s last line, just before から.',
          explanation: '二時からです means “It starts at two.” The reading of 二時 is にじ.',
        },
      ],
    },
  ],
  バス: [
    {
      type: 'lookup',
      title: 'The afternoon bus',
      text: '駅前からのバス',
      table: {
        columns: ['行き先', '出発', '到着'],
        rows: [
          ['空港', '13:00', '13:40'],
          ['公園', '13:10', '13:25'],
          ['空港', '13:30', '14:10'],
          ['空港', '14:00', '14:40'],
        ],
      },
      questions: [
        {
          prompt: 'It is 1:05 p.m. Which bus goes to the airport next?',
          answer: '13:30',
          distractors: ['13:00', '13:10', '14:00'],
          hint: 'Look for 空港 in the destination column, then check 出発.',
          explanation: 'The 13:00 airport bus has left. The 13:10 bus goes to the park.',
        },
        {
          prompt: 'When does the last airport bus on this list arrive?',
          answer: '14:40',
          distractors: ['14:00', '14:10', '13:40'],
          explanation: 'The final row gives a 14:00 departure and a 14:40 arrival under 到着.',
        },
      ],
    },
  ],
  休み: [
    {
      type: 'lookup',
      title: 'A day in town',
      text: '今日は火曜日です。',
      table: {
        columns: ['店', '時間', '休み'],
        rows: [
          ['パン屋', '7:00–15:00', '月曜日'],
          ['本屋', '9:00–18:00', '火曜日'],
          ['花屋', '10:00–18:00', '水曜日'],
        ],
      },
      questions: [
        {
          prompt: 'Which shop is open at 4 p.m. today?',
          answer: '花屋',
          distractors: ['パン屋', '本屋', 'どこも開いていません'],
          hint: 'Check the day off as well as closing time.',
          explanation:
            'Today is Tuesday. The bookstore is closed on Tuesdays and the bakery closes at three. The flower shop is open until six.',
        },
      ],
    },
  ],
}
