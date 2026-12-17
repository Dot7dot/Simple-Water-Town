// The gardeners: one character lives in the little white house of each garden.
// sheet = 4x4 paper cut-out animation frames (tools/cut_characters.py); frame 0 is the resting pose.
// Tap a character and it says one of its lines in a comic speech bubble.

export const CHARACTERS = [
  {
    id: 'lax', realm: 'town', sheet: 'assets/characters/lax.png', frameW: 193, frameH: 320,
    name: { zh: '雷克斯', en: 'Lax' },
    intro: {
      zh: '沉穩的學生，研究火山和熔岩，常在火山口一住好幾天。討厭濕濕的感覺，所以總是帶著雨傘；最愛麵包，經營自己的麵包評論帳號。',
      en: 'A calm student who studies volcanoes and lava and sometimes camps at a crater for days. He hates feeling damp, so the umbrella never leaves his side. He loves bread and runs his own bread review account.',
    },
    lines: [
      { zh: '你好。', en: 'Hello.' },
      { zh: '今天天氣不錯。', en: 'Nice weather today.' },
      { zh: '你一喝水就下雨。我撐傘。', en: 'Every time you drink, it rains. I’ll open my umbrella.' },
      { zh: '這個麵包，外皮四顆星，內裡三顆半。', en: 'This bread: crust four stars, crumb three and a half.' },
      { zh: '我不喜歡濕濕的感覺。', en: 'I don’t like feeling damp.' },
      { zh: '熔岩大約一千度。比烤箱熱一點。', en: 'Lava is about a thousand degrees. A bit hotter than an oven.' },
      { zh: '明天要交報告。火山的。', en: 'Report due tomorrow. On volcanoes.' },
      { zh: '上次在火山口住了三天，麵包都烤乾了。', en: 'I stayed at the crater for three days. The bread toasted itself.' },
      { zh: '植物要喝水。你也是。', en: 'Plants need water. So do you.' },
      { zh: '嗯。', en: 'Mm.' },
      { zh: '我的麵包筆記寫到第四本了。', en: 'I’m on my fourth bread notebook.' },
      { zh: '法國麵包是最誠實的麵包。', en: 'A baguette is the most honest bread.' },
      { zh: '雨傘不是拿來耍帥的。……好吧，有一點。', en: 'The umbrella isn’t for looking cool. …Okay, a little.' },
      { zh: '慢慢喝，別嗆到。', en: 'Drink slowly. Don’t choke.' },
      { zh: '火山睡著的時候很安靜。像這裡。', en: 'A sleeping volcano is quiet. Like here.' },
    ],
  },
  {
    id: 'rust', realm: 'forest', sheet: 'assets/characters/rust.png', frameW: 202, frameH: 320,
    name: { zh: '鏽', en: 'Rust' },
    intro: {
      zh: '神秘的老先生，愛抽菸，會自己調配新的菸草組合。據說懂一點武功，也有人說他當過特務——他矢口否認，這反而更可疑了。',
      en: 'A mysterious old man who loves to smoke and mixes his own tobacco blends. Rumour says he knows martial arts, and that he was once a secret agent. He denies it, which only makes it more suspicious.',
    },
    lines: [
      { zh: '喲，年輕人。', en: 'Well now, youngster.' },
      { zh: '天氣好得很。', en: 'Fine weather, this.' },
      { zh: '新配方：薄荷、肉桂，還有一點……不告訴你。', en: 'New blend: mint, cinnamon and a pinch of… that’s a secret.' },
      { zh: '特務？我？哈，你電影看太多了。', en: 'An agent? Me? Ha. You watch too many films.' },
      { zh: '這根柺杖？走山路用的。別的用途？沒有。', en: 'This staff? For mountain trails. Any other use? None.' },
      { zh: '煙要慢慢吐，水要慢慢喝。', en: 'Blow smoke slowly. Drink water slowly.' },
      { zh: '我年輕的時候……算了，不提也罷。', en: 'When I was young… never mind. Best left unsaid.' },
      { zh: '剛剛那招？只是伸懶腰而已。', en: 'That move just now? Only a stretch.' },
      { zh: '雨林的濕氣對菸葉不好，對植物倒是很好。', en: 'Jungle damp is bad for tobacco, but good for plants.' },
      { zh: '嗯哼。', en: 'Hmph.' },
      { zh: '別問我去過哪裡。問就是去散步。', en: 'Don’t ask where I’ve been. I went for a walk.' },
      { zh: '背包裡？地圖、菸草，和你不需要知道的東西。', en: 'In my pack? Maps, tobacco and things you don’t need to know.' },
      { zh: '有人在跟蹤我嗎？……沒事，是隻蜥蜴。', en: 'Is someone following me? …Never mind. A lizard.' },
      { zh: '喝口水吧，老頭子也是會擔心的。', en: 'Have some water. Even an old man worries.' },
      { zh: '你看到一縷煙，我看到一個故事。', en: 'You see a puff of smoke. I see a story.' },
    ],
  },
  {
    id: 'ginger', realm: 'sea', sheet: 'assets/characters/ginger.png', frameW: 198, frameH: 320,
    name: { zh: '薑薑G', en: 'Ginger G' },
    intro: {
      zh: '帥氣又溫柔的行動派，做事果斷，最愛薑和各種薑製品。Ginger G 是她的創作者名字，真名不太想說。喜歡製作骨製品：骨小刀、骨眼鏡、飾品都難不倒她。',
      en: 'Cool, gentle and always ready to act, she decides fast and loves ginger in every form. Ginger G is her maker name; she would rather not share her real one. She crafts things from bone: knives, glasses and jewellery.',
    },
    lines: [
      { zh: '嗨！來得正好。', en: 'Hey! Perfect timing.' },
      { zh: '天氣真好，出發吧。', en: 'Great weather. Let’s go.' },
      { zh: '想到就做，這是我的原則。', en: 'Think it, do it. That’s my rule.' },
      { zh: '薑汁汽水、薑餅、薑糖……薑永遠不嫌多。', en: 'Ginger ale, gingerbread, candied ginger… never too much ginger.' },
      { zh: '真名？叫我 Ginger G 就好。', en: 'My real name? Just call me Ginger G.' },
      { zh: '這副眼鏡是我用骨頭做的。好看吧？', en: 'I made these glasses from bone. Nice, right?' },
      { zh: '海底撿到的魚骨，可以做成很漂亮的耳環。', en: 'Fish bones from the seabed make lovely earrings.' },
      { zh: '小刀別怕，我只拿來雕東西。', en: 'Don’t mind the knife. It’s only for carving.' },
      { zh: '喝水了嗎？還沒的話，現在就喝。', en: 'Had your water? If not, now’s the time.' },
      { zh: '交給我。', en: 'Leave it to me.' },
      { zh: '冷的時候來杯薑茶，整個人都暖起來。', en: 'A cup of ginger tea on a cold day warms you right up.' },
      { zh: '別猶豫，猶豫就會錯過潮水。', en: 'Don’t hesitate, or you’ll miss the tide.' },
      { zh: '這根骨頭的弧度……可以做成一把梳子。', en: 'The curve of this bone… it would make a nice comb.' },
      { zh: '累了就休息，花園我幫你顧。', en: 'Tired? Rest. I’ll look after the garden.' },
      { zh: '你今天也很努力，我看到了。', en: 'You worked hard today too. I noticed.' },
    ],
  },
];
export const CHARACTER_MAP = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));
export const characterOf = (realm) => CHARACTERS.find((c) => c.realm === realm);
