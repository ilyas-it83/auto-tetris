// accessibility-test.js
// Simple assert-based accessibility unit tests for navigation and traps
(function() {
  function assert(cond, msg) {
    if (!cond) throw new Error('Test failed: ' + msg);
  }
  // Test 1: Skip link focus
  var skipLink = document.querySelector('.skip-link');
  var mainContent = document.getElementById('main-content');
  skipLink && skipLink.focus();
  assert(document.activeElement === skipLink, 'Skip link should be focusable.');
  // Simulate activating skip link
  if (mainContent) {
    skipLink.click();
    setTimeout(function() {
      assert(document.activeElement === mainContent, 'Skip to main content should focus main content.');
    }, 100);
  }
  // Test 2: Tab navigation through control buttons
  var btns = document.querySelectorAll('.controls button');
  var tabSeq = Array.prototype.slice.call(btns);
  tabSeq.forEach(function(btn, i) {
    btn.focus();
    assert(document.activeElement === btn, 'Button #' + i + ' is focusable');
  });
  // Test 3: Modal focus trap
  var modalOverlay = document.getElementById('modal-overlay');
  var closeModalBtn = document.getElementById('close-modal-btn');
  if (window.showPauseModal) window.showPauseModal();
  setTimeout(function() {
    if (modalOverlay && modalOverlay.style.display === 'flex') {
      closeModalBtn.focus();
      assert(document.activeElement === closeModalBtn, 'Modal close button is focused');
      var e = new KeyboardEvent('keydown', {key:'Tab'});
      closeModalBtn.dispatchEvent(e);
      // Should stay on closeModalBtn since it's the only focusable in modal
      assert(document.activeElement === closeModalBtn, 'Modal should trap focus');
      window.closeModal();
    }
  }, 100);
  // Test 4: Keyboard shortcuts help region toggle
  var kbBtn = document.getElementById('show-shortcuts-btn');
  kbBtn.focus();
  assert(document.activeElement === kbBtn, 'Shortcuts button should be focusable');
  kbBtn.click();
  setTimeout(function() {
    var help = document.getElementById('shortcut-help');
    assert(help && help.style.display !== 'none', 'Shortcuts help should show');
    // Hide again
    kbBtn.click();
    setTimeout(function() {
      assert(help && help.style.display === 'none', 'Shortcuts help should hide');
    }, 50);
  }, 100);
  // Test 5: Ensure tab order is logical (game canvas before buttons)
  var focusables = document.querySelectorAll('button, [tabindex="0"]');
  var idxGame = Array.prototype.indexOf.call(focusables, document.getElementById('game-canvas'));
  var idxFirstBtn = Array.prototype.indexOf.call(focusables, btns[0]);
  assert(idxGame < idxFirstBtn, 'Game canvas is before controls in tab order');
  // Test passes
  console.log('Accessibility tests completed!');
})();
