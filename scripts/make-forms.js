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

function area(ctx, name, x, y, w, h, cap) {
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
  const lines = Math.max(1, Math.floor(h / 12));
  const fit = Math.max(80, Math.floor((w - 8) / 5.4) * lines);
  field.setMaxLength(cap || fit);
  return field;
}

function section(ctx, words, names, y, tall) {
  label(ctx, words, 48, y, 11);
  y -= 16;
  names.forEach(function (name) {
    const h = tall || 28;
    y -= h + 8;
    if (tall) area(ctx, name, 48, y, 516, h);
    else text(ctx, name, 48, y, 516, 18);
  });
  return y - 20;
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
  noteLine(ctx, "If a line fills up, finish it under Continuation. Keep any dollar amount in the text.", 48, y);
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
    y = section(ctx, block[0], block[1], y, 24);
  });
  ctx.page = ctx.pdf.addPage([612, 792]);
  y = 740;
  label(ctx, "Continuation — if a line above was cut off, finish it here. Keep any dollar amount.", 48, y, 10);
  area(ctx, "continued", 48, y - 160, 516, 146, 1500);
  return ctx.pdf;
}

async function notes() {
  const ctx = await start("Meeting notes");
  let y = ctx.y();
  fact(ctx, "Date", "date", 48, y - 40, 140);
  fact(ctx, "Started", "started", 200, y - 40, 100);
  fact(ctx, "Ended", "ended", 312, y - 40, 100);
  fact(ctx, "Number present", "present", 424, y - 40, 140);
  y -= 68;
  fact(ctx, "Led by", "led", 48, y - 40, 240);
  fact(ctx, "Secretary", "secretary", 304, y - 40, 260);
  y -= 90;
  y = kindRow(ctx, y);
  y -= 12;
  noteLine(ctx, "If a note fills its box, finish it in Continuation. Keep any dollar amount in the text.", 48, y);
  y -= 20;
  y = section(ctx, "Call to order", ["call"], y, 36);
  label(ctx, "Minutes from the last meeting", 48, y, 11);
  y -= 28;
  check(ctx, "minutes-approved", 48, y);
  ctx.page.drawText("Approved", { x: 66, y: y + 1, size: 10, font: ctx.font, color: ink });
  check(ctx, "minutes-corrected", 190, y);
  ctx.page.drawText("Corrected", { x: 208, y: y + 1, size: 10, font: ctx.font, color: ink });
  y -= 28;
  y = section(ctx, "Notes", ["minutes"], y, 48);
  y = section(ctx, "Old business", ["old-1"], y, 40);
  y = section(ctx, "New business", ["new-1"], y, 40);
  if (y < 180) {
    ctx.page = ctx.pdf.addPage([612, 792]);
    y = 740;
  }
  y = section(ctx, "Announcements", ["announcements"], y, 40);
  y = section(ctx, "Adjourn", ["adjourn"], y, 28);
  label(ctx, "Continuation — if a note above was cut off, finish it here. Keep any dollar amount.", 48, y, 10);
  area(ctx, "continued", 48, y - 90, 516, 80, 1500);
  y -= 112;
  fact(ctx, "Next meeting", "next", 48, y - 40, 250);
  fact(ctx, "Secretary signature", "secretary-sign", 320, y - 40, 244);
  return ctx.pdf;
}

async function treasurer() {
  const ctx = await start("Treasurer report");
  const navy = rgb(0, 0.16, 0.57);
  const green = rgb(0.11, 0.42, 0.23);
  let y = ctx.y();
  fact(ctx, "Date", "date", 48, y - 40, 150);
  fact(ctx, "Account", "which", 214, y - 40, 160);
  fact(ctx, "Prepared by", "by", 390, y - 40, 174);
  y -= 78;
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
  y = section(ctx, "Note", ["note"], y, 80);
  fact(ctx, "Treasurer", "signed", 48, y - 48, 240);
  return ctx.pdf;
}

async function fundraiser() {
  const ctx = await start("Fundraising report");
  let y = ctx.y();
  fact(ctx, "Date", "date", 48, y - 40, 180);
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
  ctx.page.drawText("Selling price", { x: 220, y: y, size: 9, font: ctx.bold, color: muted });
  ctx.page.drawText("Vendor cost", { x: 340, y: y, size: 9, font: ctx.bold, color: muted });
  ctx.page.drawText("Quantity", { x: 470, y: y, size: 9, font: ctx.bold, color: muted });
  y -= 8;
  for (let i = 1; i <= 3; i++) {
    y -= 26;
    text(ctx, "product-" + i, 48, y, 160, 18);
    text(ctx, "price-" + i, 220, y, 100, 18);
    text(ctx, "vendor-" + i, 340, y, 110, 18);
    text(ctx, "qty-" + i, 470, y, 94, 18);
  }
  ctx.page = ctx.pdf.addPage([612, 792]);
  y = 740;
  y = section(ctx, "Note", ["note"], y, 80);
  fact(ctx, "Signed", "signed", 48, y - 48, 240);
  return ctx.pdf;
}

function motionBlock(ctx, n, y) {
  label(ctx, "Motion " + n, 48, y, 12);
  y -= 16;
  label(ctx, "Motion — if this fills up, finish it in Continuation below. Keep any dollar limit.", 48, y, 9);
  y -= 86;
  area(ctx, "vote-" + n + "-what", 48, y, 516, 80);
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
  label(ctx, "Continuation of motion " + n, 48, y, 10);
  y -= 64;
  area(ctx, "vote-" + n + "-continued", 48, y, 516, 56, 1500);
  y -= 22;
  label(ctx, "Notes", 48, y, 10);
  y -= 48;
  area(ctx, "vote-" + n + "-note", 48, y, 516, 40);
  return y - 24;
}

async function votes() {
  const ctx = await start("Motions and votes");
  let y = dateRow(ctx, ctx.y());
  y = kindRow(ctx, y);
  y -= 16;
  y = motionBlock(ctx, 1, y);
  ctx.page = ctx.pdf.addPage([612, 792]);
  y = 740;
  label(ctx, "Additional motions", 48, y, 12);
  y -= 22;
  y = motionBlock(ctx, 2, y);
  if (y < 280) {
    ctx.page = ctx.pdf.addPage([612, 792]);
    y = 740;
  }
  motionBlock(ctx, 3, y);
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
