
// SIGN IT! — Phone player experience
// Uses the shared Firebase project in firebase.js.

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

let currentRoomCode = "";
let currentPlayerName = "";
let currentRoundNumber = null;
let currentRoundData = null;

let playerAnswers = [];
let timerInterval = null;

let unsubscribeRound = null;
let unsubscribeAnswers = null;
let unsubscribeConnection = null;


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
  connectionStatus.classList.remove(
    "connected",
    "disconnected"
  );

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

    const playerReference = ref(
      database,
      roomPath(`players/${auth.currentUser.uid}`)
    );

    await set(playerReference, {
      name: currentPlayerName,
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

  function update() {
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

  update();

  timerInterval = window.setInterval(update, 250);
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
    const latestRoundReference = ref(
      database,
      roomPath("currentRound")
    );

    const latestRoundSnapshot = await get(latestRoundReference);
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

    const answersReference = ref(
      database,
      roomPath(`rounds/${currentRoundNumber}/answers`)
    );

    const newAnswerReference = push(answersReference);

    await set(newAnswerReference, {
      text: answer,
      playerId: auth.currentUser.uid,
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
// DISPLAY THE PLAYER'S ANSWERS
// --------------------------------------------------

function listenForAnswers() {
  if (unsubscribeAnswers) {
    unsubscribeAnswers();
    unsubscribeAnswers = null;
  }

  const answersReference = ref(
    database,
    roomPath(`rounds/${currentRoundNumber}/answers`)
  );

  unsubscribeAnswers = onValue(
    answersReference,
    snapshot => {
      const answers = snapshot.val() || {};

      playerAnswers = Object.entries(answers)
        .filter(([, answer]) => {
          return answer.playerId === auth.currentUser.uid;
        })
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
// FINISH THE ROUND
// --------------------------------------------------

function finishPlayerRound() {
  stopPlayerTimer();

  answerInput.disabled = true;
  answerButton.disabled = true;

  finalAnswerCount.textContent = String(playerAnswers.length);

  showPanel(finishedPanel);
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
