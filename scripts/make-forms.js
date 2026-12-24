const fs = require("fs");
const path = require("path");
const { PDFDocument, StandardFonts, rgb } = require("pdf-lib");

const outDir = path.join(__dirname, "..", "forms");
const logoPath = path.join(__dirname, "..", "images", "central-mark.png");
const ink = rgb(0.07, 0.07, 0.07);
const line = rgb(0.25, 0.25, 0.25);
const muted = rgb(0.35, 0.35, 0.35);

async function start(title) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([612, 792]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const form = pdf.getForm();
  let y = 748;
  if (fs.existsSync(logoPath)) {
    const logo = await pdf.embedPng(fs.readFileSync(logoPath));
    const w = 54;
    const h = w * (logo.height / logo.width);
    page.drawImage(logo, { x: (612 - w) / 2, y: y - h, width: w, height: h });
    y -= h + 8;
  }
  const org = "CHS Band Boosters";
  const orgWidth = bold.widthOfTextAtSize(org, 14);
  page.drawText(org, { x: (612 - orgWidth) / 2, y: y, size: 14, font: bold, color: ink });
  y -= 14;
  const addr = "Central High School  ·  St. Joseph, Missouri";
  const addrWidth = font.widthOfTextAtSize(addr, 9);
  page.drawText(addr, { x: (612 - addrWidth) / 2, y: y, size: 9, font: font, color: muted });
  y -= 22;
  const titleWidth = bold.widthOfTextAtSize(title, 16);
  page.drawText(title, { x: (612 - titleWidth) / 2, y: y, size: 16, font: bold, color: ink });
  y -= 6;
  page.drawLine({ start: { x: 48, y: y }, end: { x: 564, y: y }, thickness: 1.2, color: ink });
  y -= 22;
  return { pdf, page, font, bold, form, y: () => y, setY: (n) => { y = n; } };
}

function text(ctx, name, x, y, w, h, cap) {
  const field = ctx.form.createTextField(name);
  field.addToPage(ctx.page, {
    x: x,
    y: y,
    width: w,
    height: h,
    borderWidth: 0.8,
    borderColor: line,
    backgroundColor: rgb(1, 1, 1)
  });
  field.setFontSize(11);
  field.disableScrolling();
  const wide = ctx.font.widthOfTextAtSize("W", 11);
  const fit = Math.max(1, Math.floor((w - 8) / wide));
  field.setMaxLength(cap ? Math.min(cap, fit) : fit);
  return field;
}

function check(ctx, name, x, y) {
  const field = ctx.form.createCheckBox(name);
  field.addToPage(ctx.page, { x: x, y: y, width: 12, height: 12, borderWidth: 1, borderColor: ink });
  return field;
}

function label(ctx, words, x, y, size) {
  ctx.page.drawText(words, { x: x, y: y, size: size || 10, font: ctx.bold, color: ink });
}

function kindRow(ctx, y) {
  label(ctx, "Kind of meeting — choose one", 48, y + 20, 10);
  const group = ctx.form.createRadioGroup("meeting-kind");
  [["Regular meeting", 48], ["March meeting", 220], ["Special meeting", 390]].forEach(function (item) {
    group.addOptionToPage(item[0], ctx.page, {
      x: item[1],
      y: y - 2,
      width: 12,
      height: 12,
      borderWidth: 1,
      borderColor: ink
    });
    ctx.page.drawText(item[0].replace(" meeting", ""), { x: item[1] + 18, y: y, size: 10, font: ctx.font, color: ink });
  });
  return y - 24;
}

function dateRow(ctx, y) {
  fact(ctx, "Date", "date", 48, y - 42, 220);
  return y - 88;
}

function noteLine(ctx, words, x, y) {
  ctx.page.drawText(words, { x: x, y: y, size: 9, font: ctx.font, color: muted });
}

function fact(ctx, words, name, x, y, w) {
  label(ctx, words, x, y + 22, 10);
  text(ctx, name, x, y, w, 18);
}

const PITCH = 13;
const WIDE = 9.44;

function boxFit(w, h) {
  const lines = Math.max(1, Math.floor((h - 4) / PITCH));
  const per = Math.max(8, Math.floor((w - 10) / WIDE));
  return { lines: lines, max: lines * per };
}

function linesHeight(lines) {
  return lines * PITCH + 6;
}

const FOUR = linesHeight(4);

function area(ctx, name, x, y, w, h, cap) {
  const fit = boxFit(w, h);
  const field = ctx.form.createTextField(name);
  field.addToPage(ctx.page, {
    x: x,
    y: y,
    width: w,
    height: h,
    borderWidth: 0.8,
    borderColor: line,
    backgroundColor: rgb(1, 1, 1)
  });
  field.enableMultiline();
  field.setFontSize(10);
  field.disableScrolling();
  const limit = cap ? Math.min(cap, fit.max) : fit.max;
  field.setMaxLength(Math.max(1, limit));
  return field;
}

function section(ctx, words, names, y, tall, hint) {
  const h = tall || 28;
  const hintH = hint ? 14 : 0;
  const cost = 16 + hintH + names.length * (h + 8) + 20;
  if (y - cost < 40) {
    ctx.page = ctx.pdf.addPage([612, 792]);
    y = 740;
  }
  label(ctx, words, 48, y, 11);
  y -= 16;
  if (hint) {
    noteLine(ctx, hint, 48, y);
    y -= hintH;
  }
  names.forEach(function (name) {
    y -= h + 8;
    if (tall) area(ctx, name, 48, y, 516, h);
    else text(ctx, name, 48, y, 516, 18);
  });
  return y - 20;
}

function continuationPage(ctx, name) {
  ctx.page = ctx.pdf.addPage([612, 792]);
  const h = 630;
  const fit = boxFit(516, h);
  const top = 748;
  label(ctx, "Continuation", 48, top, 12);
  noteLine(ctx, "Prints " + fit.lines + " lines, or 1,500 characters, whichever fills this box first.", 48, top - 16);
  noteLine(ctx, "Enter starts a new line. Text past this box is not kept. Keep any dollar amount inside it.", 48, top - 28);
  area(ctx, name, 48, top - 42 - h, 516, h, 1500);
}

async function signIn() {
  const ctx = await start("Meeting sign-in");
  let y = dateRow(ctx, ctx.y());
  y = kindRow(ctx, y);
  y -= 8;
  label(ctx, "Name", 48, y, 11);
  y -= 8;
  for (let i = 1; i <= 18; i++) {
    y -= 26;
    ctx.page.drawText(String(i), { x: 48, y: y + 3, size: 10, font: ctx.font, color: muted });
    text(ctx, "name-" + i, 70, y, 494, 18);
  }
  return ctx.pdf;
}

async function agenda() {
  const ctx = await start("Agenda");
  let y = dateRow(ctx, ctx.y());
  y = kindRow(ctx, y);
  y -= 8;
  noteLine(ctx, "Each box prints 4 lines and stops when it is full. Finish the rest on the continuation page.", 48, y);
  y -= 14;
  noteLine(ctx, "Keep any dollar amount in the text.", 48, y);
  y -= 16;
  const blocks = [
    ["Call to order", ["call"]],
    ["Minutes from the last meeting", ["minutes"]],
    ["Old business", ["old-1", "old-2"]],
    ["New business", ["new-1", "new-2"]],
    ["Announcements", ["announcements"]],
    ["Adjourn", ["adjourn"]]
  ];
  blocks.forEach(function (block) {
    y = section(ctx, block[0], block[1], y, FOUR);
  });
  continuationPage(ctx, "continued");
  return ctx.pdf;
}

async function notes() {
  const ctx = await start("Meeting notes");
  let y = ctx.y();
  fact(ctx, "Date", "date", 48, y - 40, 196);
  fact(ctx, "Started", "started", 250, y - 40, 112);
  fact(ctx, "Ended", "ended", 368, y - 40, 112);
  fact(ctx, "Number present", "present", 486, y - 40, 78);
  y -= 68;
  fact(ctx, "Led by", "led", 48, y - 40, 240);
  fact(ctx, "Secretary", "secretary", 304, y - 40, 260);
  y -= 90;
  y = kindRow(ctx, y);
  y -= 12;
  noteLine(ctx, "Each box prints 4 lines and stops when it is full. Finish the rest on the continuation page.", 48, y);
  y -= 14;
  noteLine(ctx, "Keep any dollar amount in the text.", 48, y);
  y -= 20;
  y = section(ctx, "Call to order", ["call"], y, FOUR);
  label(ctx, "Minutes from the last meeting", 48, y, 11);
  y -= 28;
  check(ctx, "minutes-approved", 48, y);
  ctx.page.drawText("Approved", { x: 66, y: y + 1, size: 10, font: ctx.font, color: ink });
  check(ctx, "minutes-corrected", 190, y);
  ctx.page.drawText("Corrected", { x: 208, y: y + 1, size: 10, font: ctx.font, color: ink });
  y -= 28;
  y = section(ctx, "Notes", ["minutes"], y, FOUR);
  y = section(ctx, "Old business", ["old-1"], y, FOUR);
  y = section(ctx, "New business", ["new-1"], y, FOUR);
  y = section(ctx, "Announcements", ["announcements"], y, FOUR);
  y = section(ctx, "Adjourn", ["adjourn"], y, FOUR);
  fact(ctx, "Next meeting", "next", 48, y - 40, 250);
  fact(ctx, "Secretary signature", "secretary-sign", 320, y - 40, 244);
  continuationPage(ctx, "continued");
  return ctx.pdf;
}

async function treasurer() {
  const ctx = await start("Treasurer report");
  const navy = rgb(0, 0.16, 0.57);
  const green = rgb(0.11, 0.42, 0.23);
  let y = ctx.y();
  fact(ctx, "Date", "date", 48, y - 40, 196);
  fact(ctx, "Account", "which", 256, y - 40, 308);
  fact(ctx, "Prepared by", "by", 48, y - 88, 516);
  y -= 126;
  ctx.page.drawRectangle({ x: 48, y: y - 8, width: 516, height: 36, color: navy });
  ctx.page.drawText("Beginning balance", { x: 58, y: y + 6, size: 11, font: ctx.bold, color: rgb(1, 1, 1) });
  text(ctx, "start", 400, y - 2, 148, 20);
  y -= 52;
  label(ctx, "Income", 48, y, 12);
  y -= 16;
  ctx.page.drawText("What", { x: 48, y: y, size: 9, font: ctx.bold, color: muted });
  ctx.page.drawText("Amount", { x: 450, y: y, size: 9, font: ctx.bold, color: muted });
  y -= 8;
  for (let i = 1; i <= 4; i++) {
    y -= 26;
    text(ctx, "in-what-" + i, 48, y, 380, 18);
    text(ctx, "in-amount-" + i, 440, y, 124, 18);
  }
  y -= 22;
  ctx.page.drawText("Total income: add the income amounts.", { x: 48, y: y, size: 9, font: ctx.font, color: muted });
  y -= 28;
  label(ctx, "Expenses", 48, y, 12);
  y -= 16;
  ctx.page.drawText("What", { x: 48, y: y, size: 9, font: ctx.bold, color: muted });
  ctx.page.drawText("Amount", { x: 450, y: y, size: 9, font: ctx.bold, color: muted });
  y -= 8;
  for (let i = 1; i <= 4; i++) {
    y -= 26;
    text(ctx, "out-what-" + i, 48, y, 380, 18);
    text(ctx, "out-amount-" + i, 440, y, 124, 18);
  }
  y -= 22;
  ctx.page.drawText("Total expenses: add the expense amounts.", { x: 48, y: y, size: 9, font: ctx.font, color: muted });
  y -= 36;
  ctx.page.drawRectangle({ x: 48, y: y - 8, width: 516, height: 36, color: green });
  ctx.page.drawText("Ending balance", { x: 58, y: y + 6, size: 11, font: ctx.bold, color: rgb(1, 1, 1) });
  text(ctx, "left", 400, y - 2, 148, 20);
  y -= 28;
  ctx.page.drawText("By hand: ending balance = beginning balance + income - expenses.", { x: 48, y: y, size: 9, font: ctx.font, color: ink });
  ctx.page = ctx.pdf.addPage([612, 792]);
  y = 740;
  y = section(ctx, "Note", ["note"], y, 80, "Prints " + boxFit(516, 80).lines + " lines. Text past this box is not kept.");
  fact(ctx, "Treasurer", "signed", 48, y - 48, 240);
  return ctx.pdf;
}

async function fundraiser() {
  const ctx = await start("Fundraising report");
  let y = ctx.y();
  fact(ctx, "Date", "date", 48, y - 40, 220);
  y -= 64;
  y = section(ctx, "Fundraiser name", ["name"], y, 32);
  y = section(ctx, "Gross revenue", ["came"], y, 28);
  y = section(ctx, "Total expenses", ["cost"], y, 28);
  label(ctx, "Net profit", 48, y, 11);
  y -= 18;
  text(ctx, "left", 48, y - 20, 200, 18);
  y -= 36;
  ctx.page.drawText("By hand: net profit = gross revenue - total expenses.", { x: 48, y: y, size: 9, font: ctx.font, color: ink });
  y -= 28;
  y = section(ctx, "Where the profit goes", ["goes"], y, 32);
  label(ctx, "Products — optional. Leave blank for a restaurant night.", 48, y, 10);
  y -= 16;
  ctx.page.drawText("Product", { x: 48, y: y, size: 9, font: ctx.bold, color: muted });
  ctx.page.drawText("Selling price", { x: 294, y: y, size: 9, font: ctx.bold, color: muted });
  ctx.page.drawText("Vendor cost", { x: 398, y: y, size: 9, font: ctx.bold, color: muted });
  ctx.page.drawText("Quantity", { x: 502, y: y, size: 9, font: ctx.bold, color: muted });
  y -= 8;
  for (let i = 1; i <= 3; i++) {
    y -= 26;
    text(ctx, "product-" + i, 48, y, 240, 18, 20);
    text(ctx, "price-" + i, 294, y, 98, 18);
    text(ctx, "vendor-" + i, 398, y, 98, 18);
    text(ctx, "qty-" + i, 502, y, 62, 18);
  }
  ctx.page = ctx.pdf.addPage([612, 792]);
  y = 740;
  y = section(ctx, "Note", ["note"], y, 80, "Prints " + boxFit(516, 80).lines + " lines. Text past this box is not kept.");
  fact(ctx, "Signed", "signed", 48, y - 48, 240);
  return ctx.pdf;
}

function motionBlock(ctx, n, y) {
  label(ctx, "Motion " + n, 48, y, 12);
  y -= 16;
  label(ctx, "Motion — this box prints 6 lines. Finish the rest on the continuation page. Keep any dollar limit.", 48, y, 9);
  y -= 90;
  area(ctx, "vote-" + n + "-what", 48, y, 516, linesHeight(6));
  y -= 28;
  fact(ctx, "Proposed by", "vote-" + n + "-by", 48, y - 40, 250);
  fact(ctx, "Seconded by", "vote-" + n + "-second", 314, y - 40, 250);
  y -= 62;
  fact(ctx, "Votes for", "vote-" + n + "-for", 48, y - 40, 160);
  fact(ctx, "Votes against", "vote-" + n + "-against", 220, y - 40, 160);
  fact(ctx, "Abstentions", "vote-" + n + "-abstain", 392, y - 40, 172);
  y -= 62;
  fact(ctx, "Result", "vote-" + n + "-passed", 48, y - 40, 250);
  y -= 58;
  label(ctx, "Notes — prints " + boxFit(516, 40).lines + " lines. Text past the box is not kept.", 48, y, 10);
  y -= 48;
  area(ctx, "vote-" + n + "-note", 48, y, 516, 40);
  return y - 24;
}

async function votes() {
  const ctx = await start("Motions and votes");
  let y = dateRow(ctx, ctx.y());
  y = kindRow(ctx, y);
  y -= 16;
  for (let n = 1; n <= 3; n++) {
    if (n > 1) {
      ctx.page = ctx.pdf.addPage([612, 792]);
      y = 740;
    }
    y = motionBlock(ctx, n, y);
    continuationPage(ctx, "vote-" + n + "-continued");
  }
  return ctx.pdf;
}

async function save(name, pdf) {
  pdf.getForm().updateFieldAppearances(await pdf.embedFont(StandardFonts.Helvetica));
  const bytes = await pdf.save();
  fs.writeFileSync(path.join(outDir, name), bytes);
  console.log(name, bytes.length);
}

(async function () {
  fs.mkdirSync(outDir, { recursive: true });
  await save("meeting-sign-in.pdf", await signIn());
  await save("agenda.pdf", await agenda());
  await save("meeting-notes.pdf", await notes());
  await save("treasurer-report.pdf", await treasurer());
  await save("fundraising-report.pdf", await fundraiser());
  await save("votes.pdf", await votes());
})().catch(function (err) {
  console.error(err);
  process.exit(1);
});
