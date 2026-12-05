/* ============ NEXORA landing page ============ */
const LP = { profit: [7000, 2600, 1200], usage: [[6, 3, 1], [2, 2, 1], [4, 1, 2]], avail: [480, 200, 320] };

function landingSolve() {
  const A = LP.usage.map((r) => r.slice()), b = LP.avail.slice(), signs = ["<=", "<=", "<="];
  const r = OR.simplex(LP.profit.slice(), A, b, signs);
  const out = document.getElementById("lpOut");
  if (!out) return;
  if (r.status !== "optimal") { out.innerHTML = '<div class="small muted">—</div>'; return; }
  const binding = [];
  for (let i = 0; i < A.length; i++) {
    let used = 0; for (let j = 0; j < LP.profit.length; j++) used += A[i][j] * r.x[j];
    if (Math.abs(LP.avail[i] - used) < 1e-6) binding.push(i);
  }
  out.innerHTML = '<div class="big num">' + fmtMoney(r.z) + "</div>" +
    '<div class="or-mix">' + r.x.map((v, j) => '<span class="chip">' + esc(LP_NAMES()[j]) + ': <b class="num">' + NF1.format(v) + "</b></span>").join("") + "</div>" +
    '<div class="or-model">' + esc(L("القيود المُلزِمة: ", "Binding constraints: ")) + (binding.length ? binding.map((i) => esc(LP_RES()[i])).join(" · ") : esc(L("لا يوجد", "none"))) + "</div>";
}
function LP_NAMES() { return [L("لابتوب", "Laptop"), L("شاشة", "Monitor"), L("ماوس", "Mouse")]; }
function LP_RES() { return [L("ساعات تجميع", "Assembly hours"), L("ساعات اختبار", "Testing hours"), L("مكونات", "Components")]; }

function landingHTML() {
  const eco = [
    { icon: "briefcase", title: L("منظومة تشغيل الأعمال", "Business Operating System"), desc: L("مركز قيادة، عملاء ومبيعات، مشروعات، مهام، مالية، موارد بشرية، ومخزون — كلهم متصلين بنفس البيانات.", "Command center, CRM, projects, tasks, finance, HR and inventory — all reading the same data."), items: L(["لوحة قيادة بأرقام محسوبة", "مسار مبيعات بمراحل", "فواتير وتدفق نقدي", "مخزون بحدود إعادة طلب"], ["Computed command center", "Staged sales pipeline", "Invoices and cash flow", "Inventory with reorder points"]) },
    { icon: "sigma", title: L("بحوث العمليات والتحسين", "Operations Research"), desc: L("محرك رياضي حقيقي: برمجة خطية بالـ Simplex، نقل وتخصيص، مخزون، مسار حرج، تنبؤ، وطوابير.", "A real math engine: simplex linear programming, transportation, assignment, inventory, critical path, forecasting and queueing."), items: L(["حل بالـ Simplex مع حساسية", "خوارزمية Hungarian", "EOQ ونقطة إعادة الطلب", "CPM وتنبؤ بالاتجاه"], ["Simplex with sensitivity", "Hungarian algorithm", "EOQ and reorder point", "CPM and trend forecast"]) },
    { icon: "heart", title: L("منظومة الحياة الشخصية", "Personal Life OS"), desc: L("مساحة مستقلة تمامًا: مهامك وأهدافك وعاداتك ومصروفاتك، معزولة عن بيانات الشركة.", "A fully separate space: your tasks, goals, habits and spending, isolated from business data."), items: L(["عزل كامل للبيانات", "أهداف بنسبة تقدم", "عادات بسلاسل متابعة", "ميزانية شخصية"], ["Full data isolation", "Goals with progress", "Habits with streaks", "Personal budget"]) },
    { icon: "sparkles", title: L("ذكاء اصطناعي", "AI Intelligence"), desc: L("الطبقة الذكية اللي بتفهم سياق العمل وتقترح قرارات. محتاجة سيرفر — مش شغالة في النسخة دي.", "The intelligent layer that understands context and suggests decisions. Needs a server — not running in this version."), soon: true, items: L(["مساعد ومحلل ومخطط", "وكلاء متخصصون", "حوكمة وصلاحيات", "تحويل التوصيات لمهام"], ["Assistant, analyst, planner", "Specialised agents", "Governance and permissions", "Recommendations to tasks"]) },
    { icon: "zap", title: L("الأتمتة والتكامل", "Automation & Integration"), desc: L("مسارات عمل بدون كود وربط بالبريد والتقويم والدفع. محتاجة سيرفر — مش شغالة في النسخة دي.", "No-code workflows wired to mail, calendar and payments. Needs a server — not running in this version."), soon: true, items: L(["Triggers و Conditions", "موافقات وتنبيهات", "Webhooks وAPI", "تكاملات معتمدة"], ["Triggers and conditions", "Approvals and alerts", "Webhooks and API", "Consented integrations"]) },
    { icon: "layers", title: L("الذكاء والمنظومة", "Intelligence & Ecosystem"), desc: L("تحليلات، تنبؤ، مخاطر، تخطيط استراتيجي، وإدارة شركات متعددة. جزء منه شغال الآن كتحليلات محسوبة.", "Analytics, prediction, risk, strategy and multi-company management. Part of it works now as computed analytics."), items: L(["مؤشرات أداء محسوبة", "تنبيهات من البيانات", "تحليل مراحل المبيعات", "أساس للتوسع متعدد الشركات"], ["Computed KPIs", "Data-driven alerts", "Pipeline analysis", "Base for multi-company"]) }
  ];

  const feats = [
    { icon: "globe", t: L("عربي وإنجليزي بالكامل", "Full Arabic and English"), d: L("RTL و LTR بنفس التجربة، نفس الشاشات ونفس الأرقام.", "RTL and LTR with the same experience, screens and numbers.") },
    { icon: "layers", t: L("منصة واحدة لا تطبيقات منفصلة", "One platform, not separate apps"), d: L("تغيير في مرحلة مبيعات يظهر فورًا في لوحة القيادة وفي التدفق النقدي.", "A pipeline change shows up immediately in the dashboard and the cash flow.") },
    { icon: "sliders", t: L("بيانات حقيقية في متصفحك", "Real data in your browser"), d: L("إضافة وتعديل وحذف فعلي، محفوظ على جهازك. مفيش سيرفر ولا حساب.", "Real create, edit and delete, saved on your device. No server, no account.") },
    { icon: "sigma", t: L("حساب حقيقي مش تخمين", "Computed, not guessed"), d: L("كل نتيجة رياضية بتيجي من محرك حسابي، مع عرض النموذج والقيود والافتراضات.", "Every math result comes from a compute engine, with the model, constraints and assumptions shown.") },
    { icon: "shield", t: L("فصل بيانات الحياة الشخصية", "Personal data kept separate"), d: L("بياناتك الشخصية في مخزن مستقل، ومش بتظهر في تقارير الشركة.", "Personal data lives in its own store and never appears in business reports.") },
    { icon: "checkCircle", t: L("صدق في عرض الحالة", "Honest status"), d: L("أي وظيفة لسه مش مبنية مكتوب عليها كده صريح. مفيش شاشة بتدّعي إنها شغالة.", "Anything not built says so plainly. No screen pretends to work.") }
  ];

  const statusCards = [
    { badge: L("شغال الآن", "Working now"), kind: "b-ok", items: L(["مركز قيادة برسوم محسوبة", "CRM ومشروعات ومهام بكل عمليات الإضافة والتعديل", "مالية وموارد بشرية ومخزون", "٧ نماذج بحوث عمليات بالحساب الفعلي", "مساحة حياة شخصية معزولة", "عربي/إنجليزي وRTL/LTR"], ["Command center with computed charts", "CRM, projects and tasks with full CRUD", "Finance, HR and inventory", "7 operations research models computed for real", "Isolated personal life space", "Arabic/English and RTL/LTR"]) },
    { badge: L("محتاج سيرفر", "Needs a server"), kind: "b-warn", items: L(["حسابات مستخدمين وصلاحيات", "قاعدة بيانات مشتركة بين الأجهزة", "ذكاء اصطناعي حقيقي واستدعاءات API", "أتمتة مسارات العمل وWebhooks", "بوابة عملاء واشتراكات"], ["User accounts and permissions", "A shared database across devices", "Real AI and API calls", "Workflow automation and webhooks", "Customer portal and subscriptions"]) },
    { badge: L("المرحلة الجاية", "Next stage"), kind: "b-cyan", items: L(["نسخة سحابية متعددة المستخدمين", "محرك ذكاء اصطناعي مربوط بالبيانات", "تكاملات معتمدة مع البريد والتقويم", "نماذج تحسين متقدمة ومحاكاة"], ["A multi-user cloud version", "An AI engine wired to the data", "Consented mail and calendar integrations", "Advanced optimisation and simulation"]) }
  ];

  return '<header class="site-header"><div class="wrap inner">' +
      '<a class="brand" href="#top"><span class="brand-mark"></span><span>NEXORA</span></a>' +
      '<nav class="nav-links"><a href="#ecosystems">' + esc(L("المنظومات", "Ecosystems")) + '</a><a href="#or">' + esc(L("بحوث العمليات", "Operations research")) + '</a><a href="#features">' + esc(L("القدرات", "Capabilities")) + '</a><a href="#status">' + esc(L("حالة النسخة", "Version status")) + "</a></nav>" +
      '<div class="header-actions">' +
        '<div class="lang-toggle"><button data-act="lang" data-v="ar" class="' + (isAr() ? "is-active" : "") + '">ع</button><button data-act="lang" data-v="en" class="' + (isAr() ? "" : "is-active") + '">EN</button></div>' +
        '<button class="icon-btn" data-act="theme" aria-label="theme">' + icon(APP.theme === "dark" ? "sun" : "moon", 17) + "</button>" +
        '<a class="btn btn-primary btn-sm" href="app.html">' + esc(L("افتح المنصة", "Open the platform")) + icon("arrowRight", 15) + "</a>" +
      "</div></div></header>" +

    '<section class="hero" id="top"><div class="wrap hero-grid">' +
      '<div class="hero-copy"><span class="hero-badge"><i class="pulse"></i>' + esc(L("نسخة تعمل بالكامل في المتصفح", "A fully working browser version")) + "</span>" +
        '<h1 class="display">' + esc(L("نظام تشغيل واحد", "One operating system")) + "<br><span class=\"grad-text\">" + esc(L("للعمل والحياة", "for business and life")) + "</span></h1>" +
        '<p class="lead">' + esc(L("نيكسورا بتجمع إدارة الشركة والمبيعات والمشروعات والمالية والموارد البشرية والمخزون، مع محرك بحوث عمليات بيحسب فعليًا — في منصة واحدة مترابطة، عربي وإنجليزي.", "NEXORA brings company management, sales, projects, finance, HR and inventory together with an operations research engine that actually computes — one connected platform, Arabic and English.")) + "</p>" +
        '<div class="hero-cta"><a class="btn btn-primary" href="app.html">' + esc(L("ادخل المنصة", "Enter the platform")) + icon("arrowRight", 16) + "</a>" +
        '<a class="btn btn-ghost" href="#or">' + icon("sigma", 16) + esc(L("شوف المحرك الرياضي", "See the math engine")) + "</a></div>" +
        '<div class="hero-meta">' +
          '<div><b>6</b>' + esc(L("منظومات مترابطة", "connected ecosystems")) + "</div>" +
          '<div><b>7</b>' + esc(L("نماذج محسوبة", "computed models")) + "</div>" +
          '<div><b>2</b>' + esc(L("لغة كاملة", "full languages")) + "</div>" +
          '<div><b>0</b>' + esc(L("سيرفر مطلوب", "servers needed")) + "</div>" +
        "</div></div>" +
      '<div class="mock" aria-hidden="true"><div class="mock-bar"><i></i><i></i><i></i><span class="mock-title">NEXORA · Command Center</span></div>' +
        '<div class="mock-body">' +
          '<div class="mock-card"><div class="mock-kpi">' + esc(L("الإيراد المحقّق", "Revenue collected")) + '</div><div class="mock-val num">' + fmtMoney(486000, true) + '</div><div class="mock-delta">▲ 12%</div>' +
            '<div class="mock-bars">' + [42, 58, 51, 70, 62, 84, 76].map((h) => '<i style="height:' + h + '%"></i>').join("") + "</div></div>" +
          '<div class="mock-card"><div class="mock-kpi">' + esc(L("مسار المبيعات", "Pipeline")) + '</div>' +
            '<div class="mock-list">' + [[L("عروض", "Proposal"), 78], [L("مؤهلة", "Qualified"), 56], [L("تواصل", "Contacted"), 34], [L("جديدة", "New"), 21]].map((r) =>
              '<div class="mock-li"><span class="dot" style="background:var(--violet)"></span>' + esc(r[0]) + '<span class="bar"><span style="width:' + r[1] + '%"></span></span></div>').join("") + "</div></div>" +
        "</div>" +
        '<div class="mock-float">' + icon("sigma", 15) + "<span>" + esc(L("Simplex: ربح أمثل ", "Simplex: optimal profit ")) + '<b class="num" id="mockProfit">—</b></span></div>' +
      "</div></div></section>" +

    '<section class="section" id="ecosystems"><div class="wrap"><div class="section-head"><span class="eyebrow">' + esc(L("ست منظومات", "Six ecosystems")) + "</span>" +
      "<h2 class=\"h2\">" + esc(L("كل حاجة في مكان واحد، ومتصلة ببعضها", "Everything in one place, connected")) + "</h2>" +
      '<p class="lead">' + esc(L("المنظومات مش تطبيقات منفصلة — بتتبادل المعلومات المصرح بها، وبتفهم العلاقة بين البيانات والقرارات.", "These are not separate apps — they share permitted information and understand how data and decisions connect.")) + "</p></div>" +
      '<div class="eco-grid">' + eco.map((e) => '<article class="eco">' + (e.soon ? '<span class="eco-tag">' + esc(L("قريبًا", "Soon")) + "</span>" : "") +
        '<div class="eco-ic">' + icon(e.icon, 20) + "</div><h3>" + esc(e.title) + "</h3><p>" + esc(e.desc) + "</p><ul>" +
        e.items.map((i) => "<li>" + esc(i) + "</li>").join("") + "</ul></article>").join("") + "</div></div></section>" +

    '<section class="section" id="or" style="padding-top:0"><div class="wrap">' +
      '<div class="section-head"><span class="eyebrow">' + esc(L("محرك حسابي حقيقي", "Real compute engine")) + "</span>" +
      '<h2 class="h2">' + esc(L("بحوث العمليات مش وصف — ده حل بيتحسب دلوقتي", "Operations research is not a description — here is a live solve")) + "</h2>" +
      '<p class="lead">' + esc(L("غيّر أي رقم وشوف الحل بيتغير. المحرك بيستخدم Simplex فعلًا جوّا المتصفح، وبيعرض القيود المُلزِمة والافتراضات.", "Change any number and watch the answer move. The engine runs simplex inside your browser and shows the binding constraints and assumptions.")) + "</p></div>" +
      '<div class="or-demo">' +
        '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(L("مزيج الإنتاج الأمثل", "Optimal product mix")) + '</div><div class="card-sub">' + esc(L("تعظيم الربح مع موارد محدودة", "Maximise profit with limited resources")) + "</div></div></div>" +
          '<div class="or-inputs">' + LP_NAMES().map((n, j) => '<div class="or-in"><span>' + esc(n) + " · " + esc(L("ربح الوحدة", "unit profit")) + '</span><input class="input" type="number" data-lp="profit" data-j="' + j + '" value="' + LP.profit[j] + '"></div>').join("") +
          LP_RES().map((n, i) => '<div class="or-in"><span>' + esc(n) + " · " + esc(L("المتاح", "available")) + '</span><input class="input" type="number" data-lp="avail" data-i="' + i + '" value="' + LP.avail[i] + '"></div>').join("") +
          "</div></div>" +
        '<div class="or-result"><div class="small muted" style="margin-bottom:6px">' + esc(L("أقصى ربح ممكن", "Maximum achievable profit")) + '</div><div id="lpOut"></div>' +
          '<div class="or-model">' + esc(L("النموذج: تعظيم ", "Model: maximise ")) + '<code>7000·x₁ + 2600·x₂ + 1200·x₃</code><br>' +
          '<code>6x₁ + 3x₂ + x₃ ≤ 480</code> · <code>2x₁ + 2x₂ + x₃ ≤ 200</code> · <code>4x₁ + x₂ + 2x₃ ≤ 320</code></div>' +
          '<a class="btn btn-ghost btn-sm" href="app.html#/or/lp" style="margin-top:14px">' + esc(L("افتح مركز بحوث العمليات", "Open the OR centre")) + icon("arrowRight", 14) + "</a></div>" +
      "</div></div></section>" +

    '<section class="section" id="features" style="padding-top:0"><div class="wrap"><div class="section-head"><span class="eyebrow">' + esc(L("مبادئ التصميم", "Design principles")) + "</span>" +
      '<h2 class="h2">' + esc(L("هادئ، واضح، ومترابط", "Calm, clear, connected")) + "</h2></div>" +
      '<div class="feat-grid">' + feats.map((f) => '<div class="feat"><div class="ic">' + icon(f.icon, 17) + "</div><div><h4>" + esc(f.t) + "</h4><p>" + esc(f.d) + "</p></div></div>").join("") + "</div></div></section>" +

    '<section class="section" id="status" style="padding-top:0"><div class="wrap"><div class="section-head"><span class="eyebrow">' + esc(L("حالة النسخة", "Version status")) + "</span>" +
      '<h2 class="h2">' + esc(L("إيه اللي شغال، وإيه اللي لسه", "What works, and what does not yet")) + "</h2>" +
      '<p class="lead">' + esc(L("مفيش وظيفة معروضة على إنها شغالة وهي مش شغالة. ده التقسيم الحقيقي.", "No feature is shown as working when it is not. This is the real split.")) + "</p></div>" +
      '<div class="status-grid">' + statusCards.map((c) => '<div class="status-card">' + badge(c.badge, c.kind) + "<ul>" +
        c.items.map((i) => '<li><span class="tick" style="color:' + (c.kind === "b-ok" ? "#3ED9A4" : c.kind === "b-warn" ? "#F2BE62" : "#67E5F7") + '">' + icon(c.kind === "b-ok" ? "checkCircle" : "clock", 14) + "</span>" + esc(i) + "</li>").join("") + "</ul></div>").join("") + "</div></div></section>" +

    '<section class="section" style="padding-top:0"><div class="wrap"><div class="cta-band">' +
      '<h2 class="h2">' + esc(L("افتح المنصة وشوف بنفسك", "Open the platform and see it")) + "</h2>" +
      '<p class="lead" style="max-width:60ch;margin-inline:auto">' + esc(L("البيانات التجريبية جاهزة، وكل حاجة قابلة للتعديل. بياناتك بتتحفظ على جهازك.", "Demo data is ready and everything is editable. Your data stays on your device.")) + "</p>" +
      '<div class="row"><a class="btn btn-primary" href="app.html">' + esc(L("ادخل المنصة", "Enter the platform")) + icon("arrowRight", 16) + "</a>" +
      '<a class="btn btn-ghost" href="app.html#/or">' + icon("sigma", 16) + esc(L("مركز بحوث العمليات", "OR centre")) + "</a></div></div></div></section>" +

    '<footer class="site-footer"><div class="wrap footer-grid">' +
      '<div><a class="brand" href="#top"><span class="brand-mark"></span><span>NEXORA</span></a>' +
      '<p class="small muted" style="margin-top:10px;max-width:38ch">' + esc(L("نظام تشغيل ذكي للأعمال والحياة. نسخة 1.0 تعمل بالكامل في المتصفح.", "An intelligent operating system for business and life. Version 1.0, fully in the browser.")) + "</p></div>" +
      '<div class="footer-links"><a href="app.html">' + esc(L("المنصة", "Platform")) + '</a><a href="app.html#/or">' + esc(L("بحوث العمليات", "Operations research")) + '</a><a href="app.html#/settings">' + esc(L("الإعدادات", "Settings")) + "</a></div>" +
      '<div class="counter">' + icon("activity", 15) + "<span>" + esc(L("زيارات الموقع", "Site visits")) + ': <b id="visitCount">…</b></span></div>' +
    "</div></footer>";
}

function landingBoot() {
  document.getElementById("root").innerHTML = landingHTML();
  landingSolve();
  const mockP = document.getElementById("mockProfit");
  if (mockP) {
    const r = OR.simplex(LP.profit.slice(), LP.usage.map((x) => x.slice()), LP.avail.slice(), ["<=", "<=", "<="]);
    mockP.textContent = r.status === "optimal" ? fmtMoney(r.z, true) : "—";
  }
  // visit counter (no account, same service the other sites use)
  fetch("https://abacus.jasoncameron.dev/hit/abdallah-nexora/views")
    .then((r) => r.json())
    .then((j) => { const el = document.getElementById("visitCount"); if (el && j && typeof j.value !== "undefined") el.textContent = NF.format(j.value); })
    .catch(() => { const el = document.getElementById("visitCount"); if (el) el.textContent = "—"; });

  document.addEventListener("input", (e) => {
    const el = e.target.closest("[data-lp]");
    if (!el) return;
    if (el.dataset.lp === "profit") LP.profit[+el.dataset.j] = Number(el.value);
    else LP.avail[+el.dataset.i] = Number(el.value);
    landingSolve();
    const mockP2 = document.getElementById("mockProfit");
    if (mockP2) { const r = OR.simplex(LP.profit.slice(), LP.usage.map((x) => x.slice()), LP.avail.slice(), ["<=", "<=", "<="]); mockP2.textContent = r.status === "optimal" ? fmtMoney(r.z, true) : "—"; }
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    if (b.dataset.act === "lang") {
      APP.lang = b.dataset.v; localStorage.setItem("nexora.lang", APP.lang); applyTheme();
      document.getElementById("root").innerHTML = landingHTML(); landingSolve();
    } else if (b.dataset.act === "theme") {
      APP.theme = APP.theme === "dark" ? "light" : "dark"; localStorage.setItem("nexora.theme", APP.theme); applyTheme();
      document.getElementById("root").innerHTML = landingHTML(); landingSolve();
    }
  });
}
document.addEventListener("DOMContentLoaded", landingBoot);
