// Regression check for the lesson organizer. Run: node tests/organizer.check.js
// Loads assets/js/app.js with a stubbed browser and runs it on the Day 3 fixture.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const root = path.join(__dirname, "..");
const stub = () => new Proxy(function () {}, {
  get: (_t, key) => (key === Symbol.toPrimitive ? () => "" : key === "then" ? undefined : key === "length" ? 0 : stub()),
  apply: () => stub(), construct: () => stub(), set: () => true, has: () => true
});
const context = vm.createContext({
  console: { log() {}, error() {}, warn() {} }, setTimeout, clearTimeout,
  requestAnimationFrame: (callback) => setTimeout(callback, 0),
  Promise, Intl, URL, Date, Math, JSON, Array, Object, String, Number, RegExp, Map, Set, Error, parseInt, parseFloat, isNaN
});
context.window = new Proxy({ setTimeout, matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {}, location: { href: "" } },
  { get: (target, key) => (key in target ? target[key] : stub()) });
Object.assign(context, { document: stub(), navigator: stub(), localStorage: stub(), indexedDB: undefined, history: stub(), location: { href: "", search: "" } });
try { vm.runInContext(fs.readFileSync(path.join(root, "assets/js/app.js"), "utf8"), context, { filename: "app.js" }); } catch (error) { /* DOM bootstrap errors are irrelevant here */ }

const source = fs.readFileSync(path.join(__dirname, "fixtures/day3-lesson.md"), "utf8");

(async () => {
  const header = vm.runInContext("parseLessonHeader", context)(source);
  const blocks = await vm.runInContext("buildStructuredContent", context)(source, () => {});
  const visible = blocks.filter((block) => block.type !== "separator");
  const failures = [];
  const check = (name, fn) => { try { fn(); } catch (error) { failures.push(name + " -> " + error.message.split("\n")[0]); } };

  check("lesson header: day, level, chapter and clean topic", () => {
    assert.strictEqual(header.day, "3");
    assert.strictEqual(header.level, "A1+");
    assert.strictEqual(header.chapter, "Kapitel 1");
    assert.ok(header.topic.startsWith("الهوايات") && !/\*/.test(header.topic), "topic: " + header.topic);
  });

  const sections = [
    ["### 1. النص الألماني", "reading"], ["### 2. تحليل النص جملة بجملة", "sentence-analysis"],
    ["### 3. الترجمة الكاملة للنص", "translation"], ["### 4. شرح الصفات وتصريفها", "adjectives"],
    ["### 5. شرح القواعد", "grammar"], ["### 6. تحليل المفردات", "vocabulary"],
    ["### 7. أهم التعبيرات", "phrases"], ["### 8. كويز يومي", "exercises"], ["### 9. تدريب المحادثة", "speaking"]
  ];
  sections.forEach(([prefix, kind]) => check("section heading " + prefix + " -> " + kind, () => {
    const block = visible.find((item) => item.type === "heading" && item.sourceText.startsWith(prefix));
    assert.ok(block, "heading block not found");
    assert.strictEqual(block.category, kind);
  }));

  check("every block after the first section heading has a section (no 'general')", () => {
    const firstHeading = visible.findIndex((item) => item.type === "heading");
    const general = visible.slice(firstHeading).filter((item) => item.category === "general");
    assert.strictEqual(general.length, 0, general.length + " blocks still general, first: " + JSON.stringify(general[0]?.sourceText.slice(0, 50)));
  });

  const satzHeadings = visible.filter((item) => /^#{1,6}\s*Satz\s*\d+/i.test(item.sourceText));
  check("six Satz units, each in sentence-analysis with its own unit id", () => {
    assert.strictEqual(satzHeadings.length, 6);
    assert.ok(satzHeadings.every((item) => item.category === "sentence-analysis"));
    assert.strictEqual(new Set(visible.map((item) => item.sentenceUnitId).filter(Boolean)).size, 6);
  });

  const analysis = visible.filter((item) => item.type === "sentence-analysis");
  const partTypes = analysis.flatMap((item) => (item.parts || []).map((part) => part.type));
  check("each Satz unit has sentence, translation, vocabulary and examples parts (and only 6 sentence parts)", () => {
    const unitIds = [...new Set(analysis.map((item) => item.sentenceUnitId).filter(Boolean))];
    assert.strictEqual(unitIds.length, 6);
    unitIds.forEach((id) => {
      const types = new Set(analysis.filter((item) => item.sentenceUnitId === id).flatMap((item) => (item.parts || []).map((part) => part.type)));
      ["sentence", "translation", "vocabulary", "examples"].forEach((type) => assert.ok(types.has(type), "unit " + id + " is missing " + type));
    });
    assert.strictEqual(partTypes.filter((value) => value === "sentence").length, 6, "sentence parts: " + partTypes.filter((value) => value === "sentence").length);
  });

  check("quiz, answer key and speaking blocks are categorized", () => {
    assert.ok(visible.some((item) => item.category === "exercises" && /Answer Key/.test(item.sourceText)));
    assert.ok(visible.some((item) => item.category === "speaking" && /Welche Sprachen/.test(item.sourceText)));
    assert.ok(visible.some((item) => item.category === "progress" && /Study Days/.test(item.sourceText)));
  });

  check("exactly 21 headings: 9 sections + 6 Satz + 3 grammar topics + Answer Key + 2 progress lines (no false headings)", () => {
    assert.strictEqual(visible.filter((item) => item.type === "heading").length, 21);
  });

  check("source integrity: all blocks together equal the original text exactly", () => {
    assert.strictEqual(blocks.map((block) => block.sourceText).join(""), source);
  });

  // Day 2 is plain text (no "#", no blank lines): numbered sections must still end the sentence analysis.
  const source2 = fs.readFileSync(path.join(__dirname, "fixtures/day2-lesson.txt"), "utf8");
  const blocks2 = await vm.runInContext("buildStructuredContent", context)(source2, () => {});
  const visible2 = blocks2.filter((block) => block.type !== "separator");
  check("day 2 (plain text): sections 3-9, Answer Key and Study Days are recognized after Satz 6", () => {
    const expected = { "3. الترجمة الكاملة": "translation", "4. شرح الصفات": "adjectives", "5. شرح القواعد": "grammar", "6. تحليل المفردات": "vocabulary",
      "7. أهم التعبيرات": "phrases", "8. كويز": "exercises", "Answer Key": "exercises", "9. تدريب المحادثة": "speaking", "Study Days": "progress" };
    Object.entries(expected).forEach(([text, kind]) => {
      const heading = visible2.find((block) => block.type === "heading" && block.sourceText.startsWith(text));
      assert.ok(heading, "missing heading " + text);
      assert.strictEqual(heading.category, kind, text);
    });
    assert.strictEqual(visible2.filter((block) => block.type === "sentence-analysis").length, 6);
    visible2.filter((block) => block.type === "sentence-analysis").forEach((block) => assert.strictEqual(block.parts.length, 4));
  });
  check("day 2 source integrity", () => {
    assert.strictEqual(blocks2.map((block) => block.sourceText).join(""), source2);
  });

  check("backup: keeps valid projects, rejects junk", () => {
    const parse = vm.runInContext("parseBackup", context);
    const good = JSON.stringify({ app: "deutsch-study-studio", projects: [{ id: "a", title: "T", originalContent: "x", updatedAt: 5 }, { id: 7 }, null] });
    const result = parse(good);
    assert.strictEqual(result.projects.length, 1);
    assert.strictEqual(result.skipped, 2);
    assert.strictEqual(result.projects[0].originalContent, "x");
    assert.throws(() => parse("not json"));
    assert.throws(() => parse(JSON.stringify({ app: "other", projects: [] })));
  });

  if (failures.length) {
    console.log("FAIL (" + failures.length + " of " + (sections.length + 8) + " checks)");
    failures.forEach((message) => console.log(" - " + message));
    process.exit(1);
  }
  console.log("OK: all checks passed (" + visible.length + " blocks)");
})().catch((error) => { console.log("ERROR", error.stack); process.exit(2); });
