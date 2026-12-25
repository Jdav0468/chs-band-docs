(function () {
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  var REPO = "chsbandboosters/chs-band-boosters";
  var KEY = "chsband-site-key";
  var PASS = "f5d8bc512525869da95598b9cdf947bd36f8708b6f7bd01a8278c43c53ad728a";
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var data = { dates: [] };
  var loadedCanon = "";
  function canon(text) {
    try { return JSON.stringify(JSON.parse(text)); } catch (err) { return ""; }
  }
  function decode64(b64) {
    return decodeURIComponent(escape(atob(String(b64).replace(/\s/g, ""))));
  }

  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      if (c === "&") return "&" + "amp;";
      if (c === "<") return "&" + "lt;";
      if (c === ">") return "&" + "gt;";
      if (c === '"') return "&" + "quot;";
      return "&" + "#39;";
    });
  }
  function say(text, bad) {
    var el = document.getElementById("status");
    el.textContent = text || "";
    el.className = bad ? "status bad" : "status";
  }
  function todayKey() {
    var parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", year: "numeric", month: "numeric", day: "numeric" }).formatToParts(new Date());
    var y = 2026, m = 12, d = 1;
    parts.forEach(function (part) {
      if (part.type === "year") y = Number(part.value);
      if (part.type === "month") m = Number(part.value);
      if (part.type === "day") d = Number(part.value);
    });
    return y + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
  }
  function pretty(date) {
    var parts = String(date || "").split("-");
    if (parts.length !== 3) return date;
    return MONTHS[Number(parts[1]) - 1] + " " + Number(parts[2]) + ", " + parts[0];
  }
  function weekday(date) {
    var parts = String(date || "").split("-");
    if (parts.length !== 3) return "";
    var names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    return names[new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])).getDay()];
  }
  function rows() {
    var map = {};
    var list = [];
    function slot(date, label) {
      var key = date + "\n" + label;
      if (!map[key]) {
        map[key] = { date: date, label: label, detail: "", news: [], funds: [] };
        list.push(map[key]);
      }
      return map[key];
    }
    (data.dates || []).forEach(function (item) {
      if (item.date && item.label) slot(item.date, item.label);
    });
    (data.news || []).forEach(function (item) {
      if (!item.cal) return;
      var row = slot(item.cal, item.calLabel || item.title || "Event");
      row.news.push(item.id);
      if (!row.detail && item.homeText) row.detail = item.homeText;
    });
    (data.fundraisers || []).forEach(function (item) {
      if (!item.cal) return;
      var row = slot(item.cal, item.calLabel || item.title || "Event");
      row.funds.push(item.id);
      if (!row.detail && item.homeText) row.detail = item.homeText;
    });
    list.sort(function (a, b) {
      if (a.date === b.date) return String(a.label).localeCompare(String(b.label));
      return a.date < b.date ? -1 : 1;
    });
    return list;
  }
  function card(item) {
    var more = item.detail || item.news.length || item.funds.length
      ? '<label>Time and place for parents<input class="f-detail" type="text" value="' + esc(item.detail) + '"></label>'
      : "";
    return '<article class="key-box" data-date="' + esc(item.date) + '" data-label="' + esc(item.label) + '">' +
      '<label>Date<input class="f-date" type="date" value="' + esc(item.date) + '"></label>' +
      '<label>Name and time<input class="f-label" type="text" value="' + esc(item.label) + '"></label>' +
      more +
      '<div class="date-actions"><button type="button" class="gold-btn" data-save>Save this date</button>' +
      '<button type="button" class="text-btn" data-remove>Remove</button></div></article>';
  }
  var pickedDay = "";
  var shownMonth = -1;
  var monthChosen = false;
  function pickMonth(months, year, month) {
    var exact = -1;
    var prev = -1;
    var next = -1;
    months.forEach(function (pair, index) {
      if (pair[0] === year && pair[1] === month) exact = index;
      if (pair[0] < year || (pair[0] === year && pair[1] < month)) prev = index;
      if (next < 0 && (pair[0] > year || (pair[0] === year && pair[1] > month))) next = index;
    });
    if (exact >= 0) return exact;
    if (next >= 0) return next;
    if (prev >= 0) return prev;
    return 0;
  }
  function chicagoKey() {
    var parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", year: "numeric", month: "numeric" }).formatToParts(new Date());
    var year = 2026;
    var month = 12;
    parts.forEach(function (part) {
      if (part.type === "year") year = Number(part.value);
      if (part.type === "month") month = Number(part.value);
    });
    return [year, month];
  }
  function endParts() {
    var match = String(data.calendarEnd || "2027-05").match(/^(\d{4})-(\d{2})$/);
    if (!match) return [2027, 5];
    var year = Number(match[1]);
    var month = Number(match[2]);
    if (year < 2026 || month < 1 || month > 12) return [2027, 5];
    return [year, month];
  }
  function pushEnd(count) {
    var end = endParts();
    var year = end[0];
    var month = end[1] + count;
    while (month > 12) { month -= 12; year += 1; }
    data.calendarEnd = year + "-" + String(month).padStart(2, "0");
  }
  function pushSchoolYear() {
    var end = endParts();
    var year = end[1] < 5 ? end[0] : end[0] + 1;
    data.calendarEnd = year + "-05";
  }
  function laterBox() {
    var end = endParts();
    return '<section class="key-box" id="later-months"><h2>Later months</h2><p>The calendar goes through ' +
      MONTHS[end[1] - 1] + " " + end[0] + ".</p>" +
      '<p class="mini"><button type="button" class="gold-btn" id="add-month">Add the next month</button> <button type="button" class="text-btn" id="add-year">Add the next school year</button></p></section>';
  }
  function monthList() {
    var end = endParts();
    rows().forEach(function (item) {
      if (!/^\d{4}-\d{2}/.test(item.date || "")) return;
      var year = Number(item.date.slice(0, 4));
      var month = Number(item.date.slice(5, 7));
      if (year > end[0] || (year === end[0] && month > end[1])) end = [year, month];
    });
    var pairs = [];
    var year = 2026;
    var month = 7;
    var guard = 0;
    while ((year < end[0] || (year === end[0] && month <= end[1])) && guard < 120) {
      pairs.push([year, month]);
      month += 1;
      if (month > 12) { month = 1; year += 1; }
      guard += 1;
    }
    rows().forEach(function (item) {
      if (!/^\d{4}-\d{2}/.test(item.date || "")) return;
      var y = Number(item.date.slice(0, 4));
      var m = Number(item.date.slice(5, 7));
      if (y < 2026) return;
      if (!pairs.some(function (pair) { return pair[0] === y && pair[1] === m; })) pairs.push([y, m]);
    });
    pairs.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    return pairs;
  }
  function monthGrid(year, month) {
    var first = new Date(year, month - 1, 1).getDay();
    var count = new Date(year, month, 0).getDate();
    var names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    var cells = names.map(function (name) { return '<div class="dow">' + name + "</div>"; }).join("");
    for (var blank = 0; blank < first; blank++) cells += '<div class="day empty"></div>';
    for (var day = 1; day <= count; day++) {
      var key = year + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
      var labels = rows().filter(function (item) { return item.date === key; }).map(function (item) { return item.label; });
      var cls = "day can-edit" + (labels.length ? " mark" : "") + (key === pickedDay ? " picked" : "");
      cells += '<button type="button" class="' + cls + '" data-date="' + key + '"><b>' + day + "</b>" +
        (labels.length ? "<span>" + esc(labels.join(" · ")) + "</span>" : "") + "</button>";
    }
    return '<div class="cal">' + cells + "</div>";
  }
  function loose(a, b) {
    a = String(a || "").toLowerCase().replace(/\s+/g, " ").trim();
    b = String(b || "").toLowerCase().replace(/\s+/g, " ").trim();
    if (!a || !b) return false;
    return a === b || a.indexOf(b) !== -1 || b.indexOf(a) !== -1;
  }
  function dayBox() {
    if (!pickedDay) return '<p class="preview-note">Click a day. Change the date or the words, or type a new one. Then click Save this date.</p>';
    var items = rows().filter(function (item) { return item.date === pickedDay; });
    var seen = [];
    items = items.filter(function (item) {
      var covered = seen.some(function (label) { return loose(label, item.label); });
      if (covered) return false;
      seen.push(item.label);
      return true;
    });
    var body = items.map(function (item) {
      return '<div class="day-row" data-date="' + esc(item.date) + '" data-label="' + esc(item.label) + '">' +
        '<label>Date<input class="day-date" type="date" value="' + esc(item.date) + '"></label>' +
        '<label>What the calendar says<input class="day-name" value="' + esc(item.label) + '"></label>' +
        '<p class="mini"><button type="button" class="gold-btn" data-save>Save this date</button> <button type="button" class="text-btn" data-remove>Take this event off</button></p><p class="preview-note">Save this date publishes this event on the public calendar. Take this event off removes only this event. Other events that day stay.</p></div>';
    }).join("");
    var addNote = items.length
      ? "Add it to this day publishes one more event on this date. It does not change the events already listed."
      : "Add it to this day publishes one new event on this empty date. It does not change other dates.";
    return '<section class="key-box" id="day-edit"><h2>' + esc(weekday(pickedDay) + ", " + pretty(pickedDay)) + "</h2>" +
      (body || "<p>Nothing is on this day yet.</p>") +
      '<label>Add something on this day<input id="day-new" placeholder="Jazz Lab 6:30 AM"></label>' +
      '<p class="preview-note">' + addNote + '</p><button type="button" class="gold-btn" id="day-add">Add it to this day</button></section>';
  }
  function draw() {
    var months = monthList();
    if (shownMonth < 0 || shownMonth >= months.length) {
      var now = chicagoKey();
      shownMonth = pickMonth(months, now[0], now[1]);
    }
    var pair = months[shownMonth] || chicagoKey();
    var board = '<div class="cal-board" id="edit-cal"><div class="cal-head">' +
      '<button type="button" class="month-btn" id="month-prev" aria-label="Previous month"' + (shownMonth === 0 ? " disabled" : "") + ">&#8249;</button>" +
      "<h2>" + MONTHS[pair[1] - 1] + " " + pair[0] + "</h2>" +
      '<button type="button" class="month-btn" id="month-today">Today</button>' +
      '<button type="button" class="month-btn" id="month-next" aria-label="Next month"' + (shownMonth >= months.length - 1 ? " disabled" : "") + ">&#8250;</button>" +
      "</div>" + monthGrid(pair[0], pair[1]) + "</div>";
    document.getElementById("date-list").innerHTML = dayBox() + board + laterBox();
  }
  function itemById(list, id) {
    return (list || []).filter(function (item) { return item.id === id; })[0];
  }
  function moveDate(oldDate, oldLabel, newDate, newLabel) {
    (data.dates || []).forEach(function (item) {
      if (item.date === oldDate && item.label === oldLabel) {
        item.date = newDate;
        item.label = newLabel;
      }
    });
  }
  function touchStory(item, oldDate, newDate, newLabel, detail) {
    item.cal = newDate;
    item.calLabel = newLabel;
    if (detail) item.homeText = detail;
    var oldPretty = pretty(oldDate);
    var newPretty = pretty(newDate);
    if (item.when && oldPretty && item.when.indexOf(oldPretty) !== -1 && oldDate !== newDate) {
      item.when = item.when.split(oldPretty).join(newPretty);
    } else if (oldDate !== newDate && /^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),/.test(item.when || "")) {
      item.when = weekday(newDate) + ", " + newPretty;
    }
  }
  function apply(oldDate, oldLabel, newDate, newLabel, detail, remove) {
    var row = rows().filter(function (item) { return item.date === oldDate && item.label === oldLabel; })[0];
    if (!row) return;
    if (remove) {
      data.dates = (data.dates || []).filter(function (item) { return !(item.date === oldDate && item.label === oldLabel); });
      row.news.forEach(function (id) {
        var item = itemById(data.news, id);
        if (item) { item.cal = ""; item.calLabel = ""; }
      });
      row.funds.forEach(function (id) {
        var item = itemById(data.fundraisers, id);
        if (item) { item.cal = ""; item.calLabel = ""; }
      });
      return;
    }
    moveDate(oldDate, oldLabel, newDate, newLabel);
    row.news.forEach(function (id) {
      var item = itemById(data.news, id);
      if (item) touchStory(item, oldDate, newDate, newLabel, detail);
    });
    row.funds.forEach(function (id) {
      var item = itemById(data.fundraisers, id);
      if (item) touchStory(item, oldDate, newDate, newLabel, detail);
    });
  }
  function showRequestForm(open) {
    var box = document.getElementById("ask-boosters");
    if (!box) return;
    box.hidden = !open;
    if (open) {
      if (box.scrollIntoView) box.scrollIntoView({ block: "start" });
    } else {
      window.scrollTo(0, 0);
    }
  }
  function unlock(pw) {
    if (pw && window.EditorLog) EditorLog.setPassword(pw);
    localStorage.setItem("chsband-director-ok", "1");
    localStorage.setItem("chsband-edit-ok", "1");
    document.getElementById("gate").hidden = true;
    document.getElementById("ready").hidden = false;
    showRequestForm(location.hash === "#ask-boosters");
    if (window.EditorLog) {
      EditorLog.fillBox();
      EditorLog.show();
    }
    if (data && data.dates) draw();
    loadDirectorRequests();
    touchIdle();
  }
  function lockDirector(message) {
    try {
      if (window.EditorLog) EditorLog.endSession();
      localStorage.removeItem("chsband-director-ok");
      localStorage.removeItem("chsband-edit-ok");
    } catch (err) {}
    if (window.EditorLog) EditorLog.setPassword("");
    document.getElementById("ready").hidden = true;
    showRequestForm(false);
    document.getElementById("gate").hidden = false;
    var pw = document.getElementById("gate-pw");
    if (pw) pw.value = "";
    var el = document.getElementById("gate-status");
    if (el) {
      el.textContent = message || "Signed out.";
      el.className = "status";
    }
    window.scrollTo(0, 0);
  }
  function hex(buf) {
    return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }
  function slug(s) {
    return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "event";
  }
  function stamp() {
    return new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  }
  function nextDay(date) {
    var parts = date.split("-");
    var d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]) + 1));
    return d.toISOString().slice(0, 10).replace(/-/g, "");
  }

  function icsEsc(text) {
    return String(text || "").replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
  }
  function icsClock(text) {
    var match = String(text || "").trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
    if (!match) return null;
    return { h: Number(match[1]), m: Number(match[2] || 0), ap: (match[3] || "").toLowerCase() };
  }
  function icsApply(part, ap) {
    var h = part.h;
    var mi = part.m;
    if (!ap) return null;
    if (ap === "pm" && h < 12) h += 12;
    if (ap === "am" && h === 12) h = 0;
    if (h > 23 || mi > 59) return null;
    return { h: h, m: mi };
  }
  function icsOne(text) {
    var parts = String(text || "").trim().split(/\s*(?:-|–|—|to)\s*/);
    var start = icsClock(parts[0]);
    if (!start) return null;
    if (parts.length === 1) {
      var only = icsApply(start, start.ap);
      if (!only) return null;
      return { sh: only.h, sm: only.m, open: true };
    }
    var end = icsClock(parts[1]);
    if (!end) return null;
    var sap = start.ap || end.ap;
    var eap = end.ap || sap;
    var a = icsApply(start, sap);
    var b = icsApply(end, eap);
    if (!a || !b) return null;
    return { sh: a.h, sm: a.m, eh: b.h, em: b.m, next: b.h * 60 + b.m <= a.h * 60 + a.m, open: false };
  }
  function icsRanges(time) {
    var text = String(time || "").trim();
    if (!text || /^(all day|tbd|time not set)$/i.test(text)) return [];
    var chunks = text.split(/\s+and\s+/i);
    var out = [];
    for (var i = 0; i < chunks.length; i++) {
      var got = icsOne(chunks[i]);
      if (!got) return [];
      out.push(got);
    }
    return out;
  }
  function icsWords(text) {
    return String(text || "").toLowerCase().match(/[a-z0-9]+/g) || [];
  }
  function icsCovered(label, existing) {
    var words = icsWords(label);
    if (!words.length) return false;
    for (var i = 0; i < existing.length; i++) {
      var other = icsWords(existing[i]);
      if (!other.length) continue;
      var wordsIn = words.every(function (word) { return other.indexOf(word) !== -1; });
      var otherIn = other.every(function (word) { return words.indexOf(word) !== -1; });
      if (wordsIn || otherIn) return true;
    }
    return false;
  }
  function icsStamp(date, h, m) {
    var parts = date.split("-");
    var utc = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), h, m));
    var month = Number(parts[1]);
    var day = Number(parts[2]);
    var year = Number(parts[0]);
    function nthSunday(n, mon) {
      var first = new Date(Date.UTC(year, mon - 1, 1)).getUTCDay();
      return 1 + ((7 - first) % 7) + (n - 1) * 7;
    }
    var dstStart = nthSunday(2, 3);
    var dstEnd = nthSunday(1, 11);
    var key = month * 100 + day;
    var dst = key > 300 + dstStart && key < 1100 + dstEnd;
    if (month === 3 && day === dstStart) dst = h >= 3;
    if (month === 11 && day === dstEnd) dst = h < 2;
    utc.setUTCMinutes(utc.getUTCMinutes() + (dst ? 5 : 6) * 60);
    return utc.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  }
  function calendarIcs(source) {
    var events = [];
    (source.dates || []).forEach(function (item) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(item.date || "") || !item.label) return;
      events.push({ date: item.date, label: item.label, time: item.time || "", location: item.location || "", note: item.note || "", school: !!item.school });
    });
    function addStory(item) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(item.cal || "")) return;
      var label = item.calLabel || item.title || "";
      if (!label) return;
      var detail = item.calNote || item.homeText || "";
      var same = events.filter(function (ev) { return ev.date === item.cal; });
      var covered = null;
      for (var i = 0; i < same.length; i++) {
        if (icsCovered(label, [same[i].label])) { covered = same[i]; break; }
      }
      if (covered) {
        if (!covered.time && item.calTime) covered.time = item.calTime;
        if (!covered.location && item.calLocation) covered.location = item.calLocation;
        if (!covered.note && detail) covered.note = detail;
        return;
      }
      events.push({ date: item.cal, label: label, time: item.calTime || "", location: item.calLocation || "", note: detail, school: false });
    }
    (source.news || []).forEach(addStory);
    (source.fundraisers || []).forEach(addStory);
    var lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//CHS Band Boosters//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "X-WR-CALNAME:CHS Band Boosters",
      "X-WR-TIMEZONE:America/Chicago",
      "REFRESH-INTERVAL;VALUE=DURATION:PT12H",
      "X-PUBLISHED-TTL:PT12H",
      "BEGIN:VTIMEZONE",
      "TZID:America/Chicago",
      "X-LIC-LOCATION:America/Chicago",
      "BEGIN:DAYLIGHT",
      "TZOFFSETFROM:-0600",
      "TZOFFSETTO:-0500",
      "TZNAME:CDT",
      "DTSTART:19700308T020000",
      "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU",
      "END:DAYLIGHT",
      "BEGIN:STANDARD",
      "TZOFFSETFROM:-0500",
      "TZOFFSETTO:-0600",
      "TZNAME:CST",
      "DTSTART:19701101T020000",
      "RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU",
      "END:STANDARD",
      "END:VTIMEZONE"
    ];
    var stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    var seen = {};
    events.sort(function (a, b) {
      if (a.date === b.date) return String(a.label).localeCompare(String(b.label));
      return a.date < b.date ? -1 : 1;
    });
    events.forEach(function (ev) {
      var slots = icsRanges(ev.time);
      var pieces = slots.length ? slots : [null];
      pieces.forEach(function (slot) {
        var slug = String(ev.label).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "event";
        var base = ev.date + "-" + (ev.school ? "school-" : "chs-band-") + slug;
        var uid = base + "@centralbandboosters.org";
        var n = 2;
        while (seen[uid]) { uid = base + "-" + n + "@centralbandboosters.org"; n += 1; }
        seen[uid] = true;
        lines.push("BEGIN:VEVENT");
        lines.push("UID:" + uid);
        lines.push("DTSTAMP:" + stamp);
        if (slot) {
          function icsLocal(date, h, m) {
            return date.replace(/-/g, "") + "T" + String(h).padStart(2, "0") + String(m).padStart(2, "0") + "00";
          }
          lines.push("DTSTART;TZID=America/Chicago:" + icsLocal(ev.date, slot.sh, slot.sm));
          if (!slot.open) {
            var endDate = ev.date;
            var eh = slot.eh;
            var em = slot.em;
            if (slot.next || eh * 60 + em <= slot.sh * 60 + slot.sm) {
              var parts = ev.date.split("-");
              var next = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]) + 1));
              endDate = next.toISOString().slice(0, 10);
            }
            lines.push("DTEND;TZID=America/Chicago:" + icsLocal(endDate, eh, em));
          }
        } else {
          var ymd = ev.date.replace(/-/g, "");
          var parts = ev.date.split("-");
          var nextDay = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]) + 1));
          lines.push("DTSTART;VALUE=DATE:" + ymd);
          lines.push("DTEND;VALUE=DATE:" + nextDay.toISOString().slice(0, 10).replace(/-/g, ""));
        }
        lines.push("SUMMARY:" + icsEsc((ev.school ? "School: " : "CHS Band: ") + ev.label));
        if (ev.location && !/^(tbd|none|n\/a)$/i.test(String(ev.location).trim())) lines.push("LOCATION:" + icsEsc(ev.location));
        if (ev.note) lines.push("DESCRIPTION:" + icsEsc(ev.note));
        lines.push("URL:https://centralbandboosters.org/calendar.html?d=" + ev.date);
        lines.push("END:VEVENT");
      });
    });
    lines.push("END:VCALENDAR");
    function icsFoldAll(list) {
      var out = [];
      list.forEach(function (line) {
        var s = String(line);
        if (s.length <= 75) { out.push(s); return; }
        out.push(s.slice(0, 75));
        var rest = s.slice(75);
        while (rest.length > 74) {
          out.push(" " + rest.slice(0, 74));
          rest = rest.slice(74);
        }
        if (rest) out.push(" " + rest);
      });
      return out;
    }
    return icsFoldAll(lines).join("\r\n") + "\r\n";
  }

  function ics() {
    return calendarIcs(data);
  }
  async function save() {
    var passBox = document.getElementById("editor-pass");
    var passLabel = document.getElementById("save-pw-label");
    if (passBox && passLabel && !passLabel.hidden && passBox.value && window.EditorLog) {
      EditorLog.setPassword(passBox.value);
      passBox.value = "";
      passLabel.hidden = true;
    }
    if (window.EditorLog && !EditorLog.readPassword()) {
      if (passLabel) passLabel.hidden = false;
      say("Type the password, then click Save this date again.", true);
      if (passBox) passBox.focus();
      return false;
    }
    if (window.EditorLog && !EditorLog.readBox()) {
      say("Type your name so we know who saved this.", true);
      var nameBox = document.getElementById("editor-name");
      if (nameBox) nameBox.focus();
      return false;
    }
    say("Saving. Please wait.");
    var password = window.EditorLog ? EditorLog.readPassword() : "";
    var token = "";
    try { token = localStorage.getItem(KEY) || ""; } catch (err) { token = ""; }
    var body = JSON.stringify(data, null, 2) + "\n";
    var who = window.EditorLog ? EditorLog.readBox() : "";
    var files = [
      { path: "updates.json", content: body },
      { path: "band-calendar.ics", content: ics() }
    ];
    var saved = window.EditorLog && EditorLog.saveFiles
      ? await EditorLog.saveFiles(password, token, "Update the band calendar" + (who ? " (" + who + ")" : ""), files, { who: who, kind: "website", expect: loadedCanon })
      : { ok: false, status: 0 };
    if (!saved.ok) {
      if (saved.status === 401) {
        if (window.EditorLog) EditorLog.setPassword("");
        if (passLabel) passLabel.hidden = false;
        say("That password is not right. Type it again, then click Save this date.", true);
      } else if (saved.status === 409) {
        say("Someone else saved while this page was open. Refresh this page, then make the change again.", true);
      } else {
        say("It did not save. Wait a minute and try again.", true);
      }
      return false;
    }
    loadedCanon = canon(body);
    if (window.EditorLog) EditorLog.show();
    say("Saved" + (who ? " by " + who : "") + ". The website will show it in about a minute.");
    draw();
    return true;
  }
  document.getElementById("date-list").addEventListener("click", function (event) {
    if (event.target.id === "month-prev" || event.target.id === "month-next" || event.target.id === "month-today") {
      if (event.target.id === "month-prev" && shownMonth > 0) { shownMonth -= 1; monthChosen = true; }
      if (event.target.id === "month-next") { shownMonth += 1; monthChosen = true; }
      if (event.target.id === "month-today") { monthChosen = false; shownMonth = -1; }
      draw();
      return;
    }
    if (event.target.id === "add-month" || event.target.id === "add-year") {
      if (event.target.id === "add-month") pushEnd(1);
      else pushSchoolYear();
      save();
      return;
    }
    var dayBtn = event.target.closest("button.day");
    if (dayBtn && dayBtn.getAttribute("data-date")) {
      pickedDay = dayBtn.getAttribute("data-date");
      draw();
      var open = document.getElementById("day-edit");
      if (open) open.scrollIntoView({ behavior: "smooth", block: "start" });
      var firstName = document.querySelector("#day-edit .day-name");
      var typed = document.getElementById("day-new");
      if (firstName) {
        firstName.focus();
        firstName.select();
      } else if (typed) typed.focus();
      return;
    }
    if (event.target.id === "day-add") {
      var name = (document.getElementById("day-new").value || "").trim();
      if (!pickedDay) return;
      if (!name) { say("Type the name and time.", true); return; }
      var same = (data.dates || []).some(function (item) { return item.date === pickedDay && item.label === name; });
      if (!same) data.dates.push({ date: pickedDay, label: name });
      save();
      return;
    }
    var card = event.target.closest(".day-row");
    if (!card) return;
    var oldDate = card.getAttribute("data-date");
    var oldLabel = card.getAttribute("data-label");
    if (event.target.closest("[data-remove]")) {
      apply(oldDate, oldLabel, "", "", "", true);
      data.dates = (data.dates || []).filter(function (entry) {
        return !(entry.date === oldDate && loose(entry.label, oldLabel));
      });
      save();
      return;
    }
    if (!event.target.closest("[data-save]")) return;
    var nextDate = (card.querySelector(".day-date").value || "").trim();
    var next = (card.querySelector(".day-name").value || "").trim();
    if (!nextDate) { say("Pick the date.", true); return; }
    if (!next) { say("Type what the calendar should say.", true); return; }
    apply(oldDate, oldLabel, nextDate, next, "", false);
    (data.dates || []).forEach(function (entry) {
      if (entry.date === oldDate && loose(entry.label, oldLabel) && entry.label !== next) {
        entry.date = nextDate;
        entry.label = next;
      }
    });
    pickedDay = nextDate;
    save();
  });
  document.getElementById("gate-go").addEventListener("click", function () {
    var nameField = document.getElementById("editor-name");
    var who = nameField ? nameField.value.trim() : "";
    var el = document.getElementById("gate-status");
    if (!who) {
      el.textContent = "Type your name, then log in.";
      el.className = "status bad";
      if (nameField) nameField.focus();
      return;
    }
    if (window.EditorLog) EditorLog.setName(who);
    var pw = document.getElementById("gate-pw").value;
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(pw)).then(function (buf) {
      if (hex(buf) === PASS) unlock(pw);
      else {
        var el = document.getElementById("gate-status");
        el.textContent = "That password is not right. Use the director password from the Logins sheet.";
        el.className = "status bad";
      }
    });
  });
  document.getElementById("gate-pw").addEventListener("keydown", function (event) {
    if (event.key === "Enter") document.getElementById("gate-go").click();
  });
  var logout = document.getElementById("director-logout");
  if (logout) logout.addEventListener("click", lockDirector);
  function b64Bytes(s) {
    var bin = atob(String(s || "").replace(/\s/g, ""));
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function bytesToB64(bytes) {
    var s = "";
    for (var i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  async function deriveKey(pw, saltBytes) {
    var base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: saltBytes, iterations: 120000, hash: "SHA-256" },
      base,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  }
  async function committeeSource() {
    var res = await fetch("https://raw.githubusercontent.com/chsbandboosters/chs-band-boosters/main/committee.html?t=" + Date.now(), { cache: "no-store" });
    if (!res.ok) throw new Error("load");
    return await res.text();
  }
  async function decryptCommittee(remote, pw) {
    var start = remote.indexOf("var PACK = ");
    if (start < 0) throw new Error("pack");
    var end = remote.indexOf("};", start);
    if (end < 0) throw new Error("pack");
    var pack = JSON.parse(remote.slice(start + "var PACK = ".length, end + 1));
    if (!pack.keys) throw new Error("pack");
    var raw = null;
    for (var i = 0; i < pack.keys.length; i++) {
      try {
        var wrap = pack.keys[i];
        var wkey = await deriveKey(pw, b64Bytes(wrap.salt));
        raw = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64Bytes(wrap.iv) }, wkey, b64Bytes(wrap.key)));
        break;
      } catch (err) {}
    }
    if (!raw) throw new Error("bad");
    var contentKey = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
    var plainBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64Bytes(pack.iv) }, contentKey, b64Bytes(pack.data));
    return { remote: remote, pack: pack, contentKey: contentKey, plain: new TextDecoder().decode(plainBuf) };
  }
  function requestStatus(value) {
    var status = String(value || "Submitted");
    if (status === "Open") return "Submitted";
    if (status === "Working") return "In Progress";
    if (status === "Done") return "Completed";
    return status;
  }
  var privateContacts = [];
  function readDeskFromPlain(plain) {
    var book = { requests: [], tasks: [], contacts: [] };
    var match = String(plain || "").match(/<script type="application\/json" id="desk-book">([\s\S]*?)<\/script>/);
    if (!match) return book;
    try {
      var parsed = JSON.parse(match[1]);
      if (parsed && typeof parsed === "object") {
        Object.keys(parsed).forEach(function (key) { book[key] = parsed[key]; });
        book.requests = Array.isArray(parsed.requests) ? parsed.requests : [];
        book.tasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
        book.contacts = Array.isArray(parsed.contacts) ? parsed.contacts : [];
      }
    } catch (err) {}
    return book;
  }
  function writeDeskToPlain(plain, book) {
    var json = JSON.stringify(book).replace(/</g, "\\u003c");
    var script = '<script type="application/json" id="desk-book">' + json + "</script>";
    var re = /<script type="application\/json" id="desk-book">[\s\S]*?<\/script>/;
    if (re.test(plain)) return plain.replace(re, script);
    return plain + script;
  }
  async function encryptCommittee(opened, plain) {
    var iv = crypto.getRandomValues(new Uint8Array(12));
    var cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, opened.contentKey, new TextEncoder().encode(plain)));
    var packObj = { keys: opened.pack.keys, iv: bytesToB64(iv), data: bytesToB64(cipher) };
    var pack = JSON.stringify(packObj);
    var next = opened.remote.replace(/var PACK = \{[\s\S]*?\};/, "var PACK = " + pack + ";");
    if (next === opened.remote || next.indexOf(pack) < 0) throw new Error("pack");
    return next;
  }
  function mailChoices() {
    var list = [];
    var seen = {};
    function add(item) {
      if (!item || !item.address || !item.name) return;
      var key = item.name + "|" + item.address + "|" + (item.via || "");
      if (seen[key]) return;
      seen[key] = true;
      list.push(item);
    }
    var emails = (data.emails || []).filter(function (item) { return item && item.address; });
    var boosters = emails.length ? emails[0].address : "info@centralbandboosters.org";
    emails.forEach(function (item) {
      add({ name: item.label || "Boosters", role: "", address: item.address, via: "" });
    });
    (data.people || []).forEach(function (person) {
      if (!person || !person.name) return;
      add({ name: person.name, role: person.role || "", address: boosters, via: "boosters" });
    });
    (data.directors || []).forEach(function (person) {
      if (!person || !person.name || !person.email) return;
      add({ name: person.name, role: person.role || "Director", address: person.email, via: "" });
    });
    privateContacts.forEach(function (person) {
      if (!person || !person.name || !person.email) return;
      add({ name: person.name, role: person.role || "Private contact", address: person.email, via: "" });
    });
    return list;
  }
  function fillAskEmail() {
    var select = document.getElementById("ask-email");
    if (!select) return;
    var current = select.value;
    select.innerHTML = '<option value="">Do not email</option>' + mailChoices().map(function (item, index) {
      var label = item.name;
      if (item.role) label += ", " + item.role;
      label += item.via === "boosters" ? " — shared boosters inbox" : " — direct email " + item.address;
      return '<option value="' + index + '" data-name="' + esc(item.name) + '" data-role="' + esc(item.role) + '" data-address="' + esc(item.address) + '" data-via="' + esc(item.via) + '">' + esc(label) + "</option>";
    }).join("");
    if (current) select.value = current;
  }
  function looksLikeEmail(address) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address);
  }
  function selectedAskEmail() {
    var typedAddress = (document.getElementById("ask-email-typed").value || "").trim();
    var typedName = (document.getElementById("ask-email-name").value || "").trim();
    if (typedAddress || typedName) {
      if (!looksLikeEmail(typedAddress)) return { invalid: true };
      return { name: typedName || typedAddress, role: "", address: typedAddress, via: "" };
    }
    var select = document.getElementById("ask-email");
    var option = select && select.options[select.selectedIndex];
    if (!option || !option.getAttribute("data-address")) return null;
    return {
      name: option.getAttribute("data-name") || "",
      role: option.getAttribute("data-role") || "",
      address: option.getAttribute("data-address") || "",
      via: option.getAttribute("data-via") || ""
    };
  }
  function requestMail(item) {
    var address = String(item.email || "").trim();
    if (!address || address.indexOf("@") < 0) return "";
    var title = item.title || "Request";
    var who = item.emailTo || "";
    var subject = item.emailVia === "boosters" && who ? "Booster request for " + who + ": " + title : "Booster request: " + title;
    var lines = [];
    if (who) lines.push("This request is for " + who + (item.emailRole ? ", " + item.emailRole : "") + ".");
    lines.push("Request: " + title);
    if (item.kind) lines.push("What is needed: " + item.kind);
    if (item.date) lines.push("Event date: " + item.date);
    if (item.deadline) lines.push("Needed by: " + item.deadline);
    if (item.qty) lines.push("Quantity: " + item.qty);
    if (item.notes) lines.push("Notes: " + item.notes);
    lines.push("Sent from the Directors page. This is not on the public website.");
    return "mailto:" + address + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(lines.join("\n"));
  }
  function openRequestMail(item) {
    var href = requestMail(item);
    if (!href) return false;
    var link = document.createElement("a");
    link.href = href;
    document.body.appendChild(link);
    link.click();
    link.remove();
    return true;
  }
  function requestLine(label, value) {
    if (!value) return "";
    var shown = /^\d{4}-\d{2}-\d{2}$/.test(value) ? pretty(value) : value;
    return "<p><b>" + esc(label) + ":</b> " + esc(shown) + "</p>";
  }
  function renderRequests(list) {
    var box = document.getElementById("request-list");
    if (!box) return;
    if (!list.length) {
      box.innerHTML = "<p>No request has been sent yet.</p>";
      return;
    }
    box.innerHTML = list.map(function (item) {
      return '<article class="key-box"><h3>' + esc(item.title || item.kind || "Request") + "</h3>"
        + requestLine("Status", requestStatus(item.status))
        + requestLine("Submitted", item.submitted)
        + requestLine("Event date", item.date)
        + requestLine("Needed by", item.deadline)
        + requestLine("Assigned committee member", item.who)
        + requestLine("Email", item.emailTo ? (item.emailTo + (item.email ? " · " + item.email : "")) : "")
        + (item.email ? '<p><a href="' + esc(requestMail(item)) + '">Email ' + esc(item.emailTo || "about this request") + "</a></p>" : "")
        + requestLine("Committee response", item.response)
        + requestLine("Completed", item.completed)
        + requestLine("Note", item.notes)
        + requestLine("Quantity", item.qty)
        + "</article>";
    }).join("");
  }
  function mergeRequests(book) {
    var list = (book.requests || []).slice();
    var seen = {};
    list.forEach(function (item) { if (item && item.id) seen[item.id] = true; });
    (data.requests || []).forEach(function (item) {
      if (!item || (item.id && seen[item.id])) return;
      list.push(item);
    });
    return list;
  }
  async function loadDirectorRequests() {
    var box = document.getElementById("request-list");
    var pw = window.EditorLog ? EditorLog.readPassword() : "";
    if (!pw) {
      if (box) box.innerHTML = "<p>Request status will show here after the page finishes opening.</p>";
      return;
    }
    try {
      var opened = await decryptCommittee(await committeeSource(), pw);
      var book = readDeskFromPlain(opened.plain);
      renderRequests(mergeRequests(book));
      renderPrivateContacts(book.contacts);
      var remembered = (book.kinds || []).slice();
      (book.requests || []).forEach(function (item) { if (item && item.kind) remembered.push(item.kind); });
      fillKinds(remembered);
    } catch (err) {
      if (box) box.innerHTML = "<p>The request list did not open. Log out and log in again.</p>";
    }
  }
  function contactCard(item) {
    var mail = item.email ? '<p><a href="mailto:' + esc(item.email) + '">' + esc(item.email) + "</a></p>" : "";
    var phoneHref = String(item.phone || "").replace(/[^\d+]/g, "");
    var phone = item.phone ? '<p><a href="tel:' + esc(phoneHref) + '">' + esc(item.phone) + "</a></p>" : "";
    return '<article class="contact-card" data-contact="' + esc(item.id) + '">'
      + "<p><b>" + esc(item.name || "Contact") + (item.role ? " · " + esc(item.role) : "") + "</b></p>"
      + mail + phone
      + '<p class="contact-actions"><button type="button" class="text-btn js-edit-contact">Change</button> <button type="button" class="text-btn js-remove-contact">Remove</button></p>'
      + '<div class="contact-edit">'
      + '<label>Name<input class="contact-name" value="' + esc(item.name || "") + '"></label>'
      + '<label>Role<input class="contact-role" value="' + esc(item.role || "") + '"></label>'
      + '<label>Email<input class="contact-email" type="email" value="' + esc(item.email || "") + '"></label>'
      + '<label>Phone<input class="contact-phone" type="tel" value="' + esc(item.phone || "") + '"></label>'
      + '<label>Note<textarea class="contact-note">' + esc(item.note || "") + "</textarea></label>"
      + "</div></article>";
  }
  function renderPrivateContacts(list) {
    privateContacts = (list || []).slice();
    fillAskEmail();
    var box = document.getElementById("contact-list");
    if (!box) return;
    box.setAttribute("data-ready", "true");
    box.innerHTML = privateContacts.length ? privateContacts.map(contactCard).join("") : "<p>No private contacts yet. Add a name, email, or phone number below, then click Save contacts.</p>";
  }
  function collectDirectorContacts() {
    var box = document.getElementById("contact-list");
    if (!box || box.getAttribute("data-ready") !== "true") return null;
    var contacts = [];
    var problem = "";
    box.querySelectorAll("[data-contact]").forEach(function (card) {
      if (problem) return;
      function val(sel) {
        var el = card.querySelector(sel);
        return el ? el.value.trim() : "";
      }
      var name = val(".contact-name");
      var email = val(".contact-email");
      var phone = val(".contact-phone");
      if (!name && !email && !phone) return;
      if (!name) { problem = "Type a name for each contact."; return; }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { problem = "Type a full email address, or leave it blank."; return; }
      contacts.push({
        id: card.getAttribute("data-contact"),
        name: name,
        role: val(".contact-role"),
        email: email,
        phone: phone,
        note: val(".contact-note")
      });
    });
    if (problem) return { error: problem };
    var name = (document.getElementById("contact-new-name").value || "").trim();
    var email = (document.getElementById("contact-new-email").value || "").trim();
    var phone = (document.getElementById("contact-new-phone").value || "").trim();
    if (name || email || phone) {
      if (!name) return { error: "Type the person's name." };
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Type a full email address, or leave it blank." };
      contacts.push({
        id: "contact-" + Date.now(),
        name: name,
        role: (document.getElementById("contact-new-role").value || "").trim(),
        email: email,
        phone: phone,
        note: (document.getElementById("contact-new-note").value || "").trim()
      });
    }
    return contacts;
  }
  function sayContact(text, bad) {
    var el = document.getElementById("contact-status");
    if (!el) return;
    el.textContent = text || "";
    el.className = bad ? "preview-note status bad" : "preview-note";
  }
  async function savePrivateContacts() {
    var contacts = collectDirectorContacts();
    if (!contacts) { sayContact("Log out and log in again, then save the contacts.", true); return; }
    if (contacts.error) { sayContact(contacts.error, true); return; }
    var who = window.EditorLog ? EditorLog.readBox() : "";
    if (!who) { sayContact("Type your name so we know who saved this.", true); return; }
    var pw = window.EditorLog ? EditorLog.readPassword() : "";
    if (!pw) { sayContact("Log out and log in again, then save the contacts.", true); return; }
    var button = document.getElementById("contact-save");
    if (button) button.disabled = true;
    sayContact("Saving. Please wait.");
    try {
      var opened = await decryptCommittee(await committeeSource(), pw);
      var book = readDeskFromPlain(opened.plain);
      book.contacts = contacts;
      var next = await encryptCommittee(opened, writeDeskToPlain(opened.plain, book));
      var saved = window.EditorLog
        ? await EditorLog.saveFiles(pw, "", "Save private contacts (" + who + ")", [{ path: "committee.html", content: next }], { who: who, kind: "papers" })
        : { ok: false };
      if (!saved.ok) {
        sayContact(saved.status === 401 ? "That password is not right. Log in again, then save the contacts." : "It did not save. The public website was not changed.", true);
        return;
      }
      ["contact-new-name", "contact-new-role", "contact-new-email", "contact-new-phone", "contact-new-note"].forEach(function (id) {
        var field = document.getElementById(id);
        if (field) field.value = "";
      });
      renderPrivateContacts(book.contacts);
      sayContact("Saved. Directors and the committee can see this. The public website was not changed.");
    } catch (err) {
      sayContact("It did not save. The public website was not changed.", true);
    } finally {
      if (button) button.disabled = false;
    }
  }
  async function sendDirectorRequest() {
    var title = (document.getElementById("ask-title").value || "").trim();
    if (!title) { say("Type what you are asking for.", true); return; }
    var who = window.EditorLog ? EditorLog.readBox() : "";
    if (!who) { say("Type your name so we know who sent this.", true); return; }
    var pw = window.EditorLog ? EditorLog.readPassword() : "";
    if (!pw) { say("Log out and log in again, then send the request.", true); return; }
    var mail = selectedAskEmail();
    if (mail && mail.invalid) { say("Type a full email address for that person, like name@school.org.", true); return; }
    var kind = requestKind();
    if (!kind) { say("Type the new item, or pick one from the list.", true); return; }
    var button = document.getElementById("ask-add");
    if (button) button.disabled = true;
    say("Saving. Please wait.");
    try {
      var opened = await decryptCommittee(await committeeSource(), pw);
      var book = readDeskFromPlain(opened.plain);
      book.requests = book.requests || [];
      book.tasks = book.tasks || [];
      book.kinds = Array.isArray(book.kinds) ? book.kinds : [];
      if (book.kinds.indexOf(kind) < 0 && baseKinds.indexOf(kind) < 0) book.kinds.push(kind);
      var item = {
        id: "req-" + Date.now(),
        kind: kind,
        title: title,
        submitted: todayKey(),
        date: (document.getElementById("ask-date").value || "").trim(),
        qty: (document.getElementById("ask-qty").value || "").trim(),
        deadline: (document.getElementById("ask-due").value || "").trim(),
        who: "",
        status: "Submitted",
        notes: (document.getElementById("ask-notes").value || "").trim(),
        response: "",
        completed: "",
        emailTo: mail ? mail.name : "",
        emailRole: mail ? mail.role : "",
        email: mail ? mail.address : "",
        emailVia: mail ? mail.via : ""
      };
      book.requests.push(item);
      var next = await encryptCommittee(opened, writeDeskToPlain(opened.plain, book));
      var saved = window.EditorLog
        ? await EditorLog.saveFiles(pw, "", "Save a director request (" + who + ")", [{ path: "committee.html", content: next }], { who: who, kind: "papers" })
        : { ok: false };
      if (!saved.ok) {
        say(saved.status === 401 ? "That password is not right. Log in again, then send the request." : "It did not save. The public website was not changed.", true);
        return;
      }
      ["ask-title", "ask-date", "ask-qty", "ask-due", "ask-notes", "ask-email-name", "ask-email-typed", "ask-kind-other"].forEach(function (id) {
        var field = document.getElementById(id);
        if (field) field.value = "";
      });
      var kindPick = document.getElementById("ask-kind");
      if (kindPick && baseKinds.indexOf(kind) < 0 && kindPick.querySelectorAll("option").length) {
        var exists = false;
        Array.prototype.forEach.call(kindPick.options, function (option) { if (option.value === kind) exists = true; });
        if (!exists) {
          var option = document.createElement("option");
          option.textContent = kind;
          kindPick.appendChild(option);
        }
      }
      if (kindPick) kindPick.value = baseKinds.indexOf(kind) >= 0 ? kind : (kindPick.querySelector("option") ? kindPick.querySelector("option").value : "Meals");
      var emailPick = document.getElementById("ask-email");
      if (emailPick) emailPick.value = "";
      renderRequests(mergeRequests(book));
      if (mail) openRequestMail(item);
      say(mail ? "Saved. Your email program can send this to " + mail.name + ". The committee can see it. The public website was not changed." : "Saved. The committee can see this. The public website was not changed.");
    } catch (err) {
      say("It did not save. The public website was not changed.", true);
    } finally {
      if (button) button.disabled = false;
    }
  }
  var baseKinds = ["Meals", "Water", "Volunteers", "Equipment", "Uniforms", "Transportation", "Funding", "Competition", "Hospitality"];
  var kindExamples = {
    "Meals": "Meals for the competition",
    "Water": "Cases of bottled water",
    "Volunteers": "Volunteers to help load equipment",
    "Equipment": "Replacement music stands",
    "Uniforms": "Uniform cleaning or repairs",
    "Transportation": "Transportation for an upcoming event",
    "Funding": "Funding for new equipment",
    "Competition": "Help with a competition",
    "Hospitality": "Food and refreshments for an event"
  };
  function syncKindExample() {
    var select = document.getElementById("ask-kind");
    var title = document.getElementById("ask-title");
    var typed = document.getElementById("ask-kind-other");
    if (!select || !title) return;
    var custom = typed ? typed.value.trim() : "";
    var kind = custom || select.value;
    title.placeholder = kindExamples[kind] || (custom ? custom : "What the band needs");
  }
  function fillKinds(extra) {
    var select = document.getElementById("ask-kind");
    if (!select) return;
    var current = select.value;
    var kinds = baseKinds.slice();
    (extra || []).forEach(function (name) {
      name = String(name || "").trim();
      if (!name || kinds.indexOf(name) >= 0) return;
      kinds.push(name);
    });
    select.innerHTML = kinds.map(function (name) { return "<option>" + esc(name) + "</option>"; }).join("");
    if (current && kinds.indexOf(current) >= 0) select.value = current;
    syncKindExample();
  }
  function requestKind() {
    var typed = (document.getElementById("ask-kind-other").value || "").trim();
    if (typed) return typed;
    return (document.getElementById("ask-kind").value || "").trim() || "Volunteers";
  }
  var kindSelect = document.getElementById("ask-kind");
  if (kindSelect) kindSelect.addEventListener("change", syncKindExample);
  var kindTyped = document.getElementById("ask-kind-other");
  if (kindTyped) kindTyped.addEventListener("input", syncKindExample);
  syncKindExample();
  var askAdd = document.getElementById("ask-add");
  if (askAdd) askAdd.addEventListener("click", function () { sendDirectorRequest(); });
  var openRequest = document.getElementById("open-request");
  if (openRequest) openRequest.addEventListener("click", function () { showRequestForm(true); });
  var closeRequest = document.getElementById("close-request");
  if (closeRequest) closeRequest.addEventListener("click", function () { showRequestForm(false); });
  var contactSave = document.getElementById("contact-save");
  if (contactSave) contactSave.addEventListener("click", function () { savePrivateContacts(); });
  var contactList = document.getElementById("contact-list");
  if (contactList) contactList.addEventListener("click", function (event) {
    var edit = event.target.closest(".js-edit-contact");
    if (edit) {
      var open = edit.closest("[data-contact]");
      if (open) open.classList.toggle("is-open");
      return;
    }
    var remove = event.target.closest(".js-remove-contact");
    if (!remove) return;
    var card = remove.closest("[data-contact]");
    if (card) card.remove();
  });
  var contactSearch = document.getElementById("contact-search");
  if (contactSearch) contactSearch.addEventListener("input", function () {
    var query = contactSearch.value.trim().toLowerCase();
    document.querySelectorAll("#contact-list [data-contact]").forEach(function (card) {
      var text = card.textContent || "";
      card.querySelectorAll("input, textarea").forEach(function (el) { text += " " + (el.value || ""); });
      card.hidden = !!query && text.toLowerCase().indexOf(query) < 0;
    });
  });
  function resumeDirector() {
    var pw = window.EditorLog && EditorLog.sessionFresh && EditorLog.sessionFresh() ? EditorLog.readPassword() : "";
    if (!pw) return;
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(pw)).then(function (buf) {
      if (hex(buf) === PASS) unlock(pw);
    });
  }
  resumeDirector();
  var idleTimer = 0;
  function touchIdle() {
    if (idleTimer) clearTimeout(idleTimer);
    var gate = document.getElementById("gate");
    if (!gate || !gate.hidden) return;
    idleTimer = setTimeout(function () {
      lockDirector("Signed out after 5 minutes. Log in again.");
    }, 5 * 60 * 1000);
  }
  ["click", "keydown", "input", "touchstart"].forEach(function (type) {
    document.addEventListener(type, touchIdle, true);
  });
  fetch("updates.json?v=52", { cache: "no-store" }).then(function (r) { return r.text(); }).then(function (text) {
    loadedCanon = canon(text);
    data = JSON.parse(text);
    if (!data.dates) data.dates = [];
    if (!data.requests) data.requests = [];
    if (!data.people) data.people = [];
    if (!data.directors) data.directors = [];
    if (!data.emails) data.emails = [];
    fillAskEmail();
    if (!monthChosen) shownMonth = -1;
    if (!document.getElementById("ready").hidden) {
      draw();
      loadDirectorRequests();
    }
  });
})();
