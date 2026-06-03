/*
 * FILE: js/calculator.js
 * PURPOSE: Calculator app logic — expression evaluation, button grid generation,
 *          keyboard input handling, display updates.
 * DEPENDS ON: main.js must load first (for panel navigation utilities)
 */

/* === CALCULATOR MODULE === */
(function() {
  'use strict';

  // ============================================================
  // STATE VARIABLES
  // ============================================================

  /** @var {string} calcCurrent — the current input value displayed in large text */
  var calcCurrent = '0';

  /** @var {string} calcExpression — the running expression shown above the input */
  var calcExpression = '';

  /** @var {number|null} calcResult — the last computed result (null if none) */
  var calcResult = null;

  /** @var {boolean} calcJustEvaluated — true right after pressing =, resets on next digit */
  var calcJustEvaluated = false;

  // ============================================================
  // BUILD CALCULATOR BUTTONS
  // ============================================================

  /**
   * Generates the calculator button grid dynamically.
   * Clears any placeholder HTML and builds a clean 4-column layout.
   * Each button is created as a <button> element with a click event listener.
   */
  function buildCalculator() {
    var container = document.querySelector('.calc-buttons');
    if (!container) return;
    // Clear any placeholder content
    container.innerHTML = '';

    // Define the button layout as rows of configuration objects:
    // { label, cssClass (optional), span (optional column span), spacer (optional placeholder) }
    var rows = [
      // Row 1: Clear, Backspace, divide, multiply
      [
        { label: 'C', cssClass: 'calc-btn-clear' },
        { label: '\u232B', cssClass: 'calc-btn-clear' },
        { label: '\u00F7', cssClass: 'calc-btn-op' },
        { label: '\u00D7', cssClass: 'calc-btn-op' }
      ],
      // Row 2: 7, 8, 9, minus
      [
        { label: '7' },
        { label: '8' },
        { label: '9' },
        { label: '\u2212', cssClass: 'calc-btn-op' }
      ],
      // Row 3: 4, 5, 6, plus
      [
        { label: '4' },
        { label: '5' },
        { label: '6' },
        { label: '+', cssClass: 'calc-btn-op' }
      ],
      // Row 4: 1, 2, 3, equals
      [
        { label: '1' },
        { label: '2' },
        { label: '3' },
        { label: '=', cssClass: 'calc-btn-eq' }
      ],
      // Row 5: 0 (spans 2 columns), decimal point, empty spacer
      [
        { label: '0', span: 2 },
        { label: '.' },
        { label: '', spacer: true }
      ]
    ];

    // Iterate through rows and create button elements
    for (var r = 0; r < rows.length; r++) {
      var row = rows[r];
      for (var c = 0; c < row.length; c++) {
        var cfg = row[c];

        // Spacer: an invisible div to maintain grid alignment
        if (cfg.spacer) {
          var spacer = document.createElement('div');
          spacer.className = 'calc-btn';
          spacer.style.visibility = 'hidden';
          spacer.style.cursor = 'default';
          container.appendChild(spacer);
          continue;
        }

        // Create the button element with appropriate classes and styles
        var btn = document.createElement('button');
        btn.className = 'calc-btn';
        if (cfg.cssClass) {
          btn.className += ' ' + cfg.cssClass;
        }
        if (cfg.span) {
          btn.style.gridColumn = 'span ' + cfg.span;
        }
        btn.textContent = cfg.label;

        // Attach click handler that forwards the button label to handleCalcButton
        btn.addEventListener('click', (function(label) {
          return function() { handleCalcButton(label); };
        })(cfg.label));

        container.appendChild(btn);
      }
    }
  }

  // ============================================================
  // BUTTON HANDLER
  // ============================================================

  /**
   * Routes a button press (click or keyboard) to the appropriate logic.
   * Handles digits, operators, clear, backspace, decimal, and equals.
   * @param {string} value — the button label or key value pressed
   */
  function handleCalcButton(value) {
    // If we just pressed equals and the user enters a digit, start a fresh calculation
    if (calcJustEvaluated) {
      if (/[\d.]/.test(value)) {
        calcCurrent = '0';
        calcExpression = '';
        calcResult = null;
      }
      calcJustEvaluated = false;
    }

    if (value === 'C') {
      // Clear all state
      calcCurrent = '0';
      calcExpression = '';
      calcResult = null;
      calcJustEvaluated = false;
    } else if (value === '\u232B') {
      // Backspace: remove last character from current input
      if (calcCurrent.length > 1) {
        calcCurrent = calcCurrent.slice(0, -1);
      } else {
        calcCurrent = '0';
      }
    } else if (value === '=') {
      // Evaluate the full expression
      calculateResult();
    } else if (['+', '\u2212', '\u00D7', '\u00F7'].indexOf(value) !== -1) {
      // Operator: append current value to expression and store the operator
      if (calcExpression === '' && calcCurrent !== '0') {
        calcExpression = calcCurrent + ' ' + value + ' ';
      } else if (calcExpression !== '') {
        calcExpression = calcExpression + calcCurrent + ' ' + value + ' ';
      } else {
        calcExpression = calcCurrent + ' ' + value + ' ';
      }
      calcCurrent = '0';
    } else if (value === '.') {
      // Decimal: only add if current input doesn't already contain a dot
      if (calcCurrent.indexOf('.') === -1) {
        calcCurrent += '.';
      }
    } else {
      // Digit: append to current input (replace leading zero)
      if (calcCurrent === '0') {
        calcCurrent = value;
      } else {
        calcCurrent += value;
      }
    }

    // Refresh the display after any action
    updateCalcDisplay();
  }

  // ============================================================
  // EVALUATION
  // ============================================================

  /**
   * Evaluates the full arithmetic expression.
   * Replaces display symbols (×, ÷, −) with JavaScript operators,
   * then uses Function constructor for safe evaluation.
   * Updates calcCurrent with the result or 'Error'.
   */
  function calculateResult() {
    var exprDisplay = document.getElementById('calc-expr');

    var fullExpr = (calcExpression + calcCurrent).trim();
    if (!fullExpr) return;

    // Show the expression in the smaller display line with an equals sign
    exprDisplay.textContent = fullExpr + ' =';

    // Convert display symbols to JavaScript operators: × -> *, ÷ -> /, − -> -
    var evalStr = fullExpr
      .replace(/\u00D7/g, '*')
      .replace(/\u00F7/g, '/')
      .replace(/\u2212/g, '-');

    try {
      // Function constructor is safer than eval — it runs in the global scope
      var result = new Function('return (' + evalStr + ')')();

      if (!isFinite(result)) {
        calcCurrent = 'Error';
      } else {
        // Round to 10 decimal places to avoid floating-point artifacts
        calcCurrent = parseFloat(result.toFixed(10)).toString();
        calcResult = result;
      }
    } catch (e) {
      calcCurrent = 'Error';
    }

    calcExpression = '';
    calcJustEvaluated = true;
    updateCalcDisplay();
  }

  // ============================================================
  // DISPLAY UPDATE
  // ============================================================

  /**
   * Syncs the DOM display elements with the current calculator state.
   * Updates both the large input text and the smaller expression text.
   */
  function updateCalcDisplay() {
    document.getElementById('calc-input').textContent = calcCurrent;
    document.getElementById('calc-expr').textContent = calcExpression;
  }

  // ============================================================
  // KEYBOARD HANDLER
  // ============================================================

  /**
   * Maps physical keyboard keys to calculator actions.
   * Only fires when the calculator panel is active.
   * @param {KeyboardEvent} event — the keydown event
   */
  function handleCalcKeyboard(event) {
    // Only process when the calculator panel is visible
    if (!document.getElementById('panel-calculator').classList.contains('active')) return;

    var key = event.key;

    // Prevent default browser behavior for calculator keys (e.g., scrolling on arrow keys)
    if (/^[\d\+\-\*\/\.=]$/.test(key) || key === 'Enter' || key === 'Backspace' || key === 'Escape') {
      event.preventDefault();
    }

    // Map keyboard keys to calculator button values
    if (/^\d$/.test(key)) {
      handleCalcButton(key);
    } else if (key === '+') {
      handleCalcButton('+');
    } else if (key === '-') {
      handleCalcButton('\u2212');
    } else if (key === '*') {
      handleCalcButton('\u00D7');
    } else if (key === '/') {
      handleCalcButton('\u00F7');
    } else if (key === '.') {
      handleCalcButton('.');
    } else if (key === 'Enter' || key === '=') {
      handleCalcButton('=');
    } else if (key === 'Backspace') {
      handleCalcButton('\u232B');
    } else if (key === 'Escape') {
      handleCalcButton('C');
    }
  }

  // ============================================================
  // INITIALIZATION
  // ============================================================

  // Build the calculator button grid when the DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
      buildCalculator();
    });
  } else {
    buildCalculator();
  }

  // Attach the global keyboard listener for calculator input (panel-active check inside)
  document.addEventListener('keydown', handleCalcKeyboard);

})();
