const fs = require("fs");
const path = require("path");
const { PDFDocument, StandardFonts, rgb } = require("/tmp/pdfgen/node_modules/pdf-lib");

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

function text(ctx, name, x, y, w, h) {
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
  label(ctx, "Kind of meeting", 48, y + 1, 10);
  const kinds = [["Regular", "kind-regular"], ["March", "kind-march"], ["Special", "kind-special"]];
  let x = 160;
  kinds.forEach(function (item) {
    check(ctx, item[1], x, y);
    ctx.page.drawText(item[0], { x: x + 16, y: y + 1, size: 10, font: ctx.font, color: ink });
    x += 88;
  });
}

function fact(ctx, words, name, x, y, w) {
  label(ctx, words, x, y + 16, 10);
  text(ctx, name, x, y, w, 16);
}

function section(ctx, words, names, y) {
  label(ctx, words, 48, y + 2, 11);
  y -= 6;
  names.forEach(function (name) {
    y -= 20;
    text(ctx, name, 48, y, 516, 16);
  });
  return y - 10;
}

async function signIn() {
  const ctx = await start("Meeting sign-in");
  let y = ctx.y();
  fact(ctx, "Date", "date", 48, y - 32, 180);
  kindRow(ctx, y - 8);
  y -= 58;
  label(ctx, "Name", 48, y, 11);
  y -= 4;
  for (let i = 1; i <= 20; i++) {
    y -= 24;
    ctx.page.drawText(String(i), { x: 48, y: y + 3, size: 10, font: ctx.font, color: muted });
    text(ctx, "name-" + i, 70, y, 494, 16);
  }
  return ctx.pdf;
}

async function agenda() {
  const ctx = await start("Agenda");
  let y = ctx.y();
  fact(ctx, "Date", "date", 48, y - 32, 180);
  kindRow(ctx, y - 8);
  y -= 64;
  y = section(ctx, "Call to order", ["call"], y);
  y = section(ctx, "Minutes from the last meeting", ["minutes"], y);
  y = section(ctx, "Old business", ["old-1", "old-2", "old-3"], y);
  y = section(ctx, "New business", ["new-1", "new-2", "new-3"], y);
  y = section(ctx, "Announcements", ["announcements-1", "announcements-2", "announcements-3"], y);
  section(ctx, "Adjourn", ["adjourn"], y);
  return ctx.pdf;
}

async function notes() {
  const ctx = await start("Meeting notes");
  let y = ctx.y();
  fact(ctx, "Date", "date", 48, y - 32, 150);
  fact(ctx, "Started", "started", 214, y - 32, 110);
  fact(ctx, "Ended", "ended", 340, y - 32, 110);
  fact(ctx, "Number present", "present", 466, y - 32, 98);
  y -= 54;
  fact(ctx, "Led by", "led", 48, y - 32, 240);
  fact(ctx, "Secretary", "secretary", 304, y - 32, 260);
  y -= 52;
  kindRow(ctx, y);
  y -= 28;
  y = section(ctx, "Call to order", ["call"], y);
  label(ctx, "Minutes from the last meeting", 48, y + 2, 11);
  check(ctx, "minutes-approved", 250, y);
  ctx.page.drawText("Approved", { x: 266, y: y + 1, size: 10, font: ctx.font, color: ink });
  check(ctx, "minutes-corrected", 340, y);
  ctx.page.drawText("Corrected", { x: 356, y: y + 1, size: 10, font: ctx.font, color: ink });
  y -= 26;
  text(ctx, "minutes", 48, y, 516, 16);
  y -= 16;
  y = section(ctx, "Old business", ["old-1", "old-2", "old-3"], y);
  y = section(ctx, "New business", ["new-1", "new-2", "new-3"], y);
  y = section(ctx, "Announcements", ["announcements-1", "announcements-2", "announcements-3"], y);
  y = section(ctx, "Adjourn", ["adjourn"], y);
  fact(ctx, "Next meeting", "next", 48, y - 32, 250);
  fact(ctx, "Secretary signature", "secretary-sign", 320, y - 32, 244);
  return ctx.pdf;
}

async function treasurer() {
  const ctx = await start("Treasurer report");
  const navy = rgb(0, 0.16, 0.57);
  const green = rgb(0.11, 0.42, 0.23);
  let y = ctx.y();
  fact(ctx, "Date", "date", 48, y - 32, 150);
  fact(ctx, "Account", "account", 214, y - 32, 160);
  fact(ctx, "Prepared by", "by", 390, y - 32, 174);
  y -= 62;
  ctx.page.drawRectangle({ x: 48, y: y - 6, width: 516, height: 28, color: navy });
  ctx.page.drawText("Money at the start", { x: 58, y: y + 2, size: 11, font: ctx.bold, color: rgb(1, 1, 1) });
  text(ctx, "start", 430, y - 2, 120, 18);
  y -= 40;
  label(ctx, "Money in", 48, y, 12);
  ctx.page.drawText("What", { x: 48, y: y - 14, size: 9, font: ctx.bold, color: muted });
  ctx.page.drawText("Amount", { x: 450, y: y - 14, size: 9, font: ctx.bold, color: muted });
  y -= 18;
  for (let i = 1; i <= 4; i++) {
    y -= 22;
    text(ctx, "in-what-" + i, 48, y, 380, 16);
    text(ctx, "in-amount-" + i, 440, y, 124, 16);
  }
  y -= 28;
  label(ctx, "Money out", 48, y, 12);
  ctx.page.drawText("What", { x: 48, y: y - 14, size: 9, font: ctx.bold, color: muted });
  ctx.page.drawText("Amount", { x: 450, y: y - 14, size: 9, font: ctx.bold, color: muted });
  y -= 18;
  for (let i = 1; i <= 4; i++) {
    y -= 22;
    text(ctx, "out-what-" + i, 48, y, 380, 16);
    text(ctx, "out-amount-" + i, 440, y, 124, 16);
  }
  y -= 36;
  ctx.page.drawRectangle({ x: 48, y: y - 6, width: 516, height: 28, color: green });
  ctx.page.drawText("Money left", { x: 58, y: y + 2, size: 11, font: ctx.bold, color: rgb(1, 1, 1) });
  text(ctx, "left", 430, y - 2, 120, 18);
  y -= 36;
  y = section(ctx, "Note", ["note-1", "note-2"], y);
  fact(ctx, "Treasurer", "signed", 48, y - 32, 240);
  return ctx.pdf;
}

async function fundraiser() {
  const ctx = await start("Fundraising report");
  let y = ctx.y();
  fact(ctx, "Date", "date", 48, y - 32, 180);
  y -= 58;
  y = section(ctx, "What it was", ["name"], y);
  y = section(ctx, "Money that came in", ["came"], y);
  y = section(ctx, "What it cost", ["cost"], y);
  y = section(ctx, "Money left", ["left"], y);
  y = section(ctx, "Where this money goes", ["goes"], y);
  y = section(ctx, "Note", ["note-1", "note-2"], y);
  fact(ctx, "Signed", "signed", 48, y - 32, 240);
  return ctx.pdf;
}

function voteBlock(ctx, n, y) {
  label(ctx, "Vote " + n, 48, y + 2, 12);
  y -= 18;
  y = section(ctx, "What was voted", ["vote-" + n + "-what"], y);
  fact(ctx, "For", "vote-" + n + "-for", 48, y - 32, 140);
  fact(ctx, "Against", "vote-" + n + "-against", 210, y - 32, 140);
  fact(ctx, "Passed", "vote-" + n + "-passed", 372, y - 32, 192);
  return y - 56;
}

async function votes() {
  const ctx = await start("Votes");
  let y = ctx.y();
  fact(ctx, "Date", "date", 48, y - 32, 180);
  kindRow(ctx, y - 8);
  y -= 70;
  y = voteBlock(ctx, 1, y);
  voteBlock(ctx, 2, y);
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
