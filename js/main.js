/*
 * FILE: js/main.js
 * PURPOSE: App bootstrap — panel navigation, hub card wiring, shared utilities.
 *          This must load before any app-specific JS files.
 * DEPENDS ON: Nothing — all other JS files depend on this.
 */

/* === MAIN MODULE === */
(function() {
  'use strict';

  /**
   * Opens an app panel by ID.
   * Hides the hub dashboard and shows the overlay panel with a smooth CSS transition.
   * @param {string} appId — the app identifier (calculator, snake, quiz, markdown)
   */
  function openApp(appId) {
    // Hide the hub dashboard
    document.getElementById('hub').style.display = 'none';
    // Show the corresponding panel by adding the 'active' class (triggers CSS transition)
    var panel = document.getElementById('panel-' + appId);
    panel.classList.add('active');

    // If opening the snake game, start/resume the game loop
    if (appId === 'snake') {
      // Call snake's start function via the global export
      if (window.snakeStart) window.snakeStart();
    }
    // If opening the markdown editor, render any default content
    if (appId === 'markdown') {
      if (window.mdRender) window.mdRender();
    }
  }

  /**
   * Closes an app panel and returns to the hub dashboard.
   * @param {string} appId — the app identifier to close
   */
  function closeApp(appId) {
    // Remove the 'active' class from the panel (triggers CSS transition out)
    var panel = document.getElementById('panel-' + appId);
    panel.classList.remove('active');
    // Show the hub dashboard again
    document.getElementById('hub').style.display = 'flex';

    // If closing the snake game, stop the game loop to save resources
    if (appId === 'snake') {
      if (window.snakeStop) window.snakeStop();
    }
  }

  // Expose navigation functions globally — HTML onclick attributes reference these
  window.openApp = openApp;
  window.closeApp = closeApp;

  /**
   * Initialize on DOMContentLoaded: wire up any hub card clicks that might
   * not use inline onclick (falls back to JS-driven navigation for safety).
   * This runs automatically when the DOM is ready.
   */
  function init() {
    // Find all app cards and attach click handlers if they don't already have onclick
    var cards = document.querySelectorAll('.app-card');
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      // Only attach if the card doesn't already have an onclick attribute
      // (the HTML uses inline onclick, so this is a safety net)
      if (!card.getAttribute('onclick')) {
        (function(c) {
          var app = c.getAttribute('data-app');
          c.addEventListener('click', function() {
            openApp(app);
          });
        })(card);
      }
    }
  }

  // Run init when the DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
