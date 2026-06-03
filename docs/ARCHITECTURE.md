# Architecture Documentation

## Overview

The App Hub is a single-page application (SPA) built entirely with vanilla HTML, CSS, and JavaScript. It consists of a main dashboard hub and four independently functioning mini-applications. Each app lives in its own overlay panel, opened and closed via CSS transitions controlled by JavaScript.

The monolith (`hub.html`) was refactored into a multi-file structure (`index.html` + external CSS/JS files) for maintainability, clarity, and team scalability.

---

## Panel Navigation System

### How `openApp` / `closeApp` Work

```
User clicks card ──> openApp('appId') ──> hide hub (display:none)
                                       ──> show panel (add .active class)
                                       ──> trigger app lifecycle (snake start, md render)

User clicks back ──> closeApp('appId') ──> hide panel (remove .active class)
                                        ──> show hub (display:flex)
                                        ──> trigger cleanup (snake stop)
```

The panel overlay uses a CSS transition:

```css
.app-panel {
  opacity: 0;
  visibility: hidden;
  transform: translateY(20px);
  transition: opacity 0.3s, transform 0.3s, visibility 0.3s;
}
.app-panel.active {
  opacity: 1;
  visibility: visible;
  transform: translateY(0);
}
```

This provides a smooth slide-up + fade-in effect. The `visibility` property is used alongside `opacity` to ensure hidden panels are removed from the accessibility tree and don't capture keyboard focus.

### Lifecycle Hooks

When opening the snake panel, `main.js` calls `window.snakeStart()` to begin the game loop. When closing, it calls `window.snakeStop()` to clear the interval. The markdown editor re-renders on open to ensure the preview is current. These hooks are intentionally lightweight — each app manages its own state internally via its IIFE.

---

## CSS Architecture

### File Split Strategy

| File | Contains | Rationale |
|------|----------|-----------|
| `main.css` | Variables, reset, body, hub layout, cards, panels, back button | Shared by every page — loaded first |
| `animations.css` | `@keyframes blink`, `@keyframes card-glow` | Separated so animation-only changes don't affect layout CSS |
| `calculator.css` | `.calc`, `.calc-display`, `.calc-btn*` | Only used by the calculator panel |
| `snake.css` | `.snake-container`, `#snake-canvas`, `.snake-gameover` | Only used by the snake game panel |
| `quiz.css` | `.quiz-progress`, `.quiz-option`, `.quiz-result` | Only used by the quiz panel |
| `markdown.css` | `.md-toolbar`, `#md-output`, `.md-stats` | Only used by the markdown editor panel |

### Cascade Order

All CSS files are loaded in `<head>` in a specific order to ensure proper cascading:

1. `main.css` — variables and base styles (lowest specificity foundation)
2. `animations.css` — keyframes (no selector conflicts)
3. App-specific CSS files — each scoped to its panel container (highest specificity for overrides)

Since each app's styles are scoped within its panel's class/id, there are no selector conflicts between files. The cascade order only matters for the rare case where two files define the same property on the same element.

### Design Token System

All colors, fonts, and timing values are defined as CSS custom properties in `:root` (`main.css`). This allows global theme changes by modifying a single file. Example tokens:

```css
--cyan: #00f5ff;
--pink: #ff007f;
--amber: #ffb300;
--bg-primary: #0d0d0d;
--font-mono: 'Share Tech Mono', monospace;
```

---

## JavaScript Architecture

### IIFE Module Pattern

Each JavaScript file is wrapped in an Immediately Invoked Function Expression (IIFE):

```js
(function() {
  'use strict';
  // All module code here
})();
```

**Why IIFE instead of ES modules?** ES module support requires a server (even for local files, due to CORS). This project is designed to work by simply opening `index.html` in a browser — no server needed. IIFEs provide scope isolation without module servers.

**What's exposed globally?** Only functions referenced in HTML `onclick` attributes are attached to `window`:

| Function | Exposed By | Used By |
|----------|-----------|---------|
| `openApp(appId)` | `main.js` | Hub card `onclick` |
| `closeApp(appId)` | `main.js` | Back button `onclick` |
| `snakeStart()` | `snake.js` | `main.js` panel-open lifecycle |
| `snakeStop()` | `snake.js` | `main.js` panel-close lifecycle |
| `snakeRestart()` | `snake.js` | Game over "PLAY AGAIN" button |
| `quizNext()` | `quiz.js` | "Next" button |
| `quizRetry()` | `quiz.js` | "RETRY" button |
| `mdRender()` | `markdown.js` | `main.js` panel-open lifecycle |
| `mdInsert(before, after)` | `markdown.js` | Toolbar buttons |
| `mdCopyHtml()` | `markdown.js` | "Copy HTML" button |
| `mdClear()` | `markdown.js` | "Clear" button |

All internal state and helper functions remain private within each IIFE, preventing global namespace pollution.

### Dependency Order

Scripts are loaded in `index.html` in this order:

1. `main.js` — must load first (defines `openApp`/`closeApp` that app modules may call)
2. `calculator.js` — standalone, no cross-module deps
3. `snake.js` — standalone, no cross-module deps (except `main.js` for panel checks)
4. `quiz.js` — standalone, auto-initializes on DOMContentLoaded
5. `markdown.js` — standalone, auto-initializes on DOMContentLoaded

No module depends on another app's module. Each is fully independent.

---

## Per-App Technical Notes

### Calculator

**Expression Evaluation:** The calculator displays a running expression (e.g., "12 + 34 × 56") in a smaller text line above the current input. When the user presses `=`, the expression string is converted to JavaScript syntax by replacing `×` → `*`, `÷` → `/`, and `−` → `-`. The result is computed using the `Function` constructor:

```js
var result = new Function('return (' + evalStr + ')')();
```

This is safer than `eval()` because it runs in the global scope without access to the enclosing lexical scope. `eval()` itself would also work, but `new Function()` is considered better practice.

**Keyboard Handling:** A global `keydown` listener is registered in the calculator IIFE. Within the handler, it checks `document.getElementById('panel-calculator').classList.contains('active')` to only process keys when the calculator panel is visible. This prevents calculator keys from interfering with other apps.

**Button Generation:** Calculator buttons are generated dynamically from a data array rather than being hardcoded in HTML. This keeps the HTML clean and makes it easy to modify the button layout. Each button gets its click handler via a closure over the button label.

### Snake Game

**Game Loop:** The game uses `setInterval` (not `requestAnimationFrame`) because the snake moves at discrete intervals rather than fluidly. The interval duration starts at 150ms and decreases by 10ms every 5 points (minimum 60ms). `requestAnimationFrame` would be unnecessary overhead since the game state only changes on fixed ticks.

**Canvas Coordinate System:** The 400×400 pixel canvas is divided into a 20×20 grid (each cell is 20×20 pixels). Snake positions are stored as grid coordinates (0–19), and converted to pixel positions during rendering by multiplying by `snakeCellSize`. This grid-based approach simplifies collision detection and food spawning.

**Direction Buffering:** To prevent the snake from reversing direction within a single tick (e.g., pressing RIGHT then LEFT rapidly, causing self-collision), input directions are stored in `snakeNextDirection` and only committed at the start of the next tick. The tick compares the buffered direction against the *current committed* direction to reject illegal reversals.

**Collision Detection:** Self-collision is checked by comparing the new head position against every existing segment. The snake wraps around screen edges (toroidal grid) instead of dying, which is a deliberate design choice for a more forgiving casual game.

**Food Spawning:** The algorithm iterates over all 400 grid cells, collects unoccupied positions into an array, and picks a random index. This guarantees food never spawns on the snake but has O(n²) complexity (n = grid size). For a 20×20 grid this is negligible.

### Programming Quiz

**Fisher-Yates Shuffle:** The question pool is shuffled using the Fisher-Yates (Knuth) algorithm, which produces a uniformly random permutation in O(n) time:

```js
for (var i = arr.length - 1; i > 0; i--) {
  var j = Math.floor(Math.random() * (i + 1));
  var temp = arr[i];
  arr[i] = arr[j];
  arr[j] = temp;
}
```

A copy of the pool is shuffled (`quizPool.slice()`), then the first 10 elements are selected. This ensures each round potentially gets a different set of questions.

**Question State Machine:** The quiz state transitions are:

```
quizStart() ──> quizShowQuestion() ──> (user clicks option)
                                         ──> quizSelectAnswer()
                                              ──> quizNext() ──> quizShowQuestion() (loop)
                                                                  ──> OR ──> quizShowResult() (when all 10 answered)
                                                                             ──> quizRetry() ──> quizStart()
```

The `quizAnswered` flag prevents double-answering. All option buttons are disabled after one is selected.

**Grading System:** The score percentage maps to letter grades:
- 100% → S ("Perfect score! You are a coding legend.")
- 80–99% → A ("Excellent work! Almost flawless.")
- 60–79% → B ("Good job! A few more practice runs...")
- 40–59% → C ("Not bad, but room for improvement.")
- 0–39% → F ("Well... at least you tried.")

### Markdown Editor

**Regex Pipeline:** The custom Markdown parser applies transformations in a specific order to avoid conflicts. Below is the complete catalog of regex patterns used:

| Pattern | Purpose | What It Matches | Replacement |
|---------|---------|-----------------|-------------|
| `/\*\*(.+?)\*\*/g` | Bold | `**text**` → `<strong>text</strong>` | Non-greedy capture between double asterisks |
| `/\*(.+?)\*/g` | Italic | `*text*` → `<em>text</em>` | Non-greedy capture between single asterisks; runs after bold so `**` isn't broken |
| `/`(.+?)`/g` | Inline Code | `` `code` `` → `<code>code</code>` | Non-greedy capture between backticks |
| `/\[([^\]]+)\]\(([^)]+)\)/g` | Links | `[text](url)` → `<a href="url">text</a>` | Captures label (no brackets) and URL (no parens) |
| `/^#{1,3}\s/` | Heading detection | Lines starting with `# `, `## `, or `### ` | Heading level from match length |
| `/^>\s/` | Blockquote detection | Lines starting with `> ` | Wraps in `<blockquote>` |
| `/^[-*]\s/` | Unordered list detection | Lines starting with `- ` or `* ` | Wraps in `<li>` |
| `/^\d+\.\s/` | Ordered list detection | Lines starting with `1. ` (any number) | Wraps in `<li class="ol">` |
| `/^---+$/` | Horizontal rule | Lines of 3+ dashes only | Replaces with `<hr>` |

**Why this order?** Bold (`**`) must be processed before italic (`*`) because bold syntax contains double asterisks. If italic ran first, `**text**` would be partially matched as `<em>*text</em>*`, breaking the formatting. HTML escaping runs before all inline patterns to prevent XSS.

**List Wrapping:** The block-level parser outputs raw `<li>` elements. A post-processing step (`mdWrapLists`) groups consecutive `<li>` tags into `<ul>` or `<ol>` containers. Ordered list items are identified by a marker class (`<li class="ol">`) added during parsing, which is stripped after detection.

**Toolbar Insertion:** Each toolbar button calls `mdInsert(before, after)` with the appropriate Markdown syntax. The function uses the textarea's `selectionStart`/`selectionEnd` properties to determine the cursor position and any selected text. Special handling exists for:
- **Symmetrical pairs** (bold, italic, code): wraps selection or inserts empty pair with cursor centered
- **Line-level syntax** (headings, lists): replaces the content of the current line, stripping existing markers
- **Link syntax**: inserts `[text](url)` and automatically selects the `url` portion for easy replacement
- **Code blocks**: inserts a fenced block with newlines

**Clipboard Copy:** Modern browsers use `navigator.clipboard.writeText()` (Promise-based). Older browsers fall back to `document.execCommand('copy')` via a temporary text range selection. The button text changes to "Copied!" for 1.5 seconds as user feedback.

---

## Known Limitations and Future Improvements

1. **No persistent state** — all app state resets on page refresh. Future versions could use `localStorage` to save quiz scores or markdown content.
2. **No mobile touch support for snake** — the snake game relies on keyboard input. A mobile version would need on-screen directional buttons or swipe gestures.
3. **Markdown parser edge cases** — nested lists, inline HTML in markdown, and complex link/image syntax are not supported. A full CommonMark-compliant parser would be significantly more complex.
4. **No web accessibility (a11y) audit** — while semantic HTML is used, ARIA labels, focus management, and screen reader testing have not been performed.
5. **Quiz question pool** — the 18 hardcoded questions cover basics but lack depth. A future version could load questions from a JSON file or integrate with an API.
6. **Calculator doesn't respect order of operations** — expressions are evaluated left-to-right as they appear. True PEMDAS/BODMAS support would require building an AST (Abstract Syntax Tree).
