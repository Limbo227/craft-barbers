/* Opening-hours logic. Always uses UK time (Europe/London, so GMT/BST is
   handled automatically), whatever time zone the visitor's device is in. */
(function (root) {
  'use strict';

  var DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  var DAY_NAMES = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
  var SHORT = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };

  var RANGE = /^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\s*(?:-|–|—|to)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?$/i;

  function toMinutes(h, m, ampm) {
    h = parseInt(h, 10); m = m ? parseInt(m, 10) : 0;
    if (h > 24 || m > 59) return NaN;
    if (ampm) {
      ampm = ampm.toLowerCase();
      if (h > 12 || h === 0) return NaN;
      if (ampm === 'pm' && h !== 12) h += 12;
      if (ampm === 'am' && h === 12) h = 0;
    }
    return h * 60 + m;
  }

  /* "09:00-19:00"            -> [[540, 1140]]
     "09:00-13:00, 14:00-18:00" -> [[540, 780], [840, 1080]]
     "Closed"                 -> []    (closed all day)
     "" or anything unreadable -> null (unknown: no status is shown) */
  function parseDay(value) {
    if (typeof value !== 'string') return null;
    var s = value.trim();
    if (!s) return null;
    if (/^closed$/i.test(s)) return [];
    var parts = s.split(/\s*(?:,|&|\band\b)\s*/i);
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var m = RANGE.exec(parts[i]);
      if (!m) return null;
      var start = toMinutes(m[1], m[2], m[3] || m[6]);
      var end = toMinutes(m[4], m[5], m[6]);
      if (isNaN(start) || isNaN(end)) return null;
      if (end === 0) end = 1440;               // "…-00:00" means midnight
      if (end <= start) return null;          // overnight ranges not supported
      out.push([start, end]);
    }
    return out.sort(function (a, b) { return a[0] - b[0]; });
  }

  var fmtLondon;
  function londonNow(date) {
    fmtLondon = fmtLondon || new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/London', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    });
    var p = {};
    fmtLondon.formatToParts(date || new Date()).forEach(function (x) { p[x.type] = x.value; });
    return {
      day: p.weekday.slice(0, 3).toLowerCase(),
      minutes: (parseInt(p.hour, 10) % 24) * 60 + parseInt(p.minute, 10)
    };
  }

  function fmt(min) {
    if (min === 1440) return 'midnight';
    var h = Math.floor(min / 60), m = min % 60;
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }

  /* Returns null when today's hours are unknown, otherwise
     { open: true|false, text: "Open now · closes 19:00" } */
  function status(hours, date) {
    if (!hours) return null;
    var now = londonNow(date);
    var today = parseDay(hours[now.day]);
    if (today === null) return null;

    for (var i = 0; i < today.length; i++) {
      if (now.minutes >= today[i][0] && now.minutes < today[i][1]) {
        return { open: true, text: 'Open now · closes ' + fmt(today[i][1]) };
      }
    }
    for (i = 0; i < today.length; i++) {
      if (today[i][0] > now.minutes) return { open: false, text: 'Closed · opens ' + fmt(today[i][0]) };
    }
    var idx = DAYS.indexOf(now.day);
    for (var d = 1; d <= 7; d++) {
      var key = DAYS[(idx + d) % 7];
      var ranges = parseDay(hours[key]);
      if (ranges === null) break;              // unknown day: don't guess
      if (ranges.length) {
        return { open: false, text: 'Closed · opens ' + (d === 1 ? 'tomorrow' : SHORT[key]) + ' ' + fmt(ranges[0][0]) };
      }
    }
    return { open: false, text: 'Closed now' };
  }

  root.CraftHours = {
    DAYS: DAYS, DAY_NAMES: DAY_NAMES, SHORT: SHORT,
    parseDay: parseDay, londonNow: londonNow, status: status, fmt: fmt
  };
})(typeof window !== 'undefined' ? window : globalThis);
