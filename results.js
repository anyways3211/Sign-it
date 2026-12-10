
// SIGN IT! — Dramatic results, host moderation, player comparison,
// live leaderboard and final-game podium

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
let currentPlayers = {};
let answerDecisions = {};
let answerGroups = {};
let resultsOverlay = null;
let resultsContent = null;
let reviewLocked = false;
let resultsAlreadyOpened = false;
let leaderboardUnsubscribe = null;
let podiumAlreadyShown = false;

const finishedScreen = document.getElementById("finishedScreen");

const PLAYER_COLOURS = [
  "#FF6B9D",
  "#62C6FF",
  "#FFD166",
  "#9B8CFF",
  "#68D391",
  "#FF9F5A",
  "#5DE0D0",
  "#E68BFF"
];


// --------------------------------------------------
// PLAYER COLOURS
// --------------------------------------------------

function getPlayerColour(playerId) {
  const text = String(playerId || "player");
  let hash = 0;

  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) - hash) + text.charCodeAt(i);
    hash |= 0;
  }

  return PLAYER_COLOURS[Math.abs(hash) % PLAYER_COLOURS.length];
}


function playerColour(playerId) {
  return currentPlayers[playerId]?.colour ||
    currentPlayers[playerId]?.color ||
    getPlayerColour(playerId);
}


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
      background: rgba(8, 9, 13, .97);
      overflow-y: auto;
      animation: resultsFadeIn .45s ease both;
    }

    .signit-results-inner {
      width: min(1100px, 100%);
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
      max-width: 650px;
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

    .signit-results-button:disabled {
      opacity: .55;
      cursor: wait;
      transform: none;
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

    /* PLAYER WORD COMPARISON */

    .signit-comparison {
      margin: 38px 0 24px;
      padding: 24px 18px;
      border: 1px solid #353b52;
      border-radius: 14px;
      background: #111522;
      text-align: left;
    }

    .signit-comparison-heading {
      text-align: center;
      margin-bottom: 24px;
    }

    .signit-comparison-heading h3 {
      color: #86C5FF;
      font-family: Nunito, sans-serif;
      font-size: 21px;
      font-weight: 900;
      margin: 0 0 7px;
      letter-spacing: 1px;
      text-transform: uppercase;
    }

    .signit-comparison-heading p {
      color: #9da6bf;
      font-size: 12px;
      margin: 0;
    }

    .signit-player-bars {
      display: flex;
      align-items: flex-end;
      justify-content: center;
      gap: 15px;
      min-height: 180px;
      overflow-x: auto;
      padding: 12px 4px 4px;
    }

    .signit-player-bar-column {
      flex: 1 1 110px;
      min-width: 95px;
      max-width: 180px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 9px;
    }

    .signit-player-bar-count {
      color: #fff;
      font-family: Nunito, sans-serif;
      font-size: 22px;
      font-weight: 900;
    }

    .signit-player-bar {
      width: 100%;
      min-height: 8px;
      display: flex;
      flex-direction: column-reverse;
      justify-content: flex-start;
      gap: 3px;
      padding: 5px;
      border-radius: 8px 8px 3px 3px;
      background: #202638;
      border-bottom: 4px solid var(--player-colour);
      transition: height .3s ease;
    }

    .signit-player-word {
      display: block;
      width: 100%;
      padding: 7px 5px;
      border-radius: 4px;
      background: color-mix(in srgb, var(--player-colour) 28%, #151927);
      border: 1px solid var(--player-colour);
      color: #fff;
      font-size: 10px;
      line-height: 1.2;
      font-weight: 900;
      text-align: center;
      text-transform: uppercase;
      overflow-wrap: anywhere;
    }

    .signit-player-word.not-counted {
      opacity: .45;
      text-decoration: line-through;
      text-decoration-thickness: 2px;
    }

    .signit-player-bar-name {
      color: var(--player-colour);
      font-size: 12px;
      font-weight: 900;
      letter-spacing: .5px;
      text-align: center;
      text-transform: uppercase;
      overflow-wrap: anywhere;
    }

    .signit-player-bar-caption {
      color: #8992a9;
      font-size: 10px;
      font-weight: 800;
      text-align: center;
    }

    .signit-comparison-legend {
      margin-top: 16px;
      color: #8992a9;
      font-size: 11px;
      text-align: center;
    }

    /* FINAL PODIUM */

    .signit-podium {
      display: flex;
      align-items: flex-end;
      justify-content: center;
      gap: 14px;
      max-width: 760px;
      margin: 45px auto 35px;
    }

    .signit-podium-place {
      flex: 1;
      min-width: 0;
      padding: 20px 12px;
      border: 2px solid #41475e;
      border-radius: 13px 13px 5px 5px;
      background: #171b2b;
      animation: podiumReveal .65s cubic-bezier(.2,.8,.2,1) both;
      overflow-wrap: anywhere;
    }

    .signit-podium-place.first {
      min-height: 230px;
      border-color: #FFD166;
      background: linear-gradient(180deg, #493a1c, #171b2b 80%);
      box-shadow: 0 0 30px rgba(255, 209, 102, .18);
    }

    .signit-podium-place.second {
      min-height: 185px;
      border-color: #AAB6C8;
      background: linear-gradient(180deg, #30394a, #171b2b 80%);
    }

    .signit-podium-place.third {
      min-height: 155px;
      border-color: #B77A55;
      background: linear-gradient(180deg, #422d27, #171b2b 80%);
    }

    .signit-podium-medal {
      font-size: 34px;
      margin-bottom: 12px;
    }

    .signit-podium-rank {
      color: #a9b0c5;
      font-size: 11px;
      font-weight: 900;
      letter-spacing: 2px;
      margin-bottom: 12px;
    }

    .signit-podium-name {
      color: #fff;
      font-family: Nunito, sans-serif;
      font-size: clamp(15px, 2.4vw, 23px);
      font-weight: 900;
      overflow-wrap: anywhere;
    }

    .signit-podium-score {
      margin-top: 12px;
      color: #FFD166;
      font-family: Nunito, sans-serif;
      font-size: 25px;
      font-weight: 900;
    }

    .signit-podium-place.first .signit-podium-rank {
      color: #FFD166;
    }

    .signit-podium-place.second .signit-podium-rank {
      color: #C7D1E0;
    }

    .signit-podium-place.third .signit-podium-rank {
      color: #D99B75;
    }

    .signit-game-complete-label {
      display: inline-block;
      margin: 8px 0 18px;
      padding: 9px 15px;
      border: 1px solid #86C5FF;
      border-radius: 6px;
      color: #86C5FF;
      font-size: 11px;
      font-weight: 900;
      letter-spacing: 3px;
    }

    @keyframes podiumReveal {
      from {
        opacity: 0;
        transform: translateY(35px) scale(.92);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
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
      .signit-comparison { padding: 18px 10px; }
      .signit-player-bars { justify-content: flex-start; }
      .signit-player-bar-column { min-width: 88px; }

      .signit-podium {
        gap: 7px;
        margin-top: 30px;
      }

      .signit-podium-place {
        padding: 15px 6px;
      }

      .signit-podium-place.first { min-height: 195px; }
      .signit-podium-place.second { min-height: 160px; }
      .signit-podium-place.third { min-height: 130px; }

      .signit-podium-medal { font-size: 25px; }
      .signit-podium-score { font-size: 19px; }
    }
  `;

  document.head.appendChild(style);
}


// --------------------------------------------------
// HOME LEADERBOARD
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
    colour: player.colour || player.color || getPlayerColour(id),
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
    name.style.borderLeft = `4px solid ${player.colour}`;
    name.style.paddingLeft = "9px";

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

  if (leaderboardUnsubscribe) leaderboardUnsubscribe();

  leaderboardUnsubscribe = onValue(
    ref(database, `rooms/${currentRoomCode}`),
    snapshot => {
      const room = snapshot.val() || {};

      currentPlayers = room.players || {};

      renderLeaderboard(room.players || {}, room.scores || {});

      // Automatically show the podium when Firebase marks the game finished.
      if (room.gameFinished === true) {
        showFinalPodium(room);
      }
    }
  );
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
// RESULTS OVERLAY
// --------------------------------------------------

function createResultsOverlay() {
  if (resultsOverlay) resultsOverlay.remove();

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
  resultsContent = resultsOverlay.querySelector("#signitResultsContent");
}


// --------------------------------------------------
// LOAD ROUND ANSWERS
// --------------------------------------------------

async function loadRoundAnswers(roomCode, roundNumber) {
  const roundPath = `rooms/${roomCode}/rounds/${roundNumber}`;

  const [
    answersByPlayerSnapshot,
    legacyAnswersSnapshot,
    playersSnapshot,
    reviewSnapshot
  ] = await Promise.all([
    get(ref(database, `${roundPath}/answersByPlayer`)),
    get(ref(database, `${roundPath}/answers`)),
    get(ref(database, `rooms/${roomCode}/players`)),
    get(ref(database, `${roundPath}/review`))
  ]);

  currentPlayers = playersSnapshot.val() || {};

  const answersByPlayer = answersByPlayerSnapshot.val() || {};
  const legacyAnswers = legacyAnswersSnapshot.val() || {};
  const collected = [];

  Object.entries(answersByPlayer).forEach(([playerId, playerAnswers]) => {
    Object.entries(playerAnswers || {}).forEach(([id, answer]) => {
      collected.push({
        id,
        text: String(answer.text || answer.answer || "").trim(),
        playerId: answer.playerId || playerId,
        playerName:
          answer.playerName ||
          currentPlayers[playerId]?.name ||
          "Player",
        submittedAt: answer.submittedAt || 0
      });
    });
  });

  Object.entries(legacyAnswers).forEach(([id, answer]) => {
    collected.push({
      id,
      text: String(answer.text || answer.answer || "").trim(),
      playerId: answer.playerId || "",
      playerName:
        answer.playerName ||
        currentPlayers[answer.playerId]?.name ||
        "Player",
      submittedAt: answer.submittedAt || 0
    });
  });

  const seen = new Set();

  currentAnswers = collected
    .filter(answer => {
      if (!answer.text) return false;

      const key = `${answer.playerId}:${answer.id}`;

      if (seen.has(key)) return false;

      seen.add(key);
      return true;
    })
    .sort((a, b) => Number(a.submittedAt || 0) - Number(b.submittedAt || 0));

  answerGroups = {};

  currentAnswers.forEach(answer => {
    const key = normaliseAnswer(answer.text);

    if (!answerGroups[key]) answerGroups[key] = [];

    answerGroups[key].push(answer);
  });

  const savedReview = reviewSnapshot.val() || {};

  answerDecisions = savedReview.decisions || {};
  reviewLocked = savedReview.finalized === true;

  currentAnswers.forEach(answer => {
    if (typeof answerDecisions[answer.id] === "undefined") {
      const group = answerGroups[normaliseAnswer(answer.text)];
      answerDecisions[answer.id] = group.length === 1;
    }
  });

  Object.values(answerGroups).forEach(group => {
    if (group.length <= 1) return;

    const accepted = group.filter(
      answer => answerDecisions[answer.id] === true
    );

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

  await update(
    ref(
      database,
      `rooms/${currentRoomCode}/rounds/${currentRoundNumber}/review`
    ),
    { decisions: answerDecisions }
  );
}


// --------------------------------------------------
// TOGGLE ANSWER ACCEPTANCE
// --------------------------------------------------

async function toggleAnswer(answer) {
  if (reviewLocked) return;

  const group = answerGroups[normaliseAnswer(answer.text)];
  const currentlyAccepted = answerDecisions[answer.id] === true;

  if (group.length > 1) {
    group.forEach(item => {
      answerDecisions[item.id] = false;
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
// PLAYER COMPARISON BARGRAPH
// --------------------------------------------------

function renderPlayerComparison(container) {
  if (!container) return;

  container.innerHTML = "";

  const section = document.createElement("section");
  section.className = "signit-comparison";

  const heading = document.createElement("div");
  heading.className = "signit-comparison-heading";
  heading.innerHTML = `
    <h3>PLAYER SHOWDOWN</h3>
    <p>Every word submitted this round, grouped by player.</p>
  `;

  const bars = document.createElement("div");
  bars.className = "signit-player-bars";

  const playerIds = Object.keys(currentPlayers);

  currentAnswers.forEach(answer => {
    if (answer.playerId && !playerIds.includes(answer.playerId)) {
      playerIds.push(answer.playerId);
    }
  });

  if (playerIds.length === 0) {
    const empty = document.createElement("p");
    empty.className = "signit-results-empty";
    empty.textContent = "No players have joined this room yet.";

    section.appendChild(empty);
    container.appendChild(section);
    return;
  }

  const playerData = playerIds.map(id => {
    const player = currentPlayers[id] || {};
    const answers = currentAnswers.filter(
      answer => answer.playerId === id
    );

    return {
      id,
      name: player.name || answers[0]?.playerName || "Player",
      colour: playerColour(id),
      answers
    };
  });

  playerData.sort((a, b) => b.answers.length - a.answers.length);

  playerData.forEach(player => {
    const column = document.createElement("div");
    column.className = "signit-player-bar-column";
    column.style.setProperty("--player-colour", player.colour);

    const count = document.createElement("div");
    count.className = "signit-player-bar-count";
    count.textContent = String(player.answers.length);

    const bar = document.createElement("div");
    bar.className = "signit-player-bar";

    player.answers.forEach(answer => {
      const word = document.createElement("div");
      const accepted = answerDecisions[answer.id] === true;

      word.className = `signit-player-word ${accepted ? "" : "not-counted"}`;
      word.textContent = answer.text;
      word.title = accepted ? "Accepted — 1 point" : "Not counted";

      bar.appendChild(word);
    });

    const name = document.createElement("div");
    name.className = "signit-player-bar-name";
    name.textContent = player.name;

    const caption = document.createElement("div");
    caption.className = "signit-player-bar-caption";
    caption.textContent =
      `${player.answers.length} ${player.answers.length === 1 ? "WORD" : "WORDS"}`;

    column.appendChild(count);
    column.appendChild(bar);
    column.appendChild(name);
    column.appendChild(caption);

    bars.appendChild(column);
  });

  const legend = document.createElement("div");
  legend.className = "signit-comparison-legend";
  legend.textContent =
    "Crossed-out words were not counted. Each accepted word earns one point.";

  section.appendChild(heading);
  section.appendChild(bars);
  section.appendChild(legend);

  container.appendChild(section);
}


// --------------------------------------------------
// RENDER HOST ANSWER CARDS
// --------------------------------------------------

function renderAnswerCards() {
  const grid = resultsContent.querySelector(".signit-answer-grid");
  if (!grid) return;

  grid.innerHTML = "";

  currentAnswers.forEach((answer, index) => {
    const accepted = answerDecisions[answer.id] === true;

    const card = document.createElement("button");
    card.type = "button";
    card.className = `signit-answer-card ${accepted ? "accepted" : "rejected"}`;
    card.style.animationDelay = `${index * 0.045}s`;
    card.disabled = reviewLocked;

    const word = document.createElement("span");
    word.className = "signit-answer-word";
    word.textContent = answer.text;

    const player = document.createElement("span");
    player.className = "signit-answer-player";
    player.textContent = answer.playerName;
    player.style.color = playerColour(answer.playerId);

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

  renderPlayerComparison(
    resultsContent.querySelector("#signitReviewComparison")
  );
}


// --------------------------------------------------
// DRAMATIC ANSWER REVEAL
// --------------------------------------------------

async function animateAnswerReveal() {
  resultsContent.innerHTML = `
    <div class="signit-results-progress">THE ANSWERS ARE COMING IN...</div>
    <div class="signit-answer-grid"></div>
  `;

  const grid = resultsContent.querySelector(".signit-answer-grid");

  for (const answer of currentAnswers) {
    const accepted = answerDecisions[answer.id] === true;

    const card = document.createElement("div");
    card.className = `signit-answer-card ${accepted ? "accepted" : "rejected"}`;

    const word = document.createElement("span");
    word.className = "signit-answer-word";
    word.textContent = answer.text;

    const player = document.createElement("span");
    player.className = "signit-answer-player";
    player.textContent = answer.playerName;
    player.style.color = playerColour(answer.playerId);

    card.appendChild(word);
    card.appendChild(player);

    grid.appendChild(card);

    await new Promise(resolve => window.setTimeout(resolve, 320));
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

    <div id="signitReviewComparison"></div>

    <p class="signit-review-hint">
      Blue = accepted. Pink strike-through = rejected.
      Each player has their own colour in the comparison below.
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
    const roomReference = ref(database, `rooms/${currentRoomCode}`);
    const roomSnapshot = await get(roomReference);
    const room = roomSnapshot.val() || {};

    if (room.hostId !== auth.currentUser?.uid) {
      throw new Error("Only the host can finalise round results.");
    }

    const scores = { ...(room.scores || {}) };
    const acceptedAnswers = [];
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

    const playerIds = new Set([
      ...Object.keys(room.players || {}),
      ...currentAnswers.map(answer => answer.playerId).filter(Boolean)
    ]);

    const playerResults = {};

    playerIds.forEach(playerId => {
      const ownAnswers = currentAnswers.filter(
        answer => answer.playerId === playerId
      );

      const answers = ownAnswers.map(answer => {
        const counted = answerDecisions[answer.id] === true;
        const duplicate =
          answerGroups[normaliseAnswer(answer.text)]?.length > 1;

        return {
          text: answer.text,
          counted,
          reason: counted
            ? "accepted"
            : duplicate
              ? "duplicate"
              : "host-rejected"
        };
      });

      const pointsEarned = answers.filter(
        answer => answer.counted
      ).length;

      playerResults[playerId] = {
        answers,
        pointsEarned,
        totalScore: Number(scores[playerId] || 0),
        finalized: true
      };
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
      [`rounds/${currentRoundNumber}/review`]: reviewData,
      [`rounds/${currentRoundNumber}/playerResults`]: playerResults
    });

    reviewLocked = true;

    showFinalAnswers();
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

    <div id="signitFinalComparison"></div>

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

  renderPlayerComparison(
    resultsContent.querySelector("#signitFinalComparison")
  );

  loadFinalLeaderboard();

  document.getElementById("signitBackToWheel")
    .addEventListener("click", () => {
      resultsOverlay?.remove();
      resultsOverlay = null;
      resultsContent = null;
      resultsAlreadyOpened = false;

      // On the final round, host-multiplayer.js intercepts this click
      // and finishes the game instead of starting another round.
      document.getElementById("nextRoundButton")?.click();
    });
}


// --------------------------------------------------
// FINAL LEADERBOARD
// --------------------------------------------------

async function loadFinalLeaderboard() {
  const list = resultsContent?.querySelector("#signitFinalLeaderboard");
  if (!list) return;

  const roomSnapshot = await get(
    ref(database, `rooms/${currentRoomCode}`)
  );

  const room = roomSnapshot.val() || {};
  const players = room.players || {};
  const scores = room.scores || {};

  const entries = Object.entries(players).map(([id, player]) => ({
    id,
    name: player.name || "Player",
    colour: player.colour || player.color || getPlayerColour(id),
    score: Number(scores[id] || 0)
  }));

  entries.sort(
    (a, b) => b.score - a.score || a.name.localeCompare(b.name)
  );

  list.innerHTML = "";

  entries.forEach((player, index) => {
    const item = document.createElement("li");
    item.className = "signit-leaderboard-row";

    const name = document.createElement("span");
    name.textContent = `${index + 1}. ${player.name}`;
    name.style.borderLeft = `4px solid ${player.colour}`;
    name.style.paddingLeft = "9px";

    const points = document.createElement("span");
    points.className = "signit-leaderboard-points";
    points.textContent =
      `${player.score} ${player.score === 1 ? "PT" : "PTS"}`;

    item.appendChild(name);
    item.appendChild(points);

    list.appendChild(item);
  });
}


// --------------------------------------------------
// FINAL GAME PODIUM
// --------------------------------------------------

function showFinalPodium(room) {
  if (podiumAlreadyShown || !room) return;

  podiumAlreadyShown = true;

  currentPlayers = room.players || {};

  const players = room.players || {};
  const scores = room.scores || {};

  const entries = Object.entries(players).map(([id, player]) => ({
    id,
    name: player.name || "Player",
    colour: player.colour || player.color || getPlayerColour(id),
    score: Number(scores[id] || 0)
  }));

  entries.sort(
    (a, b) => b.score - a.score || a.name.localeCompare(b.name)
  );

  createResultsOverlay();

  const totalRounds =
    Number(room.totalRounds) ||
    Number(room.currentRound?.number) ||
    0;

  const roundDescription = totalRounds
    ? `The ${totalRounds}-round game is complete. Here are the final scores.`
    : "The game is complete. Here are the final scores.";

  resultsContent.innerHTML = `
    <div class="signit-game-complete-label">GAME COMPLETE</div>

    <div class="signit-results-kicker">SIGN IT! — FINAL RESULTS</div>

    <h1 class="signit-results-title">THE CHAMPIONS</h1>

    <p class="signit-results-description">
      ${roundDescription}
    </p>

    <div id="signitFinalPodium" class="signit-podium"></div>

    <div class="signit-leaderboard">
      <h3>★ FINAL LEADERBOARD</h3>
      <ol class="signit-leaderboard-list" id="signitChampionsLeaderboard"></ol>
    </div>
  `;

  const podium = resultsContent.querySelector("#signitFinalPodium");

  if (entries.length === 0) {
    const empty = document.createElement("div");
    empty.className = "signit-results-empty";
    empty.textContent = "No players were recorded in this game.";

    podium.appendChild(empty);
  } else {
    // Display the podium in visual order: second, first, third.
    // Third place is automatically omitted when there are only two players.
    const visualOrder = [];

    if (entries.length >= 2) {
      visualOrder.push({
        player: entries[1],
        position: 2,
        label: "SECOND PLACE",
        medal: "🥈",
        className: "second"
      });
    }

    visualOrder.push({
      player: entries[0],
      position: 1,
      label: "CHAMPION",
      medal: "🏆",
      className: "first"
    });

    if (entries.length >= 3) {
      visualOrder.push({
        player: entries[2],
        position: 3,
        label: "THIRD PLACE",
        medal: "🥉",
        className: "third"
      });
    }

    visualOrder.forEach((place, index) => {
      const card = document.createElement("div");

      card.className =
        `signit-podium-place ${place.className}`;

      card.style.animationDelay = `${index * 0.2}s`;

      const medal = document.createElement("div");
      medal.className = "signit-podium-medal";
      medal.textContent = place.medal;

      const rank = document.createElement("div");
      rank.className = "signit-podium-rank";
      rank.textContent = place.label;

      const name = document.createElement("div");
      name.className = "signit-podium-name";
      name.textContent = place.player.name;
      name.style.color = place.player.colour;

      const score = document.createElement("div");
      score.className = "signit-podium-score";
      score.textContent =
        `${place.player.score} ${place.player.score === 1 ? "PT" : "PTS"}`;

      card.appendChild(medal);
      card.appendChild(rank);
      card.appendChild(name);
      card.appendChild(score);

      podium.appendChild(card);
    });
  }

  const leaderboard = resultsContent.querySelector(
    "#signitChampionsLeaderboard"
  );

  entries.forEach((player, index) => {
    const item = document.createElement("li");
    item.className = "signit-leaderboard-row";

    const name = document.createElement("span");
    name.textContent = `${index + 1}. ${player.name}`;
    name.style.borderLeft = `4px solid ${player.colour}`;
    name.style.paddingLeft = "9px";

    const points = document.createElement("span");
    points.className = "signit-leaderboard-points";
    points.textContent =
      `${player.score} ${player.score === 1 ? "PT" : "PTS"}`;

    item.appendChild(name);
    item.appendChild(points);

    leaderboard.appendChild(item);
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
          resultsOverlay?.remove();
          resultsOverlay = null;
          resultsContent = null;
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
        resultsContent = null;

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

    if (
      isFinished &&
      currentRoomCode &&
      !resultsAlreadyOpened &&
      !podiumAlreadyShown
    ) {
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
// GAME FINISHED EVENT
// --------------------------------------------------

async function handleGameFinished(event) {
  const eventRoomCode = event.detail?.roomCode;

  if (!eventRoomCode) return;

  currentRoomCode = eventRoomCode;

  try {
    const snapshot = await get(
      ref(database, `rooms/${currentRoomCode}`)
    );

    const room = snapshot.val() || {};

    if (room.gameFinished === true) {
      showFinalPodium(room);
    }
  } catch (error) {
    console.error("Could not load final game results:", error);
  }
}


// --------------------------------------------------
// ROOM READY
// --------------------------------------------------

function handleRoomReady(event) {
  currentRoomCode = event.detail?.roomCode || null;

  if (!currentRoomCode) return;

  podiumAlreadyShown = false;
  resultsAlreadyOpened = false;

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
  window.addEventListener("signit:gamefinished", handleGameFinished);

  await authenticationReady;

  const existingRoomCode =
    window.SignItMultiplayer?.getRoomCode();

  if (existingRoomCode) {
    currentRoomCode = existingRoomCode;
    listenForLeaderboard();
  }

  watchFinishedScreen();

  console.log("SIGN IT: Results, leaderboard and final podium ready.");
}

initialiseResults().catch(error => {
  console.error("SIGN IT: Results initialisation failed:", error);
});
