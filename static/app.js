let currentSolution = null;   // array of 81 numbers
let inputs = [];              // board inputs

const N = 9;

// ===== Timer =====
let timerSeconds = 0;
let timerHandle = null;
let timerRunning = false;

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function updateTimerUI() {
  const el = document.getElementById("timer");
  if (el) el.textContent = formatTime(timerSeconds);
}

function stopTimer() {
  if (!timerRunning) return;
  timerRunning = false;
  if (timerHandle) clearInterval(timerHandle);
  timerHandle = null;
}

function startTimer() {
  if (timerRunning) return;
  timerRunning = true;
  timerHandle = setInterval(() => {
    timerSeconds++;
    updateTimerUI();
  }, 1000);
}

function resetTimer() {
  stopTimer();
  timerSeconds = 0;
  updateTimerUI();
}

function ensureTimerStarted() {
  if (!timerRunning) startTimer();
}

// ===== UI helpers =====
function setMsg(text, kind = "muted") {
  const msg = document.getElementById("msg");
  if (!msg) return;
  msg.textContent = text || "";
  msg.style.color =
    kind === "ok" ? "#b7ffd3" :
    kind === "err" ? "#ffb7b7" :
    "#a9b3cc";
}

function idxToRC(i) {
  return { r: Math.floor(i / N), c: i % N };
}

function rcToIdx(r, c) {
  return r * N + c;
}

function readBoard() {
  return inputs.map(inp => {
    const v = inp.value.trim();
    return v === "" ? 0 : Number(v);
  });
}

function clearMarks() {
  inputs.forEach(inp => inp.classList.remove("bad", "good", "hinted"));
}

function clearFocusLine() {
  inputs.forEach(inp => inp.classList.remove("focusLine"));
}

function addFocusLine(index) {
  clearFocusLine();
  const { r, c } = idxToRC(index);
  for (let cc = 0; cc < N; cc++) inputs[rcToIdx(r, cc)].classList.add("focusLine");
  for (let rr = 0; rr < N; rr++) inputs[rcToIdx(rr, c)].classList.add("focusLine");
}

// ===== Validation =====
function getConflicts(board) {
  const bad = new Set();

  function markDuplicates(indices) {
    const seen = new Map(); // val -> firstIndex
    for (const i of indices) {
      const v = board[i];
      if (v === 0) continue;
      if (!seen.has(v)) seen.set(v, i);
      else {
        bad.add(i);
        bad.add(seen.get(v));
      }
    }
  }

  // rows
  for (let r = 0; r < N; r++) {
    const idxs = [];
    for (let c = 0; c < N; c++) idxs.push(rcToIdx(r, c));
    markDuplicates(idxs);
  }

  // cols
  for (let c = 0; c < N; c++) {
    const idxs = [];
    for (let r = 0; r < N; r++) idxs.push(rcToIdx(r, c));
    markDuplicates(idxs);
  }

  // 3x3 blocks
  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      const idxs = [];
      for (let r = br * 3; r < br * 3 + 3; r++) {
        for (let c = bc * 3; c < bc * 3 + 3; c++) idxs.push(rcToIdx(r, c));
      }
      markDuplicates(idxs);
    }
  }

  return bad;
}

function validateLive() {
  const board = readBoard();
  const badSet = getConflicts(board);

  // keep "good", clear only bad/hinted
  inputs.forEach(inp => inp.classList.remove("bad", "hinted"));
  badSet.forEach(i => inputs[i].classList.add("bad"));

  if (badSet.size > 0) setMsg("Masz konflikt(y) w wierszu/kolumnie/bloku (na czerwono).", "err");
  else setMsg("", "muted");

  const filled = board.every(v => v !== 0);
  if (filled && badSet.size === 0 && currentSolution) {
    let wrong = 0;
    for (let i = 0; i < 81; i++) if (board[i] !== currentSolution[i]) wrong++;

    if (wrong === 0) {
      stopTimer();
      setMsg(`Brawo! Sudoku rozwiązane ✅  Czas: ${formatTime(timerSeconds)}`, "ok");
      inputs.forEach(inp => inp.disabled = true);
      inputs.forEach(inp => inp.classList.add("good"));
    } else {
      setMsg("Plansza pełna, ale są błędy. Kliknij „Sprawdź”, by je wskazać.", "err");
    }
  }
}

function checkSolution() {
  if (!currentSolution) return;

  const board = readBoard();
  const badSet = getConflicts(board);

  inputs.forEach(inp => inp.classList.remove("bad", "good", "hinted"));

  if (badSet.size > 0) {
    badSet.forEach(i => inputs[i].classList.add("bad"));
    setMsg("Najpierw usuń konflikty (powtórzenia) zaznaczone na czerwono.", "err");
    return;
  }

  let filled = 0;
  let wrong = 0;

  for (let i = 0; i < 81; i++) {
    const v = board[i];
    if (v === 0) continue;
    filled++;
    if (v === currentSolution[i]) inputs[i].classList.add("good");
    else { inputs[i].classList.add("bad"); wrong++; }
  }

  if (filled < 81) {
    if (wrong === 0) setMsg("Na razie wszystko wygląda dobrze 🙂", "ok");
    else setMsg(`Masz ${wrong} błędnych pól (czerwone).`, "err");
    return;
  }

  if (wrong === 0) {
    stopTimer();
    setMsg(`Brawo! Sudoku rozwiązane ✅  Czas: ${formatTime(timerSeconds)}`, "ok");
    inputs.forEach(inp => inp.disabled = true);
  } else {
    setMsg(`Plansza pełna, ale masz ${wrong} błędów.`, "err");
  }
}

// ===== Hint & Reveal =====
function giveHint() {
  if (!currentSolution) return;

  const empties = [];
  for (let i = 0; i < 81; i++) {
    if (!inputs[i].disabled && inputs[i].value.trim() === "") empties.push(i);
  }

  if (empties.length === 0) {
    setMsg("Nie ma już pustych pól do podpowiedzi 🙂", "muted");
    return;
  }

  ensureTimerStarted();

  const pick = empties[Math.floor(Math.random() * empties.length)];
  inputs.forEach(inp => inp.classList.remove("hinted"));
  inputs[pick].value = String(currentSolution[pick]);
  inputs[pick].classList.add("hinted");

  validateLive();
}

function revealSolution() {
  if (!currentSolution) return;

  stopTimer();
  inputs.forEach(inp => inp.classList.remove("bad", "good", "hinted"));

  for (let i = 0; i < 81; i++) {
    inputs[i].value = String(currentSolution[i]);
    inputs[i].disabled = true;
  }

  setMsg("Pokazane rozwiązanie (timer zatrzymany).", "muted");
}

// ===== Game load =====
async function newGame() {
  setMsg("Generuję losowe sudoku…");
  resetTimer();

  const diffEl = document.getElementById("difficulty");
  const diff = diffEl ? diffEl.value : "easy";

  const res = await fetch(`/api/new?difficulty=${encodeURIComponent(diff)}`);
  if (!res.ok) {
    setMsg("Nie udało się pobrać sudoku (sprawdź serwer).", "err");
    return;
  }

  const data = await res.json();
  currentSolution = data.solution;

  const grid = document.getElementById("grid");
  grid.innerHTML = "";
  inputs = [];

  for (let i = 0; i < 81; i++) {
    const v = data.puzzle[i];

    const input = document.createElement("input");
    input.type = "text";
    input.inputMode = "numeric";
    input.maxLength = 1;

    if (v !== 0) {
      input.value = String(v);
      input.disabled = true;
    } else {
      input.value = "";
      input.disabled = false;

      input.addEventListener("input", () => {
        ensureTimerStarted();
        input.value = input.value.replace(/[^1-9]/g, "");
        validateLive();
      });

      input.addEventListener("keydown", (e) => {
        if (e.key === "Backspace") {
          ensureTimerStarted();
          setTimeout(validateLive, 0);
        }
      });
    }

    input.addEventListener("focus", () => addFocusLine(i));
    input.addEventListener("blur", () => clearFocusLine());

    grid.appendChild(input);
    inputs.push(input);
  }

  clearMarks();
  setMsg("Gotowe! Powodzenia 🙂", "muted");
}

document.addEventListener("DOMContentLoaded", () => {
  const diffEl = document.getElementById("difficulty");
  const newBtn = document.getElementById("newBtn");
  const checkBtn = document.getElementById("checkBtn");
  const hintBtn = document.getElementById("hintBtn");
  const revealBtn = document.getElementById("revealBtn");

  if (diffEl) diffEl.addEventListener("change", newGame);
  if (newBtn) newBtn.addEventListener("click", newGame);
  if (checkBtn) checkBtn.addEventListener("click", checkSolution);
  if (hintBtn) hintBtn.addEventListener("click", giveHint);
  if (revealBtn) revealBtn.addEventListener("click", revealSolution);

  updateTimerUI();
  newGame();
});
