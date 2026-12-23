// The starter pack uses unique headwords and pattern labels as shorthand for prerequisites.
type Sample = [example: string, translation: string, readings: string[], requires?: string[]]
export const samples: Record<string, Sample[]> = {
  山: [
    ['高い山です。', 'It’s a tall mountain.', ['たか', 'やま']],
    ['山に登ります。', 'I climb a mountain.', ['やま', 'のぼ']],
    [
      '駅から山が見えます。',
      'You can see the mountains from the station.',
      ['えき', 'やま', 'み'],
      ['駅'],
    ],
  ],
  人: [
    ['人が多いです。', 'There are a lot of people.', ['ひと', 'おお']],
    ['二人です。', 'There are two of us.', ['ふたり']],
    [
      'あの人は私の友達です。',
      'That person is my friend.',
      ['ひと', 'わたし', 'ともだち'],
      ['私', '友達', 'A は B です'],
    ],
  ],
  木: [
    ['木を植えます。', 'I plant a tree.', ['き', 'う']],
    ['木の下で休みます。', 'I rest under a tree.', ['き', 'した', 'やす']],
    ['あの山には木がありません。', 'There are no trees on that mountain.', ['やま', 'き'], ['山']],
  ],
  林: [
    ['小さな林です。', 'It’s a small grove.', ['ちい', 'はやし']],
    ['林を抜けます。', 'I pass through the grove.', ['はやし', 'ぬ']],
    [
      '林の中に宝箱があります。',
      'There’s a treasure chest in the grove.',
      ['はやし', 'なか', 'たからばこ'],
      ['宝箱'],
    ],
  ],
  森: [
    ['森に入ります。', 'I enter the forest.', ['もり', 'はい']],
    ['暗い森です。', 'It’s a dark forest.', ['くら', 'もり']],
    [
      '森の入口はどこですか。',
      'Where is the entrance to the forest?',
      ['もり', 'いりぐち'],
      ['入口', 'N はどこですか'],
    ],
  ],
  駅: [
    ['駅で会いましょう。', 'Let’s meet at the station.', ['えき', 'あ']],
    ['次の駅で降ります。', 'I’ll get off at the next station.', ['つぎ', 'えき', 'お']],
    [
      '駅の出口はどこですか。',
      'Where is the station exit?',
      ['えき', 'でぐち'],
      ['出口', 'N はどこですか'],
    ],
  ],
  電車: [
    ['電車が来ました。', 'The train is here.', ['でんしゃ', 'き']],
    ['電車に乗ります。', 'I get on the train.', ['でんしゃ', 'の']],
    [
      '電車の中で音楽を聞きます。',
      'I listen to music on the train.',
      ['でんしゃ', 'なか', 'おんがく', 'き'],
      ['音楽', '聞く', 'N を Vます'],
    ],
  ],
  どこ: [
    ['どこに行きますか。', 'Where are you going?', ['い']],
    ['どこから来ましたか。', 'Where are you from?', ['き']],
    [
      'ホテルの鍵はどこですか。',
      'Where is the hotel key?',
      ['かぎ'],
      ['ホテル', '鍵', 'N はどこですか'],
    ],
  ],
  出口: [
    ['出口はこちらです。', 'The exit is this way.', ['でぐち']],
    ['出口で待ちます。', 'I’ll wait at the exit.', ['でぐち', 'ま']],
    [
      '駅の出口で友達に会います。',
      'I’ll meet a friend at the station exit.',
      ['えき', 'でぐち', 'ともだち', 'あ'],
      ['駅', '友達'],
    ],
  ],
  宝箱: [
    ['宝箱を見つけた！', 'I found a treasure chest!', ['たからばこ', 'み']],
    ['宝箱は空です。', 'The treasure chest is empty.', ['たからばこ', 'から']],
    [
      'この鍵で宝箱を開けます。',
      'I’ll open the treasure chest with this key.',
      ['かぎ', 'たからばこ', 'あ'],
      ['鍵', 'N を Vます'],
    ],
  ],
  鍵: [
    ['鍵をなくしました。', 'I lost my key.', ['かぎ']],
    ['鍵をかけます。', 'I lock the door.', ['かぎ']],
    [
      '宝箱の鍵はどこですか。',
      'Where is the key to the treasure chest?',
      ['たからばこ', 'かぎ'],
      ['宝箱', 'N はどこですか'],
    ],
  ],
  水: [
    ['冷たい水です。', 'It’s cold water.', ['つめ', 'みず']],
    ['水をください。', 'Water, please.', ['みず']],
    ['お茶と水をください。', 'Tea and water, please.', ['ちゃ', 'みず'], ['お茶', 'N をください']],
  ],
  お茶: [
    ['お茶を入れます。', 'I’ll make tea.', ['ちゃ', 'い']],
    ['熱いお茶です。', 'It’s hot tea.', ['あつ', 'ちゃ']],
    [
      '友達とお茶を飲みます。',
      'I have tea with a friend.',
      ['ともだち', 'ちゃ', 'の'],
      ['友達', '飲む', 'N を Vます'],
    ],
  ],
  ご飯: [
    ['ご飯ができました。', 'The meal is ready.', ['はん']],
    ['ご飯を炊きます。', 'I cook rice.', ['はん', 'た']],
    [
      'ホテルで朝ご飯を食べます。',
      'I eat breakfast at the hotel.',
      ['あさ', 'はん', 'た'],
      ['ホテル', '食べる', 'N を Vます'],
    ],
  ],
  食べる: [
    ['もう食べました。', 'I’ve already eaten.', ['た']],
    ['何を食べる？', 'What are you going to eat?', ['なに', 'た']],
    [
      '友達とご飯を食べます。',
      'I have a meal with a friend.',
      ['ともだち', 'はん', 'た'],
      ['友達', 'ご飯', 'N を Vます'],
    ],
  ],
  飲む: [
    ['何を飲む？', 'What will you have to drink?', ['なに', 'の']],
    ['コーヒーは飲みません。', 'I don’t drink coffee.', ['の']],
    [
      '夜はお茶を飲みます。',
      'I drink tea in the evening.',
      ['よる', 'ちゃ', 'の'],
      ['夜', 'お茶', 'N を Vます'],
    ],
  ],
  女: [
    ['女の子がいます。', 'There’s a girl here.', ['おんな', 'こ']],
    ['女性専用です。', 'It’s for women only.', ['じょせいせんよう']],
    [
      'あの女の人は学生ですか。',
      'Is that woman a student?',
      ['おんな', 'ひと', 'がくせい'],
      ['人', '学生', 'A は B です'],
    ],
  ],
  友達: [
    ['友達が来ます。', 'A friend is coming over.', ['ともだち', 'き']],
    ['友達に電話します。', 'I’ll call a friend.', ['ともだち', 'でんわ']],
    [
      '駅で友達を待ちます。',
      'I’ll wait for a friend at the station.',
      ['えき', 'ともだち', 'ま'],
      ['駅', 'N を Vます'],
    ],
  ],
  私: [
    ['私もです。', 'Me too.', ['わたし']],
    ['これは私のです。', 'This is mine.', ['わたし']],
    [
      '私の友達は学生です。',
      'My friend is a student.',
      ['わたし', 'ともだち', 'がくせい'],
      ['友達', '学生', 'A は B です'],
    ],
  ],
  学生: [
    ['学生がいます。', 'There’s a student here.', ['がくせい']],
    ['学生証を見せます。', 'I show my student ID.', ['がくせいしょう', 'み']],
    [
      '私も友達も学生です。',
      'My friend and I are both students.',
      ['わたし', 'ともだち', 'がくせい'],
      ['私', '友達'],
    ],
  ],
  音: [
    ['雨の音がします。', 'I can hear the rain.', ['あめ', 'おと']],
    ['音を小さくします。', 'I turn the volume down.', ['おと', 'ちい']],
    [
      '遠くから電車の音が聞こえます。',
      'I can hear a train in the distance.',
      ['とお', 'でんしゃ', 'おと', 'き'],
      ['電車'],
    ],
  ],
  音楽: [
    ['音楽が流れています。', 'Music is playing.', ['おんがく', 'なが']],
    ['どんな音楽が好きですか。', 'What kind of music do you like?', ['おんがく', 'す']],
    [
      '夜、友達と音楽を聞きます。',
      'At night I listen to music with a friend.',
      ['よる', 'ともだち', 'おんがく', 'き'],
      ['夜', '友達', '聞く'],
    ],
  ],
  曲: [
    ['次の曲です。', 'Here’s the next track.', ['つぎ', 'きょく']],
    ['曲を作ります。', 'I compose music.', ['きょく', 'つく']],
    [
      'この曲をもう一度聞きます。',
      'I’ll listen to this track again.',
      ['きょく', 'いちどき'],
      ['聞く', 'N を Vます'],
    ],
  ],
  聞く: [
    ['先生に聞きます。', 'I’ll ask the teacher.', ['せんせい', 'き']],
    ['ラジオを聞く。', 'Listen to the radio.', ['き']],
    [
      '駅で道を聞きました。',
      'I asked for directions at the station.',
      ['えき', 'みち', 'き'],
      ['駅', 'N を Vます'],
    ],
  ],
  リズム: [
    ['リズムに乗ります。', 'I get into the rhythm.', ['の']],
    ['リズムが変わります。', 'The rhythm changes.', ['か']],
    [
      'この曲のリズムに合わせて踊ります。',
      'I dance to the beat of this track.',
      ['きょく', 'あ', 'おど'],
      ['曲'],
    ],
  ],
  歌: [
    ['歌を歌います。', 'I sing a song.', ['うた', 'うた']],
    ['この歌を知っていますか。', 'Do you know this song?', ['うた', 'し']],
    [
      '電車で好きな歌を聞きます。',
      'I listen to my favorite songs on the train.',
      ['でんしゃ', 'す', 'うた', 'き'],
      ['電車', '聞く', 'N を Vます'],
    ],
  ],
  戦う: [
    ['ボスと戦う。', 'Fight the boss.', ['たたか']],
    ['一人で戦います。', 'I’ll fight alone.', ['ひとり', 'たたか']],
    [
      '仲間と一緒に魔法で戦う。',
      'Fight alongside your companions using magic.',
      ['なかま', 'いっしょ', 'まほう', 'たたか'],
      ['仲間', '魔法'],
    ],
  ],
  逃げる: [
    ['敵から逃げる。', 'Run away from the enemy.', ['てき', 'に']],
    ['逃げられない！', 'I can’t escape!', ['に']],
    [
      '仲間と森へ逃げます。',
      'I’ll flee into the forest with my companions.',
      ['なかま', 'もり', 'に'],
      ['仲間', '森'],
    ],
  ],
  守る: [
    ['約束を守ります。', 'I’ll keep my promise.', ['やくそく', 'まも']],
    ['城を守れ！', 'Defend the castle!', ['しろ', 'まも']],
    [
      'この町を守るために戦う。',
      'Fight to protect this town.',
      ['まち', 'まも', 'たたか'],
      ['町', '戦う'],
    ],
  ],
  魔法: [
    ['魔法を覚えた！', 'I learned a spell!', ['まほう', 'おぼ']],
    ['魔法が効かない。', 'Magic has no effect.', ['まほう', 'き']],
    [
      '回復魔法で仲間を助ける。',
      'Help a companion with healing magic.',
      ['かいふくまほう', 'なかま', 'たす'],
      ['回復', '仲間'],
    ],
  ],
  回復: [
    ['完全に回復しました。', 'I’ve fully recovered.', ['かんぜん', 'かいふく']],
    ['回復薬を使う。', 'Use a healing potion.', ['かいふくやく', 'つか']],
    [
      '魔法で仲間の体力を回復する。',
      'Restore a companion’s health with magic.',
      ['まほう', 'なかま', 'たいりょく', 'かいふく'],
      ['魔法', '仲間'],
    ],
  ],
  武器: [
    ['武器を買う。', 'Buy a weapon.', ['ぶき', 'か']],
    ['新しい武器です。', 'It’s a new weapon.', ['あたら', 'ぶき']],
    [
      '宝箱の武器を装備する。',
      'Equip the weapon from the treasure chest.',
      ['たからばこ', 'ぶき', 'そうび'],
      ['宝箱', '装備'],
    ],
  ],
  装備: [
    ['装備を外す。', 'Remove equipment.', ['そうび', 'はず']],
    ['剣を装備する。', 'Equip a sword.', ['けん', 'そうび']],
    [
      '戦う前に仲間の装備を確認する。',
      'Check your party’s equipment before fighting.',
      ['たたか', 'まえ', 'なかま', 'そうび', 'かくにん'],
      ['戦う', '仲間'],
    ],
  ],
  道具: [
    ['道具を売る。', 'Sell items.', ['どうぐ', 'う']],
    ['道具を整理する。', 'Sort your items.', ['どうぐ', 'せいり']],
    [
      '町の道具屋はどこですか。',
      'Where is the item shop in town?',
      ['まち', 'どうぐや'],
      ['町', 'N はどこですか'],
    ],
  ],
  仲間: [
    ['仲間になった！', 'They joined the party!', ['なかま']],
    ['仲間を探す。', 'Look for companions.', ['なかま', 'さが']],
    [
      '森の中で仲間の声が聞こえた。',
      'I heard my companion’s voice in the forest.',
      ['もり', 'なか', 'なかま', 'こえ', 'き'],
      ['森', '声'],
    ],
  ],
  町: [
    ['静かな町です。', 'It’s a quiet town.', ['しず', 'まち']],
    ['町を出ます。', 'I’m leaving town.', ['まち', 'で']],
    [
      '山の上から町が見えます。',
      'You can see the town from the top of the mountain.',
      ['やま', 'うえ', 'まち', 'み'],
      ['山'],
    ],
  ],
  切符: [
    ['切符を見せます。', 'I show my ticket.', ['きっぷ', 'み']],
    ['切符はいくらですか。', 'How much is a ticket?', ['きっぷ']],
    [
      '次の駅までの切符を一枚ください。',
      'One ticket to the next station, please.',
      ['つぎ', 'えき', 'きっぷ', 'いちまい'],
      ['駅', 'N を + counter + ください'],
    ],
  ],
  入口: [
    ['入口が二つあります。', 'There are two entrances.', ['いりぐち', 'ふた']],
    ['入口で会いましょう。', 'Let’s meet at the entrance.', ['いりぐち', 'あ']],
    [
      'ホテルの入口は右です。',
      'The hotel entrance is on the right.',
      ['いりぐち', 'みぎ'],
      ['ホテル', '右'],
    ],
  ],
  右: [
    ['右を見てください。', 'Please look to the right.', ['みぎ', 'み']],
    ['右の道です。', 'It’s the road on the right.', ['みぎ', 'みち']],
    [
      '駅を出て右に曲がります。',
      'Leave the station and turn right.',
      ['えき', 'で', 'みぎ', 'ま'],
      ['駅'],
    ],
  ],
  左: [
    ['左にあります。', 'It’s on the left.', ['ひだり']],
    ['左手を上げます。', 'I raise my left hand.', ['ひだりて', 'あ']],
    [
      '左が入口で、右が出口です。',
      'The entrance is on the left and the exit is on the right.',
      ['ひだり', 'いりぐち', 'みぎ', 'でぐち'],
      ['入口', '右', '出口'],
    ],
  ],
  ホテル: [
    ['ホテルに泊まります。', 'I’m staying at a hotel.', ['と']],
    ['ホテルまでお願いします。', 'To the hotel, please.', ['ねが']],
    [
      '駅からホテルまで歩きました。',
      'I walked from the station to the hotel.',
      ['えき', 'ある'],
      ['駅'],
    ],
  ],
  夢: [
    ['いい夢を！', 'Sweet dreams!', ['ゆめ']],
    ['夢がかなった。', 'My dream came true.', ['ゆめ']],
    [
      '夢の中で友達の声を聞いた。',
      'I heard a friend’s voice in a dream.',
      ['ゆめ', 'なか', 'ともだち', 'こえ', 'き'],
      ['友達', '声', '聞く'],
    ],
  ],
  空: [
    ['空を見上げます。', 'I look up at the sky.', ['そら', 'みあ']],
    ['鳥が空を飛んでいます。', 'A bird is flying across the sky.', ['とり', 'そら', 'と']],
    [
      '夜空に小さな光が見えます。',
      'I can see a tiny light in the night sky.',
      ['よぞら', 'ちい', 'ひかり', 'み'],
      ['夜', '光'],
    ],
  ],
  夜: [
    ['もう夜です。', 'It’s already nighttime.', ['よる']],
    ['夜に会いましょう。', 'Let’s meet in the evening.', ['よる', 'あ']],
    [
      '夜になると町に明かりがつきます。',
      'The lights in town come on at nightfall.',
      ['よる', 'まち', 'あ'],
      ['町'],
    ],
  ],
  光: [
    ['月の光です。', 'It’s moonlight.', ['つき', 'ひかり']],
    ['光が消えた。', 'The light went out.', ['ひかり', 'き']],
    [
      '木の間から光が差し込みます。',
      'Light streams in through the trees.',
      ['き', 'あいだ', 'ひかり', 'さ', 'こ'],
      ['木'],
    ],
  ],
  声: [
    ['大きな声で話します。', 'I speak in a loud voice.', ['おお', 'こえ', 'はな']],
    ['だれの声ですか。', 'Whose voice is that?', ['こえ']],
    [
      '電話で友達の声を聞きました。',
      'I heard my friend’s voice on the phone.',
      ['でんわ', 'ともだち', 'こえ', 'き'],
      ['友達', '聞く', 'N を Vます'],
    ],
  ],
  心: [
    ['心が落ち着きます。', 'I feel at ease.', ['こころ', 'お', 'つ']],
    ['心からありがとう。', 'Thank you from the bottom of my heart.', ['こころ']],
    [
      'この歌を聞くと心が温かくなります。',
      'This song warms my heart when I hear it.',
      ['うた', 'き', 'こころ', 'あたた'],
      ['歌', '聞く'],
    ],
  ],
}
