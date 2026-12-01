const STORAGE_KEY = "penguin-diary-entries-v1";

const moodInfo = {
  good: { label: "いい日", image: "images/mood-good.png" },
  normal: { label: "まぁまぁな日", image: "images/mood-normal.jpg" },
  bad: { label: "悪い日", image: "images/mood-bad.jpg" }
};

const today = getLocalDateString(new Date());
let selectedDate = today;
let selectedMood = null;
let statsPeriod = "all";
let entries = loadEntries();

const todayDate = document.getElementById("today-date");
const entryDateInput = document.getElementById("entry-date");
const moodQuestion = document.getElementById("mood-question");
const diaryText = document.getElementById("diary-text");
const saveButton = document.getElementById("save-button");
const saveMessage = document.getElementById("save-message");
const charCount = document.getElementById("char-count");
const diaryList = document.getElementById("diary-list");
const rankingMonth = document.getElementById("ranking-month");
const backupMessage = document.getElementById("backup-message");

todayDate.textContent = formatDate(today);
entryDateInput.value = today;
entryDateInput.max = today;
rankingMonth.value = today.slice(0, 7);

diaryText.addEventListener("input", () => {
  charCount.textContent = `${diaryText.value.length} / 1000`;
});

document.querySelectorAll(".mood-button").forEach(button => {
  button.addEventListener("click", () => selectMood(button.dataset.mood));
});

document.querySelectorAll(".stats-tab").forEach(button => {
  button.addEventListener("click", () => {
    statsPeriod = button.dataset.period;
    document.querySelectorAll(".stats-tab").forEach(tab =>
      tab.classList.toggle("active", tab.dataset.period === statsPeriod)
    );
    renderStats();
  });
});

rankingMonth.addEventListener("change", renderWordRanking);
saveButton.addEventListener("click", saveSelectedDate);

entryDateInput.addEventListener("change", () => {
  if (!entryDateInput.value) return;

  if (entryDateInput.value > today) {
    entryDateInput.value = today;
    backupMessage.textContent = "";
    saveMessage.textContent = "未来の日付には日記を作成できないよ。";
    return;
  }

  selectedDate = entryDateInput.value;
  loadSelectedDateIntoEditor();
});

document.getElementById("back-to-today").addEventListener("click", () => {
  selectedDate = today;
  entryDateInput.value = today;
  loadSelectedDateIntoEditor();
});

document.getElementById("export-button").addEventListener("click", exportBackup);
document.getElementById("import-file").addEventListener("change", importBackup);

render();

function getLocalDateString(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDate(dateString) {
  const [y, m, d] = dateString.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const weekdays = ["日", "月", "火", "水", "木", "金", "土"];
  return `${y}年${m}月${d}日（${weekdays[date.getDay()]}）`;
}

function loadEntries() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter(isValidEntry) : [];
  } catch {
    return [];
  }
}

function isValidEntry(entry) {
  return entry && typeof entry.date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(entry.date) &&
    Object.hasOwn(moodInfo, entry.mood) &&
    typeof entry.text === "string";
}

function persistEntries() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

function selectMood(mood) {
  selectedMood = mood;

  document.querySelectorAll(".mood-button").forEach(button => {
    const active = button.dataset.mood === mood;
    button.classList.toggle("selected", active);
    button.setAttribute("aria-pressed", active ? "true" : "false");
  });
}

function saveSelectedDate() {
  if (!selectedMood) {
    saveMessage.textContent = "先に日記の気分を選んでね。";
    return;
  }

  if (selectedDate > today) {
    saveMessage.textContent = "未来の日付には日記を作成できないよ。";
    return;
  }

  const existingIndex = entries.findIndex(entry => entry.date === selectedDate);
  const entry = {
    date: selectedDate,
    mood: selectedMood,
    text: diaryText.value.trim()
  };

  if (existingIndex >= 0) {
    entries[existingIndex] = entry;
  } else {
    entries.push(entry);
  }

  persistEntries();
  saveMessage.textContent = `${formatDate(selectedDate)} の日記を保存したよ！`;
  render();
}

function render() {
  renderStats();
  renderWordRanking();
  renderHistory();
  loadSelectedDateIntoEditor();
}

function loadSelectedDateIntoEditor() {
  const entry = entries.find(item => item.date === selectedDate);

  selectedMood = entry ? entry.mood : null;
  selectMood(selectedMood);

  diaryText.value = entry ? (entry.text || "") : "";
  charCount.textContent = `${diaryText.value.length} / 1000`;

  const isToday = selectedDate === today;

  moodQuestion.textContent = isToday
    ? "今日はどんな一日だった？"
    : `${formatDate(selectedDate)} はどんな一日だった？`;

  saveButton.textContent = entry
    ? (isToday ? "今日の日記を更新する" : "この日記を更新する")
    : (isToday ? "日記を保存する" : "この日の日記を保存する");

  saveMessage.textContent = "";
}

function renderStats() {
  const month = today.slice(0, 7);

  const targetEntries = statsPeriod === "month"
    ? entries.filter(entry => entry.date.startsWith(month))
    : entries;

  const counts = {
    good: 0,
    normal: 0,
    bad: 0
  };

  targetEntries.forEach(entry => counts[entry.mood]++);

  document.getElementById("good-count").textContent = counts.good;
  document.getElementById("normal-count").textContent = counts.normal;
  document.getElementById("bad-count").textContent = counts.bad;

  document.getElementById("stats-caption").textContent =
    statsPeriod === "month"
      ? `${month.replace("-", "年")}月の記録`
      : "これまでの全記録";
}

function renderWordRanking() {
  const month = rankingMonth.value;
  const list = document.getElementById("word-ranking");

  list.replaceChildren();

  if (!month) {
    addRankingEmpty(list, "集計する月を選んでね。");
    return;
  }

  const monthlyTexts = entries
    .filter(entry => entry.date.startsWith(month))
    .map(entry => entry.text)
    .filter(text => text.trim());

  const counts = new Map();

  monthlyTexts.forEach(text => {
    extractWords(text).forEach(word => {
      counts.set(word, (counts.get(word) || 0) + 1);
    });
  });

  const ranking = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ja"))
    .slice(0, 10);

  if (ranking.length === 0) {
    addRankingEmpty(list, "この月の日記には、まだ集計できる文章がないよ。");
    return;
  }

  ranking.forEach(([word, count], index) => {
    const item = document.createElement("li");

    const number = document.createElement("span");
    number.className = "rank-number";
    number.textContent = `${index + 1}`;

    const label = document.createElement("span");
    label.className = "rank-word";
    label.textContent = word;

    const total = document.createElement("span");
    total.className = "rank-count";
    total.textContent = `${count}回`;

    item.append(number, label, total);
    list.append(item);
  });
}

function extractWords(text) {
  const normalized = text.toLocaleLowerCase("ja").replace(
    /[！!？?。、,.「」『』（）()［］【】…・〜～\n\r\t]/g,
    " "
  );

  const stopWords = new Set([
    "する", "いる", "ある", "なる", "こと", "もの", "これ", "それ", "ため",
    "よう", "さん", "今日", "昨日", "明日", "自分", "私", "僕", "あなた",
    "そして", "でも", "から", "まで", "ので", "のに", "です", "ます",
    "した", "して", "だった", "けど", "など", "ここ", "そこ", "とても"
  ]);

  if (typeof Intl !== "undefined" && Intl.Segmenter) {
    const segmenter = new Intl.Segmenter("ja", {
      granularity: "word"
    });

    return [...segmenter.segment(normalized)]
      .filter(part => part.isWordLike)
      .map(part => part.segment.trim())
      .filter(word =>
        word.length >= 2 &&
        !stopWords.has(word) &&
        !/^[0-9０-９]+$/.test(word)
      );
  }

  return normalized.match(/[一-龠々〆ヵヶぁ-ゖァ-ヺー]{2,}|[a-z]{2,}/g) || [];
}

function addRankingEmpty(list, message) {
  const item = document.createElement("li");
  item.className = "ranking-empty";
  item.textContent = message;
  list.append(item);
}

function renderHistory() {
  const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date));

  document.getElementById("history-count").textContent = `${entries.length}件`;
  diaryList.replaceChildren();

  if (sorted.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "まだ日記がありません。今日の出来事を残してみよう！";
    diaryList.append(empty);
    return;
  }

  sorted.forEach(entry => {
    const mood = moodInfo[entry.mood] || moodInfo.normal;

    const article = document.createElement("article");
    article.className = "diary-entry";

    const face = document.createElement("img");
    face.className = "entry-face";
    face.src = mood.image;
    face.alt = `${mood.label}の写真`;

    const content = document.createElement("div");

    const date = document.createElement("p");
    date.className = "entry-date";
    date.textContent = formatDate(entry.date);

    const moodLabel = document.createElement("p");
    moodLabel.className = "entry-mood";
    moodLabel.textContent = mood.label;

    const text = document.createElement("p");
    text.className = "entry-text";
    text.textContent = entry.text || "（コメントなし）";

    content.append(date, moodLabel, text);

    const actions = document.createElement("div");
    actions.className = "entry-actions";

    const edit = document.createElement("button");
    edit.className = "small-button";
    edit.type = "button";
    edit.textContent = "編集";
    edit.addEventListener("click", () => editEntry(entry.date));

    const remove = document.createElement("button");
    remove.className = "small-button";
    remove.type = "button";
    remove.textContent = "削除";
    remove.addEventListener("click", () => deleteEntry(entry.date));

    actions.append(edit, remove);
    article.append(face, content, actions);
    diaryList.append(article);
  });
}

function editEntry(date) {
  const entry = entries.find(item => item.date === date);
  if (!entry) return;

  if (date === today) {
    selectMood(entry.mood);
    diaryText.value = entry.text || "";
    charCount.textContent = `${diaryText.value.length} / 1000`;
    saveMessage.textContent = "内容を編集して、保存ボタンを押してね。";

    document.querySelector(".today-panel").scrollIntoView({
      behavior: "smooth"
    });
  } else {
    const newText = prompt(`${formatDate(date)} の日記を編集`, entry.text || "");

    if (newText === null) return;

    entry.text = newText.trim().slice(0, 1000);
    persistEntries();
    render();
  }
}

function deleteEntry(date) {
  if (!confirm(`${formatDate(date)} の日記を削除する？`)) return;

  entries = entries.filter(entry => entry.date !== date);
  persistEntries();

  if (date === selectedDate) {
    loadSelectedDateIntoEditor();
  }

  saveMessage.textContent = "日記を削除したよ。";
  render();
}

function exportBackup() {
  const backup = {
    app: "penguin-diary",
    version: 1,
    exportedAt: new Date().toISOString(),
    entries
  };

  const blob = new Blob(
    [JSON.stringify(backup, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `penguin-diary-backup-${today}.json`;

  document.body.append(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
  backupMessage.textContent = "バックアップファイルを書き出したよ！";
}

async function importBackup(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  try {
    const parsed = JSON.parse(await file.text());
    const imported = Array.isArray(parsed) ? parsed : parsed.entries;

    if (!Array.isArray(imported) || !imported.every(isValidEntry)) {
      throw new Error("形式が正しくありません");
    }

    if (!confirm(
      "現在の日記にバックアップの内容を追加・統合します。同じ日付の日記はバックアップ側で上書きされます。続ける？"
    )) {
      event.target.value = "";
      return;
    }

    const merged = new Map(entries.map(entry => [entry.date, entry]));

    imported.forEach(entry => {
      merged.set(entry.date, {
        date: entry.date,
        mood: entry.mood,
        text: entry.text.slice(0, 1000)
      });
    });

    entries = [...merged.values()].sort((a, b) => a.date.localeCompare(b.date));

    persistEntries();
    render();

    backupMessage.textContent = `${imported.length}件のデータを読み込んだよ！`;
  } catch (error) {
    backupMessage.textContent = "読み込めなかったよ。正しいバックアップJSONか確認してね。";
  } finally {
    event.target.value = "";
  }
}