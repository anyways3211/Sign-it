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

let currentRoomCode = null;
let currentRoomReference = null;
let unsubscribePlayers = null;
let roomJoinLink = null;
let publishedRoundNumber = null;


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
    window.dispatchEvent(
  new CustomEvent("signit:roomready", {
    detail: { roomCode: currentRoomCode }
  })
);

    currentRoomReference = ref(
      database,
      `rooms/${currentRoomCode}`
    );

    await set(currentRoomReference, {
      status: "waiting",
      hostId: auth.currentUser.uid,
      hostConnected: true,
      createdAt: serverTimestamp(),
      players: {},
      scores: {},
      currentRound: {
        status: "waiting"
      },
      rounds: {}
    });

    window.dispatchEvent(
  new CustomEvent("signit:roomready", {
    detail: { roomCode: currentRoomCode }
  })
);

    onDisconnect(
      ref(database, `rooms/${currentRoomCode}/hostConnected`)
    ).set(false);

    displayRoomDetails();
    listenForPlayers();

    createRoomArea.hidden = true;
    roomCreatedArea.hidden = false;

    lobbyStatus.textContent = "ROOM OPEN";
    hostMessage.textContent = "";
    hostRoomMessage.textContent = "Your room is ready!";

    // Tell the results and leaderboard system that a room exists.
    window.dispatchEvent(
      new CustomEvent("signit:roomready", {
        detail: {
          roomCode: currentRoomCode,
          hostId: auth.currentUser.uid
        }
      })
    );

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
  if (!currentRoomCode) return;

  const handshapeNumber = Number(handshape);
  const roundNumberValue = Number(roundNumber);
  const durationValue = Number(duration);

  if (
    !Number.isInteger(handshapeNumber) ||
    handshapeNumber < 1 ||
    handshapeNumber > 30 ||
    !Number.isInteger(roundNumberValue) ||
    !Number.isFinite(durationValue) ||
    durationValue <= 0
  ) {
    console.error("Invalid round information.");
    return;
  }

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
      `SIGN IT: Round ${roundNumberValue} published to room ${currentRoomCode}.`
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
// RESET TO WAITING
// --------------------------------------------------

async function resetRoomRound() {
  if (!currentRoomCode) return;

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
      const imageSource = document.getElementById("roundImage").src;
      const match = imageSource.match(/(\d+)\.png(?:[?#].*)?$/);
      const handshape = match ? Number(match[1]) : null;

      const roundText =
        document.getElementById("activeRoundNumber").textContent;

      const roundMatch = roundText.match(/\d+/);
      const roundNumber = roundMatch ? Number(roundMatch[0]) : 1;

      const duration = Number(
        document.getElementById("timeLimit").value
      );

      if (handshape) {
        publishRound(handshape, roundNumber, duration);
      }
    }

    if (finishedIsActive && !finishedWasActive) {
      publishRoundFinished();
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


// --------------------------------------------------
// INITIALISE
// --------------------------------------------------

async function initialiseHostMultiplayer() {
  try {
    await authenticationReady;
    connectGameScreens();

    console.log("SIGN IT: Host multiplayer ready.");

  } catch (error) {
    console.error("Host Firebase connection failed:", error);
    hostMessage.textContent = "Couldn't connect to Firebase.";
  }
}

initialiseHostMultiplayer();