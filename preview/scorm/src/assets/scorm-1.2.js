/* Finds the SCORM 1.2 runtime the LMS exposes, per the ADL discovery rules: walk
   up window.parent, then window.opener. A real package does exactly this, which
   is why the preview has to put an `API` object somewhere findable. */
(function (w) {
  'use strict';
  function find(win) {
    var tries = 0;
    while (win && tries < 12) {
      if (win.API) { return win.API; }
      if (win.parent === win) { break; }
      win = win.parent; tries++;
    }
    return null;
  }
  var api = find(w) || (w.opener ? find(w.opener) : null);

  w.SCORM = {
    available: !!api,
    init: function () { return api ? api.LMSInitialize('') === 'true' : false; },
    get: function (k) { return api ? api.LMSGetValue(k) : ''; },
    set: function (k, v) { return api ? api.LMSSetValue(k, String(v)) === 'true' : false; },
    commit: function () { return api ? api.LMSCommit('') === 'true' : false; },
    finish: function () { return api ? api.LMSFinish('') === 'true' : false; },
  };
})(window);
