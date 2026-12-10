
// SIGN IT! — Main game script

const TOTAL_HANDSHAPES = 30;
const SEGMENT_ANGLE = 360 / TOTAL_HANDSHAPES;

// Main elements
const wheel = document.getElementById("wheel");
const wheelImages = document.getElementById("wheelImages");

const spinButton = document.getElementById("spinButton");
const startButton = document.getElementById("startButton");
const cancelButton = document.getElementById("cancelButton");

const timeLimit = document.getElementById("timeLimit");

const timerDisplay = document.getElementById("timerDisplay");
const roundTimerDisplay = document.getElementById("roundTimerDisplay");

const revealImage = document.getElementById("revealImage");
const roundImage = document.getElementById("roundImage");
const finishedImage = document.getElementById("finishedImage");

const roundNumber = document.getElementById("roundNumber");
const activeRoundNumber = document.getElementById("activeRoundNumber");

const hourglass = document.getElementById("hourglass");

const cancelModal = document.getElementById("cancelModal");
const keepPlayingButton = document.getElementById("keepPlayingButton");
const confirmCancelButton = document.getElementById("confirmCancelButton");

const backToWheelButton = document.getElementById("backToWheelButton");
const nextRoundButton = document.getElementById("nextRoundButton");

const toast = document.getElementById("toast");

// Screens
const wheelScreen = document.getElementById("wheelScreen");
const revealScreen = document.getElementById("revealScreen");
const roundScreen = document.getElementById("roundScreen");
const finishedScreen = document.getElementById("finishedScreen");

// Game state
let currentRotation = 0;
let selectedHandshape = null;

let isSpinning = false;
let roundActive = false;

let timerInterval = null;
let toastTimeout = null;

let remainingTime = 60;
let round = 1;
let roundDuration = 60;

let wheelMarkerFrame = null;
let activeWheelImageIndex = -1;


// --------------------------------------------------
// VISUAL EFFECT STYLES
// --------------------------------------------------

function addVisualEffectStyles() {
  if (document.getElementById("sign-it-visual-styles")) return;

  const style = document.createElement("style");
  style.id = "sign-it-visual-styles";

  style.textContent = `
    /* WHEEL HANDSHAPE REVEAL */

    #wheelImages .wheel-image {
      opacity: 0 !important;
      visibility: hidden !important;
      pointer-events: none;

      transform:
        var(--base-transform)
        scale(.55) !important;

      filter: brightness(.8);

      transition:
        opacity 130ms ease,
        filter 180ms ease,
        transform 240ms cubic-bezier(.18,.89,.32,1.28),
        visibility 0s linear 240ms;

      will-change: transform, opacity, filter;
    }

    #wheelImages .wheel-image.is-lit {
      opacity: 1 !important;
      visibility: visible !important;

      transform:
        var(--base-transform)
        scale(1.35) !important;

      filter:
        brightness(1.3)
        drop-shadow(0 0 6px var(--handshape-glow))
        drop-shadow(0 0 14px var(--handshape-glow))
        drop-shadow(0 0 24px var(--handshape-glow));

      transition:
        opacity 100ms ease,
        filter 180ms ease,
        transform 240ms cubic-bezier(.18,.89,.32,1.28),
        visibility 0s;
    }

    #wheelImages .wheel-image.is-selected {
      transform:
        var(--base-transform)
        scale(1.45) !important;

      filter:
        brightness(1.45)
        drop-shadow(0 0 8px var(--handshape-glow))
        drop-shadow(0 0 18px var(--handshape-glow))
        drop-shadow(0 0 28px var(--handshape-glow));
    }

    /* TIMER — 0 DEGREES IS 12 O'CLOCK */

    .timer-progress-ring {
      background: conic-gradient(
        from 0deg,
        var(--timer-colour, #f5ca55) 0deg var(--progress-angle, 360deg),
        rgba(255,255,255,.13) var(--progress-angle, 360deg) 360deg
      ) !important;
    }

    /* KEEP DECORATIONS BEHIND THE GAME */

    .arcade-border-canvas {
      z-index: 0 !important;
      pointer-events: none !important;
    }

    main {
      position: relative;
      z-index: 2;
    }

    .topbar {
      position: relative;
      z-index: 5;
    }

    /* FULL-SCREEN TIME'S UP ALERT */

    .time-up-alert {
      position: fixed;
      inset: 0;
      z-index: 1000;

      display: flex;
      align-items: center;
      justify-content: center;

      pointer-events: none;
      overflow: hidden;

      background: #fff;
      opacity: 0;
      visibility: hidden;
    }

    .time-up-alert.active {
      visibility: visible;
      animation: timeUpScreenFlash 2.4s steps(1, end) both;
    }

    .time-up-alert::before {
      content: "";
      position: absolute;
      inset: 0;

      background:
        repeating-linear-gradient(
          0deg,
          transparent 0 15px,
          rgba(8,9,13,.17) 15px 18px
        ),
        repeating-linear-gradient(
          90deg,
          transparent 0 30px,
          rgba(8,9,13,.12) 30px 33px
        );

      opacity: 0;
    }

    .time-up-alert::after {
      content: "";
      position: absolute;
      inset: 0;

      background:
        repeating-linear-gradient(
          135deg,
          #ffe34d 0 28px,
          #ff4fa3 28px 56px,
          #37d9f5 56px 84px,
          #9b5cff 84px 112px
        );

      opacity: 0;
    }

    .time-up-alert.active::before {
      animation: timeUpGridFlash 2.4s steps(1, end) both;
    }

    .time-up-alert.active::after {
      animation: timeUpPatternFlash 2.4s steps(1, end) both;
    }

    .time-up-alert-label {
      position: relative;
      z-index: 2;

      padding: 22px 38px;

      border: 6px solid #08090d;
      border-radius: 18px;

      background: #ffe34d;
      color: #08090d;

      font-family: "Nunito", sans-serif;
      font-size: clamp(38px, 9vw, 88px);
      font-weight: 900;
      letter-spacing: -3px;
      text-align: center;
      white-space: nowrap;

      text-shadow: 3px 3px 0 #ff4fa3;

      box-shadow:
        10px 10px 0 #ff4fa3,
        0 0 0 7px #fff,
        0 0 55px #fff;

      opacity: 0;
    }

    .time-up-alert.active .time-up-alert-label {
      animation: timeUpTextJump 2.4s cubic-bezier(.18,.89,.32,1.28) both;
    }

    @keyframes timeUpScreenFlash {
      0%, 100% {
        opacity: 0;
      }

      8%, 28% {
        opacity: 1;
        background: #fff;
      }

      38%, 58% {
        opacity: 1;
        background: #ffe34d;
      }

      68%, 88% {
        opacity: 1;
        background: #ff4fa3;
      }
    }

    @keyframes timeUpGridFlash {
      0%, 100% { opacity: 0; }
      8%, 28% { opacity: .85; }
      38%, 58% { opacity: .3; }
      68%, 88% { opacity: .85; }
    }

    @keyframes timeUpPatternFlash {
      0%, 100% { opacity: 0; }
      8%, 28% { opacity: 0; }
      38%, 58% { opacity: 1; }
      68%, 88% { opacity: .25; }
    }

    @keyframes timeUpTextJump {
      0%, 100% {
        opacity: 0;
        transform: scale(.1) rotate(-15deg);
      }

      10% {
        opacity: 1;
        transform: scale(1.3) rotate(6deg);
      }

      19% {
        opacity: 1;
        transform: scale(.9) rotate(-4deg);
      }

      28% {
        opacity: 1;
        transform: scale(1.12) rotate(3deg);
      }

      38%, 58% {
        opacity: 1;
        transform: scale(1) rotate(0);
      }

      68% {
        opacity: 1;
        transform: scale(1.2) rotate(-4deg);
      }

      80% {
        opacity: 1;
        transform: scale(1) rotate(2deg);
      }

      90% {
        opacity: 0;
        transform: scale(1.4) rotate(5deg);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      #wheelImages .wheel-image {
        transition: opacity 100ms linear, filter 100ms linear;
      }

      .time-up-alert.active {
        animation: none;
        opacity: 1;
        background: #fff;
      }

      .time-up-alert::before,
      .time-up-alert::after,
      .time-up-alert.active .time-up-alert-label {
        animation: none;
        opacity: 1;
      }

      .time-up-alert-label {
        transform: none;
      }
    }
          /* WHEEL SPIN ANIMATION */

    #wheel {
      transform-origin: center center;
      transition: transform 4.9s cubic-bezier(.12,.72,.12,1) !important;
      will-change: transform;
    }
  `;

  document.head.appendChild(style);
}


// --------------------------------------------------
// 80s ARCADE SIDE PATTERNS
// --------------------------------------------------

let arcadeCanvas = null;
let arcadeContext = null;
let arcadeShapes = [];
let arcadeFrame = null;
let arcadeLastTime = 0;

const arcadePalettes = {
  home: ["#ff4fa3", "#37d9f5", "#9b5cff", "#ffe34d", "#ff794d"],
  reveal: ["#ff4fa3", "#ffe34d", "#37d9f5", "#b5f04b", "#9b5cff"],
  round: ["#37d9f5", "#ff4fa3", "#ffe34d", "#9b5cff", "#b5f04b"],
  finished: ["#b5f04b", "#ffe34d", "#ff4fa3", "#37d9f5", "#ff794d"]
};


function getArcadeRails() {
  const main = document.querySelector("main");
  const rect = main ? main.getBoundingClientRect() : null;
  const width = window.innerWidth;

  if (rect && rect.width > 0) {
    const desktopOffset = width > 900 ? 37 : 0;

    const left = Math.max(
      0,
      Math.min(width, rect.left - desktopOffset)
    );

    const right = Math.max(
      left,
      Math.min(width, rect.right + desktopOffset)
    );

    return { left, right };
  }

  const mainWidth = Math.min(1180, width * 0.92);
  const gutter = (width - mainWidth) / 2;

  return {
    left: gutter,
    right: width - gutter
  };
}


function getBannerBottom() {
  const banner = document.querySelector(".topbar");

  if (!banner) return 0;

  return Math.max(0, banner.getBoundingClientRect().bottom);
}


function createArcadeBorder() {
  arcadeCanvas = document.createElement("canvas");
  arcadeCanvas.className = "arcade-border-canvas";
  arcadeCanvas.setAttribute("aria-hidden", "true");

  arcadeCanvas.style.position = "fixed";
  arcadeCanvas.style.inset = "0";
  arcadeCanvas.style.width = "100%";
  arcadeCanvas.style.height = "100%";
  arcadeCanvas.style.zIndex = "0";
  arcadeCanvas.style.pointerEvents = "none";

  document.body.prepend(arcadeCanvas);
  arcadeContext = arcadeCanvas.getContext("2d");

  resizeArcadeBorder();

  window.addEventListener("resize", resizeArcadeBorder);

  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    arcadeFrame = window.requestAnimationFrame(animateArcadeBorder);
  }
}


function resizeArcadeBorder() {
  if (!arcadeCanvas) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  arcadeCanvas.width = Math.round(window.innerWidth * dpr);
  arcadeCanvas.height = Math.round(window.innerHeight * dpr);

  arcadeCanvas.style.width = `${window.innerWidth}px`;
  arcadeCanvas.style.height = `${window.innerHeight}px`;

  arcadeContext.setTransform(dpr, 0, 0, dpr, 0, 0);

  const rails = getArcadeRails();
  const width = window.innerWidth;
  const height = window.innerHeight;

  arcadeShapes = [];

  const pattern = ["diamond", "zigzag", "circle", "star", "triangle"];
  const verticalPositions = [0.20, 0.38, 0.57, 0.76, 0.91];

  ["left", "right"].forEach(side => {
    const gutterWidth = side === "left"
      ? rails.left
      : width - rails.right;

    // Larger shapes, scaled to fit the available gutter.
    const radius = Math.min(
      40,
      Math.floor((gutterWidth - 26) / 2)
    );

    if (radius < 12) return;

    const countPerSide = gutterWidth < 110 ? 2 : 5;

    const minX = side === "left"
      ? 8 + radius
      : rails.right + 8 + radius;

    const maxX = side === "left"
      ? rails.left - 8 - radius
      : width - 8 - radius;

    if (maxX < minX) return;

    for (let i = 0; i < countPerSide; i++) {
      const x = minX + Math.random() * (maxX - minX);

      const y = Math.max(
        getBannerBottom() + radius + 12,
        verticalPositions[i] * height
      );

      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 4;

      arcadeShapes.push({
        side,
        x,
        y,
        radius: radius * (0.78 + Math.random() * 0.2),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        type: pattern[i],
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 0.08,
        colourIndex: (i + (side === "right" ? 2 : 0)) % 5,
        alpha: 0.82
      });
    }
  });

  drawArcadeBorder(0);
}


function traceArcadeShape(ctx, type, radius) {
  const r = radius;

  ctx.beginPath();

  if (type === "circle") {
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);

  } else if (type === "triangle") {
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.95, r * 0.8);
    ctx.lineTo(-r * 0.95, r * 0.8);
    ctx.closePath();

  } else if (type === "diamond") {
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.78, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.78, 0);
    ctx.closePath();

  } else if (type === "zigzag") {
    ctx.moveTo(-r * .75, -r);
    ctx.lineTo(r * .15, -r * .25);
    ctx.lineTo(-r * .2, -r * .05);
    ctx.lineTo(r * .75, r);
    ctx.lineTo(-r * .15, r * .25);
    ctx.lineTo(r * .2, r * .05);
    ctx.closePath();

  } else if (type === "star") {
    for (let i = 0; i < 10; i++) {
      const angle = -Math.PI / 2 + i * Math.PI / 5;
      const pointRadius = i % 2 === 0 ? r : r * .43;

      const x = Math.cos(angle) * pointRadius;
      const y = Math.sin(angle) * pointRadius;

      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }

    ctx.closePath();
  }
}


function drawGeometricShape(ctx, shape, palette) {
  const r = shape.radius;

  ctx.save();
  ctx.translate(shape.x, shape.y);
  ctx.rotate(shape.rotation);
  ctx.globalAlpha = shape.alpha;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // Offset shadow.
  traceArcadeShape(ctx, shape.type, r);
  ctx.fillStyle = "#08090d";
  ctx.fill();

  // Main coloured shape.
  ctx.save();
  ctx.translate(-3, -3);

  traceArcadeShape(ctx, shape.type, r);
  ctx.fillStyle = palette[shape.colourIndex];
  ctx.fill();

  ctx.lineWidth = 3;
  ctx.strokeStyle = "#08090d";
  ctx.stroke();

  // Retro inner details.
  if (shape.type === "diamond") {
    ctx.beginPath();
    ctx.moveTo(0, -r * .48);
    ctx.lineTo(r * .38, 0);
    ctx.lineTo(0, r * .48);
    ctx.lineTo(-r * .38, 0);
    ctx.closePath();

    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255,255,255,.8)";
    ctx.stroke();

  } else if (shape.type === "circle") {
    ctx.beginPath();
    ctx.arc(0, 0, r * .48, 0, Math.PI * 2);

    ctx.lineWidth = 3;
    ctx.strokeStyle = "#08090d";
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * .28, 0, Math.PI * 2);

    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255,255,255,.85)";
    ctx.stroke();

  } else if (shape.type === "triangle") {
    ctx.beginPath();
    ctx.moveTo(-r * .4, r * .35);
    ctx.lineTo(0, -r * .4);
    ctx.lineTo(r * .4, r * .35);

    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(255,255,255,.8)";
    ctx.stroke();

  } else if (shape.type === "star") {
    ctx.beginPath();
    ctx.arc(0, 0, r * .2, 0, Math.PI * 2);
    ctx.fillStyle = "#fff";
    ctx.fill();

  } else if (shape.type === "zigzag") {
    ctx.beginPath();
    ctx.moveTo(-r * .3, -r * .45);
    ctx.lineTo(r * .25, -r * .05);
    ctx.lineTo(-r * .1, r * .05);
    ctx.lineTo(r * .3, r * .45);

    ctx.lineWidth = 3;
    ctx.strokeStyle = "#fff";
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
}



function drawArcadeBorder(deltaSeconds) {
  if (!arcadeContext || !arcadeCanvas) return;

  const ctx = arcadeContext;
  const width = window.innerWidth;
  const height = window.innerHeight;

  const rails = getArcadeRails();
  const bannerBottom = getBannerBottom();

  const screenName = document.body.dataset.screen || "home";
  const palette = arcadePalettes[screenName] || arcadePalettes.home;

  ctx.clearRect(0, 0, width, height);

  // Clip all patterns strictly to the gutters.
  ctx.save();

  ctx.beginPath();
  ctx.rect(0, bannerBottom, Math.max(0, rails.left), height - bannerBottom);
  ctx.rect(
    rails.right,
    bannerBottom,
    Math.max(0, width - rails.right),
    height - bannerBottom
  );

  ctx.clip();

  if (deltaSeconds > 0) {
    const dt = Math.min(deltaSeconds, 0.035);

    arcadeShapes.forEach(shape => {
      const minX = shape.side === "left"
        ? 8 + shape.radius
        : rails.right + 8 + shape.radius;

      const maxX = shape.side === "left"
        ? rails.left - 8 - shape.radius
        : width - 8 - shape.radius;

      const minY = bannerBottom + 12 + shape.radius;
      const maxY = height - 12 - shape.radius;

      shape.x += shape.vx * dt;
      shape.y += shape.vy * dt;
      shape.rotation += shape.spin * dt;

      if (shape.x < minX) {
        shape.x = minX;
        shape.vx = Math.abs(shape.vx);
      }

      if (shape.x > maxX) {
        shape.x = maxX;
        shape.vx = -Math.abs(shape.vx);
      }

      if (shape.y < minY) {
        shape.y = minY;
        shape.vy = Math.abs(shape.vy);
      }

      if (shape.y > maxY) {
        shape.y = maxY;
        shape.vy = -Math.abs(shape.vy);
      }
    });
  }

  // More spacious, softer retro dot pattern.
  const dotSpacing = 27;
  const dotRadius = 1.2;

  ctx.fillStyle = "rgba(255,255,255,.16)";

  [
    { start: 8, end: rails.left - 8 },
    { start: rails.right + 8, end: width - 8 }
  ].forEach(gutter => {
    for (let x = gutter.start; x < gutter.end; x += dotSpacing) {
      for (
        let y = bannerBottom + 15;
        y < height - 8;
        y += dotSpacing
      ) {
        ctx.beginPath();
        ctx.arc(x, y, dotRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });

  // Subtle diagonal retro lines.
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,.06)";
  ctx.lineWidth = 1.5;

  for (let y = bannerBottom + 40; y < height; y += 52) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y - 25);
    ctx.stroke();
  }

  ctx.restore();

  // Draw the larger, slower floating geometric shapes.
  arcadeShapes.forEach(shape => {
    drawGeometricShape(ctx, shape, palette);
  });

  ctx.restore();

  // Boundary lines stay between the gutters and game content.
  ctx.save();

  ctx.fillStyle = "rgba(190,205,245,.35)";

  const leftLineX = Math.max(0, Math.min(width - 2, rails.left - 1));
  const rightLineX = Math.max(0, Math.min(width - 2, rails.right - 1));

  ctx.fillRect(leftLineX, bannerBottom, 1, height - bannerBottom);
  ctx.fillRect(rightLineX, bannerBottom, 1, height - bannerBottom);

  ctx.restore();
}

function animateArcadeBorder(timestamp) {
  if (!arcadeLastTime) arcadeLastTime = timestamp;

  const delta = (timestamp - arcadeLastTime) / 1000;

  arcadeLastTime = timestamp;

  drawArcadeBorder(delta);

  arcadeFrame = window.requestAnimationFrame(animateArcadeBorder);
}


// --------------------------------------------------
// WHEEL POINTER AND HANDSHAPE REVEALS
// --------------------------------------------------

function getCurrentWheelAngle() {
  const transform = window.getComputedStyle(wheel).transform;

  if (!transform || transform === "none") return 0;

  const matrix = new DOMMatrixReadOnly(transform);

  const angle = Math.atan2(matrix.b, matrix.a) * (180 / Math.PI);

  return (angle + 360) % 360;
}


function revealWheelHandshape(image, index) {
  const glowColours = [
    "#37d9f5",
    "#ff4fa3",
    "#9b5cff",
    "#ffe34d"
  ];

  image.style.setProperty(
    "--handshape-glow",
    glowColours[index % glowColours.length]
  );
}


function getHandshapeUnderMarker() {
  const wheelAngle = getCurrentWheelAngle();

  const localAngle = (360 - wheelAngle + 360) % 360;

  return Math.floor(localAngle / SEGMENT_ANGLE) % TOTAL_HANDSHAPES;
}


function updateWheelMarker() {
  if (!isSpinning) return;

  const images = wheelImages.querySelectorAll(".wheel-image");
  const currentIndex = getHandshapeUnderMarker();

  if (currentIndex !== activeWheelImageIndex) {
    images.forEach(image => {
      image.classList.remove("is-lit", "is-selected");
    });

    const activeImage = images[currentIndex];

    if (activeImage) {
      revealWheelHandshape(activeImage, currentIndex);
      activeImage.classList.add("is-lit");
    }

    activeWheelImageIndex = currentIndex;
  }

  wheelMarkerFrame =
    window.requestAnimationFrame(updateWheelMarker);
}


function startWheelMarkerTracking() {
  stopWheelMarkerTracking();

  activeWheelImageIndex = -1;

  updateWheelMarker();
}


function stopWheelMarkerTracking() {
  if (wheelMarkerFrame !== null) {
    window.cancelAnimationFrame(wheelMarkerFrame);
    wheelMarkerFrame = null;
  }
}


function resetWheelHandshapes() {
  activeWheelImageIndex = -1;

  wheelImages.querySelectorAll(".wheel-image").forEach(image => {
    image.classList.remove("is-lit", "is-selected");
    image.style.removeProperty("--handshape-glow");
  });
}


// --------------------------------------------------
// CIRCULAR TIMER PROGRESS RING
// --------------------------------------------------

function createTimerProgressRing() {
  if (!hourglass || hourglass.querySelector(".timer-progress-ring")) return;

  const ring = document.createElement("div");

  ring.className = "timer-progress-ring";
  ring.setAttribute("aria-hidden", "true");

  hourglass.prepend(ring);

  if (!document.getElementById("timer-progress-ring-styles")) {
    const style = document.createElement("style");

    style.id = "timer-progress-ring-styles";

    style.textContent = `
      .hourglass {
        position: relative;
        width: 120px;
        height: 120px;
        flex: 0 0 120px;
        isolation: isolate;
      }

      .timer-progress-ring {
        position: absolute;
        z-index: 0;
        top: 50%;
        left: 50%;
        width: 112px;
        height: 112px;
        border-radius: 50%;
        transform: translate(-50%, -50%);

        background: conic-gradient(
          from 0deg,
          var(--timer-colour, #ffe34d) 0deg var(--progress-angle, 360deg),
          rgba(255,255,255,.13) var(--progress-angle, 360deg) 360deg
        );

        -webkit-mask: radial-gradient(
          farthest-side,
          transparent calc(100% - 7px),
          #000 calc(100% - 6px)
        );

        mask: radial-gradient(
          farthest-side,
          transparent calc(100% - 7px),
          #000 calc(100% - 6px)
        );

        filter: drop-shadow(0 0 7px rgba(255,227,77,.35));
      }

      .hourglass-frame {
        z-index: 1;
      }
    `;

    document.head.appendChild(style);
  }
}


function updateTimerProgressRing() {
  const ring = hourglass?.querySelector(".timer-progress-ring");

  if (!ring) return;

  const progress = roundDuration > 0
    ? Math.max(0, Math.min(1, remainingTime / roundDuration))
    : 0;

  ring.style.setProperty(
    "--progress-angle",
    `${progress * 360}deg`
  );

  ring.style.setProperty(
    "--timer-colour",
    remainingTime <= 10 ? "#ff4fa3" : "#ffe34d"
  );
}


// --------------------------------------------------
// TIME-UP ALERT
// --------------------------------------------------

function createTimeUpAlert() {
  if (document.querySelector(".time-up-alert")) return;

  const alert = document.createElement("div");
  alert.className = "time-up-alert";
  alert.setAttribute("aria-hidden", "true");

  const label = document.createElement("div");
  label.className = "time-up-alert-label";
  label.textContent = "TIME'S UP!";

  alert.appendChild(label);
  document.body.appendChild(alert);
}


function playTimeUpAlert() {
  const alert = document.querySelector(".time-up-alert");

  if (!alert) return;

  alert.classList.remove("active");

  // Restart the animation cleanly.
  void alert.offsetWidth;

  alert.classList.add("active");

  window.setTimeout(() => {
    alert.classList.remove("active");
  }, 2500);
}


// --------------------------------------------------
// SCREEN MANAGEMENT
// --------------------------------------------------

function showScreen(screenToShow) {
  const screens = [
    wheelScreen,
    revealScreen,
    roundScreen,
    finishedScreen
  ];

  screens.forEach(screen => {
    screen.classList.remove("active");
  });

  screenToShow.classList.add("active");

  const screenNames = new Map([
    [wheelScreen, "home"],
    [revealScreen, "reveal"],
    [roundScreen, "round"],
    [finishedScreen, "finished"]
  ]);

  document.body.dataset.screen =
    screenNames.get(screenToShow) || "home";

  document.body.classList.add("lava-active");

  resizeArcadeBorder();

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}


// --------------------------------------------------
// HANDSHAPE IMAGE PATHS
// --------------------------------------------------

function getHandshapePath(number) {
  return `handshapes/${number}.png`;
}


// --------------------------------------------------
// BUILD THE WHEEL
// --------------------------------------------------

function buildWheel() {
  const colours = [
    "#D94F91",
    "#D9A943",
    "#269BB8",
    "#7658C8",
    "#78A94E",
    "#D96D49"
  ];

  const colourStops = [];

  for (let i = 0; i < TOTAL_HANDSHAPES; i++) {
    const start = i * SEGMENT_ANGLE;
    const end = (i + 1) * SEGMENT_ANGLE;

    const colour = colours[i % colours.length];

    colourStops.push(`${colour} ${start}deg ${end - 1.1}deg`);
    colourStops.push(`#111426 ${end - 1.1}deg ${end}deg`);
  }

  wheel.style.background =
    `conic-gradient(${colourStops.join(",")})`;

  for (let i = 1; i <= TOTAL_HANDSHAPES; i++) {
    const image = document.createElement("img");

    image.src = getHandshapePath(i);
    image.alt = "";
    image.className = "wheel-image";
    image.draggable = false;

    image.addEventListener("error", () => {
      console.error(
        `Could not load ${getHandshapePath(i)}. Check the filename and folder.`
      );

      image.style.display = "none";
    });

    wheelImages.appendChild(image);
  }

  positionWheelImages();

  window.addEventListener("resize", positionWheelImages);
}


// --------------------------------------------------
// POSITION THE 30 IMAGES AROUND THE WHEEL
// --------------------------------------------------

function positionWheelImages() {
  const images = wheelImages.querySelectorAll(".wheel-image");

  const wheelSize = wheel.clientWidth;

  if (!wheelSize) return;

  const radius = wheelSize * 0.36;

  images.forEach((image, index) => {
    const angle =
      index * SEGMENT_ANGLE + SEGMENT_ANGLE / 2;

    const baseTransform =
      `translate(-50%, -50%) rotate(${angle}deg) translateY(-${radius}px) rotate(${-angle}deg)`;

    image.style.setProperty("--base-transform", baseTransform);
    image.style.transform = baseTransform;
    image.style.transformOrigin = "center center";
  });
}


// --------------------------------------------------
// SPIN THE WHEEL
// --------------------------------------------------

function spinWheel() {
  if (isSpinning || roundActive) return;

  isSpinning = true;

  spinButton.disabled = true;

  selectedHandshape = null;

  resetWheelHandshapes();

  const chosenNumber =
    Math.floor(Math.random() * TOTAL_HANDSHAPES) + 1;

  const chosenIndex = chosenNumber - 1;

  const segmentCentre =
    chosenIndex * SEGMENT_ANGLE + SEGMENT_ANGLE / 2;

  const currentPosition =
    ((currentRotation % 360) + 360) % 360;

  const targetPosition =
    (360 - ((currentPosition + segmentCentre) % 360)) % 360;

  // Five full rotations, then stop on the selected segment.
  currentRotation += (360 * 5) + targetPosition;

  startWheelMarkerTracking();

  wheel.style.transform = `rotate(${currentRotation}deg)`;

  window.setTimeout(() => {
    stopWheelMarkerTracking();

    selectedHandshape = chosenNumber;

    const selectedImage =
      wheelImages.querySelectorAll(".wheel-image")[chosenIndex];

    wheelImages.querySelectorAll(".wheel-image").forEach(image => {
      image.classList.remove("is-lit", "is-selected");
    });

    if (selectedImage) {
      revealWheelHandshape(selectedImage, chosenIndex);
      selectedImage.classList.add("is-lit", "is-selected");
    }

    activeWheelImageIndex = chosenIndex;

    const imagePath = getHandshapePath(chosenNumber);

    revealImage.src = imagePath;
    roundImage.src = imagePath;
    finishedImage.src = imagePath;

    revealImage.alt = "Selected handshape";
    roundImage.alt = "Current round handshape";
    finishedImage.alt = "Completed round handshape";

    showScreen(revealScreen);

    const revealWrap = document.getElementById("revealImageWrap");

    if (revealWrap) {
      revealWrap.style.animation = "none";

      void revealWrap.offsetWidth;

      revealWrap.style.animation =
        "handshapeReveal .9s cubic-bezier(.18,.89,.32,1.28) both";
    }

    if (!document.getElementById("selected-handshape-bounce-styles")) {
      const style = document.createElement("style");

      style.id = "selected-handshape-bounce-styles";

      style.textContent = `
        @keyframes selectedHandshapeBounce {
          0% {
            transform: translateY(16px) scale(.88);
          }

          38% {
            transform: translateY(-12px) scale(1.06);
          }

          58% {
            transform: translateY(4px) scale(.98);
          }

          76% {
            transform: translateY(-4px) scale(1.015);
          }

          100% {
            transform: translateY(0) scale(1);
          }
        }
      `;

      document.head.appendChild(style);
    }

    revealImage.style.animation = "none";

    void revealImage.offsetWidth;

    revealImage.style.animation =
      "selectedHandshapeBounce .85s cubic-bezier(.2,.75,.3,1) both";

    isSpinning = false;
    spinButton.disabled = false;

    showToast("Your handshape is ready!");

  }, 4900);
}


// --------------------------------------------------
// TIMER FORMATTING
// --------------------------------------------------

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;

  return `${minutes}:${String(secs).padStart(2, "0")}`;
}


function updateTimerDisplay() {
  const formatted = formatTime(remainingTime);

  timerDisplay.textContent = formatted;
  roundTimerDisplay.textContent = formatted;

  updateTimerProgressRing();
}


// --------------------------------------------------
// START THE ROUND
// --------------------------------------------------

function startRound() {
  if (!selectedHandshape || roundActive || isSpinning) return;

  remainingTime = Number(timeLimit.value);
  roundDuration = remainingTime;

  roundActive = true;

  updateTimerDisplay();

  showScreen(roundScreen);

  activeRoundNumber.textContent = `ROUND ${round}`;

  hourglass.classList.remove("running");

  const sandParts = hourglass.querySelectorAll(".sand");

  sandParts.forEach(sand => {
    sand.style.animation = "none";

    void sand.offsetWidth;

    sand.style.animation = "";
    sand.style.animationDuration = `${remainingTime}s`;
    sand.style.animationPlayState = "running";
  });

  void hourglass.offsetWidth;

  hourglass.classList.add("running");

  showToast("GO! Think of as many signs as you can!");

  timerInterval = window.setInterval(() => {
    remainingTime--;

    updateTimerDisplay();

    if (remainingTime <= 0) {
      finishRound();
    }

  }, 1000);
}


// --------------------------------------------------
// FINISH THE ROUND
// --------------------------------------------------

function finishRound() {
  if (!roundActive) return;

  window.clearInterval(timerInterval);
  timerInterval = null;

  roundActive = false;

  remainingTime = 0;

  updateTimerDisplay();

  hourglass.classList.remove("running");

  showScreen(finishedScreen);

  playTimeUpAlert();

  showToast("TIME'S UP!");
}


// --------------------------------------------------
// CANCEL ROUND CONFIRMATION
// --------------------------------------------------

function openCancelConfirmation() {
  if (!roundActive) return;

  cancelModal.classList.add("visible");
  cancelModal.setAttribute("aria-hidden", "false");
}


function closeCancelConfirmation() {
  cancelModal.classList.remove("visible");
  cancelModal.setAttribute("aria-hidden", "true");
}


function confirmCancelRound() {
  if (!roundActive) return;

  window.clearInterval(timerInterval);
  timerInterval = null;

  roundActive = false;

  hourglass.classList.remove("running");

  remainingTime = Number(timeLimit.value);
  roundDuration = remainingTime;

  updateTimerDisplay();

  selectedHandshape = null;
  isSpinning = false;
  spinButton.disabled = false;

  const sandParts = hourglass.querySelectorAll(".sand");

  sandParts.forEach(sand => {
    sand.style.animation = "none";
    sand.style.animationPlayState = "paused";
  });

  closeCancelConfirmation();

  showScreen(wheelScreen);

  showToast("Round cancelled. Ready for another spin!");
}


// --------------------------------------------------
// RETURN TO THE WHEEL AFTER A FINISHED ROUND
// --------------------------------------------------

function returnToWheel() {
  selectedHandshape = null;

  round++;

  roundNumber.textContent = `ROUND ${round}`;

  remainingTime = Number(timeLimit.value);
  roundDuration = remainingTime;

  updateTimerDisplay();

  isSpinning = false;
  spinButton.disabled = false;

  showScreen(wheelScreen);
}


// --------------------------------------------------
// CHANGE THE TIME LIMIT
// --------------------------------------------------

timeLimit.addEventListener("change", () => {
  if (roundActive) return;

  remainingTime = Number(timeLimit.value);
  roundDuration = remainingTime;

  updateTimerDisplay();
});


// --------------------------------------------------
// BUTTON EVENTS
// --------------------------------------------------

spinButton.addEventListener("click", spinWheel);

startButton.addEventListener("click", startRound);

cancelButton.addEventListener("click", openCancelConfirmation);

keepPlayingButton.addEventListener(
  "click",
  closeCancelConfirmation
);

confirmCancelButton.addEventListener(
  "click",
  confirmCancelRound
);

backToWheelButton.addEventListener("click", () => {
  selectedHandshape = null;
  isSpinning = false;
  spinButton.disabled = false;

  showScreen(wheelScreen);
});

nextRoundButton.addEventListener("click", returnToWheel);


// Close the confirmation if the dark background is clicked.
cancelModal.addEventListener("click", event => {
  if (event.target === cancelModal) {
    closeCancelConfirmation();
  }
});


// Escape key closes the cancellation confirmation.
document.addEventListener("keydown", event => {
  if (
    event.key === "Escape" &&
    cancelModal.classList.contains("visible")
  ) {
    closeCancelConfirmation();
  }
});


// --------------------------------------------------
// TOAST NOTIFICATIONS
// --------------------------------------------------

function showToast(message) {
  toast.textContent = message;

  toast.classList.add("visible");

  window.clearTimeout(toastTimeout);

  toastTimeout = window.setTimeout(() => {
    toast.classList.remove("visible");
  }, 2500);
}


// --------------------------------------------------
// INITIALISE THE GAME
// --------------------------------------------------

addVisualEffectStyles();

document.body.classList.add("lava-active");
document.body.dataset.screen = "home";

createTimerProgressRing();
createTimeUpAlert();
createArcadeBorder();
buildWheel();

remainingTime = Number(timeLimit.value);
roundDuration = remainingTime;

updateTimerDisplay();

roundNumber.textContent = `ROUND ${round}`;
activeRoundNumber.textContent = `ROUND ${round}`;
