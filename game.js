// =============================================
//  IMAGE HUNTER BATTLE — game.js
// =============================================

const TOTAL_ROUNDS = 5;

const QUIZ_TYPES = [
  { genre: "世界の国旗", prompt: "世界の国の国旗", hint: "この国旗はどの国のもの？", questionType: "国名" },
  { genre: "世界遺産", prompt: "世界遺産の有名な建物や遺跡", hint: "ここはどこ？", questionType: "場所名" },
  { genre: "世界の料理", prompt: "世界各国の伝統的な料理", hint: "これは何という料理？どの国のもの？", questionType: "料理名・国名" },
  { genre: "動物クイズ", prompt: "珍しい動物や野生動物", hint: "この動物は何？", questionType: "動物名" },
  { genre: "有名な絵画", prompt: "世界の有名な絵画", hint: "この絵のタイトルは？または作者は？", questionType: "タイトルまたは作者名" },
  { genre: "世界の乗り物", prompt: "世界各国の特徴的な乗り物や交通機関", hint: "これは何？どこの国のもの？", questionType: "乗り物名・国名" },
  { genre: "スポーツクイズ", prompt: "スポーツ選手や競技の場面", hint: "このスポーツは何？または選手名は？", questionType: "スポーツ名または選手名" },
  { genre: "自然の絶景", prompt: "世界の自然の絶景スポット", hint: "ここはどこの国・地域？", questionType: "地名・国名" },
  { genre: "有名な建物", prompt: "世界の有名な建築物や建物", hint: "この建物は何？どこにある？", questionType: "建物名または場所" },
  { genre: "楽器クイズ", prompt: "世界の伝統的な楽器や珍しい楽器", hint: "この楽器は何？", questionType: "楽器名" },
];

const state = {
  round: 1,
  scores: [0, 0],
  buzzedPlayer: 0,
  roundDone: false,
  currentQuiz: null,   // { genre, hint, questionType, imageUrl, correctAnswer }
  usedGenres: new Set(),
};

// ── API CALL ──────────────────────────────────
async function callClaude(messages, maxTokens = 800, systemPrompt = "") {
  const body = {
    model: "claude-sonnet-4-20250514",
    max_tokens: maxTokens,
    messages,
  };
  if (systemPrompt) body.system = systemPrompt;
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return data.content?.[0]?.text?.trim() || "";
}

// ── GENERATE QUIZ (image URL + correct answer) ──
async function generateQuiz() {
  // Pick a quiz type not recently used
  const available = QUIZ_TYPES.filter(t => !state.usedGenres.has(t.genre));
  const pool = available.length > 0 ? available : QUIZ_TYPES;
  const type = pool[Math.floor(Math.random() * pool.length)];
  state.usedGenres.add(type.genre);

  setLoadingText(`「${type.genre}」の画像を検索中...`);

  const prompt = `あなたは画像クイズゲームのAIです。
ジャンル: ${type.genre}
テーマ: ${type.prompt}

以下の形式で、実際にWeb上に存在する可能性が高い画像URLと正解を1つ提案してください。
画像URLはWikipedia, Wikimedia Commons, または有名な写真サイトの実際のURLを使ってください。

必ずこの形式のJSONだけを返してください（他の文章は不要）:
{
  "imageUrl": "https://upload.wikimedia.org/wikipedia/commons/...（実際のURL）",
  "correctAnswer": "正解の名前（日本語）",
  "hint": "問題のヒント文（例：この国旗はどの国のもの？）",
  "altText": "画像の説明"
}

Wikimedia CommonsのURLは以下の形式:
https://upload.wikimedia.org/wikipedia/commons/thumb/X/XX/filename.jpg/400px-filename.jpg

実在する有名なものを選んで、URLが実際に存在しそうなものを選んでください。`;

  try {
    const raw = await callClaude([{ role: "user", content: prompt }], 400);
    // Extract JSON
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("No JSON");
    const data = JSON.parse(match[0]);
    return {
      genre: type.genre,
      hint: type.hint,
      questionType: type.questionType,
      imageUrl: data.imageUrl,
      correctAnswer: data.correctAnswer,
      altText: data.altText || "",
    };
  } catch (e) {
    // Fallback: use curated examples
    return getFallbackQuiz(type);
  }
}

// Curated fallback quizzes (Wikimedia Commons URLs that are likely valid)
const FALLBACKS = [
  {
    genre: "世界の国旗",
    hint: "この国旗はどの国のもの？",
    questionType: "国名",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9a/Flag_of_Bulgaria.svg/400px-Flag_of_Bulgaria.svg.png",
    correctAnswer: "ブルガリア",
    altText: "ブルガリアの国旗",
  },
  {
    genre: "世界遺産",
    hint: "ここはどこ？",
    questionType: "場所名",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/10/Empire_State_Building_%28aerial_view%29.jpg/400px-Empire_State_Building_%28aerial_view%29.jpg",
    correctAnswer: "エンパイア・ステート・ビル（ニューヨーク）",
    altText: "エンパイア・ステート・ビル",
  },
  {
    genre: "動物クイズ",
    hint: "この動物は何？",
    questionType: "動物名",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3f/Bicolor_angelfish.jpg/400px-Bicolor_angelfish.jpg",
    correctAnswer: "キンチャクダイ",
    altText: "カラフルな熱帯魚",
  },
  {
    genre: "有名な絵画",
    hint: "この絵のタイトルは？または作者は？",
    questionType: "タイトルまたは作者名",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/ec/Mona_Lisa%2C_by_Leonardo_da_Vinci%2C_from_C2RMF_retouched.jpg/400px-Mona_Lisa%2C_by_Leonardo_da_Vinci%2C_from_C2RMF_retouched.jpg",
    correctAnswer: "モナ・リザ（レオナルド・ダ・ヴィンチ）",
    altText: "モナ・リザの絵画",
  },
  {
    genre: "自然の絶景",
    hint: "ここはどこの国・地域？",
    questionType: "地名・国名",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/13/Mount_Everest_as_seen_from_Drukair2_PLW_edit.jpg/400px-Mount_Everest_as_seen_from_Drukair2_PLW_edit.jpg",
    correctAnswer: "エベレスト（ネパール・チベット）",
    altText: "エベレスト山",
  },
];

let fallbackIndex = 0;
function getFallbackQuiz(type) {
  const fb = FALLBACKS[fallbackIndex % FALLBACKS.length];
  fallbackIndex++;
  return fb;
}

// ── JUDGE ANSWER ──────────────────────────────
async function judgeAnswer(userAnswer, quiz) {
  setLoadingText("回答を判定中...");
  const prompt = `画像クイズの答えを判定してください。

問題ジャンル: ${quiz.genre}
正解: ${quiz.correctAnswer}
ユーザーの回答: ${userAnswer}

ユーザーの回答が正解と同じか、または正解に十分近い（略称、別の言い方、スペルミスなど）かどうかを判定してください。

以下の形式のJSONだけを返してください:
{
  "correct": true または false,
  "message": "短い判定コメント（10文字以内）"
}`;

  try {
    const raw = await callClaude([{ role: "user", content: prompt }], 100);
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("No JSON");
    const data = JSON.parse(match[0]);
    return { correct: !!data.correct, message: data.message || "" };
  } catch {
    // Simple string match fallback
    const norm = (s) => s.toLowerCase().replace(/[\s\u3000・、。]/g, "");
    const correct = norm(userAnswer).includes(norm(quiz.correctAnswer.split("（")[0])) ||
                    norm(quiz.correctAnswer).includes(norm(userAnswer));
    return { correct, message: correct ? "正解！" : "不正解" };
  }
}

// ── UI HELPERS ────────────────────────────────
function showScreen(id) {
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  document.getElementById(id).classList.add("active");
}

function setLoadingText(text) {
  const el = document.getElementById("loading-text");
  if (el) el.textContent = text;
}

function showLoading() { showScreen("screen-loading"); }

function updateHUD() {
  document.getElementById("score-p1").textContent = state.scores[0];
  document.getElementById("score-p2").textContent = state.scores[1];
  document.getElementById("round-num").innerHTML = `${state.round}<span>/${TOTAL_ROUNDS}</span>`;
}

function resetBuzzButtons() {
  document.getElementById("buzz-p1").disabled = false;
  document.getElementById("buzz-p2").disabled = false;
}

function disableBuzzButtons() {
  document.getElementById("buzz-p1").disabled = true;
  document.getElementById("buzz-p2").disabled = true;
}

// ── GAME FLOW ─────────────────────────────────
const App = {

  async startGame() {
    state.round = 1;
    state.scores = [0, 0];
    state.usedGenres = new Set();
    await App.loadRound();
  },

  async loadRound() {
    state.roundDone = false;
    state.buzzedPlayer = 0;

    showLoading();

    // Close panels from previous round
    document.getElementById("answer-panel").classList.remove("open");
    const ro = document.getElementById("result-overlay");
    ro.classList.remove("open", "correct", "wrong", "nopoint");
    document.getElementById("answer-input").value = "";

    let quiz;
    try {
      quiz = await generateQuiz();
    } catch (e) {
      quiz = getFallbackQuiz(null);
    }
    state.currentQuiz = quiz;

    // Show game screen
    showScreen("screen-game");
    updateHUD();

    document.getElementById("genre-tag").textContent = `📷 ${quiz.genre} — ${quiz.questionType}を答えよ`;
    document.getElementById("hint-area").textContent = quiz.hint;

    // Load image
    const img = document.getElementById("quiz-image");
    const overlay = document.getElementById("image-overlay");
    img.classList.add("blurred");
    overlay.textContent = "読み込み中...";

    img.onload = () => {
      img.classList.remove("blurred");
      overlay.textContent = "";
    };
    img.onerror = () => {
      img.classList.add("blurred");
      overlay.textContent = "⚠ 画像を読み込めませんでした";
    };
    img.src = quiz.imageUrl;

    resetBuzzButtons();
  },

  buzz(player) {
    if (state.roundDone) return;
    state.buzzedPlayer = player;
    disableBuzzButtons();

    const panel = document.getElementById("answer-panel");
    panel.classList.add("open");
    const header = document.getElementById("answer-header");
    header.textContent = `P${player} 回答中... (${state.currentQuiz.questionType})`;
    header.className = `answer-header p${player}`;
    document.getElementById("answer-input").focus();
  },

  cancelBuzz() {
    state.buzzedPlayer = 0;
    document.getElementById("answer-panel").classList.remove("open");
    document.getElementById("answer-input").value = "";
    resetBuzzButtons();
  },

  async submitAnswer() {
    const answer = document.getElementById("answer-input").value.trim();
    if (!answer) return;

    document.getElementById("answer-panel").classList.remove("open");
    disableBuzzButtons();
    state.roundDone = true;

    // Show loading briefly
    showLoading();
    setLoadingText("回答を判定中...");

    let result;
    try {
      result = await judgeAnswer(answer, state.currentQuiz);
    } catch {
      result = { correct: false, message: "判定エラー" };
    }

    if (result.correct) {
      state.scores[state.buzzedPlayer - 1]++;
    }

    // Show result overlay
    showScreen("screen-game");
    updateHUD();

    const ro = document.getElementById("result-overlay");
    ro.classList.add("open");

    const isLast = state.round >= TOTAL_ROUNDS;
    const btnNext = document.getElementById("btn-next");

    if (result.correct) {
      ro.classList.add("correct");
      document.getElementById("result-icon").textContent = "✓";
      document.getElementById("result-text").textContent = `P${state.buzzedPlayer} 正解！`;
      document.getElementById("correct-answer-text").textContent =
        `正解: ${state.currentQuiz.correctAnswer}`;
      btnNext.textContent = isLast ? "結果を見る →" : "次のラウンド →";
    } else {
      ro.classList.add("wrong");
      document.getElementById("result-icon").textContent = "✗";
      document.getElementById("result-text").textContent = "不正解！";
      document.getElementById("correct-answer-text").textContent =
        `正解は: ${state.currentQuiz.correctAnswer}`;
      btnNext.textContent = isLast ? "結果を見る →" : "次のラウンド →";
    }
  },

  async nextRound() {
    const ro = document.getElementById("result-overlay");
    ro.classList.remove("open", "correct", "wrong", "nopoint");

    if (state.round >= TOTAL_ROUNDS) {
      App.showFinal();
    } else {
      state.round++;
      await App.loadRound();
    }
  },

  showFinal() {
    showScreen("screen-final");
    document.getElementById("final-score-p1").textContent = state.scores[0];
    document.getElementById("final-score-p2").textContent = state.scores[1];
    const winnerEl = document.getElementById("final-winner");
    if (state.scores[0] > state.scores[1]) {
      winnerEl.textContent = "PLAYER 1 の勝ち！";
    } else if (state.scores[1] > state.scores[0]) {
      winnerEl.textContent = "PLAYER 2 の勝ち！";
    } else {
      winnerEl.textContent = "引き分け！";
    }
  },

  async restart() {
    await App.startGame();
  },
};

// ── KEYBOARD SHORTCUTS ────────────────────────
document.addEventListener("keydown", (e) => {
  const panel = document.getElementById("answer-panel");
  const panelOpen = panel.classList.contains("open");

  if (!panelOpen) {
    if (e.key === "ArrowLeft" || e.key === "z" || e.key === "Z") App.buzz(1);
    if (e.key === "ArrowRight" || e.key === "/" ) App.buzz(2);
  } else {
    if (e.key === "Enter") App.submitAnswer();
    if (e.key === "Escape") App.cancelBuzz();
  }
});
