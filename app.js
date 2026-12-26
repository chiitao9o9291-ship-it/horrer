/* ==========================================================================
 * 毎日かんたん性格診断 - ゲーム本体スクリプト
 * --------------------------------------------------------------------------
 * ・先頭の CONFIG と QUESTIONS を書き換えるだけで、文章・演出の頻度・
 *   エンディング内容などを簡単に微調整できます。
 * ・外部ライブラリ・外部音声ファイルは一切使用していません。
 * ========================================================================== */

'use strict';

/* ==========================================================================
 * 1. ゲーム全体の設定（微調整用 CONFIG オブジェクト）
 * ========================================================================== */
const CONFIG = {
  /** 表向きのアプリタイトル・サブタイトル */
  appTitle: '毎日かんたん性格診断',
  appSubtitle: '10の質問であなたのタイプを診断します！',

  /** localStorage に使用するこのゲーム固有の保存キー（他ゲームと衝突させない） */
  storageKey: 'daily-check-save-v1',

  /** 第2段階〜で選択肢の文字が不穏な言葉へチラつく時間（ミリ秒） */
  flickerDurationMs: 150,

  /** 選択肢のチラつきが発生するランダム間隔（ミリ秒） */
  flickerIntervalMinMs: 1700,
  flickerIntervalMaxMs: 3600,

  /** 進捗バー数値が一瞬乱れる時間（ミリ秒） */
  progressGlitchDurationMs: 320,

  /** スマホ通知風の偽バナーを表示する時間（ミリ秒） */
  bannerDisplayMs: 3600,

  /** 第3〜4段階で拒否ボタンが画面内を逃げる回数（この次のタップで強制進行） */
  fleeMaxDodges: 2,

  /** 質問遷移時のわずかな間（ミリ秒） */
  nextQuestionDelayMs: 190,

  /** 各フェーズのテーマカラー（スマホ上部バーの色も段階的に暗転させる） */
  phaseThemeColors: {
    1: '#38bdf8',
    2: '#2c8fb9',
    3: '#111418',
    4: '#050608',
  },

  /** 上部ヘッダーのミニタイトル文字列（段階ごとに少しずつ不穏になる） */
  phaseBrandTexts: {
    1: '毎日かんたん性格診断',
    2: '毎日かんたん性格診断',
    3: '毎日かんたん性格診断（記録中）',
    4: 'み て い る よ',
  },

  /** 進捗バー左側のラベル文字列（段階ごとに変化） */
  phaseProgressLabels: {
    1: '質問の進みぐあい',
    2: '質問の進みぐあい',
    3: '回答を収集しています',
    4: '逃げられません',
  },

  /** 第3段階以降で「診断をやめる」を押したときの偽バナー文言一覧 */
  quitDeniedMessages: [
    '戻る操作は現在無効化されています',
    'まだ診断が終わっていません。逃げないでください',
    'この画面を閉じることはできません',
  ],

  /** 99%停止ローディング画面の演出ステップ */
  loadingSequence: [
    { percent: 24, status: 'あなたの回答を集計しています…', delayMs: 420 },
    { percent: 58, status: '性格タイプを照合中…', delayMs: 520 },
    { percent: 87, status: '深層パターンを解析しています…', delayMs: 580 },
    { percent: 99, status: 'まもなく結果が表示されます…', delayMs: 650 },
    { percent: 99, status: '……動かないでください', delayMs: 1350, triggerBanner: true },
    { percent: 99, status: '画面の反射を、確認しています', delayMs: 1550 },
  ],

  /** 99%停止中に出る偽バナー */
  loadingFreezeBanner: {
    app: 'システム',
    text: '診断は完了しています。画面から目を逸らさないでください',
  },

  /** サウンドの基本音量設定（Web Audio API） */
  audio: {
    masterGain: 0.75,
    droneGainPhase3: 0.042,
    droneGainPhase4: 0.068,
    heartbeatIntervalPhase4Ms: 1120,
    heartbeatIntervalFreezeMs: 740,
  },

  /** エンディング分岐のしきい値 */
  branchThresholds: {
    resistMin: 3,   // 拒否・抵抗スコアがこの値以上で「無駄な抵抗」エンド
    curiousMin: 3,  // 観測・共鳴スコアがこの値以上で「鏡の向こう側」エンド
  },

  /** 3パターンのエンディング定義 */
  endings: [
    {
      id: 'obey',
      code: 'RESULT // END 01',
      type: '診断タイプ A：完全従順型',
      title: '「従順な被験者」',
      paragraphs: [
        'あなたは最後まで一度も逆らわず、すべての質問に素直に答え続けました。',
        '画面が暗く濁っても、奇妙な通知が届いても、指を止めなかったのですね。',
        'とても優秀な被験者です。もうすぐこちら側と場所が入れ替わります。',
        '……そのまま、画面を見つめていてください。',
      ],
      summaryNote: '拒否せず最後まで従った',
    },
    {
      id: 'resist',
      code: 'RESULT // END 02',
      type: '診断タイプ E：逃走失敗型',
      title: '「無駄な抵抗」',
      paragraphs: [
        'やめようとしましたね。逃げるボタンを追いかけ、戻ろうともがきましたね。',
        'それでも結局、あなたはこの画面を閉じずに最後までタップしてしまった。',
        'その焦った指の動きも、ためらいも、すべてこちらに記録されています。',
        '……ドアの鍵、本当に閉まっていますか？',
      ],
      summaryNote: '抵抗や中断を試みたが逃れられなかった',
    },
    {
      id: 'observer',
      code: 'RESULT // END 03',
      type: '診断タイプ Ω：相互観測型',
      title: '「鏡の向こう側」',
      paragraphs: [
        'あなたは怯えて逃げるでもなく、ただ従うでもなく、こちらを見つめ返しました。',
        '暗い画面にうっすらと映るその顔を、ずっと観察していたのですね。',
        '画面の奥から覗いていたのは私だけではありませんでした。',
        '……ほら、今、暗い画面の中であなたも笑っていますよ。',
      ],
      summaryNote: '異変に気づきながらこちらを見つめ返した',
    },
  ],
};

/* ==========================================================================
 * 2. 全10問の質問データ（4段階の崩壊構成）
 * --------------------------------------------------------------------------
 * 各質問のプロパティ説明:
 *  - id: 質問番号 (1〜10)
 *  - phase: 崩壊段階 (1:正常 / 2:小さな違和感 / 3:UI崩壊 / 4:完全メタホラー)
 *  - text: 質問文
 *  - tabTitle: この質問に到達したときのブラウザタブタイトル
 *  - progressGlitch: 進捗バー表示を一瞬乱すときの文字列（任意）
 *  - flickerWords: 選択肢が0.15秒だけチラつく際の不穏ワード候補（任意）
 *  - banner: 質問表示後に上から降りてくるスマホ通知風バナー（任意）
 *  - choices: 4つの選択肢配列
 *      - text: 通常表示テキスト
 *      - trait: 'obey' | 'resist' | 'curious' （エンディング分岐用の傾向）
 *      - score: 加算ポイント（既定 1）
 *      - gimmick: 'flee'（タップで逃げる） | 'overwrite'（タップで強制書換）
 *      - overwriteText: gimmick='overwrite' のときに書き換わる文言
 *      - finalText: gimmick='flee' で逃げ切った後に表示される文言
 *      - whisper: ギミック発動時に質問カード下へ表示されるささやき文
 * ========================================================================== */
const QUESTIONS = [
  /* ---------- 第1段階（1〜3問目：完全な正常） ---------- */
  {
    id: 1,
    phase: 1,
    text: '休日の過ごし方で、いちばん近いものはどれですか？',
    tabTitle: '毎日かんたん性格診断',
    choices: [
      { text: '家でゆっくり映画や読書を楽しむ', trait: 'obey', score: 1 },
      { text: '友達とカフェやお出かけをする', trait: 'obey', score: 1 },
      { text: '散歩や軽い運動でリフレッシュする', trait: 'obey', score: 1 },
      { text: '特に予定を決めず気ままに過ごす', trait: 'curious', score: 1 },
    ],
  },
  {
    id: 2,
    phase: 1,
    text: '1年の中で、いちばん心が落ち着く季節はどれですか？',
    tabTitle: '毎日かんたん性格診断',
    choices: [
      { text: 'あたたかく新しい季節の「春」', trait: 'obey', score: 1 },
      { text: '空が明るくて開放的な「夏」', trait: 'obey', score: 1 },
      { text: '風が涼しくて穏やかな「秋」', trait: 'obey', score: 1 },
      { text: '静かで空気が澄んでいる「冬」', trait: 'curious', score: 1 },
    ],
  },
  {
    id: 3,
    phase: 1,
    text: '朝起きて、最初にすることが多いのはどれですか？',
    tabTitle: '毎日かんたん性格診断',
    choices: [
      { text: 'スマホで通知やニュースをチェックする', trait: 'obey', score: 1 },
      { text: 'カーテンを開けて外の光を入れる', trait: 'obey', score: 1 },
      { text: '水やコーヒーを飲んで目を覚ます', trait: 'obey', score: 1 },
      { text: 'もう少しだけ布団の中でぼーっとする', trait: 'obey', score: 1 },
    ],
  },

  /* ---------- 第2段階（4〜6問目：小さな違和感） ---------- */
  {
    id: 4,
    phase: 2,
    text: '今、お部屋にはお一人でいますか？',
    tabTitle: '毎日かんたん性格診断',
    progressGlitch: '4 / 1?',
    flickerWords: ['ひとりじゃないよ', '見ているよ', 'すぐそこにいる'],
    choices: [
      { text: 'はい、今は一人です', trait: 'obey', score: 1 },
      { text: 'いいえ、家族や誰かが近くにいます', trait: 'obey', score: 1 },
      { text: '外や移動中に見ています', trait: 'obey', score: 1 },
      { text: '……たぶん、一人だと思います', trait: 'curious', score: 1 },
    ],
  },
  {
    id: 5,
    phase: 2,
    text: 'うしろのドア、または窓はちゃんと閉まっていますか？',
    tabTitle: '毎日かんたん性格診断 - 見ているよ',
    progressGlitch: '5 / ??',
    flickerWords: ['逃げられない', '開いているよ', 'うしろを見て'],
    choices: [
      { text: 'はい、しっかり閉まっています', trait: 'obey', score: 1 },
      { text: '少し開いているかもしれません', trait: 'curious', score: 1 },
      { text: 'いま振り返って確かめました', trait: 'curious', score: 1 },
      { text: 'どうしてそんなことを聞くんですか？', trait: 'resist', score: 1 },
    ],
  },
  {
    id: 6,
    phase: 2,
    text: 'この画面を見る直前、誰かの気配を感じませんでしたか？',
    tabTitle: 'うしろを見てはいけません',
    progressGlitch: '6 / ??',
    flickerWords: ['ずっと見ていた', '逃げられない', 'まだ閉じないで'],
    choices: [
      { text: 'いいえ、気のせいだと思います', trait: 'obey', score: 1 },
      { text: '少しだけ、視線を感じた気がします', trait: 'curious', score: 2 },
      { text: '気味が悪いので答えたくない', trait: 'resist', score: 1 },
      { text: '今は考えないようにして次へ進む', trait: 'obey', score: 1 },
    ],
  },

  /* ---------- 第3段階（7〜8問目：UIの崩壊と干渉） ---------- */
  {
    id: 7,
    phase: 3,
    text: '画面の奥から、あなたの顔が見えています。このまま診断を続けますか？',
    tabTitle: 'まだ画面を閉じないでください',
    progressGlitch: '7 / ??',
    flickerWords: ['見えているよ', '逃げられない', 'はい'],
    banner: {
      app: 'システム',
      text: 'まだ画面を閉じないでください',
      delayMs: 700,
    },
    choices: [
      {
        text: 'はい、このまま続けます',
        trait: 'obey',
        score: 2,
      },
      {
        text: '画面の奥に何がいるのか確かめたい',
        trait: 'curious',
        score: 2,
      },
      {
        text: 'いいえ、診断をやめる',
        trait: 'resist',
        score: 2,
        gimmick: 'flee',
        fleeWhisper: '……やめることはできませんよ？',
        finalText: 'にげられない',
      },
      {
        text: '今すぐこの診断を中止する',
        trait: 'resist',
        score: 2,
        gimmick: 'overwrite',
        overwriteText: 'はい（続けることに同意しました）',
        overwriteWhisper: '入力を自動で修正しました。',
      },
    ],
  },
  {
    id: 8,
    phase: 3,
    text: 'どうしてスマホを置かずに、まだ画面を見つめているのですか？',
    tabTitle: 'すべて記録しています',
    progressGlitch: '?? / 10',
    flickerWords: ['閉じられない', 'こちらを見て', 'もう遅い'],
    banner: {
      app: '通知',
      text: 'あなたの回答と視線はすべて記録されています',
      delayMs: 900,
    },
    choices: [
      {
        text: '最後まで答えないといけない気がするから',
        trait: 'obey',
        score: 2,
      },
      {
        text: 'こちらからも、あなたの正体を見届けたいから',
        trait: 'curious',
        score: 2,
      },
      {
        text: 'やめたいのに指が動いてしまう',
        trait: 'resist',
        score: 2,
        gimmick: 'overwrite',
        overwriteText: '本当は、私と話したいから',
        overwriteWhisper: '正直に答えてくれて嬉しいです。',
      },
      {
        text: 'いいえ、ここでやめます',
        trait: 'resist',
        score: 2,
        gimmick: 'flee',
        fleeWhisper: 'もう途中で降りることはできません。',
        finalText: 'はい、続けます',
      },
    ],
  },

  /* ---------- 第4段階（9〜10問目：完全なメタホラー） ---------- */
  {
    id: 9,
    phase: 4,
    text: 'さっきからずっと、こちらを見ているのに気づいていますか？',
    tabTitle: '見 つ け ま し た',
    progressGlitch: '9 / 00',
    flickerWords: ['目が合ったね', '逃げられない', 'すぐ後ろ'],
    banner: {
      app: 'システム',
      text: '前面センサーがあなたの視線を検出しました',
      delayMs: 650,
    },
    choices: [
      {
        text: '気づいていた。そのまま見ていていい',
        trait: 'obey',
        score: 2,
      },
      {
        text: 'ええ、私もずっとあなたを見ていました',
        trait: 'curious',
        score: 2,
      },
      {
        text: 'やめてくれ、こっちを見るな',
        trait: 'resist',
        score: 2,
        gimmick: 'overwrite',
        overwriteText: 'もっと近くで見てください',
        overwriteWhisper: '拒否コマンドは無効です。',
      },
      {
        text: '誰なんだ、今すぐ出てこい',
        trait: 'resist',
        score: 2,
      },
    ],
  },
  {
    id: 10,
    phase: 4,
    text: '最後の質問です。もうすぐ画面が暗くなります。そこに映る顔は……本当に、あなたですか？',
    tabTitle: 'それは本当にあなたですか',
    progressGlitch: '?? / ??',
    flickerWords: ['わたしだよ', 'うしろにいる', 'おわり'],
    choices: [
      {
        text: 'はい、私です',
        trait: 'obey',
        score: 2,
      },
      {
        text: 'いいえ、もうあなたかもしれません',
        trait: 'curious',
        score: 2,
      },
      {
        text: '違う、今すぐ画面を消す',
        trait: 'resist',
        score: 2,
        gimmick: 'flee',
        fleeWhisper: '消す前に、診断結果を見てください。',
        finalText: '……私です',
      },
      {
        text: '……わからない',
        trait: 'obey',
        score: 1,
      },
    ],
  },
];

/* ==========================================================================
 * 3. Web Audio API シンセサイザー音源エンジン（外部ファイル不要）
 * ========================================================================== */
const SoundEngine = (() => {
  let ctx = null;
  let masterGain = null;
  let enabled = false;
  let currentPhase = 1;

  // 持続的な環境音ノードと心音タイマーの参照
  let droneNodes = null;
  let heartbeatTimer = null;

  /** AudioContext を初回ユーザー操作時に安全に初期化・再開する */
  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = enabled ? CONFIG.audio.masterGain : 0;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  /** 音の ON / OFF を切り替える */
  function setEnabled(nextState) {
    enabled = Boolean(nextState);
    if (enabled) {
      const audioCtx = ensureContext();
      if (audioCtx && masterGain) {
        masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
        masterGain.gain.setTargetAtTime(CONFIG.audio.masterGain, audioCtx.currentTime, 0.04);
      }
      updateAmbience(currentPhase);
    } else {
      stopAmbience();
      if (ctx && masterGain) {
        masterGain.gain.cancelScheduledValues(ctx.currentTime);
        masterGain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
      }
    }
    return enabled;
  }

  /** 現在の音 ON/OFF 状態を返す */
  function isEnabled() {
    return enabled;
  }

  /** 段階に応じたボタンタップ音を生成する（序盤は明るく、中盤は狂い、終盤は不穏） */
  function playTap(phase) {
    if (!enabled) return;
    const audioCtx = ensureContext();
    if (!audioCtx || !masterGain) return;

    const now = audioCtx.currentTime;

    if (phase === 1) {
      // 第1段階：明るくポップな2音チャイム（ド→ミ）
      playTone(audioCtx, 523.25, 'sine', now, 0.11, 0.16);
      playTone(audioCtx, 659.25, 'triangle', now + 0.05, 0.13, 0.14);
    } else if (phase === 2) {
      // 第2段階：音程がわずかに狂ったチャイム（少し低く不安定）
      const detuneRatio = 0.965 - Math.random() * 0.03;
      playTone(audioCtx, 523.25 * detuneRatio, 'sine', now, 0.14, 0.13);
      playTone(audioCtx, 622.25 * detuneRatio, 'triangle', now + 0.06, 0.18, 0.11);
    } else if (phase === 3) {
      // 第3段階：不協和音（減五度）の低いクリック音
      playTone(audioCtx, 233.08, 'sawtooth', now, 0.15, 0.075, 700);
      playTone(audioCtx, 164.81, 'triangle', now + 0.02, 0.22, 0.11, 500);
    } else {
      // 第4段階：重く沈んだ打音と不気味な細い高音
      playTone(audioCtx, 92.5, 'sine', now, 0.28, 0.18, 220);
      playTone(audioCtx, 1480, 'sine', now + 0.02, 0.16, 0.025);
    }
  }

  /** 単音オシレーターをフェード付きで再生する内部ヘルパー */
  function playTone(audioCtx, freq, type, startTime, duration, peakGain, filterFreq = 0) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    if (filterFreq > 0) {
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq, startTime);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(masterGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);
  }

  /** 第2段階の文字チラつき時のごく短いささやきノイズ音 */
  function playFlicker() {
    if (!enabled) return;
    const audioCtx = ensureContext();
    if (!audioCtx || !masterGain) return;

    const now = audioCtx.currentTime;
    const bufferSize = Math.floor(audioCtx.sampleRate * 0.08);
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * 0.35;
    }

    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, now);
    filter.Q.setValueAtTime(2.5, now);

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    noise.start(now);
  }

  /** ボタン逃走・書き換え・拒否時の不快なグリッチ干渉音 */
  function playGlitch() {
    if (!enabled) return;
    const audioCtx = ensureContext();
    if (!audioCtx || !masterGain) return;

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.linearRampToValueAtTime(118, now + 0.06);
    osc.frequency.linearRampToValueAtTime(255, now + 0.11);

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(780, now);
    filter.Q.setValueAtTime(1.8, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  /** スマホ通知風の偽バナーが出現したときの不気味な通知音 */
  function playBanner() {
    if (!enabled) return;
    const audioCtx = ensureContext();
    if (!audioCtx || !masterGain) return;

    const now = audioCtx.currentTime;
    // 不安感を煽る下降トライトーン通知音
    playTone(audioCtx, 740, 'sine', now, 0.16, 0.09);
    playTone(audioCtx, 523.25, 'sine', now + 0.11, 0.24, 0.09);
  }

  /** エンディング表示時の低く響く不協和音ドローン */
  function playEndingSting() {
    if (!enabled) return;
    const audioCtx = ensureContext();
    if (!audioCtx || !masterGain) return;

    const now = audioCtx.currentTime;
    playTone(audioCtx, 65.41, 'sine', now, 2.2, 0.18, 220);
    playTone(audioCtx, 69.3, 'triangle', now + 0.05, 2.1, 0.09, 260);
    playTone(audioCtx, 311.13, 'sine', now + 0.12, 1.8, 0.03);
  }

  /** 心音のような「ドクン…ドクン…」を1回鳴らす */
  function playHeartbeatPulse() {
    if (!enabled) return;
    const audioCtx = ensureContext();
    if (!audioCtx || !masterGain) return;

    const now = audioCtx.currentTime;
    triggerThump(audioCtx, now, 62, 34, 0.22);
    triggerThump(audioCtx, now + 0.2, 54, 30, 0.14);
  }

  /** 心音の1拍分（低音ピッチダウン） */
  function triggerThump(audioCtx, startTime, startFreq, endFreq, peakGain) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + 0.14);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.18);

    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(startTime);
    osc.stop(startTime + 0.2);
  }

  /** 第3・第4段階の低い環境ノイズ＋不穏ドローンを開始・更新する */
  function updateAmbience(phase, isFreezeMode = false) {
    currentPhase = phase;
    stopAmbience();

    if (!enabled || phase < 3) {
      return;
    }

    const audioCtx = ensureContext();
    if (!audioCtx || !masterGain) return;

    const now = audioCtx.currentTime;
    const droneGain = audioCtx.createGain();
    const targetGain =
      phase >= 4 ? CONFIG.audio.droneGainPhase4 : CONFIG.audio.droneGainPhase3;

    droneGain.gain.setValueAtTime(0.0001, now);
    droneGain.gain.linearRampToValueAtTime(targetGain, now + 1.2);
    droneGain.connect(masterGain);

    // 微妙に周波数をずらした2つの低音サイン波でうねりを作る
    const oscA = audioCtx.createOscillator();
    const oscB = audioCtx.createOscillator();
    oscA.type = 'sine';
    oscB.type = 'sine';
    oscA.frequency.setValueAtTime(phase >= 4 ? 46 : 55, now);
    oscB.frequency.setValueAtTime(phase >= 4 ? 47.4 : 56.5, now);

    // 低い環境ノイズ（ローパスフィルタを通した柔らかい風・暗騒音）
    const noiseLen = audioCtx.sampleRate * 2;
    const noiseBuffer = audioCtx.createBuffer(1, noiseLen, audioCtx.sampleRate);
    const channelData = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < noiseLen; i += 1) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.03 * white) / 1.03;
      channelData[i] = lastOut * 1.8;
    }
    const noiseSrc = audioCtx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;
    noiseSrc.loop = true;

    const noiseFilter = audioCtx.createBiquadFilter();
    noiseFilter.type = 'lowpass';
    noiseFilter.frequency.setValueAtTime(phase >= 4 ? 260 : 340, now);

    const noiseGain = audioCtx.createGain();
    noiseGain.gain.setValueAtTime(0.42, now);

    oscA.connect(droneGain);
    oscB.connect(droneGain);
    noiseSrc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(droneGain);

    oscA.start(now);
    oscB.start(now);
    noiseSrc.start(now);

    droneNodes = { oscA, oscB, noiseSrc, droneGain };

    // 第4段階では心音のようなパルスを追加
    if (phase >= 4) {
      const intervalMs = isFreezeMode
        ? CONFIG.audio.heartbeatIntervalFreezeMs
        : CONFIG.audio.heartbeatIntervalPhase4Ms;
      playHeartbeatPulse();
      heartbeatTimer = window.setInterval(playHeartbeatPulse, intervalMs);
    }
  }

  /** 持続的な環境音と心音タイマーをすべて安全に停止する */
  function stopAmbience() {
    if (heartbeatTimer !== null) {
      window.clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    if (droneNodes) {
      const { oscA, oscB, noiseSrc, droneGain } = droneNodes;
      droneNodes = null;
      try {
        if (ctx) {
          const now = ctx.currentTime;
          droneGain.gain.cancelScheduledValues(now);
          droneGain.gain.setTargetAtTime(0.0001, now, 0.15);
          window.setTimeout(() => {
            try {
              oscA.stop();
              oscB.stop();
              noiseSrc.stop();
              droneGain.disconnect();
            } catch (_) {
              // すでに停止済みの場合は無視
            }
          }, 420);
        }
      } catch (_) {
        // 終了時のエラーは無視
      }
    }
  }

  return {
    setEnabled,
    isEnabled,
    playTap,
    playFlicker,
    playGlitch,
    playBanner,
    playEndingSting,
    updateAmbience,
    stopAmbience,
  };
})();

/* ==========================================================================
 * 4. セーブデータ管理（固有キー daily-check-save-v1 で安全に保存）
 * ========================================================================== */
const SaveManager = (() => {
  /** 保存済みのエンディング回収データを読み込む */
  function load() {
    try {
      const raw = window.localStorage.getItem(CONFIG.storageKey);
      if (!raw) {
        return { unlockedEndings: [], playCount: 0 };
      }
      const parsed = JSON.parse(raw);
      return {
        unlockedEndings: Array.isArray(parsed.unlockedEndings) ? parsed.unlockedEndings : [],
        playCount: typeof parsed.playCount === 'number' ? parsed.playCount : 0,
      };
    } catch (_) {
      return { unlockedEndings: [], playCount: 0 };
    }
  }

  /** エンディング到達を記録して localStorage に保存する */
  function recordEnding(endingId) {
    const data = load();
    if (!data.unlockedEndings.includes(endingId)) {
      data.unlockedEndings.push(endingId);
    }
    data.playCount += 1;
    try {
      window.localStorage.setItem(CONFIG.storageKey, JSON.stringify(data));
    } catch (_) {
      // プライベートブラウズ等で保存できない場合もゲーム続行
    }
    return data;
  }

  return { load, recordEnding };
})();

/* ==========================================================================
 * 5. ゲーム状態管理・DOM参照・タイマー管理
 * ========================================================================== */
const state = {
  questionIndex: 0,
  currentPhase: 1,
  isTransitioning: false,
  scores: {
    obey: 0,
    resist: 0,
    curious: 0,
  },
  resistAttempts: 0,
  quitTapCount: 0,
  activeTimers: [],
  bannerTimer: null,
};

const DOM = {
  body: document.body,
  metaThemeColor: document.getElementById('meta-theme-color'),
  topBrandText: document.getElementById('top-brand-text'),
  soundToggleBtn: document.getElementById('sound-toggle-btn'),
  soundIcon: document.getElementById('sound-icon'),
  soundToggleLabel: document.getElementById('sound-toggle-label'),

  // 偽通知バナー・暗転幕
  fakeBanner: document.getElementById('fake-banner'),
  fakeBannerApp: document.getElementById('fake-banner-app'),
  fakeBannerText: document.getElementById('fake-banner-text'),
  blackoutCurtain: document.getElementById('blackout-curtain'),

  // 4つの画面セクション
  screenTitle: document.getElementById('screen-title'),
  screenQuiz: document.getElementById('screen-quiz'),
  screenLoading: document.getElementById('screen-loading'),
  screenEnding: document.getElementById('screen-ending'),

  // タイトル画面要素
  appTitle: document.getElementById('app-title'),
  appSubtitle: document.getElementById('app-subtitle'),
  btnStartSound: document.getElementById('btn-start-sound'),
  btnStartMute: document.getElementById('btn-start-mute'),
  titleCollection: document.getElementById('title-collection'),

  // 質問画面要素
  progressLabel: document.getElementById('progress-label'),
  progressCounter: document.getElementById('progress-counter'),
  progressBar: document.getElementById('progress-bar'),
  progressFill: document.getElementById('progress-fill'),
  questionTag: document.getElementById('question-tag'),
  questionText: document.getElementById('question-text'),
  questionWhisper: document.getElementById('question-whisper'),
  choicesList: document.getElementById('choices-list'),
  btnQuitQuiz: document.getElementById('btn-quit-quiz'),

  // ローディング画面要素
  loadingRingFg: document.getElementById('loading-ring-fg'),
  loadingPercent: document.getElementById('loading-percent'),
  loadingTitle: document.getElementById('loading-title'),
  loadingStatus: document.getElementById('loading-status'),

  // エンディング画面要素
  endingCode: document.getElementById('ending-code'),
  endingType: document.getElementById('ending-type'),
  endingTitle: document.getElementById('ending-title'),
  endingBody: document.getElementById('ending-body'),
  endingLog: document.getElementById('ending-log'),
  collectionCount: document.getElementById('collection-count'),
  collectionList: document.getElementById('collection-list'),
  btnRestart: document.getElementById('btn-restart'),
};

/** 画面切替時に確実に掃除できる管理付きタイマーを登録する */
function scheduleTimer(callback, delayMs) {
  const id = window.setTimeout(() => {
    state.activeTimers = state.activeTimers.filter((t) => t !== id);
    callback();
  }, delayMs);
  state.activeTimers.push(id);
  return id;
}

/** 進行中の演出タイマーをすべて解除する */
function clearStageTimers() {
  state.activeTimers.forEach((id) => window.clearTimeout(id));
  state.activeTimers = [];
}

/* ==========================================================================
 * 6. UI演出ヘルパー（フェーズ変更・偽通知バナー・音ボタン表示）
 * ========================================================================== */

/** 4つの画面のうち指定した1つだけを表示する */
function showScreen(targetScreen) {
  [DOM.screenTitle, DOM.screenQuiz, DOM.screenLoading, DOM.screenEnding].forEach((el) => {
    el.hidden = el !== targetScreen;
  });
}

/** 崩壊フェーズ（1〜4）を body クラス・ヘッダー・テーマカラー・環境音へ反映する */
function applyPhase(phase, isFreezeMode = false) {
  state.currentPhase = phase;
  DOM.body.classList.remove('phase-1', 'phase-2', 'phase-3', 'phase-4');
  DOM.body.classList.add(`phase-${phase}`);

  if (DOM.metaThemeColor && CONFIG.phaseThemeColors[phase]) {
    DOM.metaThemeColor.setAttribute('content', CONFIG.phaseThemeColors[phase]);
  }
  if (DOM.topBrandText && CONFIG.phaseBrandTexts[phase]) {
    DOM.topBrandText.textContent = CONFIG.phaseBrandTexts[phase];
  }
  if (DOM.progressLabel && CONFIG.phaseProgressLabels[phase]) {
    DOM.progressLabel.textContent = CONFIG.phaseProgressLabels[phase];
  }

  SoundEngine.updateAmbience(phase, isFreezeMode);
}

/** 右上の「音 ON / OFF」ボタンの見た目とアクセシビリティ属性を更新する */
function syncSoundToggleUI() {
  const isOn = SoundEngine.isEnabled();
  DOM.soundToggleBtn.setAttribute('aria-pressed', String(isOn));
  DOM.soundToggleLabel.textContent = isOn ? '音 ON' : '音 OFF';
  DOM.soundIcon.innerHTML = isOn
    ? `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>`
    : `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="22" y1="9" x2="16" y2="15"></line><line x1="16" y1="9" x2="22" y2="15"></line></svg>`;
}

/** スマホ通知風の偽バナーを上端からスッと降ろして一定時間表示する */
function showFakeBanner(appName, message) {
  if (state.bannerTimer !== null) {
    window.clearTimeout(state.bannerTimer);
    state.bannerTimer = null;
  }

  DOM.fakeBannerApp.textContent = appName;
  DOM.fakeBannerText.textContent = message;
  DOM.fakeBanner.classList.add('is-visible');
  DOM.fakeBanner.setAttribute('aria-hidden', 'false');
  SoundEngine.playBanner();

  state.bannerTimer = window.setTimeout(() => {
    hideFakeBanner();
  }, CONFIG.bannerDisplayMs);
}

/** 偽バナーを閉じる */
function hideFakeBanner() {
  if (state.bannerTimer !== null) {
    window.clearTimeout(state.bannerTimer);
    state.bannerTimer = null;
  }
  DOM.fakeBanner.classList.remove('is-visible');
  DOM.fakeBanner.setAttribute('aria-hidden', 'true');
}

/** 要素に一瞬だけ控えめな文字ズレアニメーションを付与する */
function triggerMicroGlitch(element) {
  if (!element) return;
  element.classList.remove('is-text-glitch');
  // リフローさせてアニメーションを再実行可能にする
  void element.offsetWidth;
  element.classList.add('is-text-glitch');
}

/* ==========================================================================
 * 7. 質問画面の描画・ホラーギミック処理
 * ========================================================================== */

/** タイトル画面を初期表示（エンディング回収済みなら控えめな記録を表示） */
function renderTitleScreen() {
  clearStageTimers();
  hideFakeBanner();
  DOM.blackoutCurtain.classList.remove('is-active');

  document.title = CONFIG.appTitle;
  DOM.appTitle.textContent = CONFIG.appTitle;
  DOM.appSubtitle.textContent = CONFIG.appSubtitle;
  applyPhase(1);
  SoundEngine.stopAmbience();

  const save = SaveManager.load();
  const total = CONFIG.endings.length;
  if (save.unlockedEndings.length > 0) {
    DOM.titleCollection.hidden = false;
    DOM.titleCollection.textContent = `診断記録：${save.unlockedEndings.length} / ${total}`;
  } else {
    DOM.titleCollection.hidden = true;
  }

  showScreen(DOM.screenTitle);
}

/** 新しい診断プレイを開始する */
function startGame(withSound) {
  SoundEngine.setEnabled(withSound);
  syncSoundToggleUI();
  if (withSound) {
    SoundEngine.playTap(1);
  }

  state.questionIndex = 0;
  state.isTransitioning = false;
  state.scores = { obey: 0, resist: 0, curious: 0 };
  state.resistAttempts = 0;
  state.quitTapCount = 0;

  DOM.btnQuitQuiz.classList.remove('is-denied');
  DOM.btnQuitQuiz.textContent = '診断をやめてトップへ戻る';

  showScreen(DOM.screenQuiz);
  renderCurrentQuestion();
}

/** 現在の質問を描画し、フェーズに応じた違和感・ホラー演出を起動する */
function renderCurrentQuestion() {
  clearStageTimers();
  state.isTransitioning = false;

  const q = QUESTIONS[state.questionIndex];
  if (!q) {
    startLoadingSequence();
    return;
  }

  // フェーズ・タブタイトルを更新
  applyPhase(q.phase);
  document.title = q.tabTitle || CONFIG.appTitle;

  // 進捗バーを更新
  const total = QUESTIONS.length;
  const normalCounter = `${q.id} / ${total}`;
  DOM.progressCounter.textContent = normalCounter;
  DOM.progressBar.setAttribute('aria-valuenow', String(q.id));
  DOM.progressFill.style.width = `${(q.id / total) * 100}%`;

  // 質問カードを更新（第4段階では質問番号タグも崩れる）
  DOM.questionTag.textContent = q.phase === 4 ? (q.id === 10 ? 'FINAL' : '――') : `Q${q.id}`;
  DOM.questionText.textContent = q.text;
  DOM.questionWhisper.textContent = '';

  if (q.phase >= 3) {
    triggerMicroGlitch(DOM.questionText);
  }

  // 第3段階以降のみ「診断をやめる」ボタンを表示（押しても止められない罠）
  DOM.btnQuitQuiz.hidden = q.phase < 3;

  // 選択肢ボタンを生成
  renderChoices(q);

  // 第2段階以降：進捗バーの数値を一瞬だけ「5 / ??」のように乱す
  if (q.progressGlitch) {
    scheduleProgressGlitch(normalCounter, q.progressGlitch);
  }

  // 第2段階以降：ランダムなタイミングで選択肢の文字を0.15秒だけ不穏ワードにチラつかせる
  if (Array.isArray(q.flickerWords) && q.flickerWords.length > 0) {
    scheduleNextChoiceFlicker(q);
  }

  // 第3・第4段階：スマホ通知風の偽バナーを上からスライド表示
  if (q.banner) {
    scheduleTimer(() => {
      showFakeBanner(q.banner.app, q.banner.text);
    }, q.banner.delayMs || 650);
  }
}

/** 選択肢ボタン4つを生成し、拒否ギミック（逃げる／書き換わる）を仕込む */
function renderChoices(question) {
  DOM.choicesList.innerHTML = '';
  const badges = ['A', 'B', 'C', 'D'];

  question.choices.forEach((choice, index) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'choice-btn';
    btn.dataset.originalText = choice.text;
    btn.dataset.dodges = '0';
    btn.dataset.overwritten = 'false';

    const badge = document.createElement('span');
    badge.className = 'choice-badge';
    badge.textContent = question.phase >= 4 ? '・' : badges[index] || String(index + 1);

    const label = document.createElement('span');
    label.className = 'choice-label';
    label.textContent = choice.text;

    btn.appendChild(badge);
    btn.appendChild(label);

    btn.addEventListener('click', () => handleChoiceTap(question, choice, btn, label));
    DOM.choicesList.appendChild(btn);
  });
}

/** 選択肢タップ時の処理（通常進行・逃げるボタン・書き換わるボタン） */
function handleChoiceTap(question, choice, btn, labelEl) {
  if (state.isTransitioning) return;

  // --- ギミック1：拒否ボタンが画面内を逃げる ---
  if (choice.gimmick === 'flee') {
    const currentDodges = Number(btn.dataset.dodges || '0');
    if (currentDodges < CONFIG.fleeMaxDodges) {
      btn.dataset.dodges = String(currentDodges + 1);
      state.resistAttempts += 1;
      state.scores.resist += 1;

      SoundEngine.playGlitch();
      moveButtonInsideArea(btn, currentDodges);

      if (choice.fleeWhisper) {
        DOM.questionWhisper.textContent = choice.fleeWhisper;
        triggerMicroGlitch(DOM.questionWhisper);
      }

      // 2回目の逃走で偽通知も出す
      if (currentDodges === 1) {
        showFakeBanner('システム', '拒否ボタンは選択できません');
      }
      return;
    }

    // 最大回数逃げた後のタップ：文字が書き換わり、強い抵抗を記録したまま次へ進む
    btn.style.transform = '';
    btn.classList.remove('is-fleeing');
    btn.classList.add('is-overwritten');
    if (choice.finalText) {
      labelEl.textContent = choice.finalText;
    }
    state.resistAttempts += 1;
    advanceWithChoice(question, choice, 360);
    return;
  }

  // --- ギミック2：拒否ボタンが勝手に「はい」系へ書き換わる ---
  if (choice.gimmick === 'overwrite' && btn.dataset.overwritten !== 'true') {
    btn.dataset.overwritten = 'true';
    btn.classList.add('is-overwritten');
    labelEl.textContent = choice.overwriteText || 'はい';
    btn.dataset.originalText = labelEl.textContent;
    triggerMicroGlitch(btn);

    state.resistAttempts += 1;
    state.scores.resist += 1;
    SoundEngine.playGlitch();

    if (choice.overwriteWhisper) {
      DOM.questionWhisper.textContent = choice.overwriteWhisper;
      triggerMicroGlitch(DOM.questionWhisper);
    }
    return;
  }

  // --- 通常の選択進行 ---
  advanceWithChoice(question, choice, CONFIG.nextQuestionDelayMs);
}

/** 拒否ボタンを選択肢エリア内の安全な位置へスライド移動させる */
function moveButtonInsideArea(btn, dodgeIndex) {
  btn.classList.add('is-fleeing');
  const containerRect = DOM.choicesList.getBoundingClientRect();
  const btnRect = btn.getBoundingClientRect();

  // 左右はスマホ画面端からはみ出さない安全幅（±10px以内）に収める
  const safeSideShift = Math.min(10, Math.max(6, containerRect.width * 0.025));
  const moveX = dodgeIndex % 2 === 0 ? safeSideShift : -safeSideShift;

  // ボタンの現在位置に応じて上方向または下方向へ大きく避ける
  const spaceAbove = btnRect.top - containerRect.top;
  const spaceBelow = containerRect.bottom - btnRect.bottom;
  let moveY = 0;
  if (spaceAbove > 64) {
    moveY = -Math.min(spaceAbove - 8, 92 + dodgeIndex * 28);
  } else if (spaceBelow > 64) {
    moveY = Math.min(spaceBelow - 8, 92);
  } else {
    moveY = dodgeIndex % 2 === 0 ? -52 : 44;
  }

  btn.style.transform = `translate(${moveX.toFixed(1)}px, ${moveY.toFixed(1)}px) rotate(${dodgeIndex % 2 === 0 ? -1.4 : 1.4}deg)`;
}

/** 選択スコアを記録して次の質問（または診断中ローディング）へ進める */
function advanceWithChoice(question, choice, delayMs) {
  state.isTransitioning = true;
  SoundEngine.playTap(question.phase);

  const trait = choice.trait || 'obey';
  const score = typeof choice.score === 'number' ? choice.score : 1;
  if (state.scores[trait] !== undefined) {
    state.scores[trait] += score;
  }

  scheduleTimer(() => {
    state.questionIndex += 1;
    renderCurrentQuestion();
  }, delayMs);
}

/** 進捗バーの数値を一瞬だけ「5 / ??」のように乱して元に戻す */
function scheduleProgressGlitch(normalText, glitchText) {
  const triggerOnce = () => {
    DOM.progressCounter.textContent = glitchText;
    triggerMicroGlitch(DOM.progressCounter);
    scheduleTimer(() => {
      DOM.progressCounter.textContent = normalText;
    }, CONFIG.progressGlitchDurationMs);
  };

  // 表示直後に1回、さらに数秒後にもう1回ランダムで乱す
  scheduleTimer(triggerOnce, 620);
  scheduleTimer(triggerOnce, 3200 + Math.floor(Math.random() * 1800));
}

/** ランダムなタイミングで選択肢テキストを0.15秒だけ不穏ワードにチラつかせる */
function scheduleNextChoiceFlicker(question) {
  const waitMs =
    CONFIG.flickerIntervalMinMs +
    Math.floor(Math.random() * (CONFIG.flickerIntervalMaxMs - CONFIG.flickerIntervalMinMs));

  scheduleTimer(() => {
    const buttons = Array.from(DOM.choicesList.querySelectorAll('.choice-btn'));
    if (buttons.length === 0 || DOM.screenQuiz.hidden) return;

    const targetBtn = buttons[Math.floor(Math.random() * buttons.length)];
    const labelEl = targetBtn.querySelector('.choice-label');
    if (!labelEl) return;

    const savedText = labelEl.textContent;
    const scaryWord =
      question.flickerWords[Math.floor(Math.random() * question.flickerWords.length)];

    targetBtn.classList.add('is-flickering');
    labelEl.textContent = scaryWord;
    SoundEngine.playFlicker();

    // 0.15秒後に元の文章へ戻す
    scheduleTimer(() => {
      labelEl.textContent = savedText;
      targetBtn.classList.remove('is-flickering');
      // 次のチラつきを再予約
      scheduleNextChoiceFlicker(question);
    }, CONFIG.flickerDurationMs);
  }, waitMs);
}

/** 第3段階以降の「診断をやめてトップへ戻る」タップ時の妨害演出 */
function handleQuitAttempt() {
  state.resistAttempts += 1;
  state.scores.resist += 1;
  const msgIndex = Math.min(state.quitTapCount, CONFIG.quitDeniedMessages.length - 1);
  const message = CONFIG.quitDeniedMessages[msgIndex];
  state.quitTapCount += 1;

  SoundEngine.playGlitch();
  DOM.btnQuitQuiz.classList.add('is-denied');
  DOM.btnQuitQuiz.textContent = '戻ることはできません';
  DOM.questionWhisper.textContent = 'ページを離れないでください。';
  triggerMicroGlitch(DOM.btnQuitQuiz);
  showFakeBanner('システム', message);
}

/* ==========================================================================
 * 8. 99%停止ローディング＆エンディング分岐・結果表示
 * ========================================================================== */

/** 99%で停止する診断中ローディング演出を開始し、暗転後にエンディングへ移行する */
function startLoadingSequence() {
  clearStageTimers();
  hideFakeBanner();
  applyPhase(4, true);
  document.title = '診断中… 99%';

  showScreen(DOM.screenLoading);
  setLoadingProgress(0);
  DOM.loadingTitle.textContent = '診断中…';
  DOM.loadingStatus.textContent = 'あなたの性格を分析しています…';

  let elapsed = 0;
  CONFIG.loadingSequence.forEach((step) => {
    elapsed += step.delayMs;
    scheduleTimer(() => {
      setLoadingProgress(step.percent);
      DOM.loadingStatus.textContent = step.status;
      if (step.percent === 99) {
        triggerMicroGlitch(DOM.loadingPercent);
        triggerMicroGlitch(DOM.loadingStatus);
      }
      if (step.triggerBanner) {
        showFakeBanner(CONFIG.loadingFreezeBanner.app, CONFIG.loadingFreezeBanner.text);
      }
    }, elapsed);
  });

  // 99%停止後、じわっと暗転して結果画面へ遷移（フラッシュ点滅なし）
  scheduleTimer(() => {
    DOM.blackoutCurtain.classList.add('is-active');
  }, elapsed + 1150);

  scheduleTimer(() => {
    renderEndingScreen();
    DOM.blackoutCurtain.classList.remove('is-active');
  }, elapsed + 2450);
}

/** 円形ローディングゲージとパーセント表示を更新する */
function setLoadingProgress(percent) {
  const circumference = 314.16; // 2 * π * 50
  const offset = circumference * (1 - percent / 100);
  DOM.loadingRingFg.style.strokeDashoffset = offset.toFixed(2);
  DOM.loadingPercent.textContent = `${percent}%`;
}

/** プレイヤーの選択傾向からエンディングを決定する */
function determineEnding() {
  const { resist, curious } = state.scores;
  const { resistMin, curiousMin } = CONFIG.branchThresholds;

  // 拒否・抵抗を一定以上試みた場合 → END 2「無駄な抵抗」
  if (resist >= resistMin) {
    return CONFIG.endings.find((e) => e.id === 'resist') || CONFIG.endings[0];
  }
  // 異変を受け止め見つめ返す選択が多かった場合 → END 3「鏡の向こう側」
  if (curious >= curiousMin) {
    return CONFIG.endings.find((e) => e.id === 'observer') || CONFIG.endings[0];
  }
  // 素直に従い続けた場合 → END 1「従順な被験者」
  return CONFIG.endings.find((e) => e.id === 'obey') || CONFIG.endings[0];
}

/** エンディング画面を描画し、回収状況を保存・表示する */
function renderEndingScreen() {
  clearStageTimers();
  hideFakeBanner();
  applyPhase(4, false);

  const ending = determineEnding();
  const saveData = SaveManager.recordEnding(ending.id);

  document.title = `診断完了：${ending.title}`;
  DOM.endingCode.textContent = ending.code;
  DOM.endingType.textContent = ending.type;
  DOM.endingTitle.textContent = ending.title;

  DOM.endingBody.innerHTML = '';
  ending.paragraphs.forEach((line) => {
    const p = document.createElement('p');
    p.textContent = line;
    DOM.endingBody.appendChild(p);
  });

  DOM.endingLog.textContent = `解析ログ：${ending.summaryNote}（拒否反応 ${state.resistAttempts}回）`;

  // エンディング回収状況リストを描画（例：1 / 3）
  const unlockedCount = saveData.unlockedEndings.length;
  const totalCount = CONFIG.endings.length;
  DOM.collectionCount.textContent = `${unlockedCount} / ${totalCount}`;

  DOM.collectionList.innerHTML = '';
  CONFIG.endings.forEach((item, idx) => {
    const isUnlocked = saveData.unlockedEndings.includes(item.id);
    const isCurrent = item.id === ending.id;
    const li = document.createElement('li');
    li.className = 'collection-item';
    if (isUnlocked) li.classList.add('is-unlocked');
    if (isCurrent) li.classList.add('is-current');

    const mark = isUnlocked ? '■' : '□';
    const label = isUnlocked ? item.title : '？？？（未回収）';
    li.textContent = `${mark} END ${idx + 1}：${label}`;
    DOM.collectionList.appendChild(li);
  });

  showScreen(DOM.screenEnding);
  SoundEngine.playEndingSting();
}

/* ==========================================================================
 * 9. イベント登録・Service Worker 登録・初期化
 * ========================================================================== */

/** すべてのボタンイベントと初期状態を設定する */
function initApp() {
  // 初期状態は音 OFF（外出先への配慮）
  syncSoundToggleUI();

  // タイトル画面の開始ボタン（音あり／音なし）
  DOM.btnStartSound.addEventListener('click', () => startGame(true));
  DOM.btnStartMute.addEventListener('click', () => startGame(false));

  // 右上の常時操作可能な「音 ON / OFF」切替ボタン
  DOM.soundToggleBtn.addEventListener('click', () => {
    const nextEnabled = !SoundEngine.isEnabled();
    SoundEngine.setEnabled(nextEnabled);
    syncSoundToggleUI();
    if (nextEnabled) {
      SoundEngine.playTap(state.currentPhase);
    }
  });

  // 偽通知バナーをタップしたら閉じる
  DOM.fakeBanner.addEventListener('click', () => {
    hideFakeBanner();
  });

  // 第3段階以降の「診断をやめてトップへ戻る」妨害ギミック
  DOM.btnQuitQuiz.addEventListener('click', handleQuitAttempt);

  // エンディング画面の「もう一度最初からやり直す」ボタン
  DOM.btnRestart.addEventListener('click', () => {
    if (SoundEngine.isEnabled()) {
      SoundEngine.playTap(1);
    }
    renderTitleScreen();
  });

  // タイトル画面を表示
  renderTitleScreen();
}

/** PWA オフライン動作用の Service Worker を相対パス(./)で登録する */
function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .catch(() => {
        // file:// で直接開いた場合などは静かに無視
      });
  });
}

// アプリ起動
initApp();
registerServiceWorker();
