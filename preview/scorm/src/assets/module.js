(function () {
  'use strict';

  var PAGES = [
    { title: 'Why this module exists',
      html: '<p>Most exploited defects are not exotic. They are the same handful of'
          + ' mistakes, shipped because nobody was looking for them at review time.</p>'
          + '<h2>What you will be able to do</h2>'
          + '<ul><li>Spot the four defect classes that account for most incidents</li>'
          + '<li>Write a review comment that gets the defect fixed</li>'
          + '<li>Decide when a change needs a test before approval</li></ul>' },
    { title: 'Validate at the boundary',
      html: '<p>Trust nothing that crosses a boundary — a request, a file, a queue'
          + ' message, another service. Validate on the way in, encode on the way out.</p>'
          + '<h2>The rule</h2><p>Every input is validated against an allow-list at the'
          + ' edge it enters, and never re-validated deeper as a substitute.</p>'
          + '<p>Interpolating user input straight into a query is the canonical failure:'
          + ' <code>"SELECT … WHERE id = " + id</code> is a defect regardless of what'
          + ' the caller promises.</p>' },
    { title: 'Knowledge check',
      quiz: {
        stem: 'A pull request adds a cache but no invalidation. What is the highest-severity consequence?',
        options: ['Slower responses under load',
                  'Stale data served after an update, silently and indefinitely',
                  'Higher memory use on the cache node'],
        correct: 1,
        why: 'A cache without invalidation is a correctness bug, not a performance one — and it fails silently.' } },
  ];

  var i = 0, answered = false, correct = false;
  var body = document.getElementById('body');
  var dots = document.getElementById('dots');
  var statusEl = document.getElementById('status');
  var prev = document.getElementById('prev');
  var next = document.getElementById('next');

  var ok = window.SCORM.init();
  say(ok ? 'Connected to the LMS' : 'No LMS runtime found — running standalone');
  if (ok) {
    window.SCORM.set('cmi.core.lesson_status', 'incomplete');
    window.SCORM.commit();
  }

  function say(t) { statusEl.textContent = t; }

  function render() {
    var p = PAGES[i];
    dots.innerHTML = PAGES.map(function (_, n) {
      return '<span class="sco__dot' + (n <= i ? ' is-on' : '') + '"></span>';
    }).join('');

    if (p.quiz) {
      body.innerHTML = '<h1>' + p.title + '</h1><p>' + p.quiz.stem + '</p>'
        + '<div class="q" id="q">'
        + p.quiz.options.map(function (o, n) {
            return '<label><input type="radio" name="a" value="' + n + '"><span>' + o + '</span></label>';
          }).join('')
        + '<p class="verdict" id="verdict" hidden></p></div>';
      body.querySelector('#q').addEventListener('change', function (e) {
        answered = true;
        correct = Number(e.target.value) === p.quiz.correct;
        var v = document.getElementById('verdict');
        v.hidden = false;
        v.className = 'verdict ' + (correct ? 'ok' : 'no');
        v.textContent = (correct ? 'Correct. ' : 'Not quite. ') + p.quiz.why;
        next.disabled = false;
      });
      next.textContent = 'Finish';
      next.disabled = !answered;
    } else {
      body.innerHTML = '<h1>' + p.title + '</h1>' + p.html;
      next.textContent = 'Next';
      next.disabled = false;
    }
    prev.disabled = i === 0;
    body.scrollTop = 0;
  }

  next.addEventListener('click', function () {
    if (i < PAGES.length - 1) {
      i++;
      if (window.SCORM.available) {
        window.SCORM.set('cmi.core.lesson_location', String(i));
        window.SCORM.commit();
      }
      render();
      return;
    }
    // Last page: report the outcome, then close the session.
    var score = correct ? 100 : 40;
    if (window.SCORM.available) {
      window.SCORM.set('cmi.core.score.raw', score);
      window.SCORM.set('cmi.core.score.min', 0);
      window.SCORM.set('cmi.core.score.max', 100);
      window.SCORM.set('cmi.core.lesson_status', score >= 70 ? 'passed' : 'failed');
      window.SCORM.commit();
      window.SCORM.finish();
    }
    say('Submitted — scored ' + score + ' and ' + (score >= 70 ? 'passed' : 'failed'));
    next.disabled = true;
    prev.disabled = true;
  });

  prev.addEventListener('click', function () { if (i > 0) { i--; render(); } });

  render();
})();
