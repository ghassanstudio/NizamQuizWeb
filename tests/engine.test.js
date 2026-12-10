/**
 * اختبارات محرك الاختبار وبنك الأسئلة.
 * التشغيل: node --test tests/
 */
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { QUESTION_BANK } = require("../js/questions.js");
const Engine = require("../js/engine.js");

function deterministicRandom(seed) {
  let value = seed >>> 0;
  return function () {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

test("بنك الأسئلة: 100 سؤال بالضبط بأرقام متسلسلة وفريدة", () => {
  assert.equal(QUESTION_BANK.length, 100);
  assert.deepEqual(
    QUESTION_BANK.map((q) => q.id).sort((a, b) => a - b),
    Array.from({ length: 100 }, (_, i) => i + 1)
  );
  assert.equal(new Set(QUESTION_BANK.map((q) => q.question)).size, 100);
});

test("كل سؤال: 4 خيارات فريدة، إجابة صالحة، شرح ومرجع كاملان", () => {
  for (const q of QUESTION_BANK) {
    assert.equal(q.options.length, 4, `Q${q.id} options`);
    assert.equal(new Set(q.options).size, 4, `Q${q.id} distinct options`);
    assert.ok(q.answer >= 0 && q.answer <= 3, `Q${q.id} answer index`);
    assert.ok(q.question.trim().length > 0, `Q${q.id} text`);
    assert.ok(q.section.trim().length > 0, `Q${q.id} section`);
    assert.ok(q.explanation.trim().length > 0, `Q${q.id} explanation`);
    assert.ok(q.reference.trim().length > 0, `Q${q.id} reference`);
  }
});

test("بناء الاختبار دون خلط: الترتيب الأصلي وخيارات مرتبة", () => {
  const quiz = Engine.buildQuiz(QUESTION_BANK, {
    shuffleQuestions: false,
    shuffleOptions: false
  });
  assert.deepEqual(quiz.map((e) => e.questionId), Array.from({ length: 100 }, (_, i) => i + 1));
  for (const entry of quiz) {
    assert.deepEqual(entry.optionOrder, [0, 1, 2, 3]);
  }
});

test("الخلط العشوائي يحافظ على ربط الإجابة الصحيحة بالخيار الصحيح", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const quiz = Engine.buildQuiz(QUESTION_BANK, {
      shuffleQuestions: true,
      shuffleOptions: true,
      random: deterministicRandom(seed)
    });
    assert.equal(quiz.length, 100);
    assert.equal(new Set(quiz.map((e) => e.questionId)).size, 100);
    for (const entry of quiz) {
      const question = Engine.questionById(QUESTION_BANK, entry.questionId);
      assert.deepEqual(entry.optionOrder.slice().sort(), [0, 1, 2, 3]);
      const correctDisplay = entry.optionOrder.indexOf(question.answer);
      assert.ok(correctDisplay >= 0 && correctDisplay <= 3);
      assert.equal(
        question.options[entry.optionOrder[correctDisplay]],
        question.options[question.answer]
      );
    }
  }
});

test("بناء اختبار محدود بالأسئلة الخاطئة فقط", () => {
  const ids = [3, 12, 40, 77, 100];
  const quiz = Engine.buildQuiz(QUESTION_BANK, {
    onlyIds: ids,
    shuffleQuestions: true,
    shuffleOptions: true,
    random: deterministicRandom(7)
  });
  assert.equal(quiz.length, ids.length);
  assert.deepEqual(quiz.map((e) => e.questionId).sort((a, b) => a - b), ids);
});

test("الإجابة: تصحيح فوري، منع التكرار، ورفض الفهرس غير الصالح", () => {
  const quiz = Engine.buildQuiz(QUESTION_BANK, {
    shuffleQuestions: false,
    shuffleOptions: true,
    random: deterministicRandom(3)
  });
  let session = Engine.createSession(quiz);
  const current = Engine.currentQuestion(QUESTION_BANK, session);

  assert.equal(Engine.selectAnswer(QUESTION_BANK, session, -1), null);
  assert.equal(Engine.selectAnswer(QUESTION_BANK, session, 4), null);

  const wrongDisplay = (current.correctDisplayIndex + 1) % 4;
  const outcome = Engine.selectAnswer(QUESTION_BANK, session, wrongDisplay);
  assert.ok(outcome);
  assert.equal(outcome.record.correct, false);
  session = outcome.session;

  assert.ok(Engine.currentAnswer(session));
  assert.equal(Engine.selectAnswer(QUESTION_BANK, session, current.correctDisplayIndex), null);
});

test("النتيجة والنسبة وقائمة الأخطاء", () => {
  const quiz = Engine.buildQuiz(QUESTION_BANK, {
    shuffleQuestions: false,
    shuffleOptions: false
  });
  let session = Engine.createSession(quiz.slice(0, 4));

  for (let i = 0; i < 4; i++) {
    const current = Engine.currentQuestion(QUESTION_BANK, session);
    const display = i < 3 ? current.correctDisplayIndex : (current.correctDisplayIndex + 1) % 4;
    session = Engine.selectAnswer(QUESTION_BANK, session, display).session;
    if (i < 3) session = Engine.nextQuestion(session);
  }

  assert.equal(Engine.score(session), 3);
  assert.equal(Engine.percentage(session), 75);
  assert.equal(Engine.mistakes(session).length, 1);
  assert.equal(Engine.mistakes(session)[0].questionId, session.quiz[3].questionId);
});

test("الاحتفال بعد كل 10 إجابات صحيحة فقط", () => {
  const quiz = Engine.buildQuiz(QUESTION_BANK, {
    shuffleQuestions: false,
    shuffleOptions: false
  });
  let session = Engine.createSession(quiz);
  for (let i = 0; i < 10; i++) {
    const current = Engine.currentQuestion(QUESTION_BANK, session);
    session = Engine.selectAnswer(QUESTION_BANK, session, current.correctDisplayIndex).session;
    if (i < 9) {
      assert.equal(Engine.shouldCelebrate(session), false);
      session = Engine.nextQuestion(session);
    }
  }
  assert.equal(Engine.shouldCelebrate(session), true);
});

test("استعادة جلسة محفوظة: نفس الأسئلة والترتيب والإجابات", () => {
  let session = Engine.createSession(
    Engine.buildQuiz(QUESTION_BANK, {
      shuffleQuestions: true,
      shuffleOptions: true,
      random: deterministicRandom(11)
    })
  );
  const current = Engine.currentQuestion(QUESTION_BANK, session);
  session = Engine.selectAnswer(QUESTION_BANK, session, current.correctDisplayIndex).session;
  session = Engine.nextQuestion(session);

  const raw = JSON.parse(JSON.stringify(session));
  const restored = Engine.validateSession(QUESTION_BANK, raw);
  assert.ok(restored);
  assert.deepEqual(restored, session);
});

test("رفض الجلسات التالفة أو غير الصالحة", () => {
  assert.equal(Engine.validateSession(QUESTION_BANK, null), null);
  assert.equal(Engine.validateSession(QUESTION_BANK, {}), null);
  assert.equal(Engine.validateSession(QUESTION_BANK, { quiz: [] }), null);
  assert.equal(
    Engine.validateSession(QUESTION_BANK, {
      quiz: [{ questionId: 999, optionOrder: [0, 1, 2, 3] }],
      currentIndex: 0,
      answers: []
    }),
    null
  );
  assert.equal(
    Engine.validateSession(QUESTION_BANK, {
      quiz: [{ questionId: 1, optionOrder: [0, 0, 1, 2] }],
      currentIndex: 0,
      answers: []
    }),
    null
  );

  const fixed = Engine.validateSession(QUESTION_BANK, {
    quiz: [{ questionId: 1, optionOrder: [3, 2, 1, 0] }],
    currentIndex: 99,
    answers: [
      { questionId: 1, selectedOriginalIndex: 2, correct: true },
      { questionId: 1, selectedOriginalIndex: 9, correct: true }
    ]
  });
  assert.ok(fixed);
  assert.equal(fixed.currentIndex, 0);
  assert.equal(fixed.answers.length, 1);
});
