/* ============ NEXORA demo data (dates relative to first run) ============ */
/* The starter HR register: three weeks of working days, with a couple of late mornings
   and two approved leaves, plus five leave requests in every state. The first-run seed
   uses it, and so does a store that was created before the register existed, once. */
function seedHRRegister(employees, leaves, attendance) {
  if (!employees || employees.length < 3 || !leaves || !attendance) return;
  const now = new Date();
  const p = (n) => String(n).padStart(2, "0");
  const isoOf = (d) => d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  const shift = (days) => { const d = new Date(now); d.setDate(d.getDate() + days); return isoOf(d); };
  let k = 0;
  const nid = (pre) => pre + "-" + (++k).toString(36).padStart(3, "0") + Date.now().toString(36).slice(-3);
  const seed = [
    { empId: employees[2].id, type: "annual", from: shift(-9), to: shift(-7), status: "approved", reason: "إجازة سنوية", decided: shift(-12) },
    { empId: employees[4].id, type: "sick", from: shift(-3), to: shift(-2), status: "approved", reason: "إجازة مرضية", decided: shift(-4) },
    { empId: employees[5].id, type: "annual", from: shift(4), to: shift(6), status: "pending", reason: "سفر عائلي", decided: "" },
    { empId: employees[1].id, type: "unpaid", from: shift(10), to: shift(11), status: "pending", reason: "ظروف شخصية", decided: "" },
    { empId: employees[6 % employees.length].id, type: "annual", from: shift(-20), to: shift(-19), status: "rejected", reason: "ضغط مشاريع", decided: shift(-21) }
  ];
  seed.forEach((l) => { l.id = nid("lv"); leaves.push(l); });
  const stamps = ["08:52", "09:04", "08:47", "09:12", "08:58", "09:21", "08:44", "09:02", "08:50", "09:08"];
  const outs = ["17:20", "17:05", "17:35", "17:02", "17:15", "16:58", "17:25", "17:10", "17:30", "17:05"];
  let days = 0;
  for (let back = 0; back < 26 && days < 18; back++) {
    const day = shift(-back);
    const dow = new Date(day + "T00:00:00").getDay();
    if (dow === 5 || dow === 6) continue;
    days++;
    employees.forEach(function (emp, i) {
      const away = seed.some(function (l) { return l.empId === emp.id && l.status === "approved" && day >= l.from && day <= l.to; });
      if (away) return;
      const j = (i * 3 + back) % 10;
      attendance.push({
        id: nid("att"), empId: emp.id, date: day,
        in: stamps[j], out: back === 0 && i % 3 === 0 ? "" : outs[(j + i) % 10],
        status: stamps[j] > "09:00" ? "late" : "present"
      });
    });
  }
}

function seedDB() {
  const now = new Date();
  const iso = (d) => {
    const p = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  };
  const shift = (days) => { const d = new Date(now); d.setDate(d.getDate() + days); return iso(d); };
  const month = (back, day) => iso(new Date(now.getFullYear(), now.getMonth() - back, day));
  let n = 0;
  const id = (p) => p + "-" + (++n).toString(36).padStart(4, "0") + Date.now().toString(36).slice(-3);

  const employees = [
    { id: id("emp"), name: "منى عبد الرحمن", nameEn: "Mona Abdelrahman", role: "مدير مشروعات", roleEn: "Project Manager", dept: "pm", email: "mona@nexora.demo", salary: 32000, hired: "2021-03-14", status: "active", performance: 92 },
    { id: id("emp"), name: "كريم فؤاد", nameEn: "Karim Fouad", role: "مطور أول", roleEn: "Senior Developer", dept: "eng", email: "karim@nexora.demo", salary: 28000, hired: "2022-01-09", status: "active", performance: 88 },
    { id: id("emp"), name: "سارة منصور", nameEn: "Sara Mansour", role: "مصممة تجربة مستخدم", roleEn: "UX Designer", dept: "design", email: "sara@nexora.demo", salary: 21000, hired: "2022-08-21", status: "active", performance: 90 },
    { id: id("emp"), name: "عمر خالد", nameEn: "Omar Khaled", role: "محلل بيانات", roleEn: "Data Analyst", dept: "data", email: "omar@nexora.demo", salary: 24000, hired: "2023-02-05", status: "active", performance: 84 },
    { id: id("emp"), name: "هبة سمير", nameEn: "Heba Samir", role: "محاسب", roleEn: "Accountant", dept: "fin", email: "heba@nexora.demo", salary: 18000, hired: "2020-11-30", status: "active", performance: 87 },
    { id: id("emp"), name: "يوسف عادل", nameEn: "Youssef Adel", role: "مسؤول مبيعات", roleEn: "Sales Executive", dept: "sales", email: "youssef@nexora.demo", salary: 16500, hired: "2023-06-18", status: "active", performance: 79 },
    { id: id("emp"), name: "داليا ناصر", nameEn: "Dalia Nasser", role: "أخصائي موارد بشرية", roleEn: "HR Specialist", dept: "people", email: "dalia@nexora.demo", salary: 15500, hired: "2023-09-03", status: "leave", performance: 81 },
    { id: id("emp"), name: "طارق حسين", nameEn: "Tarek Hussein", role: "مهندس تشغيل", roleEn: "DevOps Engineer", dept: "eng", email: "tarek@nexora.demo", salary: 26500, hired: "2022-05-12", status: "active", performance: 86 },
    { id: id("emp"), name: "نور الهدى", nameEn: "Nour Elhoda", role: "كاتبة محتوى", roleEn: "Content Writer", dept: "marketing", email: "nour@nexora.demo", salary: 14000, hired: "2024-01-22", status: "active", performance: 83 },
    { id: id("emp"), name: "مصطفى جابر", nameEn: "Mostafa Gaber", role: "مدير عمليات", roleEn: "Operations Manager", dept: "ops", email: "mostafa@nexora.demo", salary: 30000, hired: "2021-07-08", status: "active", performance: 89 }
  ];

  const customers = [
    { id: id("cus"), name: "شركة النيل للتقنية", nameEn: "Nile Tech", company: "Nile Tech", email: "ops@niletech.demo", phone: "+20 100 114 2200", segment: "enterprise", owner: "يوسف عادل", value: 480000, since: "2021-04-02" },
    { id: id("cus"), name: "مجموعة الشرق للتجارة", nameEn: "Al Sharq Group", company: "Al Sharq Group", email: "pm@alsharq.demo", phone: "+20 100 220 1180", segment: "enterprise", owner: "منى عبد الرحمن", value: 620000, since: "2020-09-15" },
    { id: id("cus"), name: "مدرسة المستقبل الدولية", nameEn: "Future International School", company: "FIS", email: "admin@fis.demo", phone: "+20 111 330 4477", segment: "smb", owner: "يوسف عادل", value: 190000, since: "2022-02-11" },
    { id: id("cus"), name: "عيادات كير بلس", nameEn: "Care Plus Clinics", company: "Care Plus", email: "it@careplus.demo", phone: "+20 122 441 9080", segment: "smb", owner: "منى عبد الرحمن", value: 145000, since: "2023-01-19" },
    { id: id("cus"), name: "مطاعم بيت الشام", nameEn: "Beit Al Sham", company: "Beit Al Sham", email: "hello@beitalsham.demo", phone: "+20 106 552 7712", segment: "smb", owner: "يوسف عادل", value: 88000, since: "2023-05-04" },
    { id: id("cus"), name: "لوجستيات السرعة", nameEn: "Speed Logistics", company: "Speed Logistics", email: "ops@speedlog.demo", phone: "+20 128 663 3391", segment: "enterprise", owner: "مصطفى جابر", value: 540000, since: "2021-11-08" },
    { id: id("cus"), name: "استوديو بكسل", nameEn: "Pixel Studio", company: "Pixel Studio", email: "studio@pixel.demo", phone: "+20 109 771 2244", segment: "startup", owner: "سارة منصور", value: 62000, since: "2024-03-27" },
    { id: id("cus"), name: "شركة دلتا للأثاث", nameEn: "Delta Furniture", company: "Delta Furniture", email: "sales@deltafurn.demo", phone: "+20 115 882 6650", segment: "smb", owner: "يوسف عادل", value: 132000, since: "2022-07-30" },
    { id: id("cus"), name: "الأمان للتأمين", nameEn: "Al Aman Insurance", company: "Al Aman", email: "projects@alaman.demo", phone: "+20 100 993 5511", segment: "enterprise", owner: "منى عبد الرحمن", value: 380000, since: "2020-12-01" },
    { id: id("cus"), name: "أحمد سامي", nameEn: "Ahmed Samy", company: "—", email: "ahmed.samy@mail.demo", phone: "+20 101 223 8899", segment: "individual", owner: "نور الهدى", value: 24000, since: "2024-06-12" },
    { id: id("cus"), name: "تكنو مارت", nameEn: "TechnoMart", company: "TechnoMart", email: "it@technomart.demo", phone: "+20 127 334 1122", segment: "smb", owner: "يوسف عادل", value: 210000, since: "2022-10-05" },
    { id: id("cus"), name: "جرين فارم", nameEn: "Green Farm", company: "Green Farm", email: "tech@greenfarm.demo", phone: "+20 106 445 7788", segment: "startup", owner: "عمر خالد", value: 74000, since: "2024-02-14" }
  ];

  const leads = [
    { id: id("led"), name: "توسعة منصة النيل", nameEn: "Nile platform expansion", company: "Nile Tech", value: 240000, stage: "proposal", probability: 65, source: "عميل حالي", owner: "يوسف عادل", due: shift(12) },
    { id: id("led"), name: "ربط فروع الشرق", nameEn: "Al Sharq branch integration", company: "Al Sharq Group", value: 310000, stage: "qualified", probability: 45, source: "إحالة", owner: "منى عبد الرحمن", due: shift(21) },
    { id: id("led"), name: "نظام حضور المدارس", nameEn: "School attendance system", company: "FIS", value: 96000, stage: "contacted", probability: 25, source: "تسويق", owner: "يوسف عادل", due: shift(30) },
    { id: id("led"), name: "تطبيق حجز العيادات", nameEn: "Clinic booking app", company: "Care Plus", value: 145000, stage: "new", probability: 15, source: "موقع", owner: "منى عبد الرحمن", due: shift(40) },
    { id: id("led"), name: "نظام نقاط البيع", nameEn: "POS rollout", company: "Beit Al Sham", value: 78000, stage: "qualified", probability: 50, source: "معرض", owner: "يوسف عادل", due: shift(18) },
    { id: id("led"), name: "لوحة تتبع الأسطول", nameEn: "Fleet tracking dashboard", company: "Speed Logistics", value: 265000, stage: "proposal", probability: 70, source: "عميل حالي", owner: "مصطفى جابر", due: shift(9) },
    { id: id("led"), name: "هوية رقمية جديدة", nameEn: "New digital identity", company: "Pixel Studio", value: 52000, stage: "won", probability: 100, source: "إحالة", owner: "سارة منصور", due: shift(-4) },
    { id: id("led"), name: "مخزون ومستودعات دلتا", nameEn: "Delta warehouse system", company: "Delta Furniture", value: 118000, stage: "contacted", probability: 30, source: "تسويق", owner: "يوسف عادل", due: shift(26) },
    { id: id("led"), name: "منصة مطالبات التأمين", nameEn: "Insurance claims platform", company: "Al Aman", value: 420000, stage: "qualified", probability: 55, source: "مناقصة", owner: "منى عبد الرحمن", due: shift(34) },
    { id: id("led"), name: "تكامل متجر تكنو مارت", nameEn: "TechnoMart storefront", company: "TechnoMart", value: 86000, stage: "lost", probability: 0, source: "موقع", owner: "يوسف عادل", due: shift(-15) }
  ];

  const projects = [
    { id: id("prj"), name: "تطبيق نيل موبايل", nameEn: "Nile mobile app", client: "شركة النيل للتقنية", manager: "منى عبد الرحمن", start: month(2, 3), end: shift(38), budget: 420000, spent: 268000, status: "active" },
    { id: id("prj"), name: "ترحيل بيانات الشرق", nameEn: "Al Sharq data migration", client: "مجموعة الشرق للتجارة", manager: "طارق حسين", start: month(3, 10), end: shift(14), budget: 260000, spent: 214000, status: "at_risk" },
    { id: id("prj"), name: "بوابة مدرسة المستقبل", nameEn: "Future School portal", client: "مدرسة المستقبل الدولية", manager: "كريم فؤاد", start: month(1, 8), end: shift(56), budget: 190000, spent: 88000, status: "active" },
    { id: id("prj"), name: "نظام حجز كير بلس", nameEn: "Care Plus booking system", client: "عيادات كير بلس", manager: "سارة منصور", start: shift(6), end: shift(96), budget: 145000, spent: 12000, status: "planning" },
    { id: id("prj"), name: "شبكة توزيع دلتا", nameEn: "Delta distribution network", client: "شركة دلتا للأثاث", manager: "مصطفى جابر", start: month(4, 1), end: shift(28), budget: 310000, spent: 196000, status: "active" },
    { id: id("prj"), name: "هوية بكسل الرقمية", nameEn: "Pixel digital identity", client: "استوديو بكسل", manager: "سارة منصور", start: month(5, 5), end: shift(-9), budget: 90000, spent: 84000, status: "done" }
  ];

  const P = projects.map((p) => p.id);
  const tasks = [
    { id: id("tsk"), title: "تصميم شاشات التسجيل والدخول", projectId: P[0], assignee: "سارة منصور", due: shift(-3), status: "review", priority: "high", desc: "نسخة عربية وإنجليزية مع حالات الخطأ." },
    { id: id("tsk"), title: "بناء واجهات API للطلبات", projectId: P[0], assignee: "كريم فؤاد", due: shift(5), status: "doing", priority: "urgent", desc: "نقاط النهاية للطلبات والدفع." },
    { id: id("tsk"), title: "اختبار الدفع في بيئة تجريبية", projectId: P[0], assignee: "طارق حسين", due: shift(9), status: "todo", priority: "high", desc: "" },
    { id: id("tsk"), title: "مراجعة أداء شاشة الطلبات", projectId: P[0], assignee: "عمر خالد", due: shift(14), status: "todo", priority: "medium", desc: "" },
    { id: id("tsk"), title: "إعداد خطة الترحيل", projectId: P[1], assignee: "طارق حسين", due: shift(-6), status: "doing", priority: "urgent", desc: "ترحيل 4 قواعد بيانات قديمة." },
    { id: id("tsk"), title: "تنظيف بيانات العملاء المكررة", projectId: P[1], assignee: "عمر خالد", due: shift(-1), status: "todo", priority: "high", desc: "" },
    { id: id("tsk"), title: "تسليم بيئة الاختبار", projectId: P[1], assignee: "كريم فؤاد", due: shift(4), status: "doing", priority: "high", desc: "" },
    { id: id("tsk"), title: "تحديث تقرير المخاطر", projectId: P[1], assignee: "منى عبد الرحمن", due: shift(2), status: "todo", priority: "medium", desc: "" },
    { id: id("tsk"), title: "هيكل بوابة المدرسة", projectId: P[2], assignee: "كريم فؤاد", due: shift(-8), status: "done", priority: "medium", desc: "" },
    { id: id("tsk"), title: "شاشة درجات الطلاب", projectId: P[2], assignee: "سارة منصور", due: shift(7), status: "doing", priority: "high", desc: "" },
    { id: id("tsk"), title: "صلاحيات أولياء الأمور", projectId: P[2], assignee: "كريم فؤاد", due: shift(19), status: "todo", priority: "medium", desc: "" },
    { id: id("tsk"), title: "اختبار القبول مع المدرسة", projectId: P[2], assignee: "منى عبد الرحمن", due: shift(31), status: "todo", priority: "low", desc: "" },
    { id: id("tsk"), title: "ورشة متطلبات الحجز", projectId: P[3], assignee: "سارة منصور", due: shift(3), status: "todo", priority: "high", desc: "" },
    { id: id("tsk"), title: "مخطط رحلة المريض", projectId: P[3], assignee: "سارة منصور", due: shift(11), status: "todo", priority: "medium", desc: "" },
    { id: id("tsk"), title: "دراسة مواقع التوزيع", projectId: P[4], assignee: "مصطفى جابر", due: shift(-11), status: "done", priority: "high", desc: "" },
    { id: id("tsk"), title: "تعاقد شركة الشحن", projectId: P[4], assignee: "مصطفى جابر", due: shift(-2), status: "review", priority: "urgent", desc: "" },
    { id: id("tsk"), title: "لوحة متابعة الشحنات", projectId: P[4], assignee: "كريم فؤاد", due: shift(12), status: "doing", priority: "high", desc: "" },
    { id: id("tsk"), title: "تدريب فريق المستودع", projectId: P[4], assignee: "نور الهدى", due: shift(20), status: "todo", priority: "low", desc: "" },
    { id: id("tsk"), title: "تسليم دليل الهوية", projectId: P[5], assignee: "سارة منصور", due: shift(-12), status: "done", priority: "medium", desc: "" },
    { id: id("tsk"), title: "تسليم ملفات المصدر", projectId: P[5], assignee: "سارة منصور", due: shift(-10), status: "done", priority: "low", desc: "" },
    { id: id("tsk"), title: "تجهيز تقرير الإيراد الشهري", projectId: "", assignee: "هبة سمير", due: shift(1), status: "doing", priority: "high", desc: "تقرير مستقل عن المشروعات." },
    { id: id("tsk"), title: "مراجعة عقود الموردين", projectId: "", assignee: "مصطفى جابر", due: shift(-4), status: "todo", priority: "high", desc: "" },
    { id: id("tsk"), title: "تحديث سياسة الإجازات", projectId: "", assignee: "داليا ناصر", due: shift(16), status: "todo", priority: "medium", desc: "" },
    { id: id("tsk"), title: "حملة التعريف بالمنصة", projectId: "", assignee: "نور الهدى", due: shift(23), status: "todo", priority: "medium", desc: "" },
    { id: id("tsk"), title: "جرد المخزون الربع سنوي", projectId: "", assignee: "مصطفى جابر", due: shift(6), status: "todo", priority: "urgent", desc: "" },
    { id: id("tsk"), title: "أرشفة فواتير الربع الماضي", projectId: "", assignee: "هبة سمير", due: shift(-7), status: "done", priority: "low", desc: "" },
    { id: id("tsk"), title: "تقييم أداء الفريق", projectId: "", assignee: "داليا ناصر", due: shift(28), status: "todo", priority: "medium", desc: "" },
    { id: id("tsk"), title: "مراجعة أمان التكاملات", projectId: "", assignee: "طارق حسين", due: shift(13), status: "review", priority: "high", desc: "" }
  ];

  // a few tasks already finished, so project progress is not all zero
  [3, 6, 13].forEach((i) => { if (tasks[i]) tasks[i].status = "done"; });

  // give every task a realistic start date for the Gantt view
  tasks.forEach((t, i) => {
    const d = new Date(t.due);
    d.setDate(d.getDate() - (5 + ((i * 3) % 12)));
    t.start = iso(d);
  });

  const invoices = [];
  const invStatuses = ["paid", "paid", "paid", "paid", "sent", "overdue"];
  const invAmounts = [120000, 81250, 155000, 45000, 186250, 65000, 135000, 97500, 220000, 53750, 167500, 107500, 73750, 127500, 90000, 230000, 67500, 145000, 82500, 117500];
  const custNames = customers.map((c) => c.name);
  for (let i = 0; i < 20; i++) {
    const back = Math.min(5, Math.floor(i / 4));
    const status = invStatuses[(i + back) % invStatuses.length];
    const issue = month(back, 4 + ((i * 5) % 22));
    const due = iso(new Date(new Date(issue).getTime() + 14 * 864e5));
    invoices.push({
      id: id("inv"),
      number: "INV-" + (2026 - back) + "-" + String(120 + i),
      customer: custNames[(i * 3) % custNames.length],
      issue, due,
      amount: invAmounts[i],
      status: status === "overdue" && new Date(due) > now ? "sent" : status
    });
  }

  const expenseCats = ["salaries", "rent", "software", "marketing", "hardware", "travel", "services"];
  const expenses = [];
  for (let i = 0; i < 26; i++) {
    const back = Math.min(5, Math.floor(i / 5));
    const cat = expenseCats[i % expenseCats.length];
    expenses.push({
      id: id("exp"),
      category: cat,
      vendor: ["إيجار المقر", "رواتب الفريق", "اشتراكات برمجيات", "حملات إعلانية", "أجهزة ومعدات", "سفر وانتقالات", "خدمات خارجية"][i % 7],
      date: month(back, 2 + ((i * 4) % 25)),
      amount: [120000, 42000, 6800, 21000, 34000, 9500, 15600][i % 7] + (i % 3) * 1200,
      notes: ""
    });
  }

  const inventory = [
    { id: id("itm"), name: "راوتر شبكة احترافي", nameEn: "Enterprise router", sku: "NET-RT-900", qty: 42, reorder: 20, cost: 4200, price: 6100, warehouse: "المستودع الرئيسي", supplier: "تك لاين", demand: 240, orderCost: 900, holdCost: 480, lead: 12, dev: 1.4 },
    { id: id("itm"), name: "شاشة 27 بوصة", nameEn: "27-inch monitor", sku: "MON-27-QHD", qty: 8, reorder: 15, cost: 7200, price: 9800, warehouse: "المستودع الرئيسي", supplier: "دلتا تريد", demand: 180, orderCost: 700, holdCost: 900, lead: 9, dev: 0.9 },
    { id: id("itm"), name: "لابتوب أعمال", nameEn: "Business laptop", sku: "LAP-B14", qty: 23, reorder: 10, cost: 24500, price: 31500, warehouse: "مستودع الإسكندرية", supplier: "تك لاين", demand: 96, orderCost: 1500, holdCost: 2400, lead: 18, dev: 0.6 },
    { id: id("itm"), name: "طابعة ليزر", nameEn: "Laser printer", sku: "PRN-LZ-4", qty: 3, reorder: 6, cost: 5600, price: 7900, warehouse: "المستودع الرئيسي", supplier: "أوفيس بلاس", demand: 60, orderCost: 500, holdCost: 620, lead: 7, dev: 0.4 },
    { id: id("itm"), name: "كابل شبكة 3 متر", nameEn: "Network cable 3m", sku: "CAB-N3", qty: 640, reorder: 200, cost: 65, price: 120, warehouse: "المستودع الرئيسي", supplier: "أوفيس بلاس", demand: 4800, orderCost: 260, holdCost: 12, lead: 4, dev: 6.5 },
    { id: id("itm"), name: "كرسي مكتبي", nameEn: "Office chair", sku: "FUR-CH-2", qty: 17, reorder: 12, cost: 3100, price: 4600, warehouse: "مستودع الإسكندرية", supplier: "دلتا تريد", demand: 120, orderCost: 640, holdCost: 340, lead: 10, dev: 0.7 },
    { id: id("itm"), name: "سويتش 24 منفذ", nameEn: "24-port switch", sku: "NET-SW-24", qty: 11, reorder: 8, cost: 6400, price: 8600, warehouse: "المستودع الرئيسي", supplier: "تك لاين", demand: 84, orderCost: 720, holdCost: 760, lead: 14, dev: 0.5 },
    { id: id("itm"), name: "قرص SSD 1TB", nameEn: "SSD 1TB", sku: "STO-SSD-1", qty: 0, reorder: 25, cost: 2400, price: 3400, warehouse: "المستودع الرئيسي", supplier: "تك لاين", demand: 360, orderCost: 380, holdCost: 300, lead: 6, dev: 1.8 },
    { id: id("itm"), name: "ماوس لاسلكي", nameEn: "Wireless mouse", sku: "ACC-MS-1", qty: 130, reorder: 60, cost: 340, price: 620, warehouse: "مستودع الإسكندرية", supplier: "أوفيس بلاس", demand: 1440, orderCost: 190, holdCost: 42, lead: 5, dev: 3.2 },
    { id: id("itm"), name: "بروجيكتور قاعة", nameEn: "Conference projector", sku: "PRJ-HD-5", qty: 5, reorder: 4, cost: 11800, price: 15900, warehouse: "المستودع الرئيسي", supplier: "دلتا تريد", demand: 36, orderCost: 1100, holdCost: 1300, lead: 21, dev: 0.3 }
  ];

  const notes = [
    { id: id("note"), title: "سياسة الخصم للعملاء", body: "الخصم الأقصى ١٢٪ للعقود السنوية. أي استثناء يحتاج موافقة المالية قبل إرسال العرض.", tags: "سياسة,مبيعات", link: "Al Rowad Technology", updated: shift(-12) },
    { id: id("note"), title: "خطوات تسليم المشروع", body: "١) تسليم أولي ٢) مراجعة العميل ٣) اختبار ٤) إطلاق. كل خطوة ليها مهمة مرتبطة في المشروع.", tags: "تسليم,عمليات", link: "Nile mobile app", updated: shift(-5) },
    { id: id("note"), title: "قائمة مراجعة الفواتير المتأخرة", body: "راجع الفواتير المتأخرة أسبوعيًا، ابعت تذكير بعد ٧ أيام، وصعّد بعد ٣٠ يوم.", tags: "مالية,تحصيل", link: "", updated: shift(-2) }
  ];
  const attendance = [];
  const leaves = [];
  seedHRRegister(employees, leaves, attendance);

  const risks = [
    { id: id("rsk"), title: "تركّز الإيرادات في عميل واحد", titleEn: "Revenue concentrated in one client", category: "fin", likelihood: 4, impact: 5, cost: 180000, owner: "منى عبد الرحمن", status: "mitigating", mitigation: "خطة توسيع قاعدة العملاء لخمسة عملاء جدد في الربع", review: shift(21) },
    { id: id("rsk"), title: "تأخر توريد من مورد رئيسي", titleEn: "Key supplier delay", category: "ops", likelihood: 3, impact: 4, cost: 90000, owner: "كريم فؤاد", status: "open", mitigation: "مورد بديل معتمد", review: shift(10) },
    { id: id("rsk"), title: "محاولة تصيّد على بريد الفريق", titleEn: "Phishing attempt on team mail", category: "cyber", likelihood: 4, impact: 3, cost: 40000, owner: "عمر خالد", status: "mitigating", mitigation: "مصادقة ثنائية وتدريب ربع سنوي", review: shift(7) },
    { id: id("rsk"), title: "تغيير في لوائح العمل", titleEn: "Change in labour rules", category: "legal", likelihood: 2, impact: 4, cost: 60000, owner: "داليا ناصر", status: "open", mitigation: "", review: shift(45) },
    { id: id("rsk"), title: "خروج مطوّر رئيسي من الفريق", titleEn: "Loss of a senior developer", category: "people", likelihood: 2, impact: 3, cost: 50000, owner: "طارق حسين", status: "open", mitigation: "توثيق ونقل معرفة", review: shift(30) },
    { id: id("rsk"), title: "انخفاض الطلب الموسمي", titleEn: "Seasonal demand drop", category: "market", likelihood: 3, impact: 2, cost: 35000, owner: "يوسف عادل", status: "closed", mitigation: "عرض موسمي جاهز", review: shift(-5) }
  ];
  /* three months of sustainability records, so the ESG screen has real figures
     to compute on the sample data instead of an empty state */
  const esgPeriods = [];
  for (let back = 2; back >= 0; back--) {
    const p = month(back, 1).slice(0, 7);
    const f = 1 - back * 0.06;
    esgPeriods.push({
      id: id("esg"), period: p, site: "المقر الرئيسي",
      electricityKwh: Math.round(18400 * f), electricityCost: Math.round(18400 * f * 1.75),
      waterM3: Math.round(320 * f), wasteKg: Math.round(1450 * f), recycledKg: Math.round(1450 * f * (0.31 + back * 0.04)),
      dieselL: Math.round(420 * f), petrolL: Math.round(680 * f), travelKm: Math.round(9200 * f),
      headcount: 10, trainingHours: Math.round(14 + back * 4), injuries: back === 1 ? 1 : 0, leavers: back === 2 ? 1 : 0,
      boardMeetings: 1, policiesApproved: back === 0 ? 2 : 0, ethicsCases: back === 0 ? 1 : 0, ethicsClosed: 0, audits: back === 2 ? 1 : 0
    });
  }
  return {
    version: 1,
    createdAt: iso(now),
    company: { name: "شركة الرواد للتقنية", nameEn: "Al Rowad Technology" },
    customers, leads, projects, tasks, invoices, expenses, employees, inventory, notes,
    attendance, leaves, risks, esgPeriods,
    esgTargets: { electricityKwh: 17000, waterM3: 300, wasteKg: 1300, recycledShare: 45 }
  };
}

function seedPersonal() {
  const now = new Date();
  const iso = (d) => { const p = (n) => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };
  const shift = (d) => { const x = new Date(now); x.setDate(x.getDate() + d); return iso(x); };
  let n = 0;
  const id = (p) => p + "-" + (++n).toString(36).padStart(4, "0") + Date.now().toString(36).slice(-3);
  const habits = [
    { id: id("hab"), name: "قراءة ٢٠ دقيقة", nameEn: "Read 20 minutes", logs: [shift(0), shift(-1), shift(-2), shift(-3), shift(-5)] },
    { id: id("hab"), name: "رياضة", nameEn: "Workout", logs: [shift(-1), shift(-2), shift(-4), shift(-6)] },
    { id: id("hab"), name: "مراجعة المهام صباحًا", nameEn: "Morning review", logs: [shift(0), shift(-1), shift(-2), shift(-3), shift(-4), shift(-5), shift(-6)] },
    { id: id("hab"), name: "بدون سكر مضاف", nameEn: "No added sugar", logs: [shift(-2), shift(-3)] }
  ];
  return {
    version: 1,
    settings: { budget: 12000 },
    tasks: [
      { id: id("pt"), title: "تجديد رخصة القيادة", due: shift(4), done: false },
      { id: id("pt"), title: "مراجعة مصروفات الشهر", due: shift(0), done: false },
      { id: id("pt"), title: "حجز موعد طبيب الأسنان", due: shift(2), done: false },
      { id: id("pt"), title: "قراءة ٤٠ صفحة", due: shift(0), done: true },
      { id: id("pt"), title: "الاتصال بالأسرة", due: shift(-1), done: false },
      { id: id("pt"), title: "تجهيز خطة الأسبوع", due: shift(1), done: false }
    ],
    goals: [
      { id: id("goal"), title: "توفير للطوارئ", target: 60000, current: 23500, unit: "ج.م", deadline: shift(210) },
      { id: id("goal"), title: "قراءة ١٢ كتابًا", target: 12, current: 5, unit: "كتاب", deadline: shift(180) },
      { id: id("goal"), title: "رياضة ٤ مرات أسبوعيًا", target: 48, current: 19, unit: "مرة", deadline: shift(120) },
      { id: id("goal"), title: "شهادة تحليل بيانات", target: 8, current: 3, unit: "وحدة", deadline: shift(95) }
    ],
    habits,
    expenses: [
      { id: id("pex"), category: "سكن", amount: 4200, date: shift(-6), notes: "" },
      { id: id("pex"), category: "مواصلات", amount: 950, date: shift(-4), notes: "" },
      { id: id("pex"), category: "طعام", amount: 1450, date: shift(-3), notes: "" },
      { id: id("pex"), category: "اشتراكات", amount: 620, date: shift(-2), notes: "" },
      { id: id("pex"), category: "صحة", amount: 780, date: shift(-1), notes: "" },
      { id: id("pex"), category: "ترفيه", amount: 540, date: shift(0), notes: "" }
    ]
  };
}
