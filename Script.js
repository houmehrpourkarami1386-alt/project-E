/* ============================================================================
   Ayli Birthday — script.js
   Owned by: Frontend (HTML/JS). Visual styling is owned by GPT-6 Astra.
   ----------------------------------------------------------------------------
   RULES OF THIS FILE
   1. JS never sets inline visual styles and never animates by hand.
      It only toggles state: is-* classes, data-* attributes and ARIA.
   2. All timing comes from CSS custom properties, with a safe fallback.
   3. Every interactive element is a real <button>; keyboard support is native.
   4. No global variables: everything lives inside one IIFE.
   ========================================================================== */

(function () {
  'use strict';

  /* --------------------------------------------------------------------------
     CONFIGURATION
     UI labels only. The birthday letter text is NOT here: it lives in index.html
     inside #letter-body so it can be edited without touching JavaScript.
     ------------------------------------------------------------------------ */
  var CONFIG = {
    sections: ['entrance', 'surprise', 'memories', 'letter', 'finale'],
    defaultSection: 'entrance',
    labels: {
      entrance: 'Entrance',
      surprise: 'Surprise',
      memories: 'Memories',
      letter: 'Letter',
      finale: 'Finale'
    },
    letterLabelOpen: 'Open the Letter',
    letterLabelClose: 'Close the Letter',
    fallbackSectionTransition: 320,
    fallbackGiftReveal: 420
  };

  /* --------------------------------------------------------------------------
     ELEMENT REFERENCES
     ------------------------------------------------------------------------ */
  var root = document.getElementById('experience');
  var liveRegion = document.getElementById('live-region');
  var nav = document.querySelector('.experience-nav');
  var navPrev = nav ? nav.querySelector('[data-action="prev"]') : null;
  var navNext = nav ? nav.querySelector('[data-action="next"]') : null;
  var navSteps = Array.prototype.slice.call(document.querySelectorAll('.nav__step'));

  if (!root) return;

  var sections = CONFIG.sections.map(function (id) {
    return document.getElementById(id);
  }).filter(Boolean);

  var currentIndex = 0;

  /* --------------------------------------------------------------------------
     SMALL HELPERS
     ------------------------------------------------------------------------ */
  function qs(selector, scope) {
    return (scope || document).querySelector(selector);
  }

  function qsa(selector, scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(selector));
  }

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /**
   * Reads a duration from a CSS custom property on the experience root.
   * Accepts "320ms" or "0.32s". Returns 0 under reduced-motion, or the
   * fallback when the property is missing or unparsable.
   */
  function readDuration(propertyName, fallback) {
    if (prefersReducedMotion()) return 0;

    var raw = window.getComputedStyle(root).getPropertyValue(propertyName).trim();
    if (!raw) return fallback;

    var value = parseFloat(raw);
    if (isNaN(value)) return fallback;
    if (raw.indexOf('ms') === -1 && raw.indexOf('s') !== -1) value *= 1000;

    return Math.max(0, value);
  }

  function sectionDuration() {
    return readDuration('--section-transition-duration', CONFIG.fallbackSectionTransition);
  }

  function announce(message) {
    if (!liveRegion) return;
    /* Clearing first makes screen readers re-announce identical messages. */
    liveRegion.textContent = '';
    window.setTimeout(function () {
      liveRegion.textContent = message;
    }, 60);
  }

  function sectionIndexFromHash(hash) {
    var id = String(hash || '').replace(/^#/, '').trim().toLowerCase();
    return CONFIG.sections.indexOf(id);
  }

  /* --------------------------------------------------------------------------
     NAVIGATION
     The five sections all live in the DOM. Exactly one is interactive:
       active   -> .is-active, no [hidden], no [inert]
       inactive -> no .is-active, [hidden] + [inert]
     The outgoing section is hidden only AFTER its exit transition, so Astra's
     CSS can animate it out without fighting display:none.
     ------------------------------------------------------------------------ */
  function paintInactive(section) {
    section.classList.remove('is-active');
    section.setAttribute('inert', '');
  }

  function paintActive(section) {
    section.hidden = false;
    section.removeAttribute('inert');
    /* Force a frame so the entry transition actually runs. */
    void section.offsetWidth;
    section.classList.add('is-active');
  }

  function hideAfterTransition(section) {
    var duration = sectionDuration();

    if (duration === 0) {
      section.hidden = true;
      return;
    }

    var finished = false;
    var done = function () {
      if (finished) return;
      finished = true;
      section.removeEventListener('transitionend', onEnd);
      /* A newer navigation may have re-activated this section already. */
      if (section.classList.contains('is-active')) return;
      section.hidden = true;
    };
    var onEnd = function (event) {
      if (event.target === section) done();
    };

    section.addEventListener('transitionend', onEnd);
    window.setTimeout(done, duration + 80);
  }

  function focusSection(section) {
    var heading = qs('h1, h2, [data-focus-target]', section);
    if (heading) {
      heading.focus({ preventScroll: true });
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }

  function updateStepNav(index) {
    navSteps.forEach(function (button, buttonIndex) {
      var isCurrent = buttonIndex === index;
      if (isCurrent) {
        button.setAttribute('aria-current', 'step');
      } else {
        button.removeAttribute('aria-current');
      }
    });

    var atStart = index === 0;
    var atEnd = index === CONFIG.sections.length - 1;

    if (navPrev) navPrev.setAttribute('aria-disabled', atStart ? 'true' : 'false');
    if (navNext) navNext.setAttribute('aria-disabled', atEnd ? 'true' : 'false');
  }

  /**
   * @param {number} index        target section index
   * @param {object} options
   *   history: 'push' | 'replace' | 'none'
   *   animate: boolean
   *   focus:   boolean
   *   announce: boolean
   */
  function goTo(index, options) {
    var opts = options || {};
    if (index < 0 || index >= sections.length) return;

    var target = sections[index];
    var previous = sections[currentIndex];
    var isFirstPaint = opts.firstPaint === true;

    if (!isFirstPaint && index === currentIndex && opts.force !== true) return;

    currentIndex = index;

    root.dataset.step = String(index + 1);
    updateStepNav(index);

    if (!isFirstPaint) {
      sections.forEach(function (section) {
        if (section === target) return;
        paintInactive(section);
        /* Only sections that were visible need the exit timer. */
        if (section === previous) hideAfterTransition(section);
      });
    }

    paintActive(target);

    if (opts.history === 'push') {
      window.history.pushState({ step: index }, '', '#' + target.id);
    } else if (opts.history === 'replace' || isFirstPaint) {
      window.history.replaceState({ step: index }, '', '#' + target.id);
    }

    if (opts.focus !== false) focusSection(target);

    if (opts.announce !== false) {
      announce((CONFIG.labels[target.id] || target.id) + ' — step ' + (index + 1) + ' of ' + sections.length);
    }
  }

  function next() {
    if (currentIndex >= sections.length - 1) return;
    goTo(currentIndex + 1, { history: 'push' });
  }

  function prev() {
    if (currentIndex <= 0) return;
    goTo(currentIndex - 1, { history: 'push' });
  }

  function goToId(id, historyMode) {
    var index = CONFIG.sections.indexOf(String(id || '').toLowerCase());
    if (index === -1) return;
    if (index === currentIndex) return;
    goTo(index, { history: historyMode || 'push' });
  }

  /* --------------------------------------------------------------------------
     HISTORY: deep links, back/forward, invalid hashes
     ------------------------------------------------------------------------ */
  function syncFromLocation() {
    var index = sectionIndexFromHash(window.location.hash);

    if (index === -1) {
      /* Invalid or empty hash: correct the URL silently instead of erroring.
         Done directly, because goTo() returns early when the target equals
         the current section. */
      window.history.replaceState({ step: currentIndex }, '', '#' + sections[currentIndex].id);
      return;
    }

    if (index === currentIndex) {
      window.history.replaceState({ step: index }, '', '#' + CONFIG.sections[index]);
      return;
    }

    goTo(index, { history: 'replace', focus: true });
  }

  window.addEventListener('popstate', syncFromLocation);
  window.addEventListener('hashchange', syncFromLocation);

  /* --------------------------------------------------------------------------
     SECTION 2 — SURPRISE (gift)
     State machine on .gift[data-state]: idle -> opening -> revealed
     Repeated activation during "opening" is ignored; the control keeps focus
     (we use aria-disabled, never the disabled attribute, so focus is not lost).
     ------------------------------------------------------------------------ */
  function openGift(button) {
    var gift = button.closest('.gift');
    if (!gift) return;
    if (gift.dataset.state !== 'idle') return;

    gift.dataset.state = 'opening';
    button.setAttribute('aria-busy', 'true');
    button.setAttribute('aria-disabled', 'true');

    var reveal = document.getElementById(button.getAttribute('aria-controls'));

    if (reveal) {
      reveal.hidden = false;
      reveal.setAttribute('tabindex', '-1');
      void reveal.offsetWidth;
      reveal.classList.add('is-revealed');
    }

    var duration = readDuration('--gift-reveal-duration', CONFIG.fallbackGiftReveal);

    window.setTimeout(function () {
      gift.dataset.state = 'revealed';
      button.setAttribute('aria-expanded', 'true');
      button.removeAttribute('aria-busy');
      /* Stays aria-disabled: the gift is a one-way reveal. */
      if (reveal) reveal.focus({ preventScroll: true });
      announce('Surprise revealed. Ayli\u2019s special day.');
    }, duration);
  }

  /* --------------------------------------------------------------------------
     SECTION 4 — LETTER (accordion / envelope)
     .letter-panel[data-state]: closed <-> open
     ------------------------------------------------------------------------ */
  function toggleLetter(button) {
    var panel = button.closest('.letter-panel');
    if (!panel) return;

    var body = document.getElementById(button.getAttribute('aria-controls'));
    var label = qs('[data-envelope-label]', button);
    var willOpen = panel.dataset.state !== 'open';
    var duration = readDuration('--letter-transition-duration', CONFIG.fallbackSectionTransition);

    if (willOpen) {
      panel.dataset.state = 'open';
      panel.classList.add('is-open');
      button.setAttribute('aria-expanded', 'true');
      if (label) label.textContent = CONFIG.letterLabelClose;

      if (body) {
        body.hidden = false;
        void body.offsetWidth;
        body.classList.add('is-open');
      }

      var heading = qs('.letter__greeting', body);
      window.setTimeout(function () {
        if (heading) {
          heading.setAttribute('tabindex', '-1');
          heading.focus({ preventScroll: true });
        }
      }, duration);

      announce('Letter opened.');
    } else {
      panel.dataset.state = 'closed';
      panel.classList.remove('is-open');
      button.setAttribute('aria-expanded', 'false');
      if (label) label.textContent = CONFIG.letterLabelOpen;

      if (body) {
        body.classList.remove('is-open');
        window.setTimeout(function () {
          if (panel.dataset.state === 'closed') body.hidden = true;
        }, duration);
      }

      announce('Letter closed.');
    }
  }

  /* --------------------------------------------------------------------------
     SECTION 5 — FINALE (candles)
     Each candle: aria-pressed="true" (lit) -> "false" (blown).
     Blowing a candle is one-way; the guard prevents inconsistent states.
     ------------------------------------------------------------------------ */
  function candlesStatus() {
    return qsa('.candle', root);
  }

  function updateCandleCounter() {
    var candles = candlesStatus();
    var lit = candles.filter(function (candle) {
      return candle.getAttribute('aria-pressed') === 'true';
    }).length;
    var status = qs('[data-candle-status]');

    if (status) {
      status.textContent = lit + ' of ' + candles.length + ' candles lit';
    }

    return { lit: lit, total: candles.length };
  }

  function blowCandle(button) {
    if (button.getAttribute('aria-pressed') !== 'true') return;

    var index = Number(button.dataset.candleIndex) || 0;
    var total = candlesStatus().length;

    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-disabled', 'true');
    button.classList.add('is-blown');
    button.setAttribute('aria-label', 'Candle ' + index + ' of ' + total + ' \u2014 blown out');

    var state = updateCandleCounter();

    if (state.lit === 0) {
      completeFinale();
    } else {
      announce('Candle ' + index + ' blown out. ' + state.lit + ' of ' + total + ' still lit.');
    }
  }

  function completeFinale() {
    var finale = document.getElementById('finale');
    var message = document.getElementById('finale-message');
    if (!finale) return;

    finale.classList.add('is-celebrating');

    if (message) {
      message.hidden = false;
      void message.offsetWidth;
      message.classList.add('is-visible');
      message.focus({ preventScroll: true });
    }

    announce('All candles are out. Happy Birthday, Ayli!');
  }
  /* --------------------------------------------------------------------------
     RESTART — the only action that resets section-local state
     ------------------------------------------------------------------------ */
  function restart() {
    /* Gift back to idle */
    var gift = qs('.gift', root);
    if (gift) {
      gift.dataset.state = 'idle';
      var giftButton = qs('[data-action="open-gift"]', gift);
      var giftReveal = qs('.surprise__reveal', gift);
      if (giftButton) {
        giftButton.setAttribute('aria-expanded', 'false');
        giftButton.removeAttribute('aria-busy');
        giftButton.removeAttribute('aria-disabled');
      }
      if (giftReveal) {
        giftReveal.hidden = true;
        giftReveal.classList.remove('is-revealed');
      }
    }

    /* Letter back to closed */
    var panel = qs('.letter-panel', root);
    if (panel) {
      panel.dataset.state = 'closed';
      panel.classList.remove('is-open');
      var envelope = qs('[data-action="toggle-letter"]', panel);
      var letterBody = qs('#letter-body', panel);
      var letterLabel = qs('[data-envelope-label]', panel);
      if (envelope) envelope.setAttribute('aria-expanded', 'false');
      if (letterLabel) letterLabel.textContent = CONFIG.letterLabelOpen;
      if (letterBody) {
        letterBody.hidden = true;
        letterBody.classList.remove('is-open');
      }
    }

    /* Candles back to lit */
    candlesStatus().forEach(function (candle, candleIndex) {
      candle.setAttribute('aria-pressed', 'true');
      candle.removeAttribute('aria-disabled');
      candle.classList.remove('is-blown');
      candle.setAttribute('aria-label',
        'Candle ' + (candleIndex + 1) + ' of ' + candlesStatus().length + ' \u2014 lit');
    });

    var finale = document.getElementById('finale');
    var message = document.getElementById('finale-message');
    if (finale) finale.classList.remove('is-celebrating');
    if (message) {
      message.hidden = true;
      message.classList.remove('is-visible');
    }
    updateCandleCounter();

    goTo(0, { history: 'push', focus: true });
  }

  /* --------------------------------------------------------------------------
     IMAGE FALLBACK
     Missing assets never break layout or throw: the wrapper gets .is-missing
     and Astra's CSS draws a neutral placeholder. Alt text is preserved.
     ------------------------------------------------------------------------ */
  function markMissingImage(image) {
    image.classList.add('is-missing');
    var wrapper = image.closest('[data-media]');
    if (wrapper) wrapper.classList.add('is-missing');
  }

  function initImageFallbacks() {
    qsa('img[data-fallback]').forEach(function (image) {
      if (image.complete && image.naturalWidth === 0) {
        markMissingImage(image);
        return;
      }
      image.addEventListener('error', function () {
        markMissingImage(image);
      });
      image.addEventListener('load', function () {
        image.classList.remove('is-missing');
        var wrapper = image.closest('[data-media]');
        if (wrapper) wrapper.classList.remove('is-missing');
      });
    });
  }

  /* --------------------------------------------------------------------------
     EVENT DELEGATION
     One click handler for every action; buttons give us Enter/Space for free.
     ------------------------------------------------------------------------ */
  function handleClick(event) {
    var trigger = event.target.closest('[data-action]');
    if (!trigger || trigger.getAttribute('aria-disabled') === 'true') return;

    var action = trigger.dataset.action;

    switch (action) {
      case 'enter':
      case 'next':
        event.preventDefault();
        next();
        break;

      case 'prev':
        event.preventDefault();
        prev();
        break;

      case 'step':
        event.preventDefault();
        goToId(trigger.dataset.target, 'push');
        break;

      case 'open-gift':
        event.preventDefault();
        openGift(trigger);
        break;

      case 'toggle-letter':
        event.preventDefault();
        toggleLetter(trigger);
        break;

      case 'blow-candle':
        event.preventDefault();
        blowCandle(trigger);
        break;

      case 'restart':
        event.preventDefault();
        restart();
        break;
    }
  }

  /* --------------------------------------------------------------------------
     KEYBOARD EXTRAS
     Arrow keys move between steps when focus is inside the step navigation.
     Each candle is still a plain button: Enter/Space work natively.
     ------------------------------------------------------------------------ */
  function handleKeydown(event) {
    var nav = event.target.closest('.experience-nav');
    if (!nav) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;

    if (event.key === 'ArrowRight') {
      event.preventDefault();
      next();
      focusCurrentStepButton();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      prev();
      focusCurrentStepButton();
    } else if (event.key === 'Home') {
      event.preventDefault();
      goTo(0, { history: 'push' });
      focusCurrentStepButton();
    } else if (event.key === 'End') {
      event.preventDefault();
      goTo(sections.length - 1, { history: 'push' });
      focusCurrentStepButton();
    }
  }

  function focusCurrentStepButton() {
    var button = navSteps[currentIndex];
    if (button) button.focus({ preventScroll: true });
  }

  /* --------------------------------------------------------------------------
     INITIALISATION
     ------------------------------------------------------------------------ */
  function init() {
    var hashIndex = sectionIndexFromHash(window.location.hash);
    var startIndex = hashIndex === -1 ? 0 : hashIndex;

    currentIndex = startIndex;

    goTo(startIndex, {
      firstPaint: true,
      history: 'replace',
      focus: false,
      announce: false
    });

    updateCandleCounter();
    initImageFallbacks();

    document.addEventListener('click', handleClick);
    document.addEventListener('keydown', handleKeydown);

    /* Placeholder for the future music module. Intentionally inactive. */
    if (typeof window.AyliBirthdayMusic === 'undefined') {
      window.AyliBirthdayMusic = { enabled: false };
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
