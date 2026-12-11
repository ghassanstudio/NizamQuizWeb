/**
 * واجهة الموقع: التنقل بين الشاشات، التصحيح الفوري، النتائج،
 * مراجعة الأخطاء، وحفظ التقدم محلياً في المتصفح.
 */
(function () {
  "use strict";

  var Engine = window.NizamEngine;
  var Storage = window.NizamStorage;
  var Effects = window.NizamEffects;
  var BANK = window.QUESTION_BANK;
  var LETTERS = ["أ", "ب", "ج", "د"];

  var state = {
    session: null,
    lastMistakes: [],
    theme: Storage.loadTheme(),
    shuffle: Storage.loadShuffle(),
    reviewReturn: "home",
    celebrationAnswered: 0
  };

  function $(id) {
    return document.getElementById(id);
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function icon(name, className) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", className || "icon");
    svg.setAttribute("aria-hidden", "true");
    var use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", "#icon-" + name);
    svg.appendChild(use);
    return svg;
  }

  function toast(message) {
    var node = $("toast");
    node.textContent = message;
    node.classList.add("is-visible");
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(function () {
      node.classList.remove("is-visible");
    }, 2200);
  }

  // ------------------------------------------------------------------
  // الشاشات
  // ------------------------------------------------------------------

  var SCREENS = ["home", "quiz", "result", "review"];

  function showScreen(name) {
    SCREENS.forEach(function (screen) {
      $( "screen-" + screen).hidden = screen !== name;
    });
    window.scrollTo({ top: 0, behavior: "auto" });
    if (name === "home") renderHome();
    if (name === "quiz") renderQuiz();
    if (name === "result") renderResult();
    if (name === "review") renderReview();
  }

  // ------------------------------------------------------------------
  // المظهر
  // ------------------------------------------------------------------

  function resolvedTheme() {
    if (state.theme === "dark" || state.theme === "light") return state.theme;
    try {
      return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    } catch (e) {
      return "dark";
    }
  }

  function applyTheme() {
    var resolved = resolvedTheme();
    document.documentElement.setAttribute("data-theme", resolved);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", resolved === "light" ? "#F7F1E3" : "#080D1A");
    var labels = { system: "مظهر النظام", dark: "الوضع الداكن", light: "الوضع الفاتح" };
    $("themeLabel").textContent = labels[state.theme] || labels.system;
  }

  function cycleTheme() {
    var order = ["system", "dark", "light"];
    var next = order[(order.indexOf(state.theme) + 1) % order.length];
    state.theme = next;
    Storage.saveTheme(next);
    applyTheme();
  }

  // ------------------------------------------------------------------
  // الرئيسية
  // ------------------------------------------------------------------

  function renderHome() {
    var stats = Storage.loadStats();
    $("statAttempts").textContent = String(stats.attempts);
    $("statBest").textContent = stats.attempts > 0 ? stats.bestPercentage + "%" : "—";
    $("statLast").textContent = stats.attempts > 0 ? stats.lastScore + "/" + stats.lastTotal : "—";

    var saved = state.session;
    var resumeCard = $("resumeCard");
    if (saved) {
      resumeCard.hidden = false;
      var answered = saved.answers.length;
      var total = saved.quiz.length;
      $("resumeText").textContent = "أجبت عن " + answered + " من " + total + " سؤالاً. تابع من حيث توقفت.";
      $("resumeBar").style.width = (total ? Math.round((answered / total) * 100) : 0) + "%";
      $("startButtonLabel").textContent = "اختبار جديد من البداية";
    } else {
      resumeCard.hidden = true;
      $("startButtonLabel").textContent = "ابدأ الاختبار الآن";
    }

    $("reviewSubtitle").textContent = state.lastMistakes.length
      ? state.lastMistakes.length + " سؤال للمراجعة"
      : "لا توجد أخطاء بعد";
    $("reviewButton").disabled = state.lastMistakes.length === 0;

    $("shuffleToggle").checked = state.shuffle;
    $("shuffleHint").textContent = state.shuffle
      ? "مفعّل في كل اختبار جديد"
      : "الترتيب الأصلي للأسئلة";
  }

  // ------------------------------------------------------------------
  // بدء الاختبار واستكماله
  // ------------------------------------------------------------------

  function startNewQuiz(onlyIds) {
    var quiz = Engine.buildQuiz(BANK, {
      onlyIds: onlyIds || null,
      shuffleQuestions: state.shuffle,
      shuffleOptions: state.shuffle
    });
    if (!quiz.length) return;

    state.session = Engine.createSession(quiz);
    state.celebrationAnswered = 0;
    persistSession();
    showScreen("quiz");
  }

  function requestNewQuiz() {
    if (state.session) {
      $("newQuizDialog").showModal();
    } else {
      startNewQuiz();
    }
  }

  function resumeQuiz() {
    if (!state.session) {
      startNewQuiz();
      return;
    }
    showScreen("quiz");
  }

  function persistSession() {
    if (!state.session) return;
    Storage.saveSession(state.session);
  }

  // ------------------------------------------------------------------
  // شاشة الاختبار
  // ------------------------------------------------------------------

  function renderQuiz() {
    var session = state.session;
    if (!session) {
      showScreen("home");
      return;
    }
    var current = Engine.currentQuestion(BANK, session);
    if (!current) {
      showScreen("home");
      return;
    }

    var total = session.quiz.length;
    var index = session.currentIndex + 1;
    var answered = Engine.currentAnswer(session);

    $("quizCounter").textContent = "السؤال " + index + " من " + total;
    $("quizProgressLabel").textContent = "السؤال " + index + " من " + total;
    $("quizProgressPercent").textContent = Math.round((index / total) * 100) + "%";
    $("quizProgressBar").style.width = (index / total) * 100 + "%";
    $("quizScore").textContent = String(Engine.score(session));

    $("questionNumber").textContent = "السؤال " + current.question.id;
    $("questionSection").textContent = current.question.section;
    $("questionText").textContent = current.question.question;

    renderOptions(current, answered);
    renderExplanation(current, answered);

    var next = $("nextButton");
    next.disabled = !answered;
    $("nextButtonLabel").textContent = Engine.isLastQuestion(session)
      ? "عرض النتيجة النهائية"
      : "السؤال التالي";
  }

  function renderOptions(current, answered) {
    var list = $("optionsList");
    list.innerHTML = "";

    current.displayedOptions.forEach(function (option, displayIndex) {
      var isSelected = answered && answered.selectedOriginalIndex === option.originalIndex;
      var isCorrectOption = displayIndex === current.correctDisplayIndex;

      var button = el("button", "option");
      button.type = "button";
      button.dataset.index = String(displayIndex);

      var badge = el("span", "option-badge", LETTERS[displayIndex] || String(displayIndex + 1));
      var text = el("span", "option-text", option.text);
      button.appendChild(badge);
      button.appendChild(text);

      if (answered) {
        button.disabled = true;
        if (isSelected && isCorrectOption) {
          button.classList.add("is-correct");
          button.appendChild(icon("check", "option-state"));
        } else if (isSelected && !isCorrectOption) {
          button.classList.add("is-wrong");
          button.appendChild(icon("cancel", "option-state"));
        } else if (!isSelected && isCorrectOption) {
          button.classList.add("is-correct");
          button.appendChild(icon("check", "option-state"));
        } else {
          button.classList.add("is-dimmed");
        }
      } else {
        button.addEventListener("click", function () {
          selectOption(displayIndex);
        });
      }

      list.appendChild(button);
    });
  }

  function renderExplanation(current, answered) {
    var card = $("explanationCard");
    if (!answered) {
      card.hidden = true;
      return;
    }
    card.hidden = false;
    var correct = answered.correct;
    card.classList.toggle("is-wrong", !correct);

    $("explanationIcon").innerHTML = "";
    $("explanationIcon").appendChild(icon(correct ? "check" : "cancel"));
    $("explanationTitle").textContent = correct ? "إجابة صحيحة" : "إجابة غير صحيحة";

    var correctBox = $("correctAnswerBox");
    if (correct) {
      correctBox.hidden = true;
    } else {
      correctBox.hidden = false;
      $("correctAnswerText").textContent =
        current.question.options[current.question.answer];
    }

    $("explanationText").textContent = current.question.explanation;
    $("referenceText").textContent = "المرجع: " + current.question.reference;
  }

  function selectOption(displayIndex) {
    var outcome = Engine.selectAnswer(BANK, state.session, displayIndex);
    if (!outcome) return;

    var wasCelebrating = Engine.shouldCelebrate(outcome.session, outcome.record);
    state.session = outcome.session;
    persistSession();

    if (wasCelebrating) {
      Effects.celebrate();
    }

    renderQuiz();
  }

  function nextQuestion() {
    if (!state.session) return;
    if (!Engine.currentAnswer(state.session)) return;

    if (Engine.isLastQuestion(state.session)) {
      finishQuiz();
      return;
    }

    state.session = Engine.nextQuestion(state.session);
    persistSession();
    renderQuiz();
  }

  function finishQuiz() {
    var session = state.session;
    if (!session) return;
    var score = Engine.score(session);
    var total = session.quiz.length;
    var mistakes = Engine.mistakes(session);

    Storage.saveAttempt(score, total, mistakes.length, session.answers);
    state.lastMistakes = mistakes;
    state.session = null;
    Storage.clearSession();
    showScreen("result");
  }

  function exitQuiz() {
    if (state.session) {
      persistSession();
    }
    showScreen("home");
  }

  // ------------------------------------------------------------------
  // النتيجة
  // ------------------------------------------------------------------

  function resultCopy(percentage) {
    if (percentage >= 90) {
      return ["أداء استثنائي", "إتقان واضح للنظام المحاسبي الموحد. حافظ على هذا المستوى."];
    }
    if (percentage >= 75) {
      return ["نتيجة ممتازة", "فهم قوي للقيود والمعالجات المحاسبية. راجع الأخطاء القليلة لتصل إلى الإتقان."];
    }
    if (percentage >= 60) {
      return ["نتيجة جيدة", "أساس جيد، ومراجعة الأخطاء والشرح سترفع نتيجتك في المحاولة القادمة."];
    }
    if (percentage >= 50) {
      return ["تحتاج مراجعة", "راجع الأسئلة الخاطئة وشرحها في الكتاب، ثم أعد الاختبار لتعزيز الفهم."];
    }
    return ["واصل المحاولة", "لا بأس، ابدأ بمراجعة الأخطاء وشرح كل إجابة ثم أعد المحاولة. التقدم يأتي بالتكرار."];
  }

  function renderResult() {
    var stats = Storage.loadStats();
    var total = stats.lastTotal || 100;
    var score = stats.lastScore || 0;
    var percentage = total > 0 ? Math.floor((score * 100) / total) : 0;
    var copy = resultCopy(percentage);

    $("resultTitle").textContent = copy[0];
    $("resultMessage").textContent = copy[1];
    $("resultPercent").textContent = percentage + "%";
    $("resultScore").textContent = score + " من " + total;
    $("resultCorrect").textContent = String(score);
    $("resultWrong").textContent = String(total - score);
    $("resultBest").textContent = stats.bestPercentage + "%";
    $("resultAttempts").textContent = "المحاولات المكتملة: " + stats.attempts;

    var ring = $("ringValue");
    var circumference = 2 * Math.PI * 52;
    ring.style.strokeDashoffset = String(circumference * (1 - percentage / 100));
    $("ringValue").closest(".ring-wrap").classList.toggle("is-low", percentage < 50);

    var reviewButton = $("reviewMistakesButton");
    reviewButton.hidden = state.lastMistakes.length === 0;
    $("reviewMistakesLabel").textContent =
      "مراجعة الأخطاء (" + state.lastMistakes.length + ")";
  }

  // ------------------------------------------------------------------
  // مراجعة الأخطاء
  // ------------------------------------------------------------------

  function openReview(from) {
    state.reviewReturn = from;
    showScreen("review");
  }

  function renderReview() {
    var list = $("reviewList");
    list.innerHTML = "";

    var mistakes = state.lastMistakes;
    $("reviewCountLabel").textContent = mistakes.length
      ? mistakes.length + " سؤال يحتاج مراجعة"
      : "لا توجد أخطاء مسجلة";
    $("reviewCountPill").textContent = String(mistakes.length);

    var empty = !mistakes.length;
    $("reviewEmpty").hidden = !empty;
    $("reviewIntro").hidden = empty;
    $("reviewActions").hidden = empty;

    if (empty) return;

    mistakes.forEach(function (mistake, index) {
      var question = Engine.questionById(BANK, mistake.questionId);
      if (!question) return;

      var card = el("article", "mistake-card");

      var head = el("div", "mistake-head");
      head.appendChild(el("span", "pill", "السؤال " + question.id));
      head.appendChild(el("span", "small muted ellipsis", question.section));
      head.appendChild(el("span", "small muted", "#" + (index + 1)));
      card.appendChild(head);

      card.appendChild(el("p", "mistake-question", question.question));

      card.appendChild(answerRow(
        "cancel",
        "إجابتك",
        question.options[mistake.selectedOriginalIndex] || "—",
        "wrong"
      ));
      card.appendChild(answerRow(
        "check",
        "الإجابة الصحيحة",
        question.options[question.answer],
        "correct"
      ));

      var explanation = el("div", "mistake-explanation");
      var label = el("div", "explanation-label");
      label.appendChild(icon("bulb", "icon"));
      label.appendChild(document.createTextNode(" الشرح"));
      explanation.appendChild(label);
      explanation.appendChild(el("p", "", question.explanation));
      card.appendChild(explanation);

      var ref = el("div", "mistake-ref");
      ref.appendChild(icon("book", "icon"));
      ref.appendChild(el("span", "", "المرجع: " + question.reference));
      card.appendChild(ref);

      list.appendChild(card);
    });

    $("retakeMistakesLabel").textContent =
      "إعادة اختبار الأخطاء (" + mistakes.length + ")";
  }

  function answerRow(iconName, label, text, kind) {
    var row = el("div", "answer-row " + kind);
    row.appendChild(icon(iconName));
    var body = el("div");
    body.appendChild(el("span", "answer-label", label));
    body.appendChild(el("span", "answer-text", text));
    row.appendChild(body);
    return row;
  }

  function retakeMistakes() {
    var ids = state.lastMistakes.map(function (m) {
      return m.questionId;
    });
    if (!ids.length) return;
    startNewQuiz(ids);
  }

  // ------------------------------------------------------------------
  // التهيئة والأحداث
  // ------------------------------------------------------------------

  function bind() {
    $("startButton").addEventListener("click", requestNewQuiz);
    $("resumeButton").addEventListener("click", resumeQuiz);
    $("reviewButton").addEventListener("click", function () {
      openReview("home");
    });
    $("aboutButton").addEventListener("click", function () {
      $("aboutDialog").showModal();
    });
    $("aboutQuick").addEventListener("click", function () {
      $("aboutDialog").showModal();
    });
    $("aboutRow").addEventListener("click", function () {
      $("aboutDialog").showModal();
    });
    $("aboutClose").addEventListener("click", function () {
      $("aboutDialog").close();
    });
    $("themeToggle").addEventListener("click", cycleTheme);
    $("themeRow").addEventListener("click", cycleTheme);

    $("shuffleToggle").addEventListener("change", function (event) {
      state.shuffle = event.target.checked;
      Storage.saveShuffle(state.shuffle);
      renderHome();
    });

    $("exitQuizButton").addEventListener("click", function () {
      $("exitDialog").showModal();
    });
    $("exitCancel").addEventListener("click", function () {
      $("exitDialog").close();
    });
    $("exitConfirm").addEventListener("click", function () {
      $("exitDialog").close();
      exitQuiz();
    });

    $("nextButton").addEventListener("click", nextQuestion);

    $("newQuizCancel").addEventListener("click", function () {
      $("newQuizDialog").close();
    });
    $("newQuizConfirm").addEventListener("click", function () {
      $("newQuizDialog").close();
      startNewQuiz();
    });

    $("reviewBackButton").addEventListener("click", function () {
      showScreen(state.reviewReturn === "result" ? "result" : "home");
    });
    $("reviewEmptyHome").addEventListener("click", function () {
      showScreen("home");
    });
    $("retakeMistakesButton").addEventListener("click", retakeMistakes);

    $("resultHomeButton").addEventListener("click", function () {
      showScreen("home");
    });
    $("resultHomeLink").addEventListener("click", function () {
      showScreen("home");
    });
    $("retakeAllButton").addEventListener("click", function () {
      startNewQuiz();
    });
    $("reviewMistakesButton").addEventListener("click", function () {
      openReview("result");
    });

    // نظام المظهر: متابعة تغيّر إعداد النظام عند اختيار "مظهر النظام".
    try {
      window.matchMedia("(prefers-color-scheme: light)").addEventListener("change", function () {
        if (state.theme === "system") applyTheme();
      });
    } catch (e) {
      /* متصفحات قديمة */
    }

    // حفظ الجلسة قبل إغلاق الصفحة (نسخة احتياطية).
    window.addEventListener("pagehide", persistSession);
  }

  function restoreSavedData() {
    var savedSession = Storage.loadSession();
    if (savedSession) {
      state.session = Engine.validateSession(BANK, savedSession);
      if (!state.session) Storage.clearSession();
    }

    state.lastMistakes = Storage.loadLastAnswers()
      .filter(function (a) {
        return a && !a.correct;
      })
      .map(function (a) {
        return { questionId: a.questionId, selectedOriginalIndex: a.selectedOriginalIndex };
      })
      .filter(function (m) {
        return !!Engine.questionById(BANK, m.questionId);
      });
  }

  function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    if (location.protocol !== "http:" && location.protocol !== "https:") return;
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js").catch(function () {
        /* الموقع يظل يعمل دون تسجيل */
      });
    });
  }

  function init() {
    restoreSavedData();
    applyTheme();
    bind();
    showScreen("home");
    registerServiceWorker();

    // تحديث زر الخلط والمظهر عند الفتح.
    $("shuffleToggle").checked = state.shuffle;
  }

  document.addEventListener("DOMContentLoaded", init);
})();
