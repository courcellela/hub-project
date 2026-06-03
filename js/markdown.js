/*
 * FILE: js/markdown.js
 * PURPOSE: Markdown Editor — custom regex-based Markdown parser, live preview,
 *          toolbar insertion, clipboard copy, and clear functionality.
 * DEPENDS ON: main.js must load first (for panel navigation utilities)
 */

/* === MARKDOWN MODULE === */
(function() {
  'use strict';

  // ============================================================
  // RENDER ENTRY POINT
  // ============================================================

  /**
   * Reads the textarea content, runs it through the custom Markdown parser,
   * updates the live preview panel, and refreshes the character/line count stats.
   * Called on every keystroke (via input event) and after toolbar insertions.
   */
  function mdRender() {
    var textarea = document.getElementById('md-textarea');
    var output = document.getElementById('md-output');
    var raw = textarea.value;

    // Update character count and line count stats
    document.getElementById('md-chars').textContent = raw.length;
    document.getElementById('md-lines').textContent = raw.split('\n').length;

    // Convert Markdown to HTML via the custom parser and inject into preview
    var html = mdParse(raw);
    output.innerHTML = html;
  }

  // ============================================================
  // CUSTOM MARKDOWN PARSER
  // ============================================================

  /**
   * Transforms raw Markdown text into HTML.
   * Processes the input line-by-line, handling:
   *   - Fenced code blocks (```...```)
   *   - Headings (# ## ###)
   *   - Blockquotes (>)
   *   - Unordered lists (- / *)
   *   - Ordered lists (1. 2. ...)
   *   - Horizontal rules (---)
   *   - Paragraphs (default)
   * Inline elements (bold, italic, code, links) are handled by mdProcessInline.
   * List items are wrapped in <ul>/<ol> by mdWrapLists as a post-processing step.
   * @param {string} text — raw Markdown input
   * @returns {string} — rendered HTML string
   */
  function mdParse(text) {
    var lines = text.split('\n');
    var html = '';
    var inCodeBlock = false;

    // Process each line of Markdown
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];

      // --- FENCED CODE BLOCKS ---
      // Match lines that start with ``` (opening or closing fence)
      if (line.trim().startsWith('```')) {
        if (!inCodeBlock) {
          // Opening fence: start <pre><code>
          inCodeBlock = true;
          html += '<pre><code>';
        } else {
          // Closing fence: end </code></pre>
          inCodeBlock = false;
          html += '</code></pre>\n';
        }
        continue;
      }

      if (inCodeBlock) {
        // Inside a code block: append the raw line (HTML-escaped)
        html += mdEscapeHtml(line) + '\n';
        continue;
      }

      // --- BLOCK-LEVEL ELEMENTS ---

      // HEADINGS: lines starting with #, ##, or ### followed by a space
      if (/^#{1,3}\s/.test(line)) {
        // Extract heading level from the number of # characters
        var level = line.match(/^(#+)/)[0].length;
        // Remove the # markers and leading space to get content
        var content = line.replace(/^#+\s+/, '');
        html += '<h' + level + '>' + mdProcessInline(content) + '</h' + level + '>\n';

      // BLOCKQUOTES: lines starting with > followed by a space
      } else if (/^>\s/.test(line)) {
        var quoteContent = line.replace(/^>\s*/, '');
        html += '<blockquote>' + mdProcessInline(quoteContent) + '</blockquote>\n';

      // UNORDERED LISTS: lines starting with - or * followed by a space
      } else if (/^[-*]\s/.test(line)) {
        html += '<li>' + mdProcessInline(line.replace(/^[-*]\s+/, '')) + '</li>\n';

      // ORDERED LISTS: lines starting with a number, period, and space (e.g., "1. ")
      } else if (/^\d+\.\s/.test(line)) {
        // Use a marker class so mdWrapLists can distinguish ordered from unordered
        html += '<li class="ol">' + mdProcessInline(line.replace(/^\d+\.\s+/, '')) + '</li>\n';

      // HORIZONTAL RULES: lines consisting entirely of 3+ dashes
      } else if (/^---+$/.test(line.trim())) {
        html += '<hr>\n';

      // EMPTY LINES: add a newline to separate blocks
      } else if (line.trim() === '') {
        html += '\n';

      // DEFAULT: wrap in a paragraph tag
      } else {
        html += '<p>' + mdProcessInline(line) + '</p>\n';
      }
    }

    // If the input ends inside an unclosed code block, close it for valid HTML
    if (inCodeBlock) {
      html += '</code></pre>\n';
    }

    // Post-process: wrap consecutive <li> elements in <ul> or <ol> tags
    html = mdWrapLists(html);

    return html;
  }

  // ============================================================
  // INLINE PARSER (bold, italic, code, links)
  // ============================================================

  /**
   * Applies inline Markdown formatting to a line of text.
   * Order of operations matters to avoid conflicts:
   *   1. HTML-escape first (prevents XSS in rendered output)
   *   2. Bold (**text**) — uses non-greedy match
   *   3. Italic (*text*) — uses non-greedy match (runs after bold so ** isn't split)
   *   4. Inline code (`code`) — uses non-greedy match
   *   5. Links ([text](url)) — captures label and URL
   * @param {string} text — the content to process (can contain Markdown syntax)
   * @returns {string} — HTML with inline elements rendered
   */
  function mdProcessInline(text) {
    // Step 1: Escape HTML entities to prevent injection and rendering issues
    text = mdEscapeHtml(text);

    // Step 2: Bold — match **anything** (double asterisks, non-greedy)
    // Regex: \*\*(.+?)\*\*  captures the text between two double-asterisks
    text = text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

    // Step 3: Italic — match *anything* (single asterisks, non-greedy)
    // Regex: \*(.+?)\* captures the text between two single asterisks
    text = text.replace(/\*(.+?)\*/g, '<em>$1</em>');

    // Step 4: Inline code — match `anything` (backticks, non-greedy)
    // Regex: `(.+?)` captures the text between backticks
    text = text.replace(/`(.+?)`/g, '<code>$1</code>');

    // Step 5: Links — match [label](url)
    // Regex: \[([^\]]+)\]\(([^)]+)\) captures label (inside brackets) and URL (inside parens)
    text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');

    return text;
  }

  // ============================================================
  // LIST WRAPPER
  // ============================================================

  /**
   * Wraps consecutive <li> elements in appropriate <ul> or <ol> tags.
   * Ordered list items are identified by the marker class "ol" added in mdParse.
   * If the list type changes (e.g., unordered items after ordered items),
   * the old list is closed and a new one of the correct type is opened.
   * @param {string} html — raw HTML output from mdParse (with ungrouped <li> tags)
   * @returns {string} — HTML with proper <ul>/<ol> grouping
   */
  function mdWrapLists(html) {
    var lines = html.split('\n');
    var result = [];
    var inList = false;
    var listType = 'ul';

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];

      // Detect list items — either plain <li> or <li class="ol"> for ordered lists
      if (line.startsWith('<li>') || line.startsWith('<li class="ol">')) {
        var isOrdered = line.startsWith('<li class="ol">');
        // Strip the marker class; it was only for detection
        if (isOrdered) {
          line = line.replace(' class="ol"', '');
        }

        if (!inList) {
          // Starting a new list
          inList = true;
          listType = isOrdered ? 'ol' : 'ul';
          result.push('<' + listType + '>');
        } else if ((listType === 'ol' && !isOrdered) || (listType === 'ul' && isOrdered)) {
          // List type changed — close old, start new
          result.push('</' + listType + '>');
          listType = isOrdered ? 'ol' : 'ul';
          result.push('<' + listType + '>');
        }

        result.push(line);
      } else {
        // Non-list line — close any open list
        if (inList) {
          result.push('</' + listType + '>');
          inList = false;
        }
        result.push(line);
      }
    }

    // Close any list still open at the end of content
    if (inList) {
      result.push('</' + listType + '>');
    }

    return result.join('\n');
  }

  // ============================================================
  // HTML ESCAPING
  // ============================================================

  /**
   * Escapes HTML special characters to prevent XSS and ensure safe rendering.
   * Replaces &, <, >, ", and ' with their corresponding HTML entities.
   * @param {string} text — raw user input that may contain HTML characters
   * @returns {string} — escaped text safe for insertion via innerHTML
   */
  function mdEscapeHtml(text) {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // ============================================================
  // TOOLBAR INSERTION
  // ============================================================

  /**
   * Inserts Markdown formatting syntax at the current cursor position in the textarea.
   * Handles several cases depending on the syntax type:
   *   - Symmetrical pairs (**: bold, *: italic, `: code): wraps selection or inserts pair
   *   - Headings (# / ##): replaces the current line content prefixed with #
   *   - Bullet list (-): replaces current line content prefixed with -
   *   - Link ([text](url)): wraps selection or inserts placeholder, selects the URL
   *   - Code block (```...```): inserts block with newlines
   * After insertion, re-renders the preview and refocuses the textarea.
   * @param {string} before — syntax to insert before the cursor/selection
   * @param {string} after — syntax to insert after the cursor/selection
   */
  function mdInsert(before, after) {
    var textarea = document.getElementById('md-textarea');
    var start = textarea.selectionStart;
    var end = textarea.selectionEnd;
    var selected = textarea.value.substring(start, end);

    // CASE 1: Symmetrical pairs with no selection — insert empty pair, cursor in middle
    if (!selected && before === after) {
      var insertion = before + after;
      var cursorPos = start + before.length;
      textarea.value = textarea.value.substring(0, start) + insertion + textarea.value.substring(end);
      textarea.selectionStart = cursorPos;
      textarea.selectionEnd = cursorPos;

    // CASE 2: Symmetrical pairs with selection — wrap the selected text
    } else if (selected && before === after) {
      var insertion = before + selected + after;
      textarea.value = textarea.value.substring(0, start) + insertion + textarea.value.substring(end);
      textarea.selectionStart = start + before.length;
      textarea.selectionEnd = start + before.length + selected.length;

    // CASE 3: Heading (# or ##) — prepend to the current line, removing existing markers
    } else if (before === '# ' || before === '## ') {
      var lineStart = textarea.value.lastIndexOf('\n', start - 1) + 1;
      var lineEnd = textarea.value.indexOf('\n', start);
      if (lineEnd === -1) lineEnd = textarea.value.length;
      var lineText = textarea.value.substring(lineStart, lineEnd);
      lineText = lineText.replace(/^#+\s*/, ''); // strip existing heading markers
      var insertion = before + lineText;
      textarea.value = textarea.value.substring(0, lineStart) + insertion + textarea.value.substring(lineEnd);
      textarea.selectionStart = textarea.selectionEnd = lineStart + insertion.length;

    // CASE 4: Bullet list (-) — prepend to the current line, replacing existing markers
    } else if (before === '- ') {
      var lineStart2 = textarea.value.lastIndexOf('\n', start - 1) + 1;
      var lineEnd2 = textarea.value.indexOf('\n', start);
      if (lineEnd2 === -1) lineEnd2 = textarea.value.length;
      var lineText2 = textarea.value.substring(lineStart2, lineEnd2);
      lineText2 = lineText2.replace(/^[-*]\s*/, ''); // strip existing list markers
      var insertion = before + lineText2;
      textarea.value = textarea.value.substring(0, lineStart2) + insertion + textarea.value.substring(lineEnd2);
      textarea.selectionStart = textarea.selectionEnd = lineStart2 + insertion.length;

    // CASE 5: Link syntax — wrap selection or insert [text](url), select the URL portion
    } else if (before === '[' && after === '](url)') {
      var insertion = '[' + (selected || 'text') + '](url)';
      textarea.value = textarea.value.substring(0, start) + insertion + textarea.value.substring(end);
      var linkStart = start + before.length + (selected || 'text').length + 1; // position after "]("
      textarea.selectionStart = linkStart;
      textarea.selectionEnd = linkStart + 3; // select "url"

    // CASE 6: Code block — insert ``` with newlines, select/cursor inside
    } else if (before === '```\n' && after === '\n```') {
      var insertion = before + (selected || 'code') + after;
      textarea.value = textarea.value.substring(0, start) + insertion + textarea.value.substring(end);
      textarea.selectionStart = start + before.length;
      textarea.selectionEnd = start + before.length + (selected || 'code').length;

    // CASE 7: Default — insert before + after at cursor position
    } else {
      var insertion = before + (selected || after);
      textarea.value = textarea.value.substring(0, start) + insertion + textarea.value.substring(end);
      textarea.selectionStart = textarea.selectionEnd = start + insertion.length;
    }

    // Re-render the preview and refocus the textarea
    mdRender();
    textarea.focus();
  }

  // ============================================================
  // COPY HTML TO CLIPBOARD
  // ============================================================

  /**
   * Copies the rendered HTML from the preview panel to the system clipboard.
   * Uses the Clipboard API (navigator.clipboard.writeText) if available,
   * falling back to the legacy document.execCommand('copy') method.
   * Temporarily changes the button text to "Copied!" as confirmation.
   */
  function mdCopyHtml() {
    var output = document.getElementById('md-output');
    var html = output.innerHTML;

    // Try the modern Clipboard API first
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(html).then(function() {
        // Visual feedback on the copy button
        var btn = document.querySelector('.copy-btn');
        var orig = btn.textContent;
        btn.textContent = 'Copied!';
        setTimeout(function() { btn.textContent = orig; }, 1500);
      }).catch(function() {
        // Fallback: select the output content and use execCommand
        var range = document.createRange();
        range.selectNode(output);
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
        document.execCommand('copy');
        window.getSelection().removeAllRanges();
      });
    } else {
      // Legacy fallback for older browsers
      var range = document.createRange();
      range.selectNode(output);
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
      document.execCommand('copy');
      window.getSelection().removeAllRanges();
      // Visual feedback
      var btn = document.querySelector('.copy-btn');
      var orig = btn.textContent;
      btn.textContent = 'Copied!';
      setTimeout(function() { btn.textContent = orig; }, 1500);
    }
  }

  // ============================================================
  // CLEAR
  // ============================================================

  /**
   * Clears the markdown textarea and re-renders (which also clears the preview).
   * Stats reset to zero automatically via mdRender.
   */
  function mdClear() {
    var textarea = document.getElementById('md-textarea');
    textarea.value = '';
    mdRender();
  }

  // ============================================================
  // EVENT LISTENERS & INIT
  // ============================================================

  // Attach the live-preview input listener
  var textarea = document.getElementById('md-textarea');
  if (textarea) {
    textarea.addEventListener('input', mdRender);
  }

  // Perform initial render on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mdRender);
  } else {
    mdRender();
  }

  // ============================================================
  // EXPOSE PUBLIC API
  // ============================================================

  // Expose functions called from HTML onclick attributes
  window.mdRender = mdRender;
  window.mdInsert = mdInsert;
  window.mdCopyHtml = mdCopyHtml;
  window.mdClear = mdClear;

})();
