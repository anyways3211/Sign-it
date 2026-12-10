
// SIGN IT! — Phone player experience
// Each player's answers and final results are stored separately.

import { auth, database, authenticationReady } from "./firebase.js";

import {
  ref,
  get,
  set,
  push,
  onValue,
  onDisconnect,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js";

const $ = id => document.getElementById(id);

const joinPanel = $("joinPanel");
const waitingPanel = $("waitingPanel");
const roundPanel = $("roundPanel");
const finishedPanel = $("finishedPanel");

const joinForm = $("joinForm");
const roomCodeInput = $("roomCode");
const playerNameInput = $("playerName");
const joinButton = $("joinButton");
const joinMessage = $("joinMessage");

const connectionStatus = $("connectionStatus");
const waitingName = $("waitingName");
const waitingRoomCode = $("waitingRoomCode");
const waitingMessage = $("waitingMessage");

const playerRoundNumber = $("playerRoundNumber");
const playerHandshape = $("playerHandshape");
const playerTimer = $("playerTimer");

const answerForm = $("answerForm");
const answerInput = $("answerInput");
const answerButton = $("answerButton");
const answerCount = $("answerCount");
const answerList = $("answerList");
const answerMessage = $("answerMessage");

const finalAnswerCount = $("finalAnswerCount");
const playerRoundResults = $("playerRoundResults");
const playerTotalScore = $("playerTotalScore");

let currentRoomCode = "";
let currentPlayerName = "";
let currentRoundNumber = null;
let currentRoundData = null;

let playerAnswers = [];
let timerInterval = null;

let unsubscribeRound = null;
let unsubscribeAnswers = null;
let unsubscribeConnection = null;
let unsubscribePlayerResults = null;
let unsubscribePlayerScore = null;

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
// PLAYER COLOUR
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


// --------------------------------------------------
// ADD PHONE RESULTS STYLES
// --------------------------------------------------

function addPhoneResultsStyles() {
  if (document.getElementById("signItPhoneResultsStyles")) return;

  const style = document.createElement("style");
  style.id = "signItPhoneResultsStyles";

  style.textContent = `
    .player-result-summary {
      margin: 22px 0;
      padding: 20px;
      border: 1px solid #353b52;
      border-radius: 14px;
      background: #111522;
      text-align: center;
    }

    .player-result-summary h2 {
      margin: 0 0 12px;
      color: #86C5FF;
      font-size: 15px;
      font-weight: 900;
      letter-spacing: 2px;
    }

    .player-result-score {
      display: block;
      color: #FFD166;
      font-size: 54px;
      line-height: 1;
      font-weight: 900;
    }

    .player-result-score-label {
      display: block;
      margin-top: 7px;
      color: #a9b0c5;
      font-size: 11px;
      font-weight: 900;
      letter-spacing: 2px;
    }

    .player-result-words {
      display: grid;
      gap: 9px;
      margin: 20px 0;
      padding: 0;
      list-style: none;
      text-align: left;
    }

    .player-result-word {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      padding: 13px;
      border: 1px solid #41475e;
      border-radius: 9px;
      background: #171b2b;
      color: #fff;
    }

    .player-result-word-name {
      min-width: 0;
      overflow-wrap: anywhere;
      font-weight: 900;
      text-transform: uppercase;
    }

    .player-result-word-status {
      flex-shrink: 0;
      font-size: 10px;
      font-weight: 900;
      letter-spacing: .5px;
      text-align: right;
    }

    .player-result-word.counted {
      border-color: #68D391;
      background: rgba(104, 211, 145, .09);
    }

    .player-result-word.counted .player-result-word-status {
      color: #68D391;
    }

    .player-result-word.not-counted {
      border-color: #71334f;
      background: rgba(255, 57, 125, .07);
    }

    .player-result-word.not-counted .player-result-word-status {
      color: #ff8db5;
    }

    .player-result-explanation {
      display: block;
      margin-top: 4px;
      color: #929bb1;
      font-size: 10px;
      font-weight: 600;
      letter-spacing: 0;
    }

    .player-results-waiting {
      margin: 20px 0;
      padding: 18px;
      border: 1px dashed #41475e;
      border-radius: 10px;
      color: #a9b0c5;
      font-size: 13px;
      line-height: 1.5;
    }

    .player-result-empty {
      color: #a9b0c5;
      padding: 16px;
      text-align: center;
    }
  `;

  document.head.appendChild(style);
}


// --------------------------------------------------
// SCREEN MANAGEMENT
// --------------------------------------------------

function showPanel(panelToShow) {
  [joinPanel, waitingPanel, roundPanel, finishedPanel]
    .forEach(panel => panel.classList.add("hidden"));

  panelToShow.classList.remove("hidden");
}


// --------------------------------------------------
// CONNECTION STATUS
// --------------------------------------------------

function setConnectionStatus(connected) {
  connectionStatus.classList.remove("connected", "disconnected");

  connectionStatus.classList.add(
    connected ? "connected" : "disconnected"
  );

  connectionStatus.lastChild.textContent = connected
    ? " CONNECTED"
    : " RECONNECTING";
}


function listenForConnection() {
  unsubscribeConnection = onValue(
    ref(database, ".info/connected"),
    snapshot => {
      setConnectionStatus(snapshot.val() === true);
    }
  );
}


// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function cleanRoomCode(value) {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);
}


function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;

  return `${minutes}:${String(secs).padStart(2, "0")}`;
}


function roomPath(path = "") {
  return `rooms/${currentRoomCode}${path ? `/${path}` : ""}`;
}


function showJoinError(message) {
  joinMessage.textContent = message;
}


function showAnswerMessage(message) {
  answerMessage.textContent = message;
}


// --------------------------------------------------
// JOIN A ROOM
// --------------------------------------------------

async function joinRoom(event) {
  event.preventDefault();

  const roomCode = cleanRoomCode(roomCodeInput.value);
  const playerName = playerNameInput.value.trim();

  if (roomCode.length !== 6) {
    showJoinError("Please enter the six-character room code.");
    return;
  }

  if (!playerName) {
    showJoinError("Please enter your name.");
    return;
  }

  joinButton.disabled = true;
  showJoinError("Connecting to your game...");

  try {
    await authenticationReady;

    if (!auth.currentUser) {
      throw new Error("Player authentication is unavailable.");
    }

    currentRoomCode = roomCode;
    currentPlayerName = playerName;

    const roomReference = ref(database, roomPath());
    const roomSnapshot = await get(roomReference);

    if (!roomSnapshot.exists()) {
      showJoinError("That room doesn't exist. Check the code.");
      joinButton.disabled = false;
      return;
    }

    const roomData = roomSnapshot.val();

    if (roomData.status === "closed") {
      showJoinError("This game has already ended.");
      joinButton.disabled = false;
      return;
    }

    const playerId = auth.currentUser.uid;
    const colour = getPlayerColour(playerId);

    const playerReference = ref(
      database,
      roomPath(`players/${playerId}`)
    );

    await set(playerReference, {
      name: currentPlayerName,
      colour,
      joinedAt: serverTimestamp(),
      connected: true
    });

    onDisconnect(playerReference).update({
      connected: false
    });

    waitingName.textContent = currentPlayerName.toUpperCase();
    waitingRoomCode.textContent = currentRoomCode;

    showPanel(waitingPanel);

    listenForPlayerConnection();
    listenForRounds();

  } catch (error) {
    console.error("Could not join room:", error);
    showJoinError("Couldn't join the game. Please try again.");
    joinButton.disabled = false;
  }
}


// --------------------------------------------------
// PLAYER CONNECTION
// --------------------------------------------------

function listenForPlayerConnection() {
  const playerReference = ref(
    database,
    roomPath(`players/${auth.currentUser.uid}/connected`)
  );

  onValue(playerReference, snapshot => {
    waitingMessage.textContent = snapshot.val() === false
      ? "Connection interrupted. Reconnecting..."
      : "";
  });
}


// --------------------------------------------------
// LISTEN FOR THE HOST'S ROUND
// --------------------------------------------------

function listenForRounds() {
  const currentRoundReference = ref(
    database,
    roomPath("currentRound")
  );

  unsubscribeRound = onValue(
    currentRoundReference,
    snapshot => {
      const roundData = snapshot.val();

      if (!roundData) return;

      if (roundData.status === "active") {
        openPlayerRound(roundData);

      } else if (roundData.status === "finished") {
        finishPlayerRound();

      } else {
        currentRoundData = null;
        currentRoundNumber = null;

        stopPlayerTimer();
        stopRoundResultListeners();

        if (unsubscribeAnswers) {
          unsubscribeAnswers();
          unsubscribeAnswers = null;
        }

        showPanel(waitingPanel);
      }
    }
  );
}


// --------------------------------------------------
// OPEN A ROUND
// --------------------------------------------------

function openPlayerRound(roundData) {
  const newRoundNumber = Number(roundData.number);

  if (!newRoundNumber || !roundData.handshape || !roundData.endsAt) {
    return;
  }

  const isNewRound = newRoundNumber !== currentRoundNumber;

  currentRoundData = roundData;
  currentRoundNumber = newRoundNumber;

  playerRoundNumber.textContent = `ROUND ${currentRoundNumber}`;

  playerHandshape.src = `handshapes/${roundData.handshape}.png`;
  playerHandshape.alt = `Handshape ${roundData.handshape}`;

  if (isNewRound) {
    playerAnswers = [];
    answerList.innerHTML = "";
    answerCount.textContent = "0";
    answerMessage.textContent = "";
    answerInput.value = "";
    stopRoundResultListeners();
  }

  showPanel(roundPanel);

  answerInput.disabled = false;
  answerButton.disabled = false;

  listenForAnswers();
  startPlayerTimer();
}


// --------------------------------------------------
// PLAYER COUNTDOWN
// --------------------------------------------------

function startPlayerTimer() {
  stopPlayerTimer();

  function updateTimer() {
    if (!currentRoundData?.endsAt) return;

    const millisecondsLeft = currentRoundData.endsAt - Date.now();

    const secondsLeft = Math.max(
      0,
      Math.ceil(millisecondsLeft / 1000)
    );

    playerTimer.textContent = formatTime(secondsLeft);

    playerTimer.style.color = secondsLeft <= 10
      ? "var(--pink)"
      : "var(--yellow)";

    if (secondsLeft <= 0) {
      answerInput.disabled = true;
      answerButton.disabled = true;
      stopPlayerTimer();
    }
  }

  updateTimer();
  timerInterval = window.setInterval(updateTimer, 250);
}


function stopPlayerTimer() {
  if (timerInterval !== null) {
    window.clearInterval(timerInterval);
    timerInterval = null;
  }
}


// --------------------------------------------------
// SUBMIT ANSWERS
// --------------------------------------------------

async function submitAnswer(event) {
  event.preventDefault();

  if (!currentRoundData || currentRoundData.status !== "active") {
    showAnswerMessage("This round isn't accepting answers.");
    return;
  }

  const answer = answerInput.value.trim();
  if (!answer) return;

  if (Date.now() >= currentRoundData.endsAt) {
    answerInput.disabled = true;
    answerButton.disabled = true;
    showAnswerMessage("Time is up!");
    return;
  }

  answerButton.disabled = true;
  showAnswerMessage("Sending...");

  try {
    const latestRoundSnapshot = await get(
      ref(database, roomPath("currentRound"))
    );

    const latestRound = latestRoundSnapshot.val();

    if (
      !latestRound ||
      latestRound.status !== "active" ||
      Number(latestRound.number) !== currentRoundNumber ||
      Date.now() >= latestRound.endsAt
    ) {
      showAnswerMessage("Time is up!");
      answerInput.disabled = true;
      answerButton.disabled = true;
      return;
    }

    const playerId = auth.currentUser.uid;

    // Each player writes into their own answer folder.
    const answersReference = ref(
      database,
      roomPath(`rounds/${currentRoundNumber}/answersByPlayer/${playerId}`)
    );

    const newAnswerReference = push(answersReference);

    await set(newAnswerReference, {
      text: answer,
      playerId,
      playerName: currentPlayerName,
      submittedAt: serverTimestamp()
    });

    answerInput.value = "";
    showAnswerMessage("Answer added!");
    answerInput.focus();

  } catch (error) {
    console.error("Answer submission failed:", error);
    showAnswerMessage("Couldn't send that answer. Try again.");

  } finally {
    if (
      currentRoundData?.status === "active" &&
      Date.now() < currentRoundData.endsAt
    ) {
      answerButton.disabled = false;
    }
  }
}


// --------------------------------------------------
// DISPLAY ONLY THIS PLAYER'S ANSWERS
// --------------------------------------------------

function listenForAnswers() {
  if (unsubscribeAnswers) {
    unsubscribeAnswers();
    unsubscribeAnswers = null;
  }

  const playerId = auth.currentUser.uid;

  const answersReference = ref(
    database,
    roomPath(`rounds/${currentRoundNumber}/answersByPlayer/${playerId}`)
  );

  unsubscribeAnswers = onValue(
    answersReference,
    snapshot => {
      const answers = snapshot.val() || {};

      playerAnswers = Object.entries(answers)
        .sort((a, b) => {
          return (a[1].submittedAt || 0) - (b[1].submittedAt || 0);
        });

      answerCount.textContent = String(playerAnswers.length);
      answerList.innerHTML = "";

      playerAnswers.forEach(([, answer]) => {
        const item = document.createElement("li");
        item.textContent = answer.text;
        answerList.appendChild(item);
      });
    }
  );
}


// --------------------------------------------------
// STOP RESULT LISTENERS
// --------------------------------------------------

function stopRoundResultListeners() {
  if (unsubscribePlayerResults) {
    unsubscribePlayerResults();
    unsubscribePlayerResults = null;
  }

  if (unsubscribePlayerScore) {
    unsubscribePlayerScore();
    unsubscribePlayerScore = null;
  }
}


// --------------------------------------------------
// DISPLAY PRIVATE ROUND RESULTS
// --------------------------------------------------

function listenForMyRoundResults() {
  stopRoundResultListeners();

  const playerId = auth.currentUser.uid;

  const myResultsReference = ref(
    database,
    roomPath(`rounds/${currentRoundNumber}/playerResults/${playerId}`)
  );

  const myScoreReference = ref(
    database,
    roomPath(`scores/${playerId}`)
  );

  unsubscribePlayerResults = onValue(
    myResultsReference,
    snapshot => {
      const result = snapshot.val();

      if (!result || result.finalized !== true) {
        showResultsWaiting();
        return;
      }

      renderMyRoundResults(result);
    }
  );

  unsubscribePlayerScore = onValue(
    myScoreReference,
    snapshot => {
      const total = Number(snapshot.val() || 0);

      if (playerTotalScore) {
        playerTotalScore.textContent = String(total);
      }
    }
  );
}


function showResultsWaiting() {
  if (!playerRoundResults) return;

  playerRoundResults.innerHTML = `
    <div class="player-results-waiting">
      <strong>THE HOST IS CHECKING THE ANSWERS</strong>
      <br>
      Your results will appear here as soon as the host reveals the verdict.
    </div>
  `;
}


function renderMyRoundResults(result) {
  if (!playerRoundResults) return;

  const answers = result.answers || [];

  playerRoundResults.innerHTML = "";

  const summary = document.createElement("div");
  summary.className = "player-result-summary";

  const heading = document.createElement("h2");
  heading.textContent = "YOUR ROUND SCORE";

  const points = document.createElement("strong");
  points.className = "player-result-score";
  points.textContent = `+${Number(result.pointsEarned || 0)}`;

  const label = document.createElement("span");
  label.className = "player-result-score-label";
  label.textContent = "POINTS THIS ROUND";

  summary.appendChild(heading);
  summary.appendChild(points);
  summary.appendChild(label);

  const list = document.createElement("ul");
  list.className = "player-result-words";

  if (answers.length === 0) {
    const empty = document.createElement("li");
    empty.className = "player-result-empty";
    empty.textContent = "You didn't submit any answers this round.";
    list.appendChild(empty);
  }

  answers.forEach(answer => {
    const item = document.createElement("li");
    item.className = `player-result-word ${answer.counted ? "counted" : "not-counted"}`;

    const word = document.createElement("span");
    word.className = "player-result-word-name";
    word.textContent = answer.text;

    const status = document.createElement("span");
    status.className = "player-result-word-status";

    if (answer.counted) {
      status.textContent = "✓ +1 POINT";
    } else {
      status.textContent = "✕ NOT COUNTED";

      const explanation = document.createElement("span");
      explanation.className = "player-result-explanation";

      explanation.textContent = answer.reason === "duplicate"
        ? "Someone else submitted the same word."
        : "The host did not accept this answer.";

      status.appendChild(explanation);
    }

    item.appendChild(word);
    item.appendChild(status);
    list.appendChild(item);
  });

  playerRoundResults.appendChild(summary);
  playerRoundResults.appendChild(list);
}


// --------------------------------------------------
// FINISH THE ROUND
// --------------------------------------------------

function finishPlayerRound() {
  stopPlayerTimer();

  answerInput.disabled = true;
  answerButton.disabled = true;

  finalAnswerCount.textContent = String(playerAnswers.length);

  showPanel(finishedPanel);

  showResultsWaiting();
  listenForMyRoundResults();
}


// --------------------------------------------------
// EVENT LISTENERS
// --------------------------------------------------

joinForm.addEventListener("submit", joinRoom);
answerForm.addEventListener("submit", submitAnswer);

roomCodeInput.addEventListener("input", () => {
  roomCodeInput.value = cleanRoomCode(roomCodeInput.value);
});


// --------------------------------------------------
// INITIALISE
// --------------------------------------------------

async function initialise() {
  addPhoneResultsStyles();

  const parameters = new URLSearchParams(window.location.search);
  const roomFromUrl = parameters.get("room");

  if (roomFromUrl) {
    roomCodeInput.value = cleanRoomCode(roomFromUrl);
  }

  try {
    await authenticationReady;
    listenForConnection();

  } catch (error) {
    console.error("Firebase initialisation failed:", error);
    setConnectionStatus(false);
    showJoinError("Couldn't connect to the game server.");
  }
}

initialise();
