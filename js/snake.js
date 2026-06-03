/*
 * FILE: js/snake.js
 * PURPOSE: Snake game logic — game loop via setInterval, canvas rendering,
 *          collision detection, food spawning, scoring, speed increases, keyboard input.
 * DEPENDS ON: main.js must load first (for panel navigation utilities)
 */

/* === SNAKE MODULE === */
(function() {
  'use strict';

  // ============================================================
  // STATE VARIABLES
  // ============================================================

  /** @var {HTMLCanvasElement} snakeCanvas — the canvas element */
  var snakeCanvas;

  /** @var {CanvasRenderingContext2D} snakeCtx — 2D drawing context */
  var snakeCtx;

  /** @var {number} snakeGridSize — number of cells per row/column (20x20 grid) */
  var snakeGridSize = 20;

  /** @var {number} snakeCellSize — pixel size of each grid cell (400px / 20) */
  var snakeCellSize = 20;

  /** @var {Array<{x:number, y:number}>} snakeSegments — ordered array of segment positions */
  var snakeSegments = [];

  /** @var {string} snakeDirection — current committed movement direction */
  var snakeDirection = 'RIGHT';

  /** @var {string} snakeNextDirection — buffered direction to prevent instant reversal */
  var snakeNextDirection = 'RIGHT';

  /** @var {{x:number, y:number}} snakeFood — current food position on the grid */
  var snakeFood = { x: 8, y: 10 };

  /** @var {number} snakeScore — total food eaten this round */
  var snakeScore = 0;

  /** @var {number} snakeSpeed — milliseconds per game tick (decreases as score increases) */
  var snakeSpeed = 150;

  /** @var {boolean} snakeGameOver — true when the snake has collided with itself */
  var snakeGameOver = false;

  /** @var {boolean} snakeRunning — true while the game loop is active */
  var snakeRunning = false;

  /** @var {number|null} snakeLoopId — setInterval ID for the game loop */
  var snakeLoopId = null;

  // ============================================================
  // INITIALIZATION
  // ============================================================

  /**
   * Gets the canvas element and its 2D drawing context.
   * Must be called before any drawing or tick operations.
   */
  function snakeInit() {
    snakeCanvas = document.getElementById('snake-canvas');
    if (snakeCanvas) {
      snakeCtx = snakeCanvas.getContext('2d');
    }
  }

  // ============================================================
  // START / STOP
  // ============================================================

  /**
   * Starts or restarts the game. Resets all state, spawns initial food,
   * draws the initial frame, and begins the game loop interval.
   * Exposed on window so main.js can call it when the snake panel opens.
   */
  function snakeStart() {
    snakeInit();
    if (!snakeCtx) return;

    // Reset game state to initial values
    snakeSegments = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 }
    ];
    snakeDirection = 'RIGHT';
    snakeNextDirection = 'RIGHT';
    snakeScore = 0;
    snakeSpeed = 150;
    snakeGameOver = false;
    snakeRunning = true;

    // Hide the game over overlay
    document.getElementById('snake-gameover').style.display = 'none';
    document.getElementById('snake-score-val').textContent = '0';

    // Place the first food piece
    snakeSpawnFood();

    // Clear any existing loop and start fresh
    if (snakeLoopId) clearInterval(snakeLoopId);
    snakeLoopId = setInterval(snakeTick, snakeSpeed);

    // Draw the initial game state immediately (no delay until first tick)
    snakeDraw();
  }

  /**
   * Stops the game loop. Called by main.js when the snake panel is closed,
   * to avoid wasting CPU cycles on an invisible game.
   */
  function snakeStop() {
    snakeRunning = false;
    if (snakeLoopId) {
      clearInterval(snakeLoopId);
      snakeLoopId = null;
    }
  }

  // ============================================================
  // GAME LOOP (TICK)
  // ============================================================

  /**
   * The main game tick — runs every `snakeSpeed` milliseconds.
   * Commits the buffered direction, moves the head, checks collisions,
   * handles food eating, grows the snake, and redraws.
   */
  function snakeTick() {
    if (!snakeRunning || snakeGameOver || !snakeCtx) return;

    // Commit the buffered direction (prevents reversing within the same tick)
    snakeDirection = snakeNextDirection;

    // Calculate new head position based on current direction
    var head = snakeSegments[0];
    var newHead = { x: head.x, y: head.y };

    switch (snakeDirection) {
      case 'RIGHT': newHead.x++; break;
      case 'LEFT':  newHead.x--; break;
      case 'UP':    newHead.y--; break;
      case 'DOWN':  newHead.y++; break;
    }

    // Wrap around edges (toroidal grid) — snake appears on the opposite side
    if (newHead.x < 0) newHead.x = snakeGridSize - 1;
    if (newHead.x >= snakeGridSize) newHead.x = 0;
    if (newHead.y < 0) newHead.y = snakeGridSize - 1;
    if (newHead.y >= snakeGridSize) newHead.y = 0;

    // Self-collision: check if new head overlaps any existing segment
    for (var i = 0; i < snakeSegments.length; i++) {
      if (snakeSegments[i].x === newHead.x && snakeSegments[i].y === newHead.y) {
        // Collision — game over
        snakeGameOver = true;
        snakeRunning = false;
        clearInterval(snakeLoopId);
        snakeLoopId = null;
        snakeDraw();
        // Show the game over screen with final score
        document.getElementById('snake-final-score').textContent = snakeScore;
        document.getElementById('snake-gameover').style.display = 'block';
        return;
      }
    }

    // Prepend the new head to the segments array
    snakeSegments.unshift(newHead);

    // Check if the snake ate the food
    if (newHead.x === snakeFood.x && newHead.y === snakeFood.y) {
      snakeScore++;
      document.getElementById('snake-score-val').textContent = snakeScore;

      // Increase speed every 5 points (decrease interval, down to a 60ms minimum)
      if (snakeScore % 5 === 0 && snakeSpeed > 60) {
        snakeSpeed -= 10;
        clearInterval(snakeLoopId);
        snakeLoopId = setInterval(snakeTick, snakeSpeed);
      }

      snakeSpawnFood();
    } else {
      // No food eaten — remove the tail segment (snake maintains its length)
      snakeSegments.pop();
    }

    // Redraw everything
    snakeDraw();
  }

  // ============================================================
  // FOOD SPAWNING
  // ============================================================

  /**
   * Places food at a random unoccupied grid cell.
   * Collects all free cells first, then picks one randomly.
   */
  function snakeSpawnFood() {
    var freeCells = [];
    // Iterate over every grid cell
    for (var x = 0; x < snakeGridSize; x++) {
      for (var y = 0; y < snakeGridSize; y++) {
        var occupied = false;
        // Check if this cell overlaps any snake segment
        for (var i = 0; i < snakeSegments.length; i++) {
          if (snakeSegments[i].x === x && snakeSegments[i].y === y) {
            occupied = true;
            break;
          }
        }
        if (!occupied) {
          freeCells.push({ x: x, y: y });
        }
      }
    }
    // Pick a random free cell
    if (freeCells.length > 0) {
      var idx = Math.floor(Math.random() * freeCells.length);
      snakeFood = freeCells[idx];
    }
  }

  // ============================================================
  // RENDERING
  // ============================================================

  /**
   * Draws the complete game state on the canvas.
   * Renders: dark background, subtle grid lines, cyan snake segments
   * (brighter head, dimmer body), and a glowing pink food square.
   */
  function snakeDraw() {
    if (!snakeCtx) return;

    // Clear the canvas to near-black
    snakeCtx.fillStyle = '#0d0d0d';
    snakeCtx.fillRect(0, 0, 400, 400);

    // Draw subtle grid lines for spatial reference
    snakeCtx.strokeStyle = '#1a1a1a';
    snakeCtx.lineWidth = 0.5;
    for (var i = 0; i <= snakeGridSize; i++) {
      snakeCtx.beginPath();
      snakeCtx.moveTo(i * snakeCellSize, 0);
      snakeCtx.lineTo(i * snakeCellSize, 400);
      snakeCtx.stroke();
      snakeCtx.beginPath();
      snakeCtx.moveTo(0, i * snakeCellSize);
      snakeCtx.lineTo(400, i * snakeCellSize);
      snakeCtx.stroke();
    }

    // Draw each snake segment — head is bright cyan, body is slightly dimmer
    for (var i = 0; i < snakeSegments.length; i++) {
      var seg = snakeSegments[i];
      snakeCtx.fillStyle = (i === 0) ? '#00f5ff' : '#00c4cc';
      var padding = 1; // small gap between segments for visual separation
      snakeCtx.fillRect(
        seg.x * snakeCellSize + padding,
        seg.y * snakeCellSize + padding,
        snakeCellSize - padding * 2,
        snakeCellSize - padding * 2
      );
    }

    // Draw the food as a bright pink square with a subtle glow
    snakeCtx.fillStyle = '#ff007f';
    snakeCtx.shadowColor = '#ff007f';
    snakeCtx.shadowBlur = 8;
    snakeCtx.fillRect(
      snakeFood.x * snakeCellSize + 2,
      snakeFood.y * snakeCellSize + 2,
      snakeCellSize - 4,
      snakeCellSize - 4
    );
    snakeCtx.shadowBlur = 0; // reset shadow to avoid affecting future draws
  }

  // ============================================================
  // RESTART (called from HTML onclick)
  // ============================================================

  /**
   * Restarts the game after a game over.
   * Called by the "PLAY AGAIN" button's onclick handler.
   */
  function snakeRestart() {
    snakeStart();
  }

  // ============================================================
  // KEYBOARD INPUT
  // ============================================================

  /**
   * Handles arrow key and WASD input for snake direction.
   * Prevents reversing (e.g., can't go from RIGHT to LEFT in one tick).
   * Uses a buffered direction system — the new direction is stored
   * in snakeNextDirection and committed on the next tick.
   * @param {KeyboardEvent} event — the keydown event
   */
  function handleSnakeKey(event) {
    if (!snakeRunning || snakeGameOver) return;

    var key = event.key;

    // Map keys to direction strings
    var newDir = null;
    switch (key) {
      case 'ArrowUp':    case 'w': case 'W': newDir = 'UP';    break;
      case 'ArrowDown':  case 's': case 'S': newDir = 'DOWN';  break;
      case 'ArrowLeft':  case 'a': case 'A': newDir = 'LEFT';  break;
      case 'ArrowRight': case 'd': case 'D': newDir = 'RIGHT'; break;
    }

    if (newDir) {
      // Prevent reversing by checking against the current committed direction
      var opposite = {
        'UP': 'DOWN',
        'DOWN': 'UP',
        'LEFT': 'RIGHT',
        'RIGHT': 'LEFT'
      };
      if (newDir !== opposite[snakeDirection]) {
        snakeNextDirection = newDir;
      }
      event.preventDefault();
    }
  }

  // ============================================================
  // GLOBAL KEYBOARD LISTENER
  // ============================================================

  // Attach a global keydown listener that delegates to handleSnakeKey
  // only when the snake panel is active.
  document.addEventListener('keydown', function(event) {
    if (document.getElementById('panel-snake').classList.contains('active')) {
      handleSnakeKey(event);
    }
  });

  // ============================================================
  // EXPOSE PUBLIC API
  // ============================================================

  // Expose start/stop/restart so main.js and HTML onclick can access them
  window.snakeStart = snakeStart;
  window.snakeStop = snakeStop;
  window.snakeRestart = snakeRestart;

})();
