
// SIGN IT! — Host multiplayer controller

import { auth, database, authenticationReady } from "./firebase.js";

import {
  ref,
  get,
  set,
  update,
  onValue,
  onDisconnect,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js";

const createRoomButton = document.getElementById("createRoomButton");
const createRoomArea = document.getElementById("createRoomArea");
const roomCreatedArea = document.getElementById("roomCreatedArea");

const hostRoomCode = document.getElementById("hostRoomCode");
const roomQr = document.getElementById("roomQr");
const roomJoinUrl = document.getElementById("roomJoinUrl");

const playerCount = document.getElementById("playerCount");
const hostPlayerList = document.getElementById("hostPlayerList");

const lobbyStatus = document.getElementById("lobbyStatus");
const hostMessage = document.getElementById("hostMessage");
const hostRoomMessage = document.getElementById("hostRoomMessage");

const copyRoomLinkButton = document.getElementById("copyRoomLinkButton");

const totalRoundsSelect = document.getElementById("totalRounds");
const roundSettingsMessage = document.getElementById("roundSettingsMessage");
const nextRoundButton = document.getElementById("nextRoundButton");

let currentRoomCode = null;
let currentRoomReference = null;
let unsubscribePlayers = null;
let unsubscribeRoomSettings = null;
let roomJoinLink = null;
let publishedRoundNumber = null;

let totalRounds = Number(totalRoundsSelect?.value) || 5;
let roundLimitLocked = false;
let gameHasFinished = false;


// --------------------------------------------------
// ROOM CODE
// --------------------------------------------------

function generateRoomCode() {
  const characters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";

  for (let i = 0; i < 6; i++) {
    code += characters[
      Math.floor(Math.random() * characters.length)
    ];
  }

  return code;
}


// --------------------------------------------------
// ROUND SETTINGS
// --------------------------------------------------

function updateRoundSettingsDisplay() {
  if (totalRoundsSelect) {
    totalRoundsSelect.value = String(totalRounds);
    totalRoundsSelect.disabled = roundLimitLocked;
  }

  if (!roundSettingsMessage) return;

  if (roundLimitLocked) {
    roundSettingsMessage.textContent =
      `Locked: this game has ${totalRounds} rounds.`;

  } else {
    roundSettingsMessage.textContent =
      `Your game will have ${totalRounds} rounds. You can change this until round one begins.`;
  }
}


async function saveRoundLimit() {
  if (roundLimitLocked || !currentRoomReference) return;

  const chosenLimit = Number(totalRoundsSelect?.value);

  if (
    !Number.isInteger(chosenLimit) ||
    chosenLimit < 1 ||
    chosenLimit > 10
  ) {
    return;
  }

  totalRounds = chosenLimit;

  try {
    await update(currentRoomReference, {
      totalRounds
    });

    updateRoundSettingsDisplay();

  } catch (error) {
    console.error("Could not save round limit:", error);

    hostRoomMessage.textContent =
      "Couldn't save the round settings.";
  }
}


async function lockRoundLimit(roundNumber) {
  if (roundLimitLocked || roundNumber < 1) return;

  roundLimitLocked = true;

  updateRoundSettingsDisplay();

  if (!currentRoomReference) return;

  try {
    await update(currentRoomReference, {
      totalRounds,
      roundLimitLocked: true,
      roundLimitLockedAtRound: roundNumber
    });

  } catch (error) {
    console.error("Could not lock round limit:", error);
  }
}


function listenForRoomSettings() {
  if (unsubscribeRoomSettings) {
    unsubscribeRoomSettings();
  }

  if (!currentRoomCode) return;

  unsubscribeRoomSettings = onValue(
    ref(database, `rooms/${currentRoomCode}`),
    snapshot => {
      const room = snapshot.val();

      if (!room) return;

      if (Number.isInteger(Number(room.totalRounds))) {
        totalRounds = Math.max(
          1,
          Math.min(10, Number(room.totalRounds))
        );
      }

      roundLimitLocked = room.roundLimitLocked === true;
      gameHasFinished = room.gameFinished === true;

      updateRoundSettingsDisplay();
    }
  );
}


// --------------------------------------------------
// CREATE ROOM
// --------------------------------------------------

async function createGameRoom() {
  createRoomButton.disabled = true;
  hostMessage.textContent = "Creating your game room...";

  try {
    await authenticationReady;

    if (!auth.currentUser) {
      throw new Error("Host authentication is unavailable.");
    }

    totalRounds = Number(totalRoundsSelect?.value) || 5;
    totalRounds = Math.max(1, Math.min(10, totalRounds));

    let code = "";
    let roomExists = true;

    while (roomExists) {
      code = generateRoomCode();

      const existingRoom = await get(
        ref(database, `rooms/${code}`)
      );

      roomExists = existingRoom.exists();
    }

    currentRoomCode = code;

    currentRoomReference = ref(
      database,
      `rooms/${currentRoomCode}`
    );

    await set(currentRoomReference, {
      status: "waiting",
      hostId: auth.currentUser.uid,
      hostConnected: true,
      createdAt: serverTimestamp(),

      totalRounds,
      roundLimitLocked: false,
      roundLimitLockedAtRound: null,
      gameFinished: false,

      players: {},
      scores: {},

      currentRound: {
        status: "waiting"
      },

      rounds: {}
    });

    window.dispatchEvent(
      new CustomEvent("signit:roomready", {
        detail: {
          roomCode: currentRoomCode,
          hostId: auth.currentUser.uid
        }
      })
    );

    onDisconnect(
      ref(database, `rooms/${currentRoomCode}/hostConnected`)
    ).set(false);

    displayRoomDetails();
    listenForPlayers();
    listenForRoomSettings();

    createRoomArea.hidden = true;
    roomCreatedArea.hidden = false;

    lobbyStatus.textContent = "ROOM OPEN";
    hostMessage.textContent = "";
    hostRoomMessage.textContent = "Your room is ready!";

    updateRoundSettingsDisplay();

  } catch (error) {
    console.error("Room creation failed:", error);

    hostMessage.textContent =
      "Couldn't create a room. Check your Firebase connection.";

    createRoomButton.disabled = false;
  }
}


// --------------------------------------------------
// DISPLAY ROOM CODE AND QR
// --------------------------------------------------

function displayRoomDetails() {
  hostRoomCode.textContent = currentRoomCode;

  const playerPage = new URL(
    "player.html",
    window.location.href
  );

  playerPage.searchParams.set("room", currentRoomCode);

  roomJoinLink = playerPage.href;
  roomJoinUrl.textContent = roomJoinLink;

  roomQr.innerHTML = "";

  if (typeof QRCode !== "undefined") {
    new QRCode(roomQr, {
      text: roomJoinLink,
      width: 170,
      height: 170,
      colorDark: "#08090d",
      colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel.H
    });
  } else {
    roomQr.textContent = "QR code unavailable";
  }
}


// --------------------------------------------------
// COPY JOIN LINK
// --------------------------------------------------

async function copyRoomLink() {
  if (!roomJoinLink) return;

  try {
    await navigator.clipboard.writeText(roomJoinLink);

    copyRoomLinkButton.textContent = "COPIED!";

    window.setTimeout(() => {
      copyRoomLinkButton.textContent = "COPY LINK";
    }, 1800);

  } catch (error) {
    console.error("Could not copy room link:", error);

    hostRoomMessage.textContent =
      "Couldn't copy automatically. You can copy the link above.";
  }
}


// --------------------------------------------------
// LISTEN FOR PLAYERS
// --------------------------------------------------

function listenForPlayers() {
  if (unsubscribePlayers) {
    unsubscribePlayers();
  }

  const playersReference = ref(
    database,
    `rooms/${currentRoomCode}/players`
  );

  unsubscribePlayers = onValue(
    playersReference,
    snapshot => {
      const players = snapshot.val() || {};
      const playerEntries = Object.entries(players);

      const connectedPlayers = playerEntries.filter(
        ([, player]) => player.connected !== false
      );

      playerCount.textContent = String(connectedPlayers.length);
      hostPlayerList.innerHTML = "";

      if (playerEntries.length === 0) {
        const empty = document.createElement("li");
        empty.className = "empty-player-message";
        empty.textContent = "Waiting for players to join...";
        hostPlayerList.appendChild(empty);
        return;
      }

      playerEntries.forEach(([id, player]) => {
        const item = document.createElement("li");
        item.className = "host-player-item";

        const name = document.createElement("span");
        name.textContent = player.name || "Player";

        const status = document.createElement("span");
        status.className = "host-player-status";

        const connected = player.connected !== false;

        status.textContent = connected ? "CONNECTED" : "OFFLINE";
        status.classList.toggle("offline", !connected);

        item.appendChild(name);
        item.appendChild(status);

        hostPlayerList.appendChild(item);
      });
    }
  );
}


// --------------------------------------------------
// PUBLISH A ROUND TO ALL PHONES
// --------------------------------------------------

async function publishRound(handshape, roundNumber, duration) {
  if (!currentRoomCode || gameHasFinished) return;

  const handshapeNumber = Number(handshape);
  const roundNumberValue = Number(roundNumber);
  const durationValue = Number(duration);

  if (
    !Number.isInteger(handshapeNumber) ||
    handshapeNumber < 1 ||
    handshapeNumber > 30 ||
    !Number.isInteger(roundNumberValue) ||
    roundNumberValue < 1 ||
    !Number.isFinite(durationValue) ||
    durationValue <= 0
  ) {
    console.error("Invalid round information.");
    return;
  }

  if (roundNumberValue > totalRounds) {
    console.warn("The selected round limit has been reached.");
    return;
  }

  await lockRoundLimit(roundNumberValue);

  const endsAt = Date.now() + durationValue * 1000;

  const roundData = {
    status: "active",
    number: roundNumberValue,
    handshape: handshapeNumber,
    duration: durationValue,
    startedAt: Date.now(),
    endsAt
  };

  try {
    await update(currentRoomReference, {
      status: "active",
      currentRound: roundData,

      [`rounds/${roundNumberValue}/status`]: "active",
      [`rounds/${roundNumberValue}/handshape`]: handshapeNumber,
      [`rounds/${roundNumberValue}/duration`]: durationValue,
      [`rounds/${roundNumberValue}/startedAt`]: serverTimestamp(),
      [`rounds/${roundNumberValue}/endsAt`]: endsAt
    });

    publishedRoundNumber = roundNumberValue;

    console.log(
      `SIGN IT: Round ${roundNumberValue} of ${totalRounds} published.`
    );

  } catch (error) {
    console.error("Could not publish round:", error);

    hostRoomMessage.textContent =
      "Couldn't send the round to players.";
  }
}


// --------------------------------------------------
// FINISH A ROUND
// --------------------------------------------------

async function publishRoundFinished() {
  if (!currentRoomCode || publishedRoundNumber === null) return;

  try {
    await update(currentRoomReference, {
      status: "waiting",

      currentRound: {
        status: "finished",
        number: publishedRoundNumber
      },

      [`rounds/${publishedRoundNumber}/status`]: "finished",
      [`rounds/${publishedRoundNumber}/finishedAt`]: serverTimestamp()
    });

    console.log("SIGN IT: Round finished.");

  } catch (error) {
    console.error("Could not finish round:", error);
  }
}


// --------------------------------------------------
// FINISH THE WHOLE GAME
// --------------------------------------------------

async function finishGame() {
  if (!currentRoomCode || gameHasFinished) return;

  gameHasFinished = true;

  try {
    await update(currentRoomReference, {
      status: "finished",
      gameFinished: true,
      gameFinishedAt: serverTimestamp(),

      currentRound: {
        status: "gameFinished",
        number: publishedRoundNumber
      }
    });

    lobbyStatus.textContent = "GAME FINISHED";

    hostRoomMessage.textContent =
      "All rounds are complete!";

    window.dispatchEvent(
      new CustomEvent("signit:gamefinished", {
        detail: {
          roomCode: currentRoomCode,
          totalRounds
        }
      })
    );

  } catch (error) {
    console.error("Could not finish game:", error);

    gameHasFinished = false;
  }
}


// --------------------------------------------------
// RESET TO WAITING
// --------------------------------------------------

async function resetRoomRound() {
  if (!currentRoomCode || gameHasFinished) return;

  try {
    await update(currentRoomReference, {
      status: "waiting",

      currentRound: {
        status: "waiting"
      }
    });

  } catch (error) {
    console.error("Could not reset room:", error);
  }
}


// --------------------------------------------------
// FINAL ROUND BUTTON
// --------------------------------------------------

function prepareFinalRoundButton() {
  if (!nextRoundButton) return;

  const roundText =
    document.getElementById("activeRoundNumber")?.textContent || "";

  const match = roundText.match(/\d+/);
  const currentRound = match ? Number(match[0]) : 1;

  const isFinalRound = currentRound >= totalRounds;

  if (isFinalRound) {
    nextRoundButton.textContent = "FINISH GAME";
    nextRoundButton.classList.add("final-game-button");
    nextRoundButton.setAttribute("aria-label", "Finish game");
  } else {
    nextRoundButton.textContent = "NEXT ROUND";
    nextRoundButton.classList.remove("final-game-button");
    nextRoundButton.removeAttribute("aria-label");
  }
}


function interceptFinalRoundButton() {
  if (!nextRoundButton) return;

  nextRoundButton.addEventListener("click", async event => {
    if (!currentRoomCode || gameHasFinished) return;

    const roundText =
      document.getElementById("activeRoundNumber")?.textContent || "";

    const match = roundText.match(/\d+/);
    const currentRound = match ? Number(match[0]) : 1;

    if (currentRound < totalRounds) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    await finishGame();

  }, true);
}


// --------------------------------------------------
// CONNECT THE EXISTING GAME TO MULTIPLAYER
// --------------------------------------------------

function connectGameScreens() {
  const roundScreen = document.getElementById("roundScreen");
  const finishedScreen = document.getElementById("finishedScreen");
  const wheelScreen = document.getElementById("wheelScreen");

  if (!roundScreen || !finishedScreen || !wheelScreen) return;

  let roundWasActive = false;
  let finishedWasActive = false;
  let wheelWasActive = wheelScreen.classList.contains("active");

  const observer = new MutationObserver(() => {
    if (!currentRoomCode) return;

    const roundIsActive = roundScreen.classList.contains("active");
    const finishedIsActive = finishedScreen.classList.contains("active");
    const wheelIsActive = wheelScreen.classList.contains("active");

    if (roundIsActive && !roundWasActive) {
      const imageSource =
        document.getElementById("roundImage")?.src || "";

      const imageMatch = imageSource.match(/(\d+)\.png(?:[?#].*)?$/);
      const handshape = imageMatch ? Number(imageMatch[1]) : null;

      const roundText =
        document.getElementById("activeRoundNumber")?.textContent || "";

      const roundMatch = roundText.match(/\d+/);
      const roundNumber = roundMatch ? Number(roundMatch[0]) : 1;

      const duration = Number(
        document.getElementById("timeLimit")?.value
      );

      if (roundNumber > totalRounds) {
        finishGame();
        return;
      }

      if (handshape) {
        publishRound(handshape, roundNumber, duration);
      }
    }

    if (finishedIsActive && !finishedWasActive) {
      publishRoundFinished();
      prepareFinalRoundButton();
    }

    if (wheelIsActive && !wheelWasActive) {
      if (roundWasActive) {
        resetRoomRound();
      }
    }

    roundWasActive = roundIsActive;
    finishedWasActive = finishedIsActive;
    wheelWasActive = wheelIsActive;
  });

  [roundScreen, finishedScreen, wheelScreen].forEach(screen => {
    observer.observe(screen, {
      attributes: true,
      attributeFilter: ["class"]
    });
  });
}


// --------------------------------------------------
// PUBLIC MULTIPLAYER CONTROLS
// --------------------------------------------------

window.SignItMultiplayer = {
  getRoomCode() {
    return currentRoomCode;
  },

  getHostId() {
    return auth.currentUser?.uid || null;
  },

  getTotalRounds() {
    return totalRounds;
  },

  isFinalRound(roundNumber) {
    return Number(roundNumber) >= totalRounds;
  },

  async finishGame() {
    return finishGame();
  },

  async closeRoom() {
    if (!currentRoomReference) return;

    await update(currentRoomReference, {
      status: "closed",

      currentRound: {
        status: "finished"
      }
    });

    lobbyStatus.textContent = "ROOM CLOSED";
  }
};


// --------------------------------------------------
// EVENTS
// --------------------------------------------------

createRoomButton.addEventListener("click", createGameRoom);
copyRoomLinkButton.addEventListener("click", copyRoomLink);

totalRoundsSelect?.addEventListener("change", saveRoundLimit);


// --------------------------------------------------
// INITIALISE
// --------------------------------------------------

async function initialiseHostMultiplayer() {
  try {
    await authenticationReady;

    connectGameScreens();
    interceptFinalRoundButton();
    updateRoundSettingsDisplay();

    console.log("SIGN IT: Host multiplayer ready.");

  } catch (error) {
    console.error("Host Firebase connection failed:", error);

    hostMessage.textContent = "Couldn't connect to Firebase.";
  }
}

initialiseHostMultiplayer();
