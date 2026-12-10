// SIGN IT! — Dramatic results, host moderation and leaderboard

import { auth, database, authenticationReady } from "./firebase.js";

import {
  ref,
  get,
  update,
  onValue
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js";

let currentRoomCode = null;
let currentRoundNumber = null;
let currentAnswers = [];
let answerDecisions = {};
let answerGroups = {};
let resultsOverlay = null;
let resultsContent = null;
let reviewLocked = false;
let resultsAlreadyOpened = false;
let leaderboardUnsubscribe = null;

const finishedScreen = document.getElementById("finishedScreen");
const wheelScreen = document.getElementById("wheelScreen");


// --------------------------------------------------
// STYLES
// --------------------------------------------------

function addResultsStyles() {
  if (document.getElementById("signItResultsStyles")) return;

  const style = document.createElement("style");
  style.id = "signItResultsStyles";

  style.textContent = `
    .signit-results-overlay {
      position: fixed;
      inset: 0;
      z-index: 99999;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background: rgba(8, 9, 13, 0.97);
      overflow-y: auto;
      animation: resultsFadeIn .45s ease both;
    }

    .signit-results-inner {
      width: min(1050px, 100%);
      margin: auto;
      text-align: center;
      color: #fff;
    }

    .signit-results-kicker {
      color: #86C5FF;
      font-size: 12px;
      font-weight: 900;
      letter-spacing: 4px;
      margin-bottom: 12px;
    }

    .signit-results-title {
      margin: 0 0 12px;
      font-family: Nunito, sans-serif;
      font-size: clamp(38px, 7vw, 76px);
      line-height: .95;
      font-weight: 900;
      color: #fff;
      text-transform: uppercase;
      text-shadow: 4px 4px 0 #E84FA8, 8px 8px 0 #5146C8;
    }

    .signit-results-description {
      color: #bfc4d5;
      margin: 20px auto 30px;
      max-width: 620px;
      line-height: 1.6;
    }

    .signit-answer-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 13px;
      margin: 28px 0;
      text-align: left;
    }

    .signit-answer-card {
      position: relative;
      min-height: 105px;
      padding: 18px;
      border: 2px solid #41475e;
      border-radius: 13px;
      background: #171b2b;
      color: #fff;
      cursor: pointer;
      text-align: left;
      opacity: 0;
      transform: translateY(24px) scale(.92);
      animation: answerPopIn .42s cubic-bezier(.2,.8,.2,1) forwards;
      transition: border-color .2s, background .2s, opacity .2s;
      overflow: hidden;
    }

    .signit-answer-card:hover {
      border-color: #86C5FF;
      background: #20273b;
    }

    .signit-answer-card.accepted {
      border-color: #86C5FF;
      background: #172b3e;
    }

    .signit-answer-card.rejected {
      border-color: #71334f;
      background: #211723;
      color: #85808d;
    }

    .signit-answer-word {
      display: block;
      position: relative;
      width: fit-content;
      max-width: 100%;
      overflow-wrap: anywhere;
      font-family: Nunito, sans-serif;
      font-size: 23px;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: .5px;
    }

    .signit-answer-card.rejected .signit-answer-word::after {
      content: "";
      position: absolute;
      left: -8%;
      top: 50%;
      width: 116%;
      height: 5px;
      border-radius: 5px;
      background: #ff397d;
      box-shadow: 0 0 8px #ff397d, 0 0 20px #ff397d;
      transform: rotate(-9deg) scaleX(0);
      transform-origin: left;
      animation: dramaticStrike .55s cubic-bezier(.2,.8,.2,1) forwards;
    }

    .signit-answer-player {
      display: block;
      margin-top: 9px;
      color: #a9b0c5;
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 1px;
      text-transform: uppercase;
    }

    .signit-answer-status {
      display: inline-block;
      margin-top: 12px;
      padding: 5px 8px;
      border-radius: 5px;
      background: #30364b;
      color: #d9e6ff;
      font-size: 10px;
      font-weight: 900;
      letter-spacing: 1px;
    }

    .signit-answer-card.rejected .signit-answer-status {
      background: #51243b;
      color: #ff8db5;
    }

    .signit-answer-card.accepted .signit-answer-status {
      background: #16435a;
      color: #9de3ff;
    }

    .signit-results-button {
      display: inline-block;
      border: 0;
      border-radius: 9px;
      padding: 16px 24px;
      margin: 12px 6px;
      background: #86C5FF;
      color: #08090d;
      font-family: Nunito, sans-serif;
      font-size: 14px;
      font-weight: 900;
      letter-spacing: 1px;
      cursor: pointer;
      text-transform: uppercase;
      transition: transform .2s, filter .2s;
    }

    .signit-results-button:hover {
      transform: translateY(-3px);
      filter: brightness(1.12);
    }

    .signit-results-button.secondary {
      background: #292f44;
      color: #fff;
    }

    .signit-final-answer {
      display: inline-block;
      margin: 8px;
      padding: 13px 18px;
      border: 2px solid #86C5FF;
      border-radius: 9px;
      background: #172b3e;
      color: #fff;
      font-family: Nunito, sans-serif;
      font-size: 20px;
      font-weight: 900;
      text-transform: uppercase;
      animation: finalAnswerReveal .5s ease both;
    }

    .signit-results-empty {
      color: #a9b0c5;
      padding: 30px;
      border: 1px dashed #41475e;
      border-radius: 12px;
    }

    .signit-leaderboard {
      margin-top: 24px;
      padding: 20px;
      border: 1px solid #353b52;
      border-radius: 12px;
      background: #111522;
    }

    .signit-leaderboard h3 {
      margin: 0 0 15px;
      color: #86C5FF;
      font-family: Nunito, sans-serif;
      font-size: 19px;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 1px;
    }

    .signit-leaderboard-list {
      display: grid;
      gap: 8px;
      padding: 0;
      margin: 0;
      list-style: none;
    }

    .signit-leaderboard-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 10px 12px;
      border-radius: 7px;
      background: #1c2233;
      color: #fff;
      font-weight: 800;
    }

    .signit-leaderboard-points {
      color: #ffd76b;
      font-family: Nunito, sans-serif;
      font-weight: 900;
      white-space: nowrap;
    }

    .signit-results-progress {
      color: #9da6bf;
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 1px;
      margin-top: 18px;
    }

    .signit-review-hint {
      color: #a9b0c5;
      font-size: 12px;
      margin-top: 12px;
    }

    .signit-leaderboard-home {
      margin-top: 20px;
      padding: 18px;
      border: 1px solid #353b52;
      border-radius: 12px;
      background: #111522;
    }

    .signit-leaderboard-home h3 {
      margin: 0 0 12px;
      color: #86C5FF;
      font-family: Nunito, sans-serif;
      font-size: 16px;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 1px;
    }

    .signit-leaderboard-home .signit-leaderboard-list {
      gap: 6px;
    }

    @keyframes resultsFadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    @keyframes answerPopIn {
      to { opacity: 1; transform: translateY(0) scale(1); }
    }

    @keyframes dramaticStrike {
      to { transform: rotate(-9deg) scaleX(1); }
    }

    @keyframes finalAnswerReveal {
      from { opacity: 0; transform: scale(.7) rotate(-4deg); }
      to { opacity: 1; transform: scale(1) rotate(0); }
    }

    @media (max-width: 600px) {
      .signit-results-overlay { padding: 14px; }
      .signit-answer-grid { grid-template-columns: 1fr; }
      .signit-results-title { font-size: 42px; }
    }
  `;

  document.head.appendChild(style);
}


// --------------------------------------------------
// LEADERBOARD ON HOME SCREEN
// --------------------------------------------------

function createHomeLeaderboard() {
  if (document.getElementById("signitHomeLeaderboard")) return;

  const sidePanel = document.querySelector(".side-panel");
  if (!sidePanel) return;

  const section = document.createElement("section");
  section.id = "signitHomeLeaderboard";
  section.className = "signit-leaderboard-home";

  section.innerHTML = `
    <h3>★ LEADERBOARD</h3>
    <ol class="signit-leaderboard-list">
      <li class="empty-player-message">Create a room to see scores.</li>
    </ol>
  `;

  sidePanel.appendChild(section);
}


function renderLeaderboard(players, scores) {
  const list = document.querySelector(
    "#signitHomeLeaderboard .signit-leaderboard-list"
  );

  if (!list) return;

  const entries = Object.entries(players || {}).map(([id, player]) => ({
    id,
    name: player.name || "Player",
    score: Number((scores || {})[id] || 0)
  }));

  entries.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

  list.innerHTML = "";

  if (entries.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty-player-message";
    empty.textContent = "Waiting for players to join...";
    list.appendChild(empty);
    return;
  }

  entries.forEach((player, index) => {
    const item = document.createElement("li");
    item.className = "signit-leaderboard-row";

    const name = document.createElement("span");
    name.textContent = `${index + 1}. ${player.name}`;

    const points = document.createElement("span");
    points.className = "signit-leaderboard-points";
    points.textContent = `${player.score} ${player.score === 1 ? "PT" : "PTS"}`;

    item.appendChild(name);
    item.appendChild(points);
    list.appendChild(item);
  });
}


function listenForLeaderboard() {
  if (!currentRoomCode) return;

  if (leaderboardUnsubscribe) {
    leaderboardUnsubscribe();
  }

  const roomReference = ref(database, `rooms/${currentRoomCode}`);

  leaderboardUnsubscribe = onValue(roomReference, snapshot => {
    const room = snapshot.val() || {};

    renderLeaderboard(
      room.players || {},
      room.scores || {}
    );
  });
}


// --------------------------------------------------
// NORMALISE ANSWERS
// --------------------------------------------------

function normaliseAnswer(answer) {
  return String(answer || "")
    .trim()
    .toLocaleLowerCase()
    .replace(/\s+/g, " ");
}


// --------------------------------------------------
// CREATE RESULTS OVERLAY
// --------------------------------------------------

function createResultsOverlay() {
  if (resultsOverlay) {
    resultsOverlay.remove();
  }

  resultsOverlay = document.createElement("div");
  resultsOverlay.className = "signit-results-overlay";

  resultsOverlay.innerHTML = `
    <div class="signit-results-inner">
      <div class="signit-results-kicker">SIGN IT! — ROUND RESULTS</div>
      <h1 class="signit-results-title">THE VERDICT</h1>
      <p class="signit-results-description">
        Every answer is in. Review the submissions and decide which signs count.
        Click an answer to accept or reject it.
      </p>
      <div id="signitResultsContent"></div>
    </div>
  `;

  document.body.appendChild(resultsOverlay);

  resultsContent = resultsOverlay.querySelector(
    "#signitResultsContent"
  );
}


// --------------------------------------------------
// LOAD ANSWERS
// --------------------------------------------------

async function loadRoundAnswers(roomCode, roundNumber) {
  const answersReference = ref(
    database,
    `rooms/${roomCode}/rounds/${roundNumber}/answers`
  );

  const playersReference = ref(
    database,
    `rooms/${roomCode}/players`
  );

  const [answersSnapshot, playersSnapshot] = await Promise.all([
    get(answersReference),
    get(playersReference)
  ]);

  const rawAnswers = answersSnapshot.val() || {};
  const players = playersSnapshot.val() || {};

  currentAnswers = Object.entries(rawAnswers).map(([id, answer]) => ({
    id,
    text: String(answer.text || answer.answer || "").trim(),
    playerId: answer.playerId || "",
    playerName:
      answer.playerName ||
      players[answer.playerId]?.name ||
      "Player",
    submittedAt: answer.submittedAt || 0
  })).filter(answer => answer.text);

  currentAnswers.sort((a, b) => {
    return Number(a.submittedAt || 0) - Number(b.submittedAt || 0);
  });

  answerGroups = {};

  currentAnswers.forEach(answer => {
    const normalised = normaliseAnswer(answer.text);

    if (!answerGroups[normalised]) {
      answerGroups[normalised] = [];
    }

    answerGroups[normalised].push(answer);
  });

  const reviewReference = ref(
    database,
    `rooms/${roomCode}/rounds/${roundNumber}/review`
  );

  const reviewSnapshot = await get(reviewReference);
  const savedReview = reviewSnapshot.val() || {};

  answerDecisions = savedReview.decisions || {};
  reviewLocked = savedReview.finalized === true;

  // First-time defaults:
  // Unique answers are accepted.
  // Identical answers are all rejected until the host chooses one.
  currentAnswers.forEach(answer => {
    if (typeof answerDecisions[answer.id] === "undefined") {
      const group = answerGroups[normaliseAnswer(answer.text)];
      answerDecisions[answer.id] = group.length === 1;
    }
  });

  // Make sure only one submission in a duplicate group can be accepted.
  Object.values(answerGroups).forEach(group => {
    if (group.length <= 1) return;

    const accepted = group.filter(answer => answerDecisions[answer.id] === true);

    if (accepted.length > 1) {
      group.forEach(answer => {
        answerDecisions[answer.id] = false;
      });
    }
  });

  if (!savedReview.decisions && !reviewLocked) {
    await saveDecisions();
  }
}


// --------------------------------------------------
// SAVE HOST DECISIONS
// --------------------------------------------------

async function saveDecisions() {
  if (!currentRoomCode || currentRoundNumber === null || reviewLocked) return;

  const decisionsReference = ref(
    database,
    `rooms/${currentRoomCode}/rounds/${currentRoundNumber}/review`
  );

  await update(decisionsReference, {
    decisions: answerDecisions
  });
}


// --------------------------------------------------
// TOGGLE ANSWER ACCEPTANCE
// --------------------------------------------------

async function toggleAnswer(answer) {
  if (reviewLocked) return;

  const group = answerGroups[normaliseAnswer(answer.text)];
  const currentlyAccepted = answerDecisions[answer.id] === true;

  if (group.length > 1) {
    // Only one person can score for an identical answer.
    group.forEach(groupAnswer => {
      answerDecisions[groupAnswer.id] = false;
    });

    if (!currentlyAccepted) {
      answerDecisions[answer.id] = true;
    }
  } else {
    answerDecisions[answer.id] = !currentlyAccepted;
  }

  await saveDecisions();
  renderAnswerCards();
}


// --------------------------------------------------
// RENDER ANSWER CARDS
// --------------------------------------------------

function renderAnswerCards() {
  const grid = resultsContent.querySelector(".signit-answer-grid");
  if (!grid) return;

  grid.innerHTML = "";

  currentAnswers.forEach((answer, index) => {
    const accepted = answerDecisions[answer.id] === true;

    const card = document.createElement("button");
    card.type = "button";

    card.className =
      `signit-answer-card ${accepted ? "accepted" : "rejected"}`;

    card.style.animationDelay = `${index * 0.045}s`;
    card.disabled = reviewLocked;

    const word = document.createElement("span");
    word.className = "signit-answer-word";
    word.textContent = answer.text;

    const player = document.createElement("span");
    player.className = "signit-answer-player";
    player.textContent = answer.playerName;

    const status = document.createElement("span");
    status.className = "signit-answer-status";

    const group = answerGroups[normaliseAnswer(answer.text)];
    const duplicate = group.length > 1;

    if (accepted) {
      status.textContent = "✓ ACCEPTED — 1 POINT";
    } else if (duplicate) {
      status.textContent = "DUPLICATE / REJECTED";
    } else {
      status.textContent = "REJECTED — 0 POINTS";
    }

    card.appendChild(word);
    card.appendChild(player);
    card.appendChild(status);

    card.addEventListener("click", () => {
      toggleAnswer(answer).catch(error => {
        console.error("Could not update answer decision:", error);
      });
    });

    grid.appendChild(card);
  });
}


// --------------------------------------------------
// REVEAL ANSWERS ONE BY ONE
// --------------------------------------------------

async function animateAnswerReveal() {
  resultsContent.innerHTML = `
    <div class="signit-results-progress">
      THE ANSWERS ARE COMING IN...
    </div>
    <div class="signit-answer-grid"></div>
  `;

  const grid = resultsContent.querySelector(".signit-answer-grid");

  for (let i = 0; i < currentAnswers.length; i++) {
    const answer = currentAnswers[i];
    const accepted = answerDecisions[answer.id] === true;

    const card = document.createElement("div");
    card.className =
      `signit-answer-card ${accepted ? "accepted" : "rejected"}`;

    card.style.animationDelay = "0s";

    const word = document.createElement("span");
    word.className = "signit-answer-word";
    word.textContent = answer.text;

    const player = document.createElement("span");
    player.className = "signit-answer-player";
    player.textContent = answer.playerName;

    card.appendChild(word);
    card.appendChild(player);
    grid.appendChild(card);

    await new Promise(resolve => window.setTimeout(resolve, 320));

    if (!accepted) {
      card.classList.add("rejected");
    }
  }

  await new Promise(resolve => window.setTimeout(resolve, 550));

  showReviewControls();
}


// --------------------------------------------------
// HOST REVIEW CONTROLS
// --------------------------------------------------

function showReviewControls() {
  resultsContent.innerHTML = `
    <p class="signit-results-description">
      Click any answer to change its result. For duplicates, choose which
      player's submission should receive the single available point.
    </p>

    <div class="signit-answer-grid"></div>

    <p class="signit-review-hint">
      Blue = accepted. Pink strike-through = rejected.
    </p>

    <div>
      <button class="signit-results-button" id="signitFinaliseButton">
        REVEAL FINAL ANSWERS
      </button>
    </div>
  `;

  renderAnswerCards();

  document.getElementById("signitFinaliseButton")
    .addEventListener("click", finaliseResults);
}


// --------------------------------------------------
// FINALISE AND AWARD POINTS
// --------------------------------------------------

async function finaliseResults() {
  if (reviewLocked) {
    showFinalAnswers();
    return;
  }

  const button = document.getElementById("signitFinaliseButton");
  if (button) {
    button.disabled = true;
    button.textContent = "COUNTING THE POINTS...";
  }

  try {
    const roomReference = ref(
      database,
      `rooms/${currentRoomCode}`
    );

    const roomSnapshot = await get(roomReference);
    const room = roomSnapshot.val() || {};

    if (room.hostId !== auth.currentUser?.uid) {
      throw new Error("Only the host can finalise round results.");
    }

    const scores = { ...(room.scores || {}) };
    const acceptedAnswers = [];

    // One accepted answer per normalised word.
    const acceptedGroups = new Set();

    currentAnswers.forEach(answer => {
      if (answerDecisions[answer.id] !== true) return;

      const groupKey = normaliseAnswer(answer.text);

      if (acceptedGroups.has(groupKey)) return;

      acceptedGroups.add(groupKey);
      acceptedAnswers.push(answer);

      if (answer.playerId) {
        scores[answer.playerId] =
          Number(scores[answer.playerId] || 0) + 1;
      }
    });

    const reviewData = {
      decisions: answerDecisions,
      finalized: true,
      finalizedAt: Date.now(),
      acceptedAnswers: acceptedAnswers.map(answer => ({
        answerId: answer.id,
        text: answer.text,
        playerId: answer.playerId,
        playerName: answer.playerName
      }))
    };

    await update(roomReference, {
      scores,
      [`rounds/${currentRoundNumber}/review`]: reviewData
    });

    reviewLocked = true;

    showFinalAnswers();

    // Refresh the home leaderboard immediately.
    renderLeaderboard(room.players || {}, scores);

  } catch (error) {
    console.error("Could not finalise results:", error);

    if (button) {
      button.disabled = false;
      button.textContent = "TRY AGAIN";
    }

    const message = document.createElement("p");
    message.className = "signit-results-description";
    message.textContent =
      "There was a problem saving the results. Please try again.";

    resultsContent.appendChild(message);
  }
}


// --------------------------------------------------
// FINAL ANSWER REVEAL
// --------------------------------------------------

function showFinalAnswers() {
  const acceptedAnswers = currentAnswers.filter(
    answer => answerDecisions[answer.id] === true
  );

  resultsContent.innerHTML = `
    <div class="signit-results-kicker">THE FINAL VERDICT</div>
    <h2 class="signit-results-title">THE WINNERS!</h2>
    <p class="signit-results-description">
      These are the accepted original signs. Each one earns one point.
    </p>

    <div id="signitFinalAnswers"></div>

    <div class="signit-leaderboard">
      <h3>★ CURRENT LEADERBOARD</h3>
      <ol class="signit-leaderboard-list" id="signitFinalLeaderboard"></ol>
    </div>

    <button class="signit-results-button" id="signitBackToWheel">
      BACK TO THE WHEEL
    </button>
  `;

  const finalAnswers = resultsContent.querySelector("#signitFinalAnswers");

  if (acceptedAnswers.length === 0) {
    const empty = document.createElement("div");
    empty.className = "signit-results-empty";
    empty.textContent = "No answers were accepted this round.";
    finalAnswers.appendChild(empty);
  } else {
    acceptedAnswers.forEach((answer, index) => {
      const item = document.createElement("span");
      item.className = "signit-final-answer";
      item.style.animationDelay = `${index * 0.12}s`;
      item.textContent = `${answer.text} — ${answer.playerName}`;
      finalAnswers.appendChild(item);
    });
  }

  loadFinalLeaderboard();

  document.getElementById("signitBackToWheel")
    .addEventListener("click", () => {
      if (resultsOverlay) {
        resultsOverlay.remove();
        resultsOverlay = null;
      }

      resultsAlreadyOpened = false;

      const nextButton = document.getElementById("nextRoundButton");
      if (nextButton) {
        nextButton.click();
      }
    });
}


async function loadFinalLeaderboard() {
  const list = resultsContent.querySelector("#signitFinalLeaderboard");
  if (!list) return;

  const roomSnapshot = await get(
    ref(database, `rooms/${currentRoomCode}`)
  );

  const room = roomSnapshot.val() || {};
  const players = room.players || {};
  const scores = room.scores || {};

  const entries = Object.entries(players).map(([id, player]) => ({
    name: player.name || "Player",
    score: Number(scores[id] || 0)
  }));

  entries.sort((a, b) => b.score - a.score);

  list.innerHTML = "";

  entries.forEach((player, index) => {
    const item = document.createElement("li");
    item.className = "signit-leaderboard-row";

    const name = document.createElement("span");
    name.textContent = `${index + 1}. ${player.name}`;

    const points = document.createElement("span");
    points.className = "signit-leaderboard-points";
    points.textContent = `${player.score} PTS`;

    item.appendChild(name);
    item.appendChild(points);
    list.appendChild(item);
  });
}


// --------------------------------------------------
// OPEN ROUND RESULTS
// --------------------------------------------------

async function openRoundResults() {
  if (resultsAlreadyOpened || !currentRoomCode) return;

  resultsAlreadyOpened = true;

  const roundText =
    document.getElementById("activeRoundNumber")?.textContent || "1";

  const roundMatch = roundText.match(/\d+/);
  currentRoundNumber = roundMatch ? Number(roundMatch[0]) : 1;

  try {
    await loadRoundAnswers(currentRoomCode, currentRoundNumber);

    createResultsOverlay();

    if (reviewLocked) {
      currentAnswers.forEach(answer => {
        if (typeof answerDecisions[answer.id] === "undefined") {
          answerDecisions[answer.id] = false;
        }
      });

      showFinalAnswers();
      return;
    }

    if (currentAnswers.length === 0) {
      resultsContent.innerHTML = `
        <div class="signit-results-empty">
          No answers were submitted this round.
        </div>
        <button class="signit-results-button" id="signitEmptyBack">
          BACK TO THE WHEEL
        </button>
      `;

      document.getElementById("signitEmptyBack")
        .addEventListener("click", () => {
          resultsOverlay.remove();
          resultsOverlay = null;
          resultsAlreadyOpened = false;
          document.getElementById("nextRoundButton")?.click();
        });

      return;
    }

    await animateAnswerReveal();

  } catch (error) {
    console.error("Could not load round results:", error);

    createResultsOverlay();

    resultsContent.innerHTML = `
      <div class="signit-results-empty">
        Couldn't load the answers. Check the Firebase connection and try again.
      </div>
      <button class="signit-results-button" id="signitRetryResults">
        TRY AGAIN
      </button>
    `;

    document.getElementById("signitRetryResults")
      .addEventListener("click", () => {
        resultsAlreadyOpened = false;
        resultsOverlay?.remove();
        resultsOverlay = null;
        openRoundResults();
      });
  }
}


// --------------------------------------------------
// WATCH FOR THE END OF A ROUND
// --------------------------------------------------

function watchFinishedScreen() {
  if (!finishedScreen) return;

  const observer = new MutationObserver(() => {
    const isFinished = finishedScreen.classList.contains("active");

    if (isFinished && currentRoomCode && !resultsAlreadyOpened) {
      // Give the host's multiplayer controller a moment to publish
      // the finished state before we load the submissions.
      window.setTimeout(openRoundResults, 450);
    }

    if (!isFinished) {
      resultsAlreadyOpened = false;
    }
  });

  observer.observe(finishedScreen, {
    attributes: true,
    attributeFilter: ["class"]
  });
}


// --------------------------------------------------
// ROOM READY
// --------------------------------------------------

function handleRoomReady(event) {
  currentRoomCode = event.detail?.roomCode || null;

  if (!currentRoomCode) return;

  createHomeLeaderboard();
  listenForLeaderboard();
}


// --------------------------------------------------
// INITIALISE
// --------------------------------------------------

async function initialiseResults() {
  addResultsStyles();
  createHomeLeaderboard();

  window.addEventListener("signit:roomready", handleRoomReady);

  await authenticationReady;

  // Support a room that was created before this file finished loading.
  const existingRoomCode =
    window.SignItMultiplayer?.getRoomCode();

  if (existingRoomCode) {
    currentRoomCode = existingRoomCode;
    listenForLeaderboard();
  }

  watchFinishedScreen();

  console.log("SIGN IT: Results and leaderboard ready.");
}

initialiseResults().catch(error => {
  console.error("SIGN IT: Results initialisation failed:", error);
});