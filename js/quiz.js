/*
 * FILE: js/quiz.js
 * PURPOSE: Programming Quiz logic — 18-question pool, Fisher-Yates shuffle,
 *          10 random questions per round, answer checking with immediate feedback,
 *          S/A/B/C/F grading system with witty messages.
 * DEPENDS ON: main.js must load first (for panel navigation utilities)
 */

/* === QUIZ MODULE === */
(function() {
  'use strict';

  // ============================================================
  // QUESTION POOL
  // At least 15 questions are hardcoded; 10 are randomly selected each round.
  // Each question: { question: string, options: string[4], answer: number (0-3) }
  // ============================================================

  var quizPool = [
    {
      question: 'What does the "typeof" operator return for an array in JavaScript?',
      options: ['"array"', '"object"', '"undefined"', '"null"'],
      answer: 1
    },
    {
      question: 'Which Python keyword is used to define a function?',
      options: ['function', 'def', 'func', 'define'],
      answer: 1
    },
    {
      question: 'Which HTML tag is used to create a hyperlink?',
      options: ['<link>', '<a>', '<href>', '<url>'],
      answer: 1
    },
    {
      question: 'What does CSS stand for?',
      options: ['Computer Style Sheets', 'Creative Style Sheets', 'Cascading Style Sheets', 'Colorful Style Sheets'],
      answer: 2
    },
    {
      question: 'Which method adds an element to the end of an array in JavaScript?',
      options: ['push()', 'pop()', 'shift()', 'unshift()'],
      answer: 0
    },
    {
      question: 'What is the correct file extension for Python files?',
      options: ['.pyth', '.pt', '.py', '.p'],
      answer: 2
    },
    {
      question: 'Which symbol is used for single-line comments in JavaScript?',
      options: ['//', '/*', '#', '--'],
      answer: 0
    },
    {
      question: 'What does the "this" keyword refer to in a JavaScript method?',
      options: ['The global object', 'The current function', 'The owner object', 'The parent element'],
      answer: 2
    },
    {
      question: 'Which data structure uses FIFO (First In, First Out)?',
      options: ['Stack', 'Queue', 'Array', 'Tree'],
      answer: 1
    },
    {
      question: 'What is the time complexity of binary search?',
      options: ['O(n)', 'O(n\u00B2)', 'O(log n)', 'O(1)'],
      answer: 2
    },
    {
      question: 'Which attribute is used to specify a unique identifier for an HTML element?',
      options: ['class', 'id', 'name', 'key'],
      answer: 1
    },
    {
      question: 'Which Python library is commonly used for data analysis?',
      options: ['NumPy', 'Django', 'Flask', 'Tkinter'],
      answer: 0
    },
    {
      question: 'What does "===" mean in JavaScript?',
      options: ['Assignment', 'Comparison with type coercion', 'Strict equality comparison', 'Approximately equal'],
      answer: 2
    },
    {
      question: 'Which CSS property makes an element disappear but still occupy space?',
      options: ['display: none', 'visibility: hidden', 'opacity: 0', 'position: absolute'],
      answer: 1
    },
    {
      question: 'What is a Promise in JavaScript?',
      options: [
        'A function that runs immediately',
        'An object representing eventual completion/failure of an async operation',
        'A type of loop',
        'A CSS pseudo-class'
      ],
      answer: 1
    },
    {
      question: 'Which sorting algorithm has the worst-case time complexity of O(n\u00B2)?',
      options: ['Merge sort', 'Quick sort (bad pivot)', 'Heap sort', 'Radix sort'],
      answer: 1
    },
    {
      question: 'What does the "map" function return in JavaScript?',
      options: ['A new array', 'The original array modified', 'A boolean', 'A string'],
      answer: 0
    },
    {
      question: 'Which command is used to create a new Git repository?',
      options: ['git start', 'git new', 'git init', 'git create'],
      answer: 2
    }
  ];

  // ============================================================
  // STATE VARIABLES
  // ============================================================

  /** @var {Array<object>} quizQuestions — the 10 questions selected for the current round */
  var quizQuestions = [];

  /** @var {number} quizIndex — current question index (0-based) within quizQuestions */
  var quizIndex = 0;

  /** @var {number} quizScore — number of correct answers so far */
  var quizScore = 0;

  /** @var {boolean} quizAnswered — true once the user has answered the current question */
  var quizAnswered = false;

  /** @var {boolean} quizStarted — true after quizStart() has been called */
  var quizStarted = false;

  // ============================================================
  // SHUFFLE (FISHER-YATES)
  // ============================================================

  /**
   * Shuffles an array in place using the Fisher-Yates algorithm.
   * This produces a uniformly random permutation.
   * @param {Array} arr — the array to shuffle
   * @returns {Array} — the same array, now shuffled (also returned for chaining)
   */
  function shuffleArray(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      // Pick a random index from 0 to i inclusive
      var j = Math.floor(Math.random() * (i + 1));
      // Swap elements at positions i and j
      var temp = arr[i];
      arr[i] = arr[j];
      arr[j] = temp;
    }
    return arr;
  }

  // ============================================================
  // START / RESTART
  // ============================================================

  /**
   * Starts a new quiz round. Shuffles the full question pool, selects 10,
   * resets all state, hides the result screen, and shows the first question.
   */
  function quizStart() {
    // Shuffle a copy of the pool and take the first 10
    var shuffled = shuffleArray(quizPool.slice());
    quizQuestions = shuffled.slice(0, 10);
    quizIndex = 0;
    quizScore = 0;
    quizAnswered = false;
    quizStarted = true;

    // Show quiz UI elements, hide result screen
    document.getElementById('quiz-options').style.display = 'block';
    document.getElementById('quiz-result').style.display = 'none';
    document.getElementById('quiz-next-btn').style.display = 'none';

    // Render the first question
    quizShowQuestion();
  }

  // ============================================================
  // QUESTION DISPLAY
  // ============================================================

  /**
   * Renders the current question and its four answer options into the DOM.
   * Updates the progress bar and question counter. Resets answer state.
   */
  function quizShowQuestion() {
    if (!quizStarted || quizIndex >= quizQuestions.length) {
      quizShowResult();
      return;
    }

    var q = quizQuestions[quizIndex];

    // Progress bar: percentage based on questions already answered
    var progress = (quizIndex / quizQuestions.length) * 100;
    document.getElementById('quiz-progress-fill').style.width = progress + '%';

    // Question counter text
    document.getElementById('quiz-counter').textContent = 'Question ' + (quizIndex + 1) + ' of ' + quizQuestions.length;

    // Set the question text
    document.getElementById('quiz-question').textContent = q.question;

    // Clear existing options and rebuild
    var optionsContainer = document.getElementById('quiz-options');
    optionsContainer.innerHTML = '';
    quizAnswered = false;
    document.getElementById('quiz-next-btn').style.display = 'none';

    // Create one button per option, labeled A–D
    var letters = ['A', 'B', 'C', 'D'];
    for (var i = 0; i < q.options.length; i++) {
      var btn = document.createElement('button');
      btn.className = 'quiz-option';
      btn.textContent = letters[i] + '. ' + q.options[i];
      btn.dataset.index = i; // store the option index for answer checking
      // Attach click handler for selecting this answer
      btn.addEventListener('click', function(e) {
        quizSelectAnswer(e.currentTarget);
      });
      optionsContainer.appendChild(btn);
    }
  }

  // ============================================================
  // ANSWER CHECKING
  // ============================================================

  /**
   * Processes the user's answer selection.
   * Highlights the correct answer in green and the selected (if wrong) in red.
   * Disables all option buttons to prevent changing the answer.
   * Shows the "Next" button to proceed.
   * @param {HTMLElement} selectedBtn — the button element the user clicked
   */
  function quizSelectAnswer(selectedBtn) {
    // Ignore if already answered this question
    if (quizAnswered) return;
    quizAnswered = true;

    var q = quizQuestions[quizIndex];
    var selectedIndex = parseInt(selectedBtn.dataset.index, 10);
    var allBtns = document.querySelectorAll('.quiz-option');

    // Disable all buttons so the user cannot change their answer
    for (var i = 0; i < allBtns.length; i++) {
      allBtns[i].disabled = true;
    }

    // Check correctness
    if (selectedIndex === q.answer) {
      // Correct: highlight the selected button green
      selectedBtn.classList.add('correct');
      quizScore++;
    } else {
      // Wrong: highlight selected button red, highlight correct answer green
      selectedBtn.classList.add('wrong');
      allBtns[q.answer].classList.add('correct');
    }

    // Show the "Next" button
    document.getElementById('quiz-next-btn').style.display = 'inline-block';

    // Update progress bar to reflect completed question
    var progress = ((quizIndex + 1) / quizQuestions.length) * 100;
    document.getElementById('quiz-progress-fill').style.width = progress + '%';
  }

  // ============================================================
  // NEXT QUESTION
  // ============================================================

  /**
   * Advances to the next question or shows the final results if all
   * questions have been answered. Called by the "Next" button's onclick.
   */
  function quizNext() {
    quizIndex++;
    if (quizIndex >= quizQuestions.length) {
      quizShowResult();
    } else {
      quizShowQuestion();
    }
  }

  // ============================================================
  // RESULTS & GRADING
  // ============================================================

  /**
   * Displays the final score screen with a letter grade and a humorous message.
   * Hide the question-answer UI and show the result panel.
   * Grading scale:
   *   S = 10/10 (perfect)
   *   A = 8-9  (excellent)
   *   B = 6-7  (good)
   *   C = 4-5  (average)
   *   F = 0-3  (needs work)
   */
  function quizShowResult() {
    // Hide the question/answer elements
    document.getElementById('quiz-options').style.display = 'none';
    document.getElementById('quiz-next-btn').style.display = 'none';
    document.getElementById('quiz-counter').style.display = 'none';
    document.getElementById('quiz-question').style.display = 'none';
    document.getElementById('quiz-progress-fill').style.width = '100%';

    // Show the result container
    var resultDiv = document.getElementById('quiz-result');
    resultDiv.style.display = 'block';

    // Determine grade and message based on score percentage
    var grade, message;
    var pct = quizScore / quizQuestions.length;

    if (pct === 1.0) {
      grade = 'S';
      message = 'Perfect score! You are a coding legend.';
    } else if (pct >= 0.8) {
      grade = 'A';
      message = 'Excellent work! Almost flawless.';
    } else if (pct >= 0.6) {
      grade = 'B';
      message = 'Good job! A few more practice runs and you\'ll master it.';
    } else if (pct >= 0.4) {
      grade = 'C';
      message = 'Not bad, but room for improvement. Keep studying!';
    } else {
      grade = 'F';
      message = 'Well... at least you tried. Time to hit the books!';
    }

    document.getElementById('quiz-grade').textContent = grade + ' (' + quizScore + '/' + quizQuestions.length + ')';
    document.getElementById('quiz-message').textContent = message;
  }

  // ============================================================
  // RETRY
  // ============================================================

  /**
   * Resets the quiz UI and starts a new round with reshuffled questions.
   * Called by the "RETRY" button's onclick handler.
   */
  function quizRetry() {
    // Restore the quiz UI elements
    document.getElementById('quiz-counter').style.display = 'block';
    document.getElementById('quiz-question').style.display = 'block';
    document.getElementById('quiz-options').style.display = 'block';
    document.getElementById('quiz-result').style.display = 'none';

    quizStart();
  }

  // ============================================================
  // EXPOSE PUBLIC API & AUTO-INIT
  // ============================================================

  // Expose functions called from HTML onclick attributes
  window.quizNext = quizNext;
  window.quizRetry = quizRetry;

  // Auto-start the quiz when the DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', quizStart);
  } else {
    quizStart();
  }

})();
