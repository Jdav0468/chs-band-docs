(function () {
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function safeLink(url) {
    var u = String(url || "").trim();
    if (/^https:\/\//i.test(u) || /^mailto:/i.test(u)) return u;
    return "";
  }

  function paragraphs(text) {
    return String(text || "").split(/\n\n+/).filter(Boolean).map(function (p) {
      var html = esc(p).replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, function (_, label, url) {
        return '<a href="' + url + '">' + label + "</a>";
      }).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, function (mail) {
        return '<a href="mailto:' + mail + '">' + mail + "</a>";
      });
      return "<p>" + html + "</p>";
    }).join("");
  }

  function linkHtml(item) {
    var href = safeLink(item.link);
    if (!href) return "";
    var label = item.linkLabel || href;
    return '<p><a href="' + esc(href) + '">' + esc(label) + "</a></p>";
  }

  function todayKey() {
    var now = chicagoNow();
    return now.year + "-" + String(now.month).padStart(2, "0") + "-" + String(now.day).padStart(2, "0");
  }
  function chicagoNow() {
    var parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Chicago",
      year: "numeric",
      month: "numeric",
      day: "numeric"
    }).formatToParts(new Date());
    var out = { year: 2026, month: 12, day: 1 };
    parts.forEach(function (part) {
      if (part.type === "year" || part.type === "month" || part.type === "day") out[part.type] = Number(part.value);
    });
    return out;
  }
  function normWords(text) {
    return String(text || "").toLowerCase().replace(/[^a-z0-9:]+/g, " ").replace(/\s+/g, " ").trim();
  }
  function splitSentences(para) {
    return String(para || "").replace(/\b(St|Mr|Mrs|Ms|Dr|Jr|Sr|Ave|Hwy|Rd|Blvd|Mt|No)\./gi, "$1\u0001").split(/(?<=[.!?])\s+/).map(function (sentence) {
      return sentence.replace(/\u0001/g, ".");
    });
  }
  function trimKnown(text, known) {
    var needles = (known || []).map(normWords).filter(function (item) { return item.length > 3; });
    return String(text || "").split(/\n\n+/).map(function (para) {
      return splitSentences(para).filter(function (sentence) {
        var plain = normWords(sentence);
        if (!plain) return false;
        var hit = needles.some(function (needle) { return plain.indexOf(needle) >= 0 || needle.indexOf(plain) >= 0; });
        if (!hit) return true;
        var leftover = plain;
        needles.forEach(function (needle) { leftover = leftover.split(needle).join(" "); });
        leftover = leftover.replace(/\b(in|at|the|a|an|on|from|to|and|pm|am|of|for)\b/g, " ").replace(/\s+/g, " ").trim();
        return leftover.length > 18;
      }).join(" ");
    }).filter(Boolean).join("\n\n");
  }
  function prettyDay(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || "")) return iso || "";
    var parts = iso.split("-");
    return MONTHS[Number(parts[1]) - 1] + " " + Number(parts[2]) + ", " + parts[0];
  }
  function isShown(item) {
    if (!item) return false;
    var today = todayKey();
    if (!window.__chsPreview) {
      if (item.draft) return false;
      if (item.publishOn && item.publishOn > today) return false;
    }
    if (item.expires && item.expires < today) return false;
    return true;
  }

  function dateOf(item) {
    if (item.cal && /^\d{4}-\d{2}-\d{2}$/.test(item.cal)) return item.cal;
    var w = String(item.when || "");
    var names = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
    var m = w.match(/(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),?\s+(\d{4})/i);
    if (!m) return "";
    var month = names.indexOf(m[1].toLowerCase()) + 1;
    return m[3] + "-" + String(month).padStart(2, "0") + "-" + String(m[2]).padStart(2, "0");
  }

  function happened(item) {
    if (item && item.past) return true;
    var range = rangeOf(item);
    return Boolean(range.end) && range.end < todayKey();
  }
  function monthNumber(name) {
    var names = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
    var index = names.indexOf(String(name || "").toLowerCase());
    return index < 0 ? 0 : index + 1;
  }
  function isoDate(year, month, day) {
    return String(year) + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
  }
  function endFromWhen(when) {
    var text = String(when || "");
    var month = "(January|February|March|April|May|June|July|August|September|October|November|December)";
    var full = new RegExp(month + "\\s+(\\d{1,2}),?\\s+(\\d{4})\\s*(?:through|to|–|—|-)\\s*" + month + "\\s+(\\d{1,2}),?\\s+(\\d{4})", "i");
    var match = text.match(full);
    if (match) return isoDate(match[6], monthNumber(match[4]), match[5]);
    var across = new RegExp(month + "\\s+(\\d{1,2})\\s*(?:through|to|–|—|-)\\s*" + month + "\\s+(\\d{1,2}),?\\s+(\\d{4})", "i");
    match = text.match(across);
    if (match) return isoDate(match[5], monthNumber(match[3]), match[4]);
    var same = new RegExp(month + "\\s+(\\d{1,2})\\s*(?:through|to|–|—|-)\\s*(\\d{1,2}),?\\s+(\\d{4})", "i");
    match = text.match(same);
    if (match) return isoDate(match[4], monthNumber(match[1]), match[3]);
    return "";
  }
  function rangeOf(item) {
    item = item || {};
    var start = /^\d{4}-\d{2}-\d{2}$/.test(item.cal || "") ? item.cal : dateOf(item);
    var end = /^\d{4}-\d{2}-\d{2}$/.test(item.calEnd || "") ? item.calEnd : endFromWhen(item.when);
    if (!end) end = start;
    if (start && end && end < start) end = start;
    return { start: start || "", end: end || "" };
  }
  function phaseFromKeys(start, end) {
    if (!start) return "";
    end = end || start;
    var today = todayKey();
    if (today < start) return "Upcoming";
    if (today > end) return "Completed";
    return "In Progress";
  }
  function phaseOf(item) {
    if (item && item.past) return "Completed";
    var range = rangeOf(item);
    return phaseFromKeys(range.start, range.end);
  }
  function phaseClass(name) {
    return "phase-" + String(name || "").toLowerCase().replace(/\s+/g, "-");
  }
  function attendanceOf(ev, story) {
    if (ev && ev.required) return "Required";
    if (ev && ev.optional) return "Optional";
    var text = [(ev && ev.label) || "", (ev && ev.note) || "", (story && story.title) || "", (story && story.text) || "", (story && story.homeText) || ""].join(" ");
    if (/\boptional\b/i.test(text)) return "Optional";
    if (/\brequired\b/i.test(text) && !/\bnot required\b/i.test(text)) return "Required";
    return "";
  }
  function cleanNote(note, need) {
    var text = String(note || "").trim();
    if (!text || !need) return text;
    var only = text.replace(/[.!\s]+$/g, "").trim();
    if (only.toLowerCase() === String(need).toLowerCase()) return "";
    return text;
  }

  function current(item) {
    return !happened(item);
  }

  function bySoonest(a, b) {
    var da = dateOf(a);
    var db = dateOf(b);
    if (da && db) return da < db ? -1 : da > db ? 1 : 0;
    if (da) return -1;
    if (db) return 1;
    return 0;
  }

  function byFund(a, b) {
    function ongoing(item) {
      return /^ongoing$/i.test(String(item.when || "").trim());
    }
    var ao = ongoing(a) ? 0 : 1;
    var bo = ongoing(b) ? 0 : 1;
    if (ao !== bo) return ao - bo;
    return bySoonest(a, b);
  }

  function byLatest(a, b) {
    var da = dateOf(a);
    var db = dateOf(b);
    if (da && db) return da > db ? -1 : da < db ? 1 : 0;
    if (da) return -1;
    if (db) return 1;
    return 0;
  }

  function splitByDate(list) {
    var soon = [];
    var past = [];
    list.forEach(function (item) {
      if (happened(item)) past.push(item);
      else soon.push(item);
    });
    soon.sort(bySoonest);
    past.sort(byLatest);
    return { soon: soon, past: past };
  }

  function card(item, href, share, foot) {
    var title = href
      ? '<h3><a href="' + esc(href) + '">' + esc(item.title) + "</a></h3>"
      : "<h3>" + esc(item.title) + "</h3>";
    var pic = "";
    if (item.image && String(item.image).indexOf("images/") === 0) {
      var file = esc(item.image);
      if (item.imageKind === "logo") {
        pic = '<img class="fund-logo' + (item.imageWide ? " wide" : "") + '" src="' + file + '" alt="' + esc(item.title) + ' logo">';
      } else {
        pic = '<a href="' + file + '" target="_blank" rel="noopener"><img class="flyer" src="' + file + '" alt="' + esc(item.title) + ' flyer"></a>' +
          '<p><a href="' + file + '" target="_blank" rel="noopener">Open, save, or share the flyer</a></p>';
      }
    }
    var shareBtn = share
      ? '<p><button type="button" class="share-fund" data-share="' + esc(item.id) + '">Share this fundraiser</button></p>'
      : "";
    var phase = phaseOf(item);
    if (phase === "Upcoming") phase = "";
    var phaseHtml = phase ? '<p class="kicker ' + phaseClass(phase) + '">' + esc(phase) + "</p>" : "";
    return '<article class="card" id="' + esc(item.id) + '">' +
      phaseHtml +
      '<p class="kicker">' + esc(item.when) + "</p>" + title +
      pic + paragraphs(item.text) + linkHtml(item) + shareBtn + (foot || "") + "</article>";
  }

  function timePhrase(text) {
    var bits = [];
    var re = /(\d{1,2}:\d{2})\s*(?:(?:to|–|-)\s*(\d{1,2}(?::\d{2})?)\s*)?(AM|PM|am|pm)?/g;
    var match;
    var source = String(text || "");
    while ((match = re.exec(source))) {
      var ap = match[3] ? " " + match[3].toUpperCase() : "";
      var bit = match[2] ? match[1] + "–" + match[2] + ap : match[1] + ap;
      if (bits.indexOf(bit) === -1) bits.push(bit);
      if (bits.length === 2) break;
    }
    return bits.join(", ");
  }
  function labelHasTime(label) {
    return /\d{1,2}:\d{2}/.test(label) || /\d\s*(am|pm)/i.test(label) || /\d[–-]\d/.test(label);
  }
  function lineIsItem(line) {
    return /^[-•]\s+/.test(line);
  }
  function aboutHref(url, facebookUrl) {
    var u = String(url || "").trim();
    if (u === "facebook") return /^https:\/\//i.test(facebookUrl || "") ? facebookUrl : "";
    if (/^https:\/\/[^\s]+$/i.test(u)) return u;
    if (/^[a-z0-9-]+\.html(?:#[a-z0-9-]+)?$/i.test(u)) return u;
    return "";
  }
  function richText(text, facebookUrl) {
    return esc(text).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (_, label, url) {
      var href = aboutHref(url, facebookUrl);
      if (!href) return label;
      var external = /^https:\/\//i.test(href);
      return '<a href="' + esc(href) + '"' + (external ? ' target="_blank" rel="noopener"' : "") + ">" + label + "</a>";
    });
  }
  function renderAbout(text, facebookUrl) {
    return String(text || "").split(/\n\n+/).map(function (block) { return block.trim(); }).filter(Boolean).map(function (block) {
      var lines = block.split(/\n/).map(function (line) { return line.trim(); }).filter(Boolean);
      if (!lines.length) return "";
      var title = "";
      var wide = false;
      if (!lineIsItem(lines[0])) {
        title = lines.shift();
        if (/^\*\s?/.test(title)) {
          wide = true;
          title = title.replace(/^\*\s?/, "");
        }
      }
      if (!lines.length && title.length > 90 && !wide) return "<p>" + richText(title, facebookUrl) + "</p>";
      var prose = [];
      var items = [];
      lines.forEach(function (line) {
        if (lineIsItem(line)) items.push(line.replace(/^[-•]\s+/, ""));
        else prose.push(line);
      });
      var buttons = [];
      var bullets = [];
      items.forEach(function (item) {
        var only = item.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (only) buttons.push({ label: only[1], url: only[2] });
        else bullets.push(item);
      });
      var note = /^note$/i.test(title);
      var cls = "about-point" + (wide || note ? " about-wide" : "") + (note ? " about-note" : "");
      var body = prose.map(function (line) { return "<p>" + richText(line, facebookUrl) + "</p>"; }).join("");
      if (bullets.length) body += '<ul class="about-list">' + bullets.map(function (item) { return "<li>" + richText(item, facebookUrl) + "</li>"; }).join("") + "</ul>";
      if (buttons.length) {
        body += '<p class="about-actions">' + buttons.map(function (button, index) {
          var href = aboutHref(button.url, facebookUrl);
          if (!href) return esc(button.label);
          var external = /^https:\/\//i.test(href);
          return '<a class="action' + (index === 0 ? " solid" : "") + '" href="' + esc(href) + '"' + (external ? ' target="_blank" rel="noopener"' : "") + ">" + esc(button.label) + "</a>";
        }).join("") + "</p>";
      }
      return '<div class="' + cls + '">' + (!note && title ? "<h3>" + esc(title) + "</h3>" : "") + body + "</div>";
    }).join("");
  }
  function splitDash(label) {
    var text = String(label || "");
    var bits = text.split(/\s+[—–]\s+/);
    if (bits.length < 2) return { name: text, time: "" };
    return { name: bits[0], time: bits.slice(1).join(" ") };
  }
  function withTime(label, item) {
    if (!label || labelHasTime(label)) return label;
    var time = timePhrase(item.homeText) || timePhrase(item.text);
    return time ? label + " " + time : label;
  }
  function plainLabel(text) {
    return String(text || "").toLowerCase().replace(/[·•|]/g, " ").replace(/[–—-]/g, "-").replace(/\s+/g, " ").trim();
  }
  function labelWords(text) {
    return plainLabel(text).split(" ").filter(Boolean);
  }
  function covers(hay, needle) {
    var bag = labelWords(hay);
    return labelWords(needle).every(function (word) {
      var index = bag.indexOf(word);
      if (index < 0) return false;
      bag.splice(index, 1);
      return true;
    });
  }
  function fold(prev, label) {
    if (!prev) return label;
    if (!label) return prev;
    var same = covers(prev, label) && covers(label, prev);
    if (same) return label.length < prev.length ? label : prev;
    if (covers(prev, label)) return prev;
    if (covers(label, prev)) return label;
    return prev + " · " + label;
  }
  function eventName(label) {
    return splitDash(label).name;
  }
  function summarize(mark) {
    mark.label = mark.events.map(function (ev) { return eventName(ev.label); }).join(" · ");
    mark.time = mark.events.map(function (ev) { return ev.time; }).filter(Boolean).join(" · ");
    mark.location = mark.events.map(function (ev) { return ev.location; }).filter(function (value, index, list) {
      return value && list.indexOf(value) === index;
    }).join(" · ");
    mark.note = mark.events.map(function (ev) { return ev.note; }).filter(Boolean).join(" · ");
    var linked = mark.events.filter(function (ev) { return ev.href; })[0];
    mark.href = linked ? linked.href : "";
  }
  function eventStatus(ev) {
    var text = ((ev && ev.label) || "") + " " + ((ev && ev.note) || "");
    if (/\bcancel/i.test(text)) return "Canceled";
    if (/\bpostpon/i.test(text)) return "Postponed";
    if (/\breschedul/i.test(text)) return "Rescheduled";
    return "";
  }
  function dayEventsHtml(mark, dayNum) {
    var events = mark.events && mark.events.length ? mark.events : [{
      label: mark.label,
      time: mark.time,
      location: mark.location,
      note: mark.note,
      href: mark.href
    }];
    var shared = onlyHref(mark);
    var blocks = events.map(function (ev) {
      var parts = splitDash(ev.label);
      var time = ev.time || parts.time;
      var status = eventStatus(ev);
      var extra = [status, time, ev.location, ev.note].filter(Boolean).map(esc).join("<br>");
      var inner = esc(parts.name) + (extra ? "<small>" + extra + "</small>" : "");
      if (!shared && ev.href) return '<a class="ev" href="' + esc(ev.href) + '">' + inner + "</a>";
      return '<span class="ev">' + inner + "</span>";
    }).join("");
    return "<b>" + dayNum + "</b><span>" + blocks + "</span>";
  }
  function onlyHref(mark) {
    var hrefs = (mark.events || []).map(function (ev) { return ev.href || ""; }).filter(Boolean);
    if (!hrefs.length) return "";
    return hrefs.every(function (href) { return href === hrefs[0]; }) ? hrefs[0] : "";
  }
  function marks(data) {
    var out = {};
    function put(date, label, href, school, extra) {
      if (!date || !label) return;
      extra = extra || {};
      var ev = {
        label: label,
        time: String(extra.time || "").trim(),
        location: String(extra.location || "").trim(),
        note: String(extra.note || "").trim(),
        href: href || "",
        school: !!school,
        date: date,
        calls: extra.calls || [],
        uniform: String(extra.uniform || "").trim(),
        transport: String(extra.transport || "").trim(),
        equipment: String(extra.equipment || "").trim(),
        depart: String(extra.depart || "").trim(),
        returnTime: String(extra.returnTime || "").trim(),
        itinerary: String(extra.itinerary || "").trim(),
        attachment: String(extra.attachment || "").trim(),
        required: !!extra.required,
        optional: !!extra.optional
      };
      var prev = out[date];
      if (!prev) {
        out[date] = {
          href: ev.href,
          label: eventName(ev.label),
          school: ev.school,
          band: !ev.school,
          time: ev.time,
          location: ev.location,
          note: ev.note,
          events: [ev]
        };
        return;
      }
      var merged = false;
      prev.events.forEach(function (old) {
        if (merged) return;
        var same = covers(old.label, ev.label) && covers(ev.label, old.label);
        var oldBroader = covers(old.label, ev.label);
        var evBroader = covers(ev.label, old.label);
        if (!(same || oldBroader || evBroader)) return;
        if (same) {
          if (eventName(ev.label).length < eventName(old.label).length) old.label = ev.label;
        } else if (evBroader) old.label = ev.label;
        if (!old.time && ev.time) old.time = ev.time;
        if (!old.location && ev.location) old.location = ev.location;
        if (!old.note && ev.note) old.note = ev.note;
        if (!old.uniform && ev.uniform) old.uniform = ev.uniform;
        if (!old.transport && ev.transport) old.transport = ev.transport;
        if (!old.equipment && ev.equipment) old.equipment = ev.equipment;
        if (!old.depart && ev.depart) old.depart = ev.depart;
        if (!old.returnTime && ev.returnTime) old.returnTime = ev.returnTime;
        if (!old.itinerary && ev.itinerary) old.itinerary = ev.itinerary;
        if (!old.attachment && ev.attachment) old.attachment = ev.attachment;
        if (ev.required) old.required = true;
        if (ev.optional) old.optional = true;
        if ((!old.calls || !old.calls.length) && ev.calls && ev.calls.length) old.calls = ev.calls;
        if (ev.href) old.href = ev.href;
        if (ev.school) old.school = true;
        merged = true;
      });
      if (!merged) prev.events.push(ev);
      if (school) prev.school = true;
      else prev.band = true;
      summarize(prev);
    }
    (data.dates || []).forEach(function (item) {
      if (!isShown(item)) return;
      put(item.date, item.label, "", !!item.school, {
        time: item.time,
        location: item.location,
        note: item.note,
        calls: item.calls,
        uniform: item.uniform,
        transport: item.transport,
        equipment: item.equipment,
        depart: item.depart,
        returnTime: item.returnTime,
        itinerary: item.itinerary,
        attachment: item.attachment,
        required: !!item.required,
        optional: !!item.optional
      });
    });
    function add(item, page) {
      if (!item.cal || !isShown(item)) return;
      var label = item.calLabel || item.title;
      var time = String(item.calTime || "").trim() || timePhrase(item.homeText) || timePhrase(item.text);
      put(item.cal, label, page + ".html#" + item.id, String(item.id || "").indexOf("school-") === 0, {
        time: time,
        location: item.calLocation,
        note: item.calNote,
        calls: item.calls,
        uniform: item.uniform,
        transport: item.transport,
        equipment: item.equipment,
        depart: item.depart,
        returnTime: item.returnTime,
        itinerary: item.itinerary,
        attachment: item.attachment,
        required: !!item.required,
        optional: !!item.optional
      });
      if (!item.calEnd || item.calEnd <= item.cal) return;
      var href = page + ".html#" + item.id;
      var cursor = item.cal;
      while (cursor < item.calEnd) {
        var bits = cursor.split("-");
        var next = new Date(Date.UTC(Number(bits[0]), Number(bits[1]) - 1, Number(bits[2]) + 1));
        cursor = next.toISOString().slice(0, 10);
        var mark = out[cursor];
        if (!mark) continue;
        mark.events.forEach(function (ev) {
          if (ev.href) return;
          if (covers(ev.label, label) && covers(label, ev.label)) ev.href = href;
        });
        summarize(mark);
      }
    }
    (data.news || []).forEach(function (item) { add(item, "calendar"); });
    (data.fundraisers || []).forEach(function (item) { add(item, "fundraising"); });
    return out;
  }

  function monthBlock(year, month, marked) {
    var first = new Date(year, month - 1, 1).getDay();
    var count = new Date(year, month, 0).getDate();
    var cells = "";
    var names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    for (var i = 0; i < 7; i++) cells += '<div class="dow">' + names[i] + "</div>";
    for (var b = 0; b < first; b++) cells += '<div class="day empty"></div>';
    for (var d = 1; d <= count; d++) {
      var key = year + "-" + String(month).padStart(2, "0") + "-" + String(d).padStart(2, "0");
      var mark = marked[key];
      if (mark) {
        var kind = mark.school && mark.band ? " both" : (mark.school ? " school" : "");
        var inner = dayEventsHtml(mark, d);
        var href = onlyHref(mark);
        if (href) cells += '<a class="day mark' + kind + '" href="' + esc(href) + '">' + inner + "</a>";
        else cells += '<div class="day mark' + kind + '">' + inner + "</div>";
      } else {
        cells += '<div class="day"><b>' + d + "</b></div>";
      }
    }
    return '<section class="section"><h2>' + MONTHS[month - 1] + " " + year + "</h2>" +
      '<div class="cal" aria-label="' + MONTHS[month - 1] + " " + year + '">' + cells + "</div></section>";
  }

  function leadDirector(data) {
    var list = data.directors || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i] && String(list[i].name || "").trim() && String(list[i].email || "").trim()) return list[i];
    }
    return null;
  }
  function boostersEmail(data) {
    var list = data.emails || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i] && String(list[i].address || "").trim()) return String(list[i].address).trim();
    }
    return "info@centralbandboosters.org";
  }
  function musicSentence(data) {
    var person = leadDirector(data);
    var mail = boostersEmail(data);
    if (!person) return "Questions about the music go to the band directors. Booster questions go to " + mail + ".";
    return "Questions about the music go to " + String(person.name).trim() + " at " + String(person.email).trim() + ". Booster questions go to " + mail + ".";
  }
  function sameDaySentence(data) {
    var person = leadDirector(data);
    var who = person ? (String(person.name).trim() + " at " + String(person.email).trim()) : "a band director";
    return "For same-day changes, check ParentSquare or the director's email. Those will not be posted on Facebook. If you are not getting director emails, email " + who + ".";
  }
  function linkEmails(text) {
    return esc(text).replace(/([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g, function (addr) {
      return '<a href="mailto:' + addr + '">' + addr + "</a>";
    });
  }
  function looksLikeMusic(title, id) {
    return /concert|rehearsal|playing test|audition|jazz|parade|contest|festival|camp|recital|performance|clinic/i.test(String(title || "") + " " + String(id || ""));
  }
  function moneyAmount(value, fallback) {
    var raw = String(value == null || value === "" ? fallback : value).replace(/[^0-9.]/g, "");
    var n = Number(raw);
    if (!raw || !isFinite(n) || n < 0) return String(fallback);
    if (Math.round(n) === n) return String(Math.round(n));
    return n.toFixed(2).replace(/\.?0+$/, "");
  }

  function fillCopy(data) {
    var copy = data.copy || {};
    function putText(id, key) {
      var el = document.getElementById(id);
      if (el && copy[key]) el.textContent = copy[key];
    }
    putText("home-line", "homeLine");
    document.querySelectorAll(".marching-block").forEach(function (block) {
      var box = block.querySelector(".marching-copy");
      if (!box) return;
      if (copy.marching) {
        block.hidden = false;
        var marchingText = String(copy.marching)
          .replace(/\n+Questions go to Ms\. Wootten[\s\S]*$/i, "")
          .replace(/\n+Questions about the music[\s\S]*$/i, "")
          .trim();
        box.innerHTML = paragraphs(marchingText) + '<p class="music-ask">' + linkEmails(musicSentence(data)) + "</p>";
      } else {
        block.hidden = true;
        box.innerHTML = "";
      }
    });
    var musicUrl = String(copy.marchingMusic || "").trim();
    document.querySelectorAll(".marching-music").forEach(function (el) {
      if (/^https?:\/\//i.test(musicUrl)) {
        el.hidden = false;
        el.innerHTML = 'This year\'s music is ready. <a href="' + esc(musicUrl) + '">Open the marching music</a>. If you are not sure which part to play, ask a director.';
      } else {
        el.hidden = true;
        el.innerHTML = "";
      }
    });
    var yearBox = document.getElementById("year-copy");
    if (yearBox && copy.year) yearBox.innerHTML = paragraphs(copy.year);
    putText("calendar-line", "calendarLine");
    putText("board-note", "boardNote");
    var directorNote = document.getElementById("director-note");
    if (directorNote) {
      var extra = String(copy.directorNote || "").trim();
      if (/^Questions about music/i.test(extra)) extra = "";
      var noteHtml = "<p>" + linkEmails(musicSentence(data)) + "</p>";
      if (extra) noteHtml += paragraphs(extra);
      directorNote.innerHTML = noteHtml;
    }
    putText("facebook-join", "facebookNote");
    var about = document.getElementById("about-copy");
    var waysHelp = document.getElementById("ways-help");
    if (waysHelp) waysHelp.remove();
    if (about && copy.about) about.innerHTML = renderAbout(copy.about, copy.facebookUrl);
    var rules = document.getElementById("concert-rules");
    if (rules && copy.concert) {
      rules.innerHTML = String(copy.concert).split(/\n+/).filter(Boolean).map(function (line) {
        return "<li>" + esc(line) + "</li>";
      }).join("");
    }
    if (copy.facebookUrl && /^https:\/\//i.test(copy.facebookUrl)) {
      document.querySelectorAll("a.fb").forEach(function (link) { link.href = copy.facebookUrl; });
    }
    var schoolName = document.getElementById("school-name");
    if (schoolName && copy.schoolName) schoolName.textContent = copy.schoolName;
    var schoolAddress = document.getElementById("school-address");
    if (schoolAddress && copy.schoolAddress) {
      schoolAddress.innerHTML = esc(copy.schoolAddress).replace(/\n/g, "<br>");
    }
    var schoolUrl = document.getElementById("school-url");
    if (schoolUrl && copy.schoolUrl && /^https:\/\//i.test(copy.schoolUrl)) {
      schoolUrl.href = copy.schoolUrl;
      schoolUrl.textContent = String(copy.schoolUrl).replace(/^https?:\/\//, "");
    }
    if (copy.schoolName || copy.schoolAddress) {
      var place = [copy.schoolName, String(copy.schoolAddress || "").replace(/\n+/g, ", ")].filter(Boolean).join(", ");
      document.querySelectorAll(".footer-school").forEach(function (el) { el.textContent = place; });
    }
    var tag = document.querySelector(".brand small");
    if (tag && copy.tagline) tag.textContent = copy.tagline;
  }
  function paint(data) {
    addTabs(data);
    fillCopy(data);
    document.querySelectorAll(".same-day").forEach(function (el) {
      el.innerHTML = linkEmails(sameDaySentence(data));
    });
    document.querySelectorAll(".director-ask").forEach(function (el) {
      var person = leadDirector(data);
      if (!person) {
        el.textContent = "Talk to a director.";
        return;
      }
      el.innerHTML = "Talk to a director. Questions go to " + esc(String(person.name).trim()) + ' at <a href="mailto:' + esc(String(person.email).trim()) + '">' + esc(String(person.email).trim()) + "</a>.";
    });
    var news = (data.news || []).filter(isShown);
    var funds = (data.fundraisers || []).filter(isShown);
    window.__chsFunds = funds;
    var marked = marks(data);
    var nextMeet = document.getElementById("next-meet");
    if (nextMeet && nextMeet.closest("#home-announce")) {
      nextMeet.hidden = true;
      nextMeet.innerHTML = "";
    } else if (nextMeet) {
      var meetToday = todayKey();
      var meetKeys = Object.keys(marked).filter(function (key) {
        return /^\d{4}-\d{2}-\d{2}$/.test(key) && key >= meetToday && /booster meeting/i.test(marked[key].label || "");
      }).sort();
      if (!meetKeys.length) {
        nextMeet.innerHTML = "<h2>Next booster meeting</h2><p>The next meeting is not on the calendar yet.</p>";
      } else {
        var meetKey = meetKeys[0];
        var meet = marked[meetKey];
        var meetParts = meetKey.split("-");
        var meetNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
        var meetDay = meetNames[new Date(Number(meetParts[0]), Number(meetParts[1]) - 1, Number(meetParts[2])).getDay()];
        var meetWhen = meetDay + ", " + MONTHS[Number(meetParts[1]) - 1] + " " + Number(meetParts[2]) + ", " + meetParts[0];
        var meetTitle = esc(meet.label);
        nextMeet.innerHTML = "<h2>Next booster meeting</h2><p class=\"meet-when\">" + esc(meetWhen) + "</p><p>" + meetTitle + "</p>";
      }
    }
    var storeUrl = safeLink(data.storeUrl);
    var storeOpen = !!data.storeOpen && !!storeUrl;
    var zeffyOpen = document.getElementById("open-zeffy");
    document.querySelectorAll("a").forEach(function (link) {
      var label = (link.textContent || "").replace(/\s+/g, " ").trim();
      if (link !== zeffyOpen && label !== "Open Zeffy") return;
      link.hidden = false;
      if (storeUrl) link.href = storeUrl;
      var closed = link.nextElementSibling;
      if (closed && closed.classList.contains("zeffy-closed")) closed.remove();
    });
    document.querySelectorAll("a.store").forEach(function (link) {
      link.setAttribute("href", "store.html");
      link.innerHTML = storeOpen ? 'Store <span class="store-word">open</span>' : 'Store <span class="store-word">closed</span>';
      if (storeOpen) link.classList.remove("closed");
      else link.classList.add("closed");
    });
    function feeCopy(open) {
      var band = moneyAmount(data.bandFee, "35");
      var memberAmt = moneyAmount(data.membershipFee, "15");
      var payMail = boostersEmail(data);
      var shortFee = "The student band fee is $" + band + " for each student. The $" + memberAmt + " family membership is optional.";
      var closed = " The band store is closed right now.";
      var opened = " The band store is open.";
      return shortFee + (open ? opened : closed) + " Questions about paying go to " + payMail + ".";
    }
    var homeMember = document.getElementById("home-member");
    if (homeMember) {
      var bandHome = moneyAmount(data.bandFee, "35");
      var memberHome = moneyAmount(data.membershipFee, "15");
      homeMember.innerHTML = "The student band fee is $" + esc(bandHome) + " for each student. The $" + esc(memberHome) + " family membership is optional. The student fee and the family membership are different payments. <a href=\"parents.html#fee-difference\">How the fees work</a>.";
    }
    var homeBoard = document.getElementById("home-board");
    if (homeBoard && data.people && data.people.length) {
      homeBoard.innerHTML = data.people.map(function (item) {
        return "<div><b>" + esc(item.name) + "</b><span>" + esc(item.role) + "</span></div>";
      }).join("");
    }
    var homeStore = document.getElementById("store-home");
    if (homeStore) {
      homeStore.setAttribute("href", storeOpen ? storeUrl : "parents.html#store");
      homeStore.textContent = storeOpen ? "Open the band store" : "Band store is closed";
    }
    var storeNote = document.getElementById("store-note");
    if (storeNote) {
      storeNote.textContent = feeCopy(storeOpen);
      var feeMore = document.getElementById("fee-more");
      if (!feeMore) {
        feeMore = document.createElement("p");
        feeMore.id = "fee-more";
        storeNote.insertAdjacentElement("afterend", feeMore);
      }
      var feeHref = /parents\.html/.test(location.pathname) ? "#fee-difference" : "parents.html#fee-difference";
      feeMore.innerHTML = '<a href="' + feeHref + '">How the fees work</a>';
      var storeLink = document.getElementById("store-note-link");
      if (storeOpen) {
        if (!storeLink) {
          storeLink = document.createElement("p");
          storeLink.id = "store-note-link";
          storeNote.insertAdjacentElement("afterend", storeLink);
        }
        storeLink.innerHTML = '<a href="' + esc(storeUrl) + '">Open the band store</a>';
      } else if (storeLink) {
        storeLink.remove();
      }
    }
    var storeStart = document.getElementById("store-start");
    if (storeStart) {
      var bandShort = moneyAmount(data.bandFee, "35");
      var memberShort = moneyAmount(data.membershipFee, "15");
      storeStart.innerHTML = "Pay the $" + esc(bandShort) + " band fee for each student, including Color Guard. The $" + esc(memberShort) + " family membership is optional and is paid once. <a href=\"#fee-difference\">How the two fees differ</a>.";
    }

    function showHashed() {
      var id = "";
      try { id = decodeURIComponent(String(location.hash || "").replace(/^#/, "")); } catch (err) { return; }
      if (!id) return;
      var tries = 0;
      function go() {
        var target = document.getElementById(id);
        if (target) {
          var list = target.closest("#news-list, #fund-list");
          if (list && !document.getElementById("hash-pad")) {
            var pad = document.createElement("div");
            pad.id = "hash-pad";
            pad.style.height = "100vh";
            list.appendChild(pad);
          }
          if (Math.abs(target.getBoundingClientRect().top) > 4) target.scrollIntoView({ block: "start" });
        }
        tries += 1;
        if (tries < 10) setTimeout(go, 50);
      }
      go();
    }
    var newsList = document.getElementById("news-list");
    if (newsList) {
      function musicFoot(item) {
        if (!looksLikeMusic(item.title, item.id)) return "";
        return '<p class="music-ask">' + linkEmails(musicSentence(data)) + "</p>";
      }
      var newsSplit = splitByDate(news);
      newsSplit.soon.sort(byLatest);
      var html = newsSplit.soon.map(function (item) { return card(item, "", false, musicFoot(item)); }).join("");
      if (newsSplit.past.length) html += '<h2 class="section">Already happened</h2>' + newsSplit.past.map(function (item) { return card(item, "", false, musicFoot(item)); }).join("");
      newsList.innerHTML = html;
      showHashed();
    }

    var storeList = document.getElementById("store-list");
    if (storeList) {
      function storeCard(item) {
        var when = item.when ? '<p class="kicker">' + esc(item.when) + "</p>" : "";
        return '<article class="card" id="' + esc(item.id) + '">' + when +
          "<h3>" + esc(item.title) + "</h3>" + paragraphs(item.text) + linkHtml(item) + "</article>";
      }
      var items = (data.storeItems || []).filter(function (item) { return item.title || item.text; });
      var pay = storeUrl ? '<p><a class="action solid" href="' + esc(storeUrl) + '">' + (storeOpen ? "Open the band store" : "Open Zeffy") + "</a></p>" : "";
      var band = moneyAmount(data.bandFee, "35");
      var memberAmt = moneyAmount(data.membershipFee, "15");
      var payMail = boostersEmail(data);
      var state = storeOpen
        ? "The store is open on Zeffy. Pay on the store page."
        : "The store is closed right now. Zeffy is still used for fundraisers. No reopening date is set. Questions about paying go to " + payMail + ".";
      var cards = items.map(storeCard).join("");
      storeList.innerHTML =
        '<p class="store-state">' + esc(state) + "</p>" + pay +
        '<section class="panel"><h2>Student band fee</h2><p>Every band student pays $' + esc(band) + ", including Color Guard. Pay it for each student. The show shirt is included. The fee also covers accessories, food, and other band costs. It is separate from school fees.</p></section>" +
        '<section class="panel"><h2>Family membership</h2><p>The $' + esc(memberAmt) + " booster membership is optional. It is one payment for the whole family, even with more than one student, and it lets you vote at booster meetings. It does not take the place of the band fee.</p></section>" +
        '<section class="panel"><h2>Other purchases</h2><p>' + (cards ? "These are listed separately from the student fee and the family membership." : "Merchandise and other payments are listed here only while the store is open. Nothing else is listed right now.") + "</p></section>" +
        cards;
    }

    var fundList = document.getElementById("fund-list");
    if (fundList) {
      var fundSplit = splitByDate(funds);
      fundSplit.soon.sort(byFund);
      var openNow = [];
      var coming = [];
      fundSplit.soon.forEach(function (item) {
        if (/^ongoing$/i.test(String(item.when || "").trim())) openNow.push(item);
        else coming.push(item);
      });
      var fundHtml = "";
      if (openNow.length) fundHtml += '<h2 class="section">Open now</h2>' + openNow.map(function (item) { return card(item, "", true); }).join("");
      if (coming.length) fundHtml += '<h2 class="section">Coming up</h2>' + coming.map(function (item) { return card(item, "", true); }).join("");
      if (fundSplit.past.length) fundHtml += '<h2 class="section">Already happened</h2>' + fundSplit.past.map(function (item) { return card(item); }).join("");
      if (!fundHtml) fundHtml = "<p>No fundraisers are listed.</p>";
      fundList.innerHTML = fundHtml;
      showHashed();
    }

    var homeNotes = document.getElementById("home-notes");
    if (homeNotes) {
      var notes = (data.homeNotes || []).filter(function (item) { return item.title || item.text; });
      if (!notes.length) {
        homeNotes.hidden = true;
        homeNotes.innerHTML = "";
      } else {
        homeNotes.hidden = false;
        homeNotes.innerHTML = "<h2>Important</h2>" + notes.map(function (item) {
          var href = safeLink(item.link);
          var link = href ? '<p><a href="' + esc(href) + '">' + esc(item.linkLabel || "Open the link") + "</a></p>" : "";
          return '<article class="card"><h2>' + esc(item.title || "Note") + "</h2>" + paragraphs(item.text) + link + "</article>";
        }).join("");
      }
    }

    var homeCards = document.getElementById("home-cards");
    if (homeCards) {
      var today = todayKey();
      var parts = today.split("-");
      var endDate = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]) + 14);
      var end = endDate.getFullYear() + "-" + String(endDate.getMonth() + 1).padStart(2, "0") + "-" + String(endDate.getDate()).padStart(2, "0");
      var upcoming = Object.keys(marked).filter(function (key) {
        return /^\d{4}-\d{2}-\d{2}$/.test(key) && key >= today && key <= end;
      }).sort();
      function weekdayDate(iso) {
        var parts = iso.split("-");
        var names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
        var day = names[new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])).getDay()];
        return day + ", " + MONTHS[Number(parts[1]) - 1] + " " + Number(parts[2]) + ", " + parts[0];
      }
      function storyFor(href) {
        if (!href || href.indexOf("#") < 0) return null;
        var id = href.split("#")[1];
        var pool = href.indexOf("fundraising") === 0 ? funds : news;
        return pool.filter(function (item) { return item.id === id; })[0] || null;
      }
      var meetingLine = document.getElementById("meeting-line");
      if (meetingLine) meetingLine.hidden = upcoming.length > 0;
      homeCards.innerHTML = upcoming.map(function (key) {
        var mark = marked[key];
        var story = storyFor(mark.href);
        var titleText = mark.events && mark.events.length > 1
          ? mark.events.map(function (ev) {
              var name = eventName(ev.label);
              return ev.time ? name + ", " + ev.time : name;
            }).join(" · ")
          : mark.label;
        var title = mark.href && !/booster meeting/i.test(titleText)
          ? '<a href="' + esc(mark.href) + '">' + esc(titleText) + "</a>"
          : esc(titleText);
        var detail = story && story.homeText && story.homeText !== mark.label ? "<p>" + esc(story.homeText) + "</p>" : "";
        return '<article class="card"><p class="kicker">' + esc(weekdayDate(key)) + "</p><h3>" + title + "</h3>" + detail + "</article>";
      }).join("");
      if (!homeCards.innerHTML) homeCards.innerHTML = "<p>Nothing on the calendar in the next two weeks.</p>";
    }

    var homeNews = document.getElementById("home-news");
    var announce = document.getElementById("home-announce");
    if (homeNews) {
      var soonest = todayKey();
      var keys = Object.keys(marked).filter(function (key) {
        var mark = marked[key];
        return /^\d{4}-\d{2}-\d{2}$/.test(key) && key >= soonest && mark && mark.band;
      }).sort();
      function storyForHome(href) {
        if (!href || href.indexOf("#") < 0) return null;
        var id = href.split("#")[1];
        var pool = href.indexOf("fundraising") === 0 ? funds : news;
        return pool.filter(function (item) { return item.id === id; })[0] || null;
      }
      if (!keys.length) {
        if (announce) announce.hidden = true;
        homeNews.innerHTML = "";
      } else {
        if (announce) announce.hidden = false;
        function nextDay(iso) {
          var parts = iso.split("-");
          var d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]) + 1));
          return d.toISOString().slice(0, 10);
        }
        function onlyWeekendGap(start, end) {
          var parts = start.split("-");
          var d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]) + 1));
          while (true) {
            var iso = d.toISOString().slice(0, 10);
            if (iso >= end) return true;
            var day = d.getUTCDay();
            if (day !== 0 && day !== 6) return false;
            d.setUTCDate(d.getUTCDate() + 1);
          }
        }
        function oneLabel(mark) {
          if (!mark || !mark.events || mark.events.length !== 1) return "";
          return eventName(mark.events[0].label);
        }
        var groups = [];
        keys.forEach(function (key) {
          var mark = marked[key];
          var label = oneLabel(mark);
          var prev = groups[groups.length - 1];
          if (prev && label && prev.label === label && oneLabel(marked[prev.end]) === label) {
            var next = nextDay(prev.end);
            if (next === key || onlyWeekendGap(prev.end, key)) {
              prev.end = key;
              return;
            }
          }
          groups.push({ start: key, end: key, label: label, mark: mark });
        });
        groups = groups.slice(0, 6);
        var soonParts = soonest.split("-");
        var soonEndDate = new Date(Number(soonParts[0]), Number(soonParts[1]) - 1, Number(soonParts[2]) + 14);
        var soonEnd = soonEndDate.getFullYear() + "-" + String(soonEndDate.getMonth() + 1).padStart(2, "0") + "-" + String(soonEndDate.getDate()).padStart(2, "0");
        var cards = [];
        groups.forEach(function (group) {
          if (cards.length >= 6) return;
          var key = group.start;
          var mark = marked[key];
          var events = mark.events && mark.events.length > 1 && group.end === group.start
            ? mark.events
            : [mark.events && mark.events[0] ? mark.events[0] : { label: mark.label, href: mark.href, time: mark.time, location: mark.location }];
          var parts = key.split("-");
          var names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
          var dayName = names[new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])).getDay()];
          var when = dayName + ", " + MONTHS[Number(parts[1]) - 1] + " " + Number(parts[2]) + ", " + parts[0];
          if (group.end !== group.start) {
            var endParts = group.end.split("-");
            var startText = MONTHS[Number(parts[1]) - 1] + " " + Number(parts[2]);
            var endText = MONTHS[Number(endParts[1]) - 1] + " " + Number(endParts[2]);
            when = startText + " – " + endText + ", " + endParts[0];
            if (parts[0] !== endParts[0]) when = startText + ", " + parts[0] + " – " + endText + ", " + endParts[0];
          }
          events.forEach(function (ev) {
            if (cards.length >= 6) return;
            if (ev.school) return;
            var story = storyForHome(ev.href || "");
            var title = story ? story.title : eventName(ev.label || mark.label);
            var href = ev.href || ("calendar.html?d=" + key);
            if (String(href).indexOf("news.html") === 0) href = "";
            var featured = group.start <= soonEnd ? " next-event" : "";
            var bits = [];
            if (ev.time && !/^(all day|tbd|time not set)$/i.test(ev.time)) bits.push(ev.time);
            if (ev.location) bits.push(ev.location);
            var facts = bits.length ? "<p class=\"event-facts\">" + esc(bits.join(" · ")) + "</p>" : "";
            if (story && safeLink(story.link)) facts += '<p><a href="' + esc(safeLink(story.link)) + '">' + esc(story.linkLabel || "Open the link") + "</a></p>";
            var need = attendanceOf(ev, story);
            var badge = need ? '<p class="attend ' + (need === "Required" ? "required" : "optional") + '">' + esc(need) + "</p>" : "";
            var spanPhase = phaseFromKeys(group.start, group.end);
            if (spanPhase === "Upcoming") spanPhase = "";
            var phaseHtml = spanPhase ? '<span class="kicker ' + phaseClass(spanPhase) + '">' + esc(spanPhase) + "</span> " : "";
            var known = [title, when, ev.time, ev.location, story && story.when, story && story.calTime, story && story.calLocation];
            function actionHint(item) {
              if (!item) return "";
              var text = [item.homeText, item.text].filter(Boolean).join(" ");
              var code = text.match(/\bcode\s+([A-Za-z0-9]{4,})\b/);
              var flyer = /flyer/i.test(text);
              if (code && flyer) return "Show the flyer or use pickup code " + code[1].toUpperCase() + ".";
              if (code) return "Use code " + code[1].toUpperCase() + ".";
              if (flyer) return "Show the flyer.";
              return "";
            }
            function repeatsKnown(sentence) {
              var plain = normWords(sentence);
              if (!plain) return true;
              var leftover = plain;
              known.forEach(function (item) {
                var needle = normWords(item);
                if (needle.length > 3) leftover = leftover.split(needle).join(" ");
              });
              leftover = leftover.replace(/\d{1,2}(?::\d{2})?/g, " ");
              leftover = leftover.replace(/\b(at|in|the|a|an|on|from|to|and|pm|am|of|for|n|st|mo|highway|belt|room|field)\b/g, " ");
              leftover = leftover.replace(/\d+/g, " ").replace(/\s+/g, " ").trim();
              return leftover.length < 12;
            }
            var hint = actionHint(story);
            var blurb = hint;
            if (!blurb) {
              var chunks = [];
              if (story && story.homeText) chunks.push(String(story.homeText));
              if (story && story.text) chunks = chunks.concat(String(story.text).split(/\n\n+/));
              chunks.forEach(function (part) {
                String(part || "").split(/(?<=[.!?])\s+/).forEach(function (sentence) {
                  if (blurb) return;
                  var plain = trimKnown(sentence, known);
                  if (!plain || plain.length < 12 || repeatsKnown(plain)) return;
                  blurb = plain;
                });
              });
            }
            if (blurb.length > 140) blurb = blurb.slice(0, 137).replace(/\s+\S*$/, "") + "…";
            var body = blurb ? "<p>" + esc(blurb) + "</p>" : "";
            var detailsLink = href ? '<p><a class="action" href="' + esc(href) + '">View details</a></p>' : "";
            var titleHtml = !href ? esc(title) : '<a href="' + esc(href) + '">' + esc(title) + "</a>";
            cards.push('<article class="card' + featured + '"><p class="kicker">' + phaseHtml + esc(when) + "</p><h3>" + titleHtml + "</h3>" + badge + facts + body + detailsLink + "</article>");
          });
        });
        homeNews.innerHTML = cards.join("");
      }
    }

    var nextMeet = document.getElementById("next-meet");
    if (nextMeet && nextMeet.closest("#home-announce")) nextMeet.hidden = true;
    else if (nextMeet) {
      var meetKey = Object.keys(marked).filter(function (key) {
        return key >= todayKey() && marked[key] && /booster meeting/i.test(marked[key].label || "");
      }).sort()[0];
      if (meetKey) {
        var meet = marked[meetKey];
        var meetParts = meetKey.split("-");
        var meetNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
        var meetDay = meetNames[new Date(Number(meetParts[0]), Number(meetParts[1]) - 1, Number(meetParts[2])).getDay()];
        var meetWhen = meetDay + ", " + MONTHS[Number(meetParts[1]) - 1] + " " + Number(meetParts[2]) + ", " + meetParts[0];
        var meetWhere = [meet.time, meet.location].filter(Boolean).join(" · ");
        var meetPhase = phaseFromKeys(meetKey, meetKey);
        var meetMark = meetPhase && meetPhase !== "Upcoming" ? '<span class="kicker ' + phaseClass(meetPhase) + '">' + esc(meetPhase) + "</span> " : "";
        var meetHref = "calendar.html?d=" + meetKey;
        var meetTitle = eventName(meet.label) || "Next booster meeting";
        nextMeet.innerHTML = '<p class="kicker">' + meetMark + esc(meetWhen) + '</p><h3><a href="' + esc(meetHref) + '">' + esc(meetTitle) + '</a></h3>' + (meetWhere ? '<p class="event-facts">' + esc(meetWhere) + "</p>" : "") + '<p><a class="action" href="' + esc(meetHref) + '">View details</a></p>';
      }
    }

    function letterKey(item) {
      var text = String((item && item.when) || "").toLowerCase();
      var names = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
      var month = -1;
      names.forEach(function (name, i) {
        if (new RegExp("\\b" + name + "\\b").test(text)) month = i;
      });
      var year = text.match(/\b(20\d{2})\b/);
      if (month >= 0 && year) return Number(year[1]) * 12 + month;
      return -1;
    }
    function newestFirst(list) {
      return list.slice().sort(function (a, b) { return letterKey(b) - letterKey(a); });
    }

    var homeLetter = document.getElementById("home-letter-card");
    var homeLetterBox = document.getElementById("home-letter");
    if (homeLetter) {
      var letters = newestFirst(data.newsletters || []);
      var newest = letters[0];
      if (!newest) {
        if (homeLetterBox) homeLetterBox.hidden = true;
        homeLetter.innerHTML = "";
      } else {
        if (homeLetterBox) homeLetterBox.hidden = false;
        var href = safeLink(newest.link);
        var open = href ? '<p><a class="help-link" href="' + esc(href) + '" target="_blank" rel="noopener">Open the newsletter</a></p>' : "";
        homeLetter.innerHTML = '<article class="card"><p class="kicker">' + esc(newest.when || "") + "</p><h3>" + esc(newest.title || "Newsletter") + "</h3>" + open + "</article>";
      }
    }

    var letterList = document.getElementById("letter-list");
    if (letterList) {
      var letters = newestFirst(data.newsletters || []);
      letterList.innerHTML = letters.length ? letters.map(function (item) {
        var href = safeLink(item.link);
        var open = href ? '<p><a class="help-link" href="' + esc(href) + '" target="_blank" rel="noopener">Open the newsletter</a></p>' : "";
        return '<article class="card"><p class="kicker">' + esc(item.when || "") + "</p><h2>" + esc(item.title || "Newsletter") + "</h2>" + open + "</article>";
      }).join("") : "<p>The next newsletter will be posted here.</p>";
    }

    var homeCal = document.getElementById("home-cal");
    if (homeCal) {
      var homeNow = chicagoNow();
      homeCal.innerHTML = monthBlock(homeNow.year, homeNow.month, marked);
    }

    var calMonths = document.getElementById("cal-months");
    if (calMonths) {
      var end = [2027, 5];
      var endMatch = String(data.calendarEnd || "").match(/^(\d{4})-(\d{2})$/);
      if (endMatch) {
        var endYear = Number(endMatch[1]);
        var endMonth = Number(endMatch[2]);
        if (endYear >= 2026 && endMonth >= 1 && endMonth <= 12) end = [endYear, endMonth];
      }
      Object.keys(marked).forEach(function (key) {
        var y = Number(key.slice(0, 4));
        var m = Number(key.slice(5, 7));
        if (y > end[0] || (y === end[0] && m > end[1])) end = [y, m];
      });
      var months = [];
      var y = 2026;
      var m = 7;
      var guard = 0;
      while ((y < end[0] || (y === end[0] && m <= end[1])) && guard < 120) {
        months.push([y, m]);
        m += 1;
        if (m > 12) { m = 1; y += 1; }
        guard += 1;
      }
      Object.keys(marked).forEach(function (key) {
        var year = Number(key.slice(0, 4));
        var month = Number(key.slice(5, 7));
        if (!year || !month || year < 2026) return;
        var found = months.some(function (pair) { return pair[0] === year && pair[1] === month; });
        if (!found) months.push([year, month]);
      });
      months.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
      var now = chicagoNow();
      var year = now.year;
      var month = now.month;
      var shown = 0;
      var focusDate = "";
      try {
        var asked = new URLSearchParams(window.location.search).get("d") || "";
        if (/^\d{4}-\d{2}-\d{2}$/.test(asked)) focusDate = asked;
      } catch (err) {}
      if (!focusDate) {
        var hashStory = ((data.news || []).concat(data.fundraisers || [])).filter(function (item) {
          return item && item.id && ("#" + item.id) === location.hash;
        })[0];
        if (hashStory && /^\d{4}-\d{2}-\d{2}$/.test(hashStory.cal || "")) focusDate = hashStory.cal;
      }
      months.forEach(function (pair, index) {
        if (focusDate) {
          if (pair[0] === Number(focusDate.slice(0, 4)) && pair[1] === Number(focusDate.slice(5, 7))) shown = index;
        } else if (pair[0] === year && pair[1] === month) shown = index;
      });
      if (!focusDate && !(months[shown] && months[shown][0] === year && months[shown][1] === month)) {
        var nextMonth = -1;
        var prevMonth = 0;
        months.forEach(function (pair, index) {
          if (pair[0] < year || (pair[0] === year && pair[1] < month)) prevMonth = index;
          if (nextMonth < 0 && (pair[0] > year || (pair[0] === year && pair[1] > month))) nextMonth = index;
        });
        shown = nextMonth >= 0 ? nextMonth : prevMonth;
      }
      var listView = false;
      var calFilter = "all";
      function eventFits(ev) {
        var text = ((ev && ev.label) || "") + " " + ((ev && ev.href) || "");
        text = text.toLowerCase();
        if (calFilter === "school") return !!ev.school;
        if (calFilter === "band") return !ev.school;
        if (calFilter === "meeting") return /booster meeting/.test(text);
        if (calFilter === "fund") return /fundraising\.html|chipotle|cookie|trivia|raiseright|fundrais/.test(text);
        if (calFilter === "jazz") return /jazz/.test(text);
        if (calFilter === "marching") return /march|drumline|football|camp|festival|competition|guard/.test(text);
        if (calFilter === "guard") return /guard/.test(text);
        if (calFilter === "volunteer") return /volunteer|sign-up|signup|hospitality/.test(text);
        if (calFilter === "concert") return /concert|all-district|all-state|all-city|solo|ensemble|clinic/.test(text);
        return true;
      }
      function storyById(id) {
        var pools = (data.news || []).concat(data.fundraisers || []);
        for (var i = 0; i < pools.length; i++) {
          if (pools[i] && pools[i].id === id) return pools[i];
        }
        return null;
      }
      function drawMonth(restoreId) {
        var pair = months[shown];
        var year = pair[0];
        var month = pair[1];
        var first = new Date(year, month - 1, 1).getDay();
        var count = new Date(year, month, 0).getDate();
        var names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
        var cells = "";
        for (var i = 0; i < 7; i++) cells += '<div class="dow">' + names[i] + "</div>";
        for (var b = 0; b < first; b++) cells += '<div class="day empty"></div>';
        for (var d = 1; d <= count; d++) {
          var key = year + "-" + String(month).padStart(2, "0") + "-" + String(d).padStart(2, "0");
          var mark = marked[key];
          var dayId = ' id="day-' + key + '"';
          var focus = key === focusDate ? " focus-day" : "";
          if (mark) {
            var kind = mark.school && mark.band ? " both" : (mark.school ? " school" : "");
            var past = key < todayKey() ? " past-day" : "";
            var viewEvents = (mark.events || []).filter(eventFits);
            if (!viewEvents.length) {
              cells += '<div class="day' + past + '"' + dayId + "><b>" + d + "</b></div>";
            } else {
            var viewMark = { events: viewEvents, href: mark.href, label: mark.label, time: mark.time, location: mark.location, note: mark.note };
            var inner = dayEventsHtml(viewMark, d);
            var href = onlyHref(viewMark);
            var anyOwn = viewEvents.some(function (ev) { return ev.href; });
            if (!href && !anyOwn) href = "calendar.html?d=" + key;
            if (href) cells += '<a class="day mark' + kind + past + focus + '"' + dayId + ' href="' + esc(href) + '">' + inner + "</a>";
            else cells += '<div class="day mark' + kind + past + focus + '"' + dayId + '>' + inner + "</div>";
            }
          } else {
            cells += '<div class="day"' + dayId + "><b>" + d + "</b></div>";
          }
        }
        var agenda = "";
        for (var ad = 1; ad <= count; ad++) {
          var aKey = year + "-" + String(month).padStart(2, "0") + "-" + String(ad).padStart(2, "0");
          var aMark = marked[aKey];
          if (!aMark || !aMark.events) continue;
          var aEvents = aMark.events.filter(eventFits);
          if (!aEvents.length) continue;
          var aPast = aKey < todayKey() ? " past-day" : "";
          var aParts = aKey.split("-");
          var aNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
          var aWhen = aNames[new Date(Number(aParts[0]), Number(aParts[1]) - 1, Number(aParts[2])).getDay()] + ", " + MONTHS[month - 1] + " " + ad;
          var blocks = aEvents.map(function (ev) {
            var bits = [];
            var status = eventStatus(ev);
            var story = ev.href ? storyById(String(ev.href).split("#")[1] || "") : null;
            var need = attendanceOf(ev, story);
            if (status) bits.push(status);
            if (need) bits.push(need);
            if (ev.time) bits.push(ev.time);
            if (ev.location && !/^(tbd|none|n\/a)$/i.test(ev.location)) bits.push(ev.location);
            var detailHref = ev.href || ("calendar.html?d=" + aKey);
            var more = '<a href="' + esc(detailHref) + '">Details</a>';
            return '<span class="agenda-ev"><strong>' + esc(eventName(ev.label)) + "</strong>" + (bits.length ? "<small>" + esc(bits.join(" · ")) + "</small>" : "") + more + "</span>";
          }).join("");
          var rowFocus = aKey === focusDate ? " focus-day" : "";
          agenda += '<div class="agenda-row' + rowFocus + aPast + '" id="agenda-' + aKey + '"><b>' + esc(aWhen) + "</b><span>" + blocks + "</span></div>";
        }
        var monthName = MONTHS[month - 1] + " " + year;
        calMonths.innerHTML =
          '<div class="cal-board' + (listView ? " view-list" : " view-month") + '">' +
          '<div class="cal-head">' +
          '<button type="button" class="month-btn" id="month-prev" aria-label="Previous month"' + (shown === 0 ? " disabled" : "") + ">&#8249;</button>" +
          '<h2 id="month-title" aria-live="polite">' + monthName + "</h2>" +
          '<button type="button" class="month-btn" id="month-today">Today</button>' +
          '<button type="button" class="month-btn" id="month-next" aria-label="Next month"' + (shown === months.length - 1 ? " disabled" : "") + ">&#8250;</button>" +
          "</div>" +
          '<div class="cal-views" role="group" aria-label="Calendar view">' +
          '<button type="button" id="view-month" aria-pressed="' + (listView ? "false" : "true") + '">Month</button>' +
          '<button type="button" id="view-list" aria-pressed="' + (listView ? "true" : "false") + '">List</button>' +
          "</div>" +
          '<div class="cal" aria-label="' + monthName + '">' + cells + "</div>" +
          '<div class="cal-agenda" aria-label="' + monthName + ' list">' + (agenda || "<p>Nothing in this view for this month.</p>") + "</div>" +
          "</div>";
        function leaveThisMonth() {
          focusDate = "";
          var box = document.getElementById("event-detail");
          if (box) { box.hidden = true; box.innerHTML = ""; }
          if (location.search || location.hash) history.replaceState(null, "", "calendar.html");
        }
        var prev = document.getElementById("month-prev");
        var next = document.getElementById("month-next");
        var todayBtn = document.getElementById("month-today");
        if (prev) prev.addEventListener("click", function () {
          if (shown > 0) { leaveThisMonth(); shown -= 1; drawMonth("month-prev"); }
        });
        if (next) next.addEventListener("click", function () {
          if (shown < months.length - 1) { leaveThisMonth(); shown += 1; drawMonth("month-next"); }
        });
        if (todayBtn) todayBtn.addEventListener("click", function () {
          leaveThisMonth();
          var here = chicagoNow();
          months.forEach(function (pair, index) {
            if (pair[0] === here.year && pair[1] === here.month) shown = index;
          });
          drawMonth("month-today");
        });
        var monthBtn = document.getElementById("view-month");
        var listBtn = document.getElementById("view-list");
        if (monthBtn) monthBtn.addEventListener("click", function () { listView = false; drawMonth("view-month"); });
        if (listBtn) listBtn.addEventListener("click", function () { listView = true; drawMonth("view-list"); });
        if (restoreId) {
          var again = document.getElementById(restoreId);
          if (again && !again.disabled) again.focus();
        }
        if (focusDate) {
          var agendaBox = document.querySelector(".cal-agenda");
          var focusRow = document.getElementById("agenda-" + focusDate);
          if (agendaBox && focusRow) agendaBox.insertBefore(focusRow, agendaBox.firstChild);
        }
      }
      document.querySelectorAll("[data-cal-filter]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          calFilter = btn.getAttribute("data-cal-filter") || "all";
          document.querySelectorAll("[data-cal-filter]").forEach(function (item) {
            item.setAttribute("aria-pressed", item === btn ? "true" : "false");
          });
          focusDate = "";
          var oldDetail = document.getElementById("event-detail");
          if (oldDetail) { oldDetail.hidden = true; oldDetail.innerHTML = ""; }
          if (location.search || location.hash) history.replaceState(null, "", "calendar.html");
          drawMonth();
        });
      });
      function showEventDetail() {
        var box = document.getElementById("event-detail");
        if (!box) return;
        function rows(pairs) {
          return pairs.filter(function (pair) { return pair[1]; }).map(function (pair) {
            return "<p><b>" + esc(pair[0]) + ".</b> " + esc(pair[1]) + "</p>";
          }).join("");
        }
        function extraHtml(ev) {
          var calls = (ev.calls || []).filter(function (row) { return row && (row.ensemble || row.time); });
          var who = calls.map(function (row) { return row.ensemble; }).filter(Boolean).filter(function (name, index, list) { return list.indexOf(name) === index; }).join(", ");
          var callLines = calls.map(function (row) {
            return esc((row.ensemble || "Students") + (row.time ? ": " + row.time : ""));
          }).join("<br>");
          var html = who ? "<p><b>Who.</b> " + esc(who) + "</p>" : "";
          if (callLines) html += "<p><b>Call times.</b><br>" + callLines + "</p>";
          [["Uniform", ev.uniform], ["Transportation", ev.transport], ["Equipment", ev.equipment], ["Leave", ev.depart], ["Return", ev.returnTime]].forEach(function (pair) {
            if (pair[1]) html += "<p><b>" + esc(pair[0]) + ".</b> " + esc(pair[1]) + "</p>";
          });
          if (ev.itinerary) html += "<p><b>Itinerary.</b> " + esc(ev.itinerary) + "</p>";
          var file = safeLink(ev.attachment);
          if (file) html += '<p><a href="' + esc(file) + '">Open the attachment</a></p>';
          return html;
        }
        var id = "";
        try { id = decodeURIComponent((location.hash || "").replace(/^#/, "")); } catch (err) { id = ""; }
        var item = storyById(id);
        if (item) {
          var past = happened(item);
          var status = eventStatus({ label: (item.title || "") + " " + (item.calLabel || ""), note: item.calNote || "" });
          var phase = phaseOf(item);
          if (phase === "Upcoming") phase = "";
          var kicker = status || phase;
          var kickerClass = status ? "flag-bad" : phaseClass(phase);
          var need = attendanceOf({ label: item.calLabel, note: item.calNote, required: item.required, optional: item.optional }, item);
          var badge = need ? '<p class="attend ' + (need === "Required" ? "required" : "optional") + '">' + esc(need) + "</p>" : "";
          var calendarLink = item.cal ? '<p class="more"><a href="calendar.html?d=' + esc(item.cal) + '">Show it on the calendar</a></p>' : "";
          var known = [item.title, item.when, item.calTime, item.calLocation];
          var note = cleanNote(trimKnown(item.calNote, known), need);
          var write = trimKnown(item.text, known.concat([note]));
          var timeLabel = (item.calls && item.calls.length && item.calTime) ? "Performance" : "Time";
          box.hidden = false;
          box.innerHTML = (kicker ? '<p class="kicker ' + kickerClass + '">' + esc(kicker) + "</p>" : "") + "<h2>" + esc(item.title) + "</h2>" + badge +
            rows([["When", item.when], [timeLabel, item.calTime], ["Where", item.calLocation]]) +
            extraHtml(item) +
            (note ? paragraphs(note) : "") +
            paragraphs(write) + (past ? "" : linkHtml(item)) + calendarLink +
            '<p class="updated">Times are Central time.</p>';
          return;
        }
        var day = "";
        try { day = new URLSearchParams(location.search).get("d") || ""; } catch (err2) { day = ""; }
        var mark = /^\d{4}-\d{2}-\d{2}$/.test(day) ? marked[day] : null;
        if (!mark || !mark.events || !mark.events.length) {
          box.hidden = true;
          box.innerHTML = "";
          return;
        }
        var parts = day.split("-");
        var names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
        var when = names[new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])).getDay()] + ", " + MONTHS[Number(parts[1]) - 1] + " " + Number(parts[2]) + ", " + parts[0];
        box.hidden = false;
        box.innerHTML = "<h2>" + esc(when) + "</h2>" + mark.events.map(function (ev) {
          var status = eventStatus(ev);
          var story = ev.href ? storyById(String(ev.href).split("#")[1] || "") : null;
          var phase = story ? phaseOf(story) : phaseFromKeys(day, day);
          if (phase === "Upcoming") phase = "";
          var kicker = status || phase;
          var kickerClass = status ? "flag-bad" : phaseClass(phase);
          var need = attendanceOf(ev, story);
          var badge = need ? '<p class="attend ' + (need === "Required" ? "required" : "optional") + '">' + esc(need) + "</p>" : "";
          var writeup = ev.href ? '<p><a href="' + esc(ev.href) + '">Full write-up</a></p>' : "";
          var known = [eventName(ev.label), ev.time, ev.location];
          var note = cleanNote(trimKnown(ev.note, known), need);
          var timeLabel = (ev.calls && ev.calls.length && ev.time) ? "Performance" : "Time";
          return '<article class="card">' + (kicker ? '<p class="kicker ' + kickerClass + '">' + esc(kicker) + "</p>" : "") +
            "<h3>" + esc(eventName(ev.label)) + "</h3>" + badge +
            rows([[timeLabel, ev.time], ["Where", ev.location]]) +
            extraHtml(ev) +
            (note ? "<p>" + esc(note) + "</p>" : "") + writeup + "</article>";
        }).join("") + '<p class="updated">Times are Central time.</p>';
      }
      function revealSelected() {
        if (!focusDate) return;
        var detail = document.getElementById("event-detail");
        var row = document.getElementById("agenda-" + focusDate);
        var target = detail && !detail.hidden ? detail : row;
        if (!target) return;
        target.style.scrollMarginTop = "12px";
        target.scrollIntoView({ block: "start" });
      }
      window.addEventListener("hashchange", function () {
        showEventDetail();
        revealSelected();
      });
      drawMonth();
      showEventDetail();
      revealSelected();
    }

    var panels = document.getElementById("parent-panels");
    if (panels && data.panels && data.panels.length) {
      var notes = data.notes || [];
      var noteHtml = notes.map(function (item) {
        return '<section class="panel"><h2>' + esc(item.title) + "</h2>" + paragraphs(item.text) + linkHtml(item) + "</section>";
      }).join("");
      panels.innerHTML = noteHtml + data.panels.filter(function (item) {
        return item.id !== "membership" && item.id !== "month" && item.id !== "facebook" && item.id !== "calendar";
      }).map(function (item) {
        if (item.id === "month") {
          return '<section class="panel"><h2>' + esc(item.title) + '</h2><div id="this-month"></div></section>';
        }
        return '<section class="panel" id="' + esc(item.id) + '"><h2>' + esc(item.title) + "</h2>" +
          paragraphs(item.text) + linkHtml(item) +
          (item.id === "help" ? '<p><a href="volunteers.html">Open the volunteer page</a></p><p><a href="https://www.signupgenius.com/register#/login" target="_blank" rel="noopener">Manage an existing sign-up</a></p>' : "") + "</section>";
      }).join("");
    }
    var storeSec = document.getElementById("store");
    if (storeSec) {
      var storeHead = storeSec.querySelector("h2");
      var storeTitle = storeHead ? storeHead.textContent : "Band store";
      storeSec.innerHTML = "<h2>" + esc(storeTitle) + "</h2><p>" + esc(feeCopy(storeOpen)) + '</p><p><a href="#fee-difference">How the fees work</a></p><p><a href="store.html">Open the store page</a></p>';
    }

    var monthBox = document.getElementById("this-month");
    if (monthBox) {
      var now = new Date();
      var monthPrefix = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
      var lines = news.concat(funds).filter(function (item) {
        return item.cal && item.cal.indexOf(monthPrefix) === 0 && current(item);
      }).sort(bySoonest).map(function (item) {
        var page = news.indexOf(item) >= 0 ? "calendar.html#" : "fundraising.html#";
        var detail = item.homeText && item.homeText !== item.title ? item.homeText : "";
        return "<p><a href=\"" + page + esc(item.id) + "\"><strong>" + esc(item.title) + "</strong></a>. " +
          esc(item.when) + (detail ? ". " + esc(detail) : "") + "</p>";
      });
      if (!lines.length) lines.push("<p>Nothing else is listed this month.</p>");
      lines.push('<p><a href="calendar.html">Full list of dates</a></p>');
      monthBox.innerHTML = lines.join("");
    }

    var mailBox = document.getElementById("boosters-email");
    var mailList = (data.emails || []).filter(function (item) { return item.address; });
    if (mailBox && mailList.length) {
      mailBox.innerHTML = mailList.map(function (item) {
        var who = mailList.length > 1 && item.label ? "<b>" + esc(item.label) + "</b>" : "";
        return "<p>" + who + '<a class="mail" href="mailto:' + esc(item.address) + '">' + esc(item.address) + "</a></p>";
      }).join("");
      var first = mailList[0].address;
      document.querySelectorAll("footer a[href^='mailto:']").forEach(function (link) {
        link.href = "mailto:" + first;
        link.textContent = first;
      });
    }
    var directors = document.getElementById("directors");
    if (directors && data.directors && data.directors.length) {
      directors.innerHTML = data.directors.map(function (item) {
        var mail = item.email ? '<a href="mailto:' + esc(item.email) + '">' + esc(item.email) + "</a>" : "";
        var job = String(item.role || "").trim();
        var jobHtml = job ? "<span>" + esc(job) + "</span>" : "";
        return "<div><b>" + esc(item.name) + "</b>" + jobHtml + mail + "</div>";
      }).join("");
    }
    var people = document.getElementById("people");
    if (people && data.people && data.people.length) {
      people.innerHTML = data.people.map(function (item) {
        return "<div><b>" + esc(item.name) + "</b><span>" + esc(item.role) + "</span></div>";
      }).join("");
    }

    var photoList = document.getElementById("photo-list");
    if (photoList && data.photos && data.photos.length) {
      photoList.innerHTML = data.photos.filter(function (item) {
        return item.src && item.src.indexOf("blob:") !== 0;
      }).map(function (item) {
        return '<figure class="shot"><img src="' + esc(item.src) + '" alt="' + esc(item.caption) + '"><figcaption>' + esc(item.caption) + "</figcaption></figure>";
      }).join("");
    }

    var shows = news.filter(function (item) {
      return current(item) && /concert|jazz|district/i.test((item.title || "") + " " + (item.id || ""));
    }).sort(function (a, b) { return String(a.cal).localeCompare(String(b.cal)); });
    var nextConcert = document.getElementById("next-concert");
    if (nextConcert) {
      if (shows.length) {
        var first = shows[0];
        var extra = first.homeText ? ". " + esc(first.homeText) : "";
        nextConcert.innerHTML = '<a href="calendar.html#' + esc(first.id) + '">' + esc(first.title) + "</a>, " + esc(first.when) + extra;
      } else {
        nextConcert.innerHTML = 'The next one is on the <a href="calendar.html">dates page</a>.';
      }
    }
    var concertBox = document.getElementById("concert-list");
    if (concertBox) {
      concertBox.innerHTML = '<p>Times and places are on the <a href="calendar.html">Calendar page</a>.</p>';
    }

    if (data.helpUrl) {
      document.querySelectorAll("a.help-link").forEach(function (a) {
        var current = a.getAttribute("href") || "";
        if (!/signupgenius\.com/i.test(current)) return;
        a.textContent = "Manage an existing sign-up";
        var href = safeLink(data.helpUrl);
        if (href) a.href = href;
      });
    }
    window.__chsFunds = funds;
    var helpPanel = (data.panels || []).filter(function (item) { return item.id === "help"; })[0] || {};
    var signup = safeLink(data.helpUrl) || safeLink(helpPanel.link);
    var volunteerBox = document.getElementById("volunteer-box");
    if (volunteerBox) {
      var today = todayKey();
      var jobs = (data.volunteers || []).filter(function (item) {
        if (!item || item.archived) return false;
        if (!(item.event || item.instructions)) return false;
        if (item.expires && item.expires < today) return false;
        if (/^(done|filled|completed)$/i.test(item.status || "")) return false;
        return isShown(item);
      }).sort(function (a, b) { return String(a.date || "9999") < String(b.date || "9999") ? -1 : 1; });
      if (jobs.length) {
        volunteerBox.innerHTML = jobs.map(function (item) {
          var bits = [];
          if (item.date) bits.push(prettyDay(item.date));
          if (item.kind) bits.push(item.kind);
          if (item.needed) bits.push(item.needed + " needed");
          if (item.shift) bits.push(item.shift);
          var href = safeLink(item.link);
          var button = href ? '<p><a class="action solid" href="' + esc(href) + '">Open the sign-up</a></p>' : "";
          var cal = /^\d{4}-\d{2}-\d{2}$/.test(item.date || "") ? '<p><a href="calendar.html?d=' + esc(item.date) + '">See it on the calendar</a></p>' : "";
          return '<article class="card"><h2>' + esc(item.event || "Help needed") + "</h2>" +
            (bits.length ? "<p>" + esc(bits.join(" · ")) + "</p>" : "") +
            (item.instructions ? paragraphs(item.instructions) : "") + button + cal + "</article>";
        }).join("");
      } else {
        var body = helpPanel.text ? paragraphs(helpPanel.text) : "<p>No shifts are open right now. Check back here for the next sign-up.</p>";
        var button = signup ? '<p><a class="action solid" href="' + esc(signup) + '">Open the sign-up</a></p>' : "";
        volunteerBox.innerHTML = body + button;
      }
    }
    var urgent = document.getElementById("home-help");
    if (urgent) {
      if (signup) {
        var line = String(helpPanel.text || "A volunteer sign-up is open.").split(/\n+/).filter(Boolean)[0];
        urgent.hidden = false;
        urgent.innerHTML = "<h2>Help needed</h2><p>" + esc(line) + '</p><p><a class="action solid" href="' + esc(signup) + '">Open the sign-up</a></p>';
      } else {
        urgent.hidden = true;
        urgent.innerHTML = "";
      }
    }
    var updated = document.getElementById("last-public");
    if (updated) {
      fetch("last-edit.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (log) {
        var at = log && log.website && log.website.at;
        if (!at) return;
        var when = new Date(at);
        if (isNaN(when.getTime())) return;
        updated.textContent = "Public pages last updated " + when.toLocaleDateString("en-US", { timeZone: "America/Chicago", month: "long", day: "numeric", year: "numeric" }) + ".";
      }).catch(function () {});
    }
  }

  document.addEventListener("click", function (event) {
    var btn = event.target.closest(".share-fund");
    if (!btn) return;
    var id = btn.getAttribute("data-share");
    var item = (window.__chsFunds || []).filter(function (row) { return row.id === id; })[0];
    if (!item) return;
    var url = "https://centralbandboosters.org/fundraising.html#" + item.id;
    var blurb = item.homeText || String(item.text || "").split("\n")[0];
    var payload = {
      title: item.title + " · CHS Band Boosters",
      text: item.title + ". " + item.when + ". " + blurb,
      url: url
    };
    function copied() {
      btn.textContent = "Link copied. Paste it into a text or Facebook.";
    }
    function copyText() {
      var full = payload.text + " " + url;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(full).then(copied).catch(copied);
      } else {
        copied();
      }
    }
    if (navigator.share) {
      navigator.share(payload).catch(function (err) {
        if (err && err.name === "AbortError") return;
        copyText();
      });
      return;
    }
    copyText();
  });

  function addTabs(data) {
    var tabs = (data.tabs || []).filter(function (tab) { return tab && tab.show !== false && tab.title; });
    var here = "";
    try { here = new URLSearchParams(location.search).get("p") || ""; } catch (e) { here = ""; }
    document.querySelectorAll("header nav").forEach(function (nav) {
      var store = nav.querySelector("a.store");
      tabs.forEach(function (tab) {
        if (nav.querySelector('a[data-tab="' + tab.id + '"]')) return;
        var link = document.createElement("a");
        link.setAttribute("data-tab", tab.id);
        var outside = !String(tab.text || "").trim() && safeLink(tab.link);
        if (outside) {
          link.href = outside;
          link.target = "_blank";
          link.rel = "noopener";
        } else {
          link.href = "page.html?p=" + encodeURIComponent(tab.id);
        }
        link.textContent = tab.title;
        if (!outside && here === tab.id && /page\.html$/.test(location.pathname)) link.setAttribute("aria-current", "page");
        if (store) nav.insertBefore(link, store);
        else nav.appendChild(link);
      });
    });
    var box = document.getElementById("extra-page");
    if (!box) return;
    var tab = tabs.filter(function (item) { return item.id === here; })[0];
    if (!tab) {
      document.title = "Page | CHS Band Boosters";
      box.innerHTML = "<h1>This page is not on the site</h1><p>It may have been taken off. Use the menu to pick another page.</p>";
      return;
    }
    document.title = tab.title + " | CHS Band Boosters";
    var href = safeLink(tab.link);
    var extra = href ? '<p><a href="' + href + '">' + esc(tab.linkLabel || "Open the link") + "</a></p>" : "";
    box.innerHTML = "<h1>" + esc(tab.title) + "</h1>" + (paragraphs(tab.text) || "") + extra;
  }

  function addBoostersLink() {
    document.querySelectorAll("header nav").forEach(function (nav) {
      if (nav.querySelector('a[href="boosters.html"]')) return;
      var link = document.createElement("a");
      link.href = "boosters.html";
      link.textContent = "Boosters";
      if (/boosters\.html$/.test(location.pathname)) link.setAttribute("aria-current", "page");
      var contacts = nav.querySelector('a[href="contact.html"]');
      if (contacts) nav.insertBefore(link, contacts);
      else nav.appendChild(link);
    });
  }
  function addVolunteerLink() {
    document.querySelectorAll("header nav").forEach(function (nav) {
      if (nav.querySelector('a[href="volunteers.html"]')) return;
      var link = document.createElement("a");
      link.href = "volunteers.html";
      link.textContent = "Volunteer";
      if (/volunteers\.html$/.test(location.pathname)) link.setAttribute("aria-current", "page");
      var fund = nav.querySelector('a[href="fundraising.html"]');
      if (fund) nav.insertBefore(link, fund);
      else nav.appendChild(link);
    });
  }
  addBoostersLink();
  addVolunteerLink();

  function stagedPreview() {
    try {
      var raw = sessionStorage.getItem("chs-site-preview");
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (err) {
      return null;
    }
  }
  function showPreviewBanner() {
    if (document.getElementById("preview-banner")) return;
    var bar = document.createElement("div");
    bar.className = "preview-banner";
    bar.id = "preview-banner";
    bar.innerHTML = "<p>This is a preview. Parents do not see it until it is published.</p><button type=\"button\" id=\"leave-preview\">Leave preview</button>";
    document.body.insertBefore(bar, document.body.firstChild);
    var leave = document.getElementById("leave-preview");
    if (leave) leave.addEventListener("click", function () {
      sessionStorage.removeItem("chs-site-preview");
      location.reload();
    });
  }
  function openLinkedDetails() {
    var id = "";
    try { id = decodeURIComponent(String(location.hash || "").replace(/^#/, "")); } catch (err) { return; }
    if (!id) return;
    var target = document.getElementById(id);
    if (!target) return;
    var details = target.tagName === "DETAILS" ? target : target.closest("details");
    if (!details) return;
    details.open = true;
    target.style.scrollMarginTop = "12px";
    target.scrollIntoView({ block: "start" });
  }
  window.addEventListener("hashchange", openLinkedDetails);
  var staged = stagedPreview();
  if (staged) {
    window.__chsPreview = true;
    showPreviewBanner();
    paint(staged);
    openLinkedDetails();
  } else {
    fetch("updates.json?v=53", { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (data) { paint(data); openLinkedDetails(); })
      .catch(function () { openLinkedDetails(); });
  }
})();
