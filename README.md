# // APP HUB

A dark, retro-terminal styled single-page application dashboard that houses four standalone mini web apps: Calculator, Snake Game, Programming Quiz, and Markdown Editor. Built with pure HTML, CSS, and JavaScript — no frameworks, no build tools, no external dependencies except Google Fonts.

![Hub Screenshot](docs/screenshot.png)

## Features

| App | Description |
|-----|-------------|
| **Calculator** | Full-featured arithmetic with expression display, keyboard support, and synthwave-inspired button styling |
| **Snake Game** | Classic arcade snake on a canvas with WASD/arrow controls, score tracking, and progressive speed increases |
| **Programming Quiz** | 10-question multiple-choice CS quiz with Fisher-Yates shuffle, immediate green/red feedback, and S/A/B/C/F grading |
| **Markdown Editor** | Live side-by-side preview with a custom regex-based Markdown parser, toolbar shortcuts, and clipboard export |

## Getting Started

No build step required. Simply open `index.html` in any modern browser:

```bash
# Clone the repository
git clone https://github.com/your-username/app-hub.git

# Open in browser
cd app-hub
open index.html
```

All apps work fully offline (Google Fonts requires internet on first load; they cache afterward).

## Project Structure

```
hub-project/
├── index.html              # Entry point — HTML shell with external CSS/JS links
├── README.md               # This file — project overview and documentation
├── css/
│   ├── main.css            # Global styles: CSS variables, layout, hub grid, panels, back button
│   ├── animations.css      # @keyframes: blink (cursor), card-glow (hover pulse)
│   ├── calculator.css      # Calculator display, button grid, operator accents
│   ├── snake.css           # Snake container, canvas, score, game-over overlay
│   ├── quiz.css            # Quiz progress bar, options, result screen, grades
│   └── markdown.css        # Markdown toolbar, editor panes, rendered typography, actions
├── js/
│   ├── main.js             # App bootstrap: openApp/closeApp panel navigation, DOM init
│   ├── calculator.js       # Calculator: button builder, expression eval, keyboard handler
│   ├── snake.js            # Snake: game loop (setInterval), canvas rendering, collision, scoring
│   ├── quiz.js             # Quiz: question pool (18), Fisher-Yates shuffle, answer checking, grading
│   └── markdown.js         # Markdown: regex parser (headings, bold, italic, code, links, lists, blockquotes)
└── docs/
    └── ARCHITECTURE.md     # Technical deep-dive: architecture decisions, module design, regex catalog
```

## How to Add a New App

1. **Create the panel HTML** — add a new `<div id="panel-your-app" class="app-panel">` inside `index.html` with a back button and content.
2. **Add a card to the hub** — insert a new `.app-card` div in the `.hub-grid` section of `index.html`.
3. **Create the CSS** — add a new `css/your-app.css` file with your app's specific styles. Link it in `index.html` `<head>`.
4. **Create the JavaScript** — add a new `js/your-app.js` file wrapped in an IIFE. Link it in `index.html` before `</body>`.
5. **Wire up navigation** — the card's `onclick` should call `window.openApp('your-app')` and the back button should call `window.closeApp('your-app')`.
6. **Handle panel lifecycle** — in `main.js`, add any start/stop logic when the panel opens or closes.

## Tech Stack

- **HTML5** — semantic markup with section-based panel architecture
- **CSS3** — custom properties (design tokens), CSS Grid, flexbox, keyframe animations, transitions, media queries
- **JavaScript** — vanilla ES5/ES6 compatible, IIFE module pattern, no libraries

## Browser Support

Chrome, Firefox, Safari, Edge — latest two major versions. The project uses widely-supported web APIs (Clipboard API, Canvas 2D, CSS Grid, CSS custom properties) that are stable in all modern browsers.

## License

MIT — feel free to use, modify, and distribute.

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-app`)
3. Commit your changes (`git commit -m 'Add amazing app'`)
4. Push to the branch (`git push origin feature/amazing-app`)
5. Open a Pull Request
