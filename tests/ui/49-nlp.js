section("Nonlinear programming (6.4)");

await go("#/or", 2200);
ok("NLP: the OR screen links here", ev("document.querySelectorAll('a[href=\"#/nlp\"]').length") >= 1);

await go("#/nlp", 2200);
ok("NLP: the screen loads its own bundle", ev("typeof viewNlp") === "function", String(ev("typeof viewNlp")));
ok("NLP: the module note says it is limited", !!q(".modnote-limited") && /Limited|محدود/.test(q(".modnote-limited").textContent), q(".modnote-limited") ? q(".modnote-limited").textContent.slice(0, 40) : "none");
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
