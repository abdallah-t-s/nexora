section("Nonlinear programming (6.4)");

await go("#/or", 2200);
ok("NLP: the OR screen links here", ev("document.querySelectorAll('a[href=\"#/nlp\"]').length") >= 1);

await go("#/nlp", 2200);
ok("NLP: the screen loads its own bundle", ev("typeof viewNlp") === "function", String(ev("typeof viewNlp")));
ok("NLP: the module note says it is complete", !!q(".modnote-complete") && /Complete|مكتمل/.test(q(".modnote-complete").textContent), q(".modnote-complete") ? q(".modnote-complete").textContent.slice(0, 40) : "none");
ok("NLP: the ceiling is stated on screen", /مكتبة عددية|numerical library/.test((q("#page") || D().body).innerText));
ok("NLP: the three models are on the screen", /السعر اللي بيطلّع أعلى إيراد|price that maximises revenue/i.test((q("#page") || D().body).innerText) && /عائد متناقص|diminishing returns/i.test((q("#page") || D().body).innerText) && /مخاطرة|risk/i.test((q("#page") || D().body).innerText));
click("[data-act='nl-solve']");
await wait(1600);
const t1 = (q("#page") || D().body).innerText;
ok("NLP: solving shows the revenue the price model reaches", /26,?400/.test(t1), t1.slice(0, 60));
ok("NLP: the price result matches the closed form", (function () {
  const r = JSON.parse(ev("JSON.stringify(UI.nlRes.price)"));
  const c = JSON.parse(ev("JSON.stringify(UI.nlRes.closed)"));
  return Math.abs(r.price - c.price) < 0.01;
})());
ok("NLP: the budget plan stays inside the budget", ev("UI.nlRes.prod.spend") <= 100.000001, String(ev("UI.nlRes.prod.spend")));
ok("NLP: the portfolio weights add to one", Math.abs(ev("UI.nlRes.port.weights.reduce(function(a,b){return a+b;},0)") - 1) < 1e-9);
ok("NLP: the KKT check is shown and small", ev("UI.nlRes.port.kktGap") < 1e-3, String(ev("UI.nlRes.port.kktGap")));
ok("NLP: the inputs survive a redraw", ev("UI.nlA") === 1000 && ev("UI.nlBudget") === 100);

section("Nonlinear programming: your own model (6.4)");
await go("#/nlp", 1500);
ok("NLP: the custom model card is on the screen", qa("#nlExpr").length === 1 && /موديل بتاعك|Your own model/.test((q("#page") || D().body).innerText));
setv("#nlExpr", "x1^2+x2^2-4*x1-6*x2");
setv("#nlN", "2"); setv("#nlLo", "0"); setv("#nlHi", "10"); setv("#nlCapC", "");
click("[data-act='nl-custom']");
await wait(1200);
ok("NLP: the user's expression is solved and shown", ev("UI.nlCust && UI.nlCust.ok") === true && Math.abs(ev("UI.nlCust.x[0]") - 2) < 0.01 && Math.abs(ev("UI.nlCust.x[1]") - 3) < 0.01, JSON.stringify(ev("UI.nlCust && {x: UI.nlCust.x, f: UI.nlCust.f, st: UI.nlCust.status}")));
ok("NLP: the result is printed on the screen", /1[.,]?999|2[.,]000|3[.,]000/.test((q("#page") || D().body).innerText));
setv("#nlExpr", "x1+@");
click("[data-act='nl-custom']");
await wait(800);
ok("NLP: an expression it cannot read says so instead of a number", ev("UI.nlCust && UI.nlCust.ok") === false && /مش مفهومة|could not be read/.test((q("#page") || D().body).innerText));
