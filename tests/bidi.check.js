// Run: node tests/bidi.check.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const context = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, "../assets/js/bidi.js"), "utf8") + "\nthis.splitLatinRuns = splitLatinRuns; this.parseMarkdownDisplay = parseMarkdownDisplay;", context);
const split = (text) => context.splitLatinRuns(text).map((p) => (p.latin ? "[" + p.text + "]" : p.text)).join("");

const cases = [
  // [input, expected with [] around the runs that must become LTR isolates]
  ["مثال جديد: Nachdem ich die E-Mail gelesen hatte, habe ich sofort geantwortet. (بعد أن قرأتُ)", "مثال جديد: [Nachdem ich die E-Mail gelesen hatte, habe ich sofort geantwortet.] (بعد أن قرأتُ)"],
  ["مثال من النص: *„Nachdem wir begrüßt hatten, haben wir geplaudert.“*", "مثال من النص: [*„Nachdem wir begrüßt hatten, haben wir geplaudert.“*]"],
  ["الكلمة (Pl.: die Treffen) اللقاء", "الكلمة [(Pl.: die Treffen)] اللقاء"],
  ["يأخذ (يأخذ Akkusativ / Partizip II: zubereitet).", "يأخذ (يأخذ [Akkusativ / Partizip II: zubereitet])."],
  ["شرح القواعد (Grammatik)", "شرح القواعد [(Grammatik)]"],
  ["الماضي مع „nachdem“ (بعد أن)", "الماضي مع [„nachdem“] (بعد أن)"],
  ["Ich spreche Deutsch.", "Ich spreche Deutsch."],
  ["مفردات فقط بدون لاتيني", "مفردات فقط بدون لاتيني"]
];
const failures = [];
cases.forEach(([input, expected]) => {
  const actual = split(input);
  if (actual !== expected) failures.push("input:    " + input + "\n  expected: " + expected + "\n  actual:   " + actual);
  const rejoined = context.splitLatinRuns(input).map((p) => p.text).join("");
  if (rejoined !== input) failures.push("text changed for: " + input);
});
if (failures.length) { console.log("FAIL (" + failures.length + ")\n" + failures.join("\n")); process.exit(1); }
console.log("OK: " + cases.length + " bidi cases, text always preserved");

// display-only markdown
const md = (t) => context.parseMarkdownDisplay(t).map((r) => (r.bold ? "<b>" + r.text + "</b>" : r.italic ? "<i>" + r.text + "</i>" : r.text)).join("");
assert.strictEqual(md("#### Satz 1"), "Satz 1");
assert.strictEqual(md("a **fett** und *kursiv* b"), "a <b>fett</b> und <i>kursiv</i> b");
assert.strictEqual(md("x\n---\ny"), "x\ny");
assert.strictEqual(md("* Punkt eins\n* Punkt zwei"), "• Punkt eins\n• Punkt zwei");
assert.strictEqual(md("2 * 3 = 6"), "2 * 3 = 6");
console.log("OK: markdown display cases");
