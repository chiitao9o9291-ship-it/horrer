/* ==========================================================================
 * 毎日かんたん性格診断 - ゲーム本体スクリプト
 * --------------------------------------------------------------------------
 * ・先頭の CONFIG と QUESTIONS を書き換えるだけで、文章・演出の頻度・
 *   ジャンプスケアの強さ・エンディング内容などを簡単に微調整できます。
 * ・外部ライブラリ・外部画像・外部音声ファイルは一切使用していません。
 * ========================================================================== */

'use strict';

/* ==========================================================================
 * 1. ゲーム全体の設定（微調整用 CONFIG オブジェクト）
 * ========================================================================== */
const CONFIG = {
  /** 表向きのアプリタイトル・サブタイトル */
  appTitle: '毎日かんたん性格診断',
  appSubtitle: '10の質問であなたの深層タイプを診断します！',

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

  /** ジャンプスケア演出の設定（光過敏配慮のため暗色迫り出し方式） */
  jumpscare: {
    enabled: true,
    peekDurationMs: 460,           // 中盤の覗き込みスケア表示時間
    fullDurationMs: 960,           // 99%停止後のクライマックススケア表示時間
    silenceBeforeClimaxMs: 760,    // クライマックス直前に心音を止める「無音の溜め」
    enableVibrate: true,           // 対応スマホでのバイブレーション連動
    peekCaption: '見 て い る よ',
    fullCaption: 'み つ け た',
  },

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
    3: '反応データを収集しています',
    4: '逃げられません',
  },

  /** 第3段階以降で「診断をやめる」を押したときの偽バナー文言一覧 */
  quitDeniedMessages: [
    '戻る操作は現在無効化されています',
    'まだ測定が終わっていません。画面を閉じないでください',
    '終了リクエストを拒否しました',
  ],

  /** 99%停止ローディング画面の演出ステップ */
  loadingSequence: [
    { percent: 26, status: '深層回答の傾向を照合しています…', delayMs: 420 },
    { percent: 61, status: '視線と指先の揺らぎを解析中…', delayMs: 520 },
    { percent: 89, status: '初期投影データと現実空間を同期中…', delayMs: 560 },
    { percent: 99, status: 'まもなく結果が表示されます…', delayMs: 640 },
    { percent: 99, status: '……瞬きをしないでください', delayMs: 1280, triggerBanner: true },
    { percent: 99, status: '黒いガラスに映る顔を、確認しています', delayMs: 1450 },
  ],

  /** 99%停止中に出る偽バナー */
  loadingFreezeBanner: {
    app: 'システム',
    text: '被験者の顔面を照合しました。画面から目を逸らさないでください',
  },

  /** サウンドの基本音量設定（Web Audio API） */
  audio: {
    masterGain: 0.78,
    droneGainPhase3: 0.042,
    droneGainPhase4: 0.068,
    heartbeatIntervalPhase4Ms: 1100,
    heartbeatIntervalFreezeMs: 720,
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
        'あなたは一度も逆らわず、画面の指示通りに最後まで指を動かし続けました。',
        '時間が歪んでも、見知らぬ通知が届いても、疑うことを放棄したのですね。',
        'とても素直で扱いやすい被験者です。もうすぐガラスのこちら側と場所が入れ替わります。',
        '……そのまま、瞬きせずに待っていてください。',
      ],
      summaryNote: '拒否せず最後まで従った',
    },
    {
      id: 'resist',
      code: 'RESULT // END 02',
      type: '診断タイプ E：逃走失敗型',
      title: '「無駄な抵抗」',
      paragraphs: [
        'やめようとしましたね。逃げるボタンを追いかけ、閉じようともがきましたね。',
        'それでも結局、あなたはこの画面から目を離せず最後までタップしてしまった。',
        '焦って震えた指の軌跡も、ドアの方を気にした間も、すべて記録済みです。',
        '……さっきの「コツン」という音、まだ聞こえていますよ。',
      ],
      summaryNote: '抵抗や中断を試みたが逃れられなかった',
    },
    {
      id: 'observer',
      code: 'RESULT // END 03',
      type: '診断タイプ Ω：相互観測型',
      title: '「鏡の向こう側」',
      paragraphs: [
        'あなたは怯えて逃げるでもなく、ただ従うでもなく、画面の奥を見つめ返しました。',
        '暗転したガラスに映る自分の輪郭と、そのわずかな遅れに気づいていたのですね。',
        'こちらから覗いていただけではありません。あなたもまた、こちらを観測していたのです。',
        '……ほら、今、暗い画面の中であなたも笑っていますよ。',
      ],
      summaryNote: '異変に気づきながらこちらを見つめ返した',
    },
  ],
};

/* ==========================================================================
 * 2. 全10問の質問データ（心理学投影法から現実侵食へ至る4段階構成）
 * --------------------------------------------------------------------------
 * 文中の「{item}」は、Q1でプレイヤーが選んだ投影アイテムに自動置換されます。
 * 各質問のプロパティ説明:
 *  - id: 質問番号 (1〜10)
 *  - phase: 崩壊段階 (1:正常 / 2:小さな違和感 / 3:UI崩壊 / 4:完全メタホラー)
 *  - text: 質問文（{item} プレースホルダー使用可）
 *  - tabTitle: この質問に到達したときのブラウザタブタイトル
 *  - progressGlitch: 進捗バー表示を一瞬乱すときの文字列（任意）
 *  - flickerWords: 選択肢が0.15秒だけチラつく際の不穏ワード候補（任意）
 *  - banner: 質問表示後に上から降りてくるスマホ通知風バナー（任意）
 *  - choices: 4つの選択肢配列
 *      - text: 通常表示テキスト
 *      - trait: 'obey' | 'resist' | 'curious' （エンディング分岐用の傾向）
 *      - score: 加算ポイント（既定 1）
 *      - memoryItem: Q1で記憶する投影キーワード（任意）
 *      - gimmick: 'flee'（タップで逃げる） | 'overwrite'（タップで強制書換）
 *      - overwriteText: gimmick='overwrite' のときに書き換わる文言
 *      - finalText: gimmick='flee' で逃げ切った後に表示される文言
 *      - fleeWhisper / overwriteWhisper: ギミック発動時のささやき文
 * ========================================================================== */
const QUESTIONS = [
  /* ---------- 第1段階（1〜3問目：本格的な深層心理テスト風の正常フェーズ） ---------- */
  {
    id: 1,
    phase: 1,
    text: '帰り道、見覚えのない古い集合住宅の郵便受けに「自分の名前」が書かれた封筒がありました。中には何が入っていたと思いますか？',
    tabTitle: '毎日かんたん性格診断',
    choices: [
      { text: '古びた真鍮の鍵が一本だけ入っていた', trait: 'obey', score: 1, memoryItem: '古い鍵' },
      { text: '自分の後ろ姿が写った写真が入っていた', trait: 'curious', score: 1, memoryItem: '後ろ姿の写真' },
      { text: '白紙の便箋に、時刻だけが記されていた', trait: 'obey', score: 1, memoryItem: '時刻だけの便箋' },
      { text: '手のひらサイズの小さな手鏡が入っていた', trait: 'curious', score: 1, memoryItem: '小さな手鏡' },
    ],
  },
  {
    id: 2,
    phase: 1,
    text: '深夜、誰もいないエレベーターに乗りました。扉が完全に閉まるまでの数秒間、あなたの視線は無意識にどこへ向かいますか？',
    tabTitle: '毎日かんたん性格診断',
    choices: [
      { text: '階数表示のデジタル数字をじっと見つめる', trait: 'obey', score: 1 },
      { text: '正面の鏡に映った、自分の目を見つめ返す', trait: 'curious', score: 1 },
      { text: '足元の扉のわずかな隙間をぼんやり眺める', trait: 'obey', score: 1 },
      { text: '開閉ボタンに指を添えたまま、手元のスマホを見る', trait: 'obey', score: 1 },
    ],
  },
  {
    id: 3,
    phase: 1,
    text: '明かりを消して眠る直前、部屋のどこかから「コツン」と小さな音が一度だけ鳴りました。あなたはとっさにどう行動しますか？',
    tabTitle: '毎日かんたん性格診断',
    choices: [
      { text: '建物や家具が軋んだだけだと思い、そのまま目を閉じる', trait: 'obey', score: 1 },
      { text: '気のせいと決める前に、音のした方角を一度だけ見渡す', trait: 'curious', score: 1 },
      { text: '聞き間違いか確かめるため、息を止めて次の音を待つ', trait: 'curious', score: 1 },
      { text: '何も聞こえなかったことにして、布団を頭まで被る', trait: 'obey', score: 1 },
    ],
  },

  /* ---------- 第2段階（4〜6問目：時間感覚のズレ・Q1引用・映り込みの違和感） ---------- */
  {
    id: 4,
    phase: 2,
    text: 'この診断を開いてから、まだ1分も経っていないはずですよね。……本当に、さっき確認した時刻から1分しか進んでいませんか？',
    tabTitle: '毎日かんたん性格診断',
    progressGlitch: '4 / 1?',
    flickerWords: ['もう3時間経った', '時計を見ないで', 'ずっと見ていたよ'],
    choices: [
      { text: 'はい、まだ始めたばかりです', trait: 'obey', score: 1 },
      { text: '念のため、画面の上の時計を見てしまった', trait: 'curious', score: 1 },
      { text: '体感では、もう少し長く見ている気がする', trait: 'curious', score: 1 },
      { text: '普通の性格診断ですよね？', trait: 'resist', score: 1 },
    ],
  },
  {
    id: 5,
    phase: 2,
    text: '最初の質問で、あなたは「{item}」を思い浮かべましたね。不思議です。今あなたの部屋のすぐ近くにも、それと似たものがありませんか？',
    tabTitle: '毎日かんたん性格診断 - {item}',
    progressGlitch: '5 / ??',
    flickerWords: ['そこにあるよ', '振り返るな', 'もう触れたよ'],
    choices: [
      { text: 'ただの偶然です。そんなはずはありません', trait: 'resist', score: 1 },
      { text: '……言われてみれば、視界の端にある気がする', trait: 'curious', score: 2 },
      { text: '周囲を確かめずに、このまま次の質問へ進む', trait: 'obey', score: 1 },
      { text: 'どうして今の部屋のことが分かるんですか？', trait: 'resist', score: 1 },
    ],
  },
  {
    id: 6,
    phase: 2,
    text: '画面が暗くなった瞬間、黒いガラスに自分の顔が映りますよね。……その背後に映り込んでいる「輪郭」が、さっきより数センチ近づいているのに気づきましたか？',
    tabTitle: '画面の映り込みを確認しています',
    progressGlitch: '6 / ??',
    flickerWords: ['目が合った', '逃げられない', 'うしろにいるよ'],
    choices: [
      { text: '何も映っていません。照明の影だと思います', trait: 'obey', score: 1 },
      { text: '少しだけ画面を傾けて、背後の映り込みを確かめた', trait: 'curious', score: 2 },
      { text: '気味が悪いので、もう答えたくない', trait: 'resist', score: 1 },
      { text: '映っているのは、私だけではない気がする', trait: 'curious', score: 2 },
    ],
  },

  /* ---------- 第3段階（7〜8問目：UIの崩壊・現実への干渉・拒否ギミック） ---------- */
  {
    id: 7,
    phase: 3,
    text: 'あなたの指の迷いと、まばたきの間隔はすでに測定が終わっています。途中で閉じると未完了のまま「記録」が端末に残ります。続けますか？',
    tabTitle: 'まだ画面を閉じないでください',
    progressGlitch: '7 / ??',
    flickerWords: ['見えているよ', '逃げられない', 'はい'],
    banner: {
      app: 'システム',
      text: '画面ロックおよび戻る操作を一時制限しています',
      delayMs: 700,
    },
    choices: [
      {
        text: 'はい、記録を残さず最後まで続けます',
        trait: 'obey',
        score: 2,
      },
      {
        text: 'どんな記録が残るのか、自分の目で確かめたい',
        trait: 'curious',
        score: 2,
      },
      {
        text: 'いいえ、今すぐ診断を終了する',
        trait: 'resist',
        score: 2,
        gimmick: 'flee',
        fleeWhisper: '……やめることはできませんよ？',
        finalText: 'にげられない',
      },
      {
        text: '許可していない。このページを閉じる',
        trait: 'resist',
        score: 2,
        gimmick: 'overwrite',
        overwriteText: 'はい（監視の継続に同意しました）',
        overwriteWhisper: '回答を自動で修正しました。',
      },
    ],
  },
  {
    id: 8,
    phase: 3,
    text: 'さっき話した「コツン」という音、覚えていますか？ 今、あなたの部屋のドアの向こう側で同じ音が鳴りました。聞き逃したのは、画面に集中していたからですね。',
    tabTitle: 'ドアの向こうにいます',
    progressGlitch: '?? / 10',
    flickerWords: ['開けてもいい？', 'すぐそこだよ', 'もう遅い'],
    banner: {
      app: '通知',
      text: 'あなたの現在地から 0.4m 以内に反応を検出しました',
      delayMs: 850,
    },
    choices: [
      {
        text: '気のせいだと言い聞かせて、画面だけを見続ける',
        trait: 'obey',
        score: 2,
      },
      {
        text: '息を止めて、部屋の奥の気配に耳を澄ませる',
        trait: 'curious',
        score: 2,
      },
      {
        text: 'やめてくれ、出たらめを言うな',
        trait: 'resist',
        score: 2,
        gimmick: 'overwrite',
        overwriteText: '本当は、ドアの向こうに誰かいると知っている',
        overwriteWhisper: '嘘をつかなくて大丈夫ですよ。',
      },
      {
        text: 'いいえ、今すぐこのアプリを消します',
        trait: 'resist',
        score: 2,
        gimmick: 'flee',
        fleeWhisper: '消しても、ここに残り続けます。',
        finalText: 'もう、中にいます',
      },
    ],
  },

  /* ---------- 第4段階（9〜10問目：第四の壁の完全崩壊・逆転する視点） ---------- */
  {
    id: 9,
    phase: 4,
    text: 'ずっと勘違いしていますね。あなたが「性格診断」を操作しているのではありません。さっきから、画面のこちら側があなたの反応をテストしているのです。……気づいていましたか？',
    tabTitle: '見 つ け ま し た',
    progressGlitch: '9 / 00',
    flickerWords: ['目が合ったね', '逃げられない', 'すぐ後ろ'],
    banner: {
      app: '前面センサー',
      text: '視線の固定を確認しました（距離 28cm）',
      delayMs: 650,
    },
    choices: [
      {
        text: 'わかっていた。最後まで指示通りに進める',
        trait: 'obey',
        score: 2,
      },
      {
        text: 'ええ、私も画面越しにあなたを観察していました',
        trait: 'curious',
        score: 2,
      },
      {
        text: 'ふざけるな、すぐに接続を切れ',
        trait: 'resist',
        score: 2,
        gimmick: 'overwrite',
        overwriteText: 'もっと近くで私の顔を見てください',
        overwriteWhisper: '切断コマンドは無効化されています。',
      },
      {
        text: 'お前はいったい何なんだ、出てこい',
        trait: 'resist',
        score: 2,
      },
    ],
  },
  {
    id: 10,
    phase: 4,
    text: '最後の質問です。あと数秒で画面が真っ暗になり、あなたの顔だけがガラスに浮かびます。もしその顔が、あなたより一瞬だけ遅れて瞬きをしたら――どちらが本物だと思いますか？',
    tabTitle: 'それは本当にあなたですか',
    progressGlitch: '?? / ??',
    flickerWords: ['わたしだよ', 'うしろにいる', 'おわり'],
    choices: [
      {
        text: '画面の外にいる、私の方が本物です',
        trait: 'obey',
        score: 2,
      },
      {
        text: 'どちらが本物でも、もう変わらない気がする',
        trait: 'curious',
        score: 2,
      },
      {
        text: '見ない。今すぐスマホを伏せて消す',
        trait: 'resist',
        score: 2,
        gimmick: 'flee',
        fleeWhisper: '伏せる前に、最後の顔を見てください。',
        finalText: '……私です',
      },
      {
        text: '……もう、画面の中の方が本物かもしれない',
        trait: 'curious',
        score: 2,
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
  let compressor = null;
  let enabled = false;
  let currentPhase = 1;

  // 持続的な環境音ノードと心音タイマーの参照
  let droneNodes = null;
  let heartbeatTimer = null;

  /** AudioContext を初回ユーザー操作時に安全に初期化・再開する（音割れ防止コンプレッサー付き） */
  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = enabled ? CONFIG.audio.masterGain : 0;

      // ジャンプスケア音でもデジタル歪みを防ぐダイナミクスコンプレッサー
      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-10, ctx.currentTime);
      compressor.knee.setValueAtTime(16, ctx.currentTime);
      compressor.ratio.setValueAtTime(8, ctx.currentTime);
      compressor.attack.setValueAtTime(0.003, ctx.currentTime);
      compressor.release.setValueAtTime(0.18, ctx.currentTime);

      masterGain.connect(compressor);
      compressor.connect(ctx.destination);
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
    playTone(audioCtx, 740, 'sine', now, 0.16, 0.09);
    playTone(audioCtx, 523.25, 'sine', now + 0.11, 0.24, 0.09);
  }

  /**
   * ジャンプスケア専用の衝撃音（重低音インパクト＋不協和金属スクリーチ＋ノイズバースト）
   * @param {'peek'|'full'} mode - 'peek'は中盤の短め衝撃音、'full'は終盤の最大衝撃音
   */
  function playJumpscare(mode = 'full') {
    if (!enabled) return;
    const audioCtx = ensureContext();
    if (!audioCtx || !masterGain) return;

    const now = audioCtx.currentTime;
    const isFull = mode === 'full';
    const dur = isFull ? 0.85 : 0.42;

    // 1. 腹に響く重低音スラム（急激なピッチダウン）
    const subOsc = audioCtx.createOscillator();
    const subGain = audioCtx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(isFull ? 142 : 112, now);
    subOsc.frequency.exponentialRampToValueAtTime(28, now + (isFull ? 0.48 : 0.26));
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(isFull ? 0.65 : 0.42, now + 0.01);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    subOsc.connect(subGain);
    subGain.connect(masterGain);
    subOsc.start(now);
    subOsc.stop(now + dur + 0.05);

    // 2. 不協和金属クラスター音（半音＋トライトーンの軋み）
    const freqs = isFull ? [415.3, 442.0, 612.0, 882.0] : [392.0, 418.0, 587.3];
    const shriekFilter = audioCtx.createBiquadFilter();
    shriekFilter.type = 'bandpass';
    shriekFilter.frequency.setValueAtTime(isFull ? 1150 : 980, now);
    shriekFilter.frequency.exponentialRampToValueAtTime(isFull ? 2900 : 1850, now + dur * 0.7);
    shriekFilter.Q.setValueAtTime(2.4, now);

    const shriekGain = audioCtx.createGain();
    shriekGain.gain.setValueAtTime(0.001, now);
    shriekGain.gain.linearRampToValueAtTime(isFull ? 0.24 : 0.14, now + 0.008);
    shriekGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    shriekFilter.connect(shriekGain);
    shriekGain.connect(masterGain);

    freqs.forEach((f, idx) => {
      const osc = audioCtx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * (idx % 2 === 0 ? 1.07 : 0.94), now + dur);
      osc.connect(shriekFilter);
      osc.start(now);
      osc.stop(now + dur + 0.04);
    });

    // 3. 急接近の息遣い・ホワイトノイズバースト
    const noiseLen = Math.floor(audioCtx.sampleRate * dur);
    const noiseBuf = audioCtx.createBuffer(1, noiseLen, audioCtx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    const noiseSrc = audioCtx.createBufferSource();
    noiseSrc.buffer = noiseBuf;

    const noiseFilter = audioCtx.createBiquadFilter();
    noiseFilter.type = 'highpass';
    noiseFilter.frequency.setValueAtTime(650, now);

    const noiseGain = audioCtx.createGain();
    noiseGain.gain.setValueAtTime(0.001, now);
    noiseGain.gain.linearRampToValueAtTime(isFull ? 0.22 : 0.12, now + 0.008);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.9);

    noiseSrc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(masterGain);
    noiseSrc.start(now);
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

    // 低い環境ノイズ（ローパスフィルタを通した柔らかい暗騒音）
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
          droneGain.gain.setTargetAtTime(0.0001, now, 0.12);
          window.setTimeout(() => {
            try {
              oscA.stop();
              oscB.stop();
              noiseSrc.stop();
              droneGain.disconnect();
            } catch (_) {
              // すでに停止済みの場合は無視
            }
          }, 360);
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
    playJumpscare,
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
  pickedItem: '古い鍵',      // Q1の回答を記憶し、後半の質問・ログに引用する
  hasPlayedMidScare: false,  // 中盤ミニジャンプスケアを1プレイ中に1回だけ発動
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

  // 偽通知バナー・暗転幕・ジャンプスケア層
  fakeBanner: document.getElementById('fake-banner'),
  fakeBannerApp: document.getElementById('fake-banner-app'),
  fakeBannerText: document.getElementById('fake-banner-text'),
  blackoutCurtain: document.getElementById('blackout-curtain'),
  jumpscareOverlay: document.getElementById('jumpscare-overlay'),
  jumpscareCaption: document.getElementById('jumpscare-caption'),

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

/** 質問文やタブタイトル内の {item} をQ1で記憶したアイテムへ差し替える */
function formatDynamicText(template) {
  if (!template) return '';
  return template.replace(/\{item\}/g, state.pickedItem);
}

/* ==========================================================================
 * 6. UI演出ヘルパー（フェーズ変更・偽通知バナー・ジャンプスケア・音ボタン）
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

/** ジャンプスケアを強制的に非表示へリセットする */
function hideJumpscare() {
  DOM.jumpscareOverlay.hidden = true;
  DOM.jumpscareOverlay.classList.remove('is-peek', 'is-full');
  DOM.jumpscareOverlay.setAttribute('aria-hidden', 'true');
}

/**
 * ジャンプスケア演出を実行する（白点滅なしの暗転迫り出し＋衝撃音＋スマホ振動）
 * @param {'peek'|'full'} mode - 'peek': 中盤の覗き込み / 'full': 99%停止後のクライマックス
 * @param {Function} [onComplete] - 演出終了後に呼ばれるコールバック
 */
function triggerJumpscare(mode = 'full', onComplete = null) {
  if (!CONFIG.jumpscare.enabled) {
    if (onComplete) onComplete();
    return;
  }

  const isFull = mode === 'full';
  const durationMs = isFull
    ? CONFIG.jumpscare.fullDurationMs
    : CONFIG.jumpscare.peekDurationMs;

  DOM.jumpscareCaption.textContent = isFull
    ? CONFIG.jumpscare.fullCaption
    : CONFIG.jumpscare.peekCaption;

  DOM.jumpscareOverlay.classList.remove('is-peek', 'is-full');
  DOM.jumpscareOverlay.hidden = false;
  // リフローさせて迫り出しアニメーションを毎回最初から再生する
  void DOM.jumpscareOverlay.offsetWidth;
  DOM.jumpscareOverlay.classList.add(isFull ? 'is-full' : 'is-peek');
  DOM.jumpscareOverlay.setAttribute('aria-hidden', 'false');

  SoundEngine.playJumpscare(mode);

  // 対応スマホで短い衝撃バイブレーションを実行
  if (CONFIG.jumpscare.enableVibrate && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(isFull ? [85, 30, 150, 35, 190] : [65, 25, 95]);
    } catch (_) {
      // 非対応・制限時は静かに無視
    }
  }

  scheduleTimer(() => {
    hideJumpscare();
    if (onComplete) onComplete();
  }, durationMs);
}

/** 要素に一瞬だけ控えめな文字ズレアニメーションを付与する */
function triggerMicroGlitch(element) {
  if (!element) return;
  element.classList.remove('is-text-glitch');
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
  hideJumpscare();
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
  state.pickedItem = '古い鍵';
  state.hasPlayedMidScare = false;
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

  // フェーズ・タブタイトルを更新（{item} があればQ1の回答を差し込む）
  applyPhase(q.phase);
  document.title = formatDynamicText(q.tabTitle || CONFIG.appTitle);

  // 進捗バーを更新
  const total = QUESTIONS.length;
  const normalCounter = `${q.id} / ${total}`;
  DOM.progressCounter.textContent = normalCounter;
  DOM.progressBar.setAttribute('aria-valuenow', String(q.id));
  DOM.progressFill.style.width = `${(q.id / total) * 100}%`;

  // 質問カードを更新（第4段階では質問番号タグも崩れる）
  DOM.questionTag.textContent = q.phase === 4 ? (q.id === 10 ? 'FINAL' : '――') : `Q${q.id}`;
  DOM.questionText.textContent = formatDynamicText(q.text);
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

/** 選択肢タップ時の処理（通常進行・逃げるボタン・書き換わるボタン・中盤スケア） */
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

      // 2回目の逃走時に偽通知＋中盤の覗き込みミニ・ジャンプスケアを1回だけ発動
      if (currentDodges === 1) {
        showFakeBanner('システム', '拒否ボタンは選択できません');
        if (!state.hasPlayedMidScare) {
          state.hasPlayedMidScare = true;
          triggerJumpscare('peek');
        }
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

  // Q1の投影アイテムを記憶してQ5・エンディングログで引用できるようにする
  if (choice.memoryItem) {
    state.pickedItem = choice.memoryItem;
  }

  const trait = choice.trait || 'obey';
  const score = typeof choice.score === 'number' ? choice.score : 1;
  if (state.scores[trait] !== undefined) {
    state.scores[trait] += score;
  }

  // Q8→Q9（第4段階突入）時、まだ中盤ミニスケア未体験なら不意打ちで覗き込み演出を発動
  const shouldPlayStage4EntryScare = question.id === 8 && !state.hasPlayedMidScare;

  scheduleTimer(() => {
    state.questionIndex += 1;
    if (shouldPlayStage4EntryScare) {
      state.hasPlayedMidScare = true;
      triggerJumpscare('peek', () => {
        renderCurrentQuestion();
      });
    } else {
      renderCurrentQuestion();
    }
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

  // 2回以上やめようとした場合も中盤の覗き込みスケアを発動
  if (state.quitTapCount >= 2 && !state.hasPlayedMidScare) {
    state.hasPlayedMidScare = true;
    triggerJumpscare('peek');
  }
}

/* ==========================================================================
 * 8. 99%停止ローディング → 無音の溜め → クライマックス・ジャンプスケア → エンディング
 * ========================================================================== */

/** 99%停止ローディングから静寂の溜め・ジャンプスケアを経てエンディングへ移行する */
function startLoadingSequence() {
  clearStageTimers();
  hideFakeBanner();
  applyPhase(4, true);
  document.title = '診断中… 99%';

  showScreen(DOM.screenLoading);
  setLoadingProgress(0);
  DOM.loadingTitle.textContent = '診断中…';
  DOM.loadingStatus.textContent = 'あなたの深層タイプを分析しています…';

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

  // 1. 心音と環境音をピタッと止める「無音の溜め」
  const silenceStart = elapsed + 900;
  scheduleTimer(() => {
    hideFakeBanner();
    SoundEngine.stopAmbience();
    DOM.loadingTitle.textContent = '……';
    DOM.loadingStatus.textContent = 'あ、目が合った。';
    document.title = 'み つ け た';
  }, silenceStart);

  // 2. クライマックス・ジャンプスケア発動 → 暗転幕 → エンディング画面へ
  const scareStart = silenceStart + CONFIG.jumpscare.silenceBeforeClimaxMs;
  scheduleTimer(() => {
    triggerJumpscare('full', () => {
      DOM.blackoutCurtain.classList.add('is-active');
      scheduleTimer(() => {
        renderEndingScreen();
        DOM.blackoutCurtain.classList.remove('is-active');
      }, 650);
    });
  }, scareStart);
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

  if (resist >= resistMin) {
    return CONFIG.endings.find((e) => e.id === 'resist') || CONFIG.endings[0];
  }
  if (curious >= curiousMin) {
    return CONFIG.endings.find((e) => e.id === 'observer') || CONFIG.endings[0];
  }
  return CONFIG.endings.find((e) => e.id === 'obey') || CONFIG.endings[0];
}

/** エンディング画面を描画し、回収状況を保存・表示する */
function renderEndingScreen() {
  clearStageTimers();
  hideFakeBanner();
  hideJumpscare();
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
    p.textContent = formatDynamicText(line);
    DOM.endingBody.appendChild(p);
  });

  DOM.endingLog.textContent = `解析ログ：投影「${state.pickedItem}」／${ending.summaryNote}（拒否 ${state.resistAttempts}回）`;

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
