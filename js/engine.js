/**
 * محرك الاختبار: منطق خالص بلا اعتماد على الواجهة أو المتصفح،
 * لذلك يعمل في المتصفح وفي اختبارات Node.js.
 */
(function (root) {
  "use strict";

  var CELEBRATION_INTERVAL = 10;

  /** مولّد أرقام عشوائي افتراضي (يمكن استبداله في الاختبارات لتكرار النتائج). */
  function defaultRandom() {
    return Math.random();
  }

  /** خلط مصفوفة بخوارزمية Fisher–Yates مع إرجاع نسخة جديدة. */
  function shuffled(list, random) {
    var rnd = random || defaultRandom;
    var copy = list.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  /**
   * بناء جلسة اختبار من بنك الأسئلة.
   *
   * optionOrder يحفظ الربط: كل عنصر هو فهرس الخيار الأصلي في هذا الموضع،
   * لذلك يبقى التصحيح صحيحاً مهما تغيّر ترتيب الخيارات.
   */
  function buildQuiz(bank, options) {
    var opts = options || {};
    var onlyIds = opts.onlyIds || null;
    var shuffleQs = opts.shuffleQuestions !== false;
    var shuffleOpts = opts.shuffleOptions !== false;
    var rnd = opts.random || defaultRandom;

    var base = bank;
    if (onlyIds) {
      base = bank.filter(function (q) {
        return onlyIds.indexOf(q.id) !== -1;
      });
    }

    var ordered = shuffleQs ? shuffled(base, rnd) : base.slice();
    return ordered.map(function (q) {
      var order = [0, 1, 2, 3];
      if (shuffleOpts) order = shuffled(order, rnd);
      return { questionId: q.id, optionOrder: order };
    });
  }

  /** إنشاء جلسة جديدة من قائمة أسئلة مرتبة. */
  function createSession(quiz) {
    return { quiz: quiz, currentIndex: 0, answers: [] };
  }

  function questionById(bank, id) {
    for (var i = 0; i < bank.length; i++) {
      if (bank[i].id === id) return bank[i];
    }
    return null;
  }

  /** السؤال الحالي ككائن كامل مع الخيارات المرتبة للعرض. */
  function currentQuestion(bank, session) {
    var entry = session.quiz[session.currentIndex];
    if (!entry) return null;
    var question = questionById(bank, entry.questionId);
    if (!question) return null;
    return {
      question: question,
      entry: entry,
      displayedOptions: entry.optionOrder.map(function (originalIndex) {
        return { originalIndex: originalIndex, text: question.options[originalIndex] };
      }),
      correctDisplayIndex: entry.optionOrder.indexOf(question.answer)
    };
  }

  /** الإجابة المسجلة للسؤال الحالي، إن وُجدت. */
  function currentAnswer(session) {
    var entry = session.quiz[session.currentIndex];
    if (!entry) return null;
    for (var i = 0; i < session.answers.length; i++) {
      if (session.answers[i].questionId === entry.questionId) return session.answers[i];
    }
    return null;
  }

  /**
   * اختيار إجابة (فهرس العرض). يعيد { session, record } أو null إذا كانت الإجابة مسجلة سابقاً.
   */
  function selectAnswer(bank, session, displayIndex) {
    var current = currentQuestion(bank, session);
    if (!current) return null;
    if (currentAnswer(session)) return null;
    if (displayIndex < 0 || displayIndex >= current.displayedOptions.length) return null;

    var originalIndex = current.entry.optionOrder[displayIndex];
    var record = {
      questionId: current.question.id,
      selectedOriginalIndex: originalIndex,
      correct: originalIndex === current.question.answer
    };

    var next = copySession(session);
    next.answers = session.answers.concat([record]);
    return { session: next, record: record };
  }

  /**
   * هل حان وقت الاحتفال؟ كل 10 إجابات صحيحة.
   * [lastRecord] إجابة السؤال الأخير: إجابة خاطئة لا تُطلق احتفالاً أبداً
   * حتى لو بقي عدد الإجابات الصحيحة من مضاعفات العشرة.
   */
  function shouldCelebrate(session, lastRecord) {
    if (lastRecord && !lastRecord.correct) return false;
    var correct = session.answers.filter(function (a) {
      return a.correct;
    }).length;
    return correct > 0 && correct % CELEBRATION_INTERVAL === 0;
  }

  function nextQuestion(session) {
    var next = copySession(session);
    if (next.currentIndex < next.quiz.length - 1) {
      next.currentIndex += 1;
    }
    return next;
  }

  function isLastQuestion(session) {
    return session.currentIndex >= session.quiz.length - 1;
  }

  function score(session) {
    return session.answers.filter(function (a) {
      return a.correct;
    }).length;
  }

  function percentage(session) {
    if (!session.quiz.length) return 0;
    return Math.floor((score(session) * 100) / session.quiz.length);
  }

  function mistakes(session) {
    return session.answers
      .filter(function (a) {
        return !a.correct;
      })
      .map(function (a) {
        return { questionId: a.questionId, selectedOriginalIndex: a.selectedOriginalIndex };
      });
  }

  function copySession(session) {
    return {
      quiz: session.quiz.map(function (entry) {
        return { questionId: entry.questionId, optionOrder: entry.optionOrder.slice() };
      }),
      currentIndex: session.currentIndex,
      answers: session.answers.map(function (a) {
        return {
          questionId: a.questionId,
          selectedOriginalIndex: a.selectedOriginalIndex,
          correct: a.correct
        };
      })
    };
  }

  /**
   * التحقق من جلسة محفوظة قبل استعادتها.
   * يعيد الجلسة المنظفة أو null إذا كانت تالفة.
   */
  function validateSession(bank, raw) {
    if (!raw || !Array.isArray(raw.quiz) || raw.quiz.length === 0) return null;
    var validIds = {};
    bank.forEach(function (q) {
      validIds[q.id] = true;
    });

    var quiz = [];
    for (var i = 0; i < raw.quiz.length; i++) {
      var entry = raw.quiz[i];
      if (!entry || !validIds[entry.questionId]) return null;
      var order = entry.optionOrder;
      if (!Array.isArray(order) || order.length !== 4) return null;
      var sorted = order.slice().sort(function (a, b) {
        return a - b;
      });
      if (sorted.join(",") !== "0,1,2,3") return null;
      quiz.push({ questionId: entry.questionId, optionOrder: order.slice() });
    }

    var index = raw.currentIndex;
    if (typeof index !== "number" || index < 0 || index >= quiz.length) index = 0;

    var answers = [];
    if (Array.isArray(raw.answers)) {
      raw.answers.forEach(function (a) {
        if (!a || !validIds[a.questionId]) return;
        if (typeof a.selectedOriginalIndex !== "number" || a.selectedOriginalIndex < 0 || a.selectedOriginalIndex > 3) return;
        answers.push({
          questionId: a.questionId,
          selectedOriginalIndex: a.selectedOriginalIndex,
          correct: !!a.correct
        });
      });
    }

    return { quiz: quiz, currentIndex: index, answers: answers };
  }

  var Engine = {
    CELEBRATION_INTERVAL: CELEBRATION_INTERVAL,
    shuffled: shuffled,
    buildQuiz: buildQuiz,
    createSession: createSession,
    questionById: questionById,
    currentQuestion: currentQuestion,
    currentAnswer: currentAnswer,
    selectAnswer: selectAnswer,
    shouldCelebrate: shouldCelebrate,
    nextQuestion: nextQuestion,
    isLastQuestion: isLastQuestion,
    score: score,
    percentage: percentage,
    mistakes: mistakes,
    copySession: copySession,
    validateSession: validateSession
  };

  root.NizamEngine = Engine;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = Engine;
  }
})(typeof window !== "undefined" ? window : this);
