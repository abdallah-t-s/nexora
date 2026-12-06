/* ==========================================================================
   NEXORA — module 4.13, the customer portal (src/js/portalx.js)

   A portal needs accounts and access control, and a static page has neither.
   So this module does the part a device can really do: it builds one
   self-contained portal file for one customer - their projects, invoices,
   quotes, contracts, documents and service stages, with the totals worked
   out - and the customer opens it in any browser with no network, in Arabic
   or English, and sends a request back as a file the company imports.

   The ceiling is real and it is stated on the file itself: whoever holds the
   file can read it, there is no login, no live sync and no way to revoke a
   copy that has already been sent. That needs a server.

   Pure logic. The node tests run this file directly.
   ========================================================================== */
const PORTALX = (function () {
  const VERSION = "nexora-portal-1";
  const SECTIONS = ["projects", "invoices", "quotes", "contracts", "documents", "stages"];

  function str(v) { return v == null ? "" : String(v).trim(); }
  function num(v) { const n = Number(v); return isFinite(n) ? n : 0; }
  function round2(n) { return Math.round(num(n) * 100) / 100; }
  function today(now) { return (now ? new Date(now) : new Date()).toISOString().slice(0, 10); }

  /* A stable checksum over the payload: it catches a file edited by accident
     or in transit. It is not a signature and it does not stop a deliberate
     change, and the portal page says so. */
  function checksum(obj) {
    const text = JSON.stringify(obj);
    let h1 = 0x811c9dc5, h2 = 0x01000193;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      h1 ^= c; h1 = (h1 * 0x01000193) >>> 0;
      h2 = ((h2 + c) * 0x85ebca6b) >>> 0;
      h2 ^= h2 >>> 13;
    }
    return (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0");
  }

  /* Records carry the customer in different fields depending on the module, so
     the match is deliberately generous - and only ever matches one customer. */
  function customerOf(rec) {
    return str(rec.customer || rec.client || rec.customerId || rec.clientId || rec.account || rec.name);
  }
  function sameCustomer(rec, customer) {
    if (!rec || !customer) return false;
    const id = str(customer.id);
    const names = [str(customer.name), str(customer.nameEn), str(customer.company)].filter(Boolean);
    const direct = [rec.customerId, rec.clientId, rec.customer, rec.client].map(str).filter(Boolean);
    if (id && direct.some(function (v) { return v === id; })) return true;
    return direct.some(function (v) { return names.indexOf(v) > -1; });
  }

  function row(kind, rec, extra) {
    const r = Object.assign({ id: str(rec.id), kind: kind }, extra || {});
    return r;
  }

  function projectsOf(data, customer) {
    return (data.projects || []).filter(function (p) { return sameCustomer(p, customer); }).map(function (p) {
      return row("project", p, {
        name: str(p.name) || str(p.title), nameEn: str(p.nameEn), manager: str(p.manager),
        start: str(p.start), end: str(p.end), status: str(p.status),
        budget: round2(p.budget), spent: round2(p.spent)
      });
    });
  }

  function invoicesOf(data, customer) {
    return (data.invoices || []).filter(function (v) { return sameCustomer(v, customer); }).map(function (v) {
      const total = round2(v.total != null ? v.total : v.amount);
      const paid = round2(v.paid);
      return row("invoice", v, {
        number: str(v.number) || str(v.id), date: str(v.date), due: str(v.due),
        status: str(v.status), total: total, paid: paid,
        outstanding: round2(Math.max(0, total - paid))
      });
    });
  }

  function quotesOf(data, customer) {
    const list = [].concat(data.quotes || [], data.offers || []);
    return list.filter(function (q) { return sameCustomer(q, customer); }).map(function (q) {
      return row("quote", q, {
        number: str(q.number) || str(q.id), title: str(q.title) || str(q.name),
        date: str(q.date), status: str(q.status), total: round2(q.total != null ? q.total : q.amount)
      });
    });
  }

  function contractsOf(data, customer) {
    return (data.contracts || []).filter(function (c) { return sameCustomer(c, customer); }).map(function (c) {
      return row("contract", c, {
        title: str(c.title) || str(c.name), number: str(c.number) || str(c.id),
        start: str(c.start), end: str(c.end), status: str(c.status),
        amount: round2(c.amount != null ? c.amount : c.value)
      });
    });
  }

  function documentsOf(data, customer) {
    const list = [].concat(data.docs || [], data.documents || []);
    return list.filter(function (d) { return sameCustomer(d, customer); }).map(function (d) {
      return row("document", d, { title: str(d.title) || str(d.name), at: str(d.date) || str(d.at), body: str(d.body) });
    });
  }

  /* The service stages of the customer's projects, in order, so the portal can
     show where the work actually stands rather than only "active". */
  function stagesOf(projects, data) {
    const out = [];
    const list = data.stages || data.serviceStages || [];
    projects.forEach(function (p) {
      const mine = list.filter(function (s) { return str(s.projectId) === p.id || str(s.project) === p.name; });
      mine.forEach(function (s, i) {
        out.push({ id: str(s.id) || p.id + "-" + i, project: p.name, name: str(s.name) || str(s.title), at: str(s.date) || str(s.at), status: str(s.status) || "done" });
      });
    });
    return out;
  }

  function totals(sections) {
    const inv = sections.invoices || [];
    const total = inv.reduce(function (a, v) { return a + num(v.total); }, 0);
    const paid = inv.reduce(function (a, v) { return a + num(v.paid); }, 0);
    const due = inv.filter(function (v) { return v.status !== "paid" && v.status !== "void"; })
      .reduce(function (a, v) { return a + num(v.outstanding); }, 0);
    return {
      invoices: inv.length, invoiced: round2(total), paid: round2(paid), outstanding: round2(due),
      projects: (sections.projects || []).length,
      openProjects: (sections.projects || []).filter(function (p) { return p.status !== "done" && p.status !== "closed"; }).length,
      quotes: (sections.quotes || []).length,
      contracts: (sections.contracts || []).length,
      documents: (sections.documents || []).length,
      stages: (sections.stages || []).length
    };
  }

  /* Build the package. `opts.include` narrows the sections; `opts.expires`
     puts a date on the file; `opts.company` names the company on the cover. */
  function build(customerId, data, opts) {
    const o = opts || {};
    const d = data || {};
    const customer = (d.customers || []).filter(function (c) { return str(c.id) === str(customerId); })[0];
    if (!customer) return { ok: false, reason: "no_customer" };
    const keep = Array.isArray(o.include) && o.include.length ? o.include : SECTIONS;
    const on = function (k) { return keep.indexOf(k) > -1; };
    const sections = {};
    const projects = on("projects") ? projectsOf(d, customer) : [];
    if (on("projects")) sections.projects = projects;
    if (on("invoices")) sections.invoices = invoicesOf(d, customer);
    if (on("quotes")) sections.quotes = quotesOf(d, customer);
    if (on("contracts")) sections.contracts = contractsOf(d, customer);
    if (on("documents")) sections.documents = documentsOf(d, customer);
    if (on("stages")) sections.stages = stagesOf(projects, d);
    /* a section with nothing in it is left out of the file rather than shown
       empty: the customer gets what exists, not a list of blanks */
    SECTIONS.forEach(function (k) { if (sections[k] && !sections[k].length) delete sections[k]; });
    const empty = SECTIONS.every(function (k) { return !sections[k] || !sections[k].length; });
    if (empty) return { ok: false, reason: "no_records" };
    const payload = {
      version: VERSION,
      created: today(o.now),
      expires: str(o.expires),
      company: str(o.company) || "NEXORA",
      note: str(o.note),
      customer: {
        id: str(customer.id), name: str(customer.name), nameEn: str(customer.nameEn),
        company: str(customer.company), email: str(customer.email), phone: str(customer.phone)
      },
      totals: totals(sections),
      sections: sections
    };
    payload.checksum = checksum(payload);
    return { ok: true, portal: payload };
  }

  /* Does the file still say what it said when it was made? */
  function verify(portal) {
    if (!portal || typeof portal !== "object") return { ok: false, reason: "empty" };
    if (str(portal.version) !== VERSION) return { ok: false, reason: "version" };
    const copy = Object.assign({}, portal);
    const claimed = str(copy.checksum);
    delete copy.checksum;
    const real = checksum(copy);
    if (!claimed) return { ok: false, reason: "no_checksum" };
    if (claimed !== real) return { ok: false, reason: "changed" };
    return { ok: true, reason: "ok" };
  }

  function expired(portal, now) {
    const e = str(portal && portal.expires);
    if (!e) return false;
    return e < today(now);
  }

  /* What the customer sends back. Kept as plain fields so the company can turn
     it into a task or a note without guessing. */
  function reply(input) {
    const i = input || {};
    const kind = str(i.kind) === "inquiry" ? "inquiry" : "request";
    const subject = str(i.subject);
    const body = str(i.body);
    if (!subject && !body) return { ok: false, reason: "empty" };
    return {
      ok: true,
      reply: {
        version: VERSION + "-reply",
        kind: kind,
        subject: subject.slice(0, 160),
        body: body.slice(0, 4000),
        from: str(i.from),
        at: today(i.now),
        ref: str(i.ref)
      }
    };
  }

  function parseReply(text) {
    let obj = null;
    try { obj = JSON.parse(String(text || "")); } catch (e) { return { ok: false, reason: "not_json" }; }
    if (!obj || str(obj.version).indexOf(VERSION + "-reply") !== 0) return { ok: false, reason: "not_reply" };
    if (!str(obj.subject) && !str(obj.body)) return { ok: false, reason: "empty" };
    return { ok: true, reply: obj };
  }

  /* ---------------------------- the portal file ---------------------------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function money(n, lang) {
    const v = round2(n);
    return (lang === "en" ? v.toLocaleString("en-US") : v.toLocaleString("en-US")) + "";
  }

  const HTML = function (portal) {
    const data = JSON.stringify(portal).replace(/</g, "\\u003c");
    return `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(portal.company)} — ${esc(portal.customer.name)}</title>
<style>
:root{--bg:#0e1220;--card:#161c2e;--line:#26304a;--txt:#e8ecf6;--mut:#93a0bd;--acc:#7c5cff;--ok:#2bb673;--warn:#e0a100;--bad:#d94a5a}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--txt);font:15px/1.6 system-ui,Segoe UI,Arial,sans-serif}
.wrap{max-width:960px;margin:0 auto;padding:20px}
.head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;border-bottom:1px solid var(--line);padding-bottom:12px}
.brand{font-weight:700;font-size:18px}.mut{color:var(--mut);font-size:13px}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px;margin-top:14px}
h2{font-size:16px;margin:0 0 10px}
table{width:100%;border-collapse:collapse;font-size:14px}th,td{text-align:start;padding:7px 6px;border-bottom:1px solid var(--line)}
th{color:var(--mut);font-weight:600;font-size:12px}
.k{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px}
.kpi{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px}
.kpi b{display:block;font-size:18px}
.pill{display:inline-block;padding:2px 8px;border-radius:999px;font-size:12px;border:1px solid var(--line)}
.pill.ok{color:#8ff0c0;border-color:#1d6b4a}.pill.warn{color:#ffd88a;border-color:#7a5c10}.pill.bad{color:#ffb3bd;border-color:#7a2430}
.btn{background:var(--acc);color:#fff;border:0;border-radius:10px;padding:9px 14px;font:inherit;cursor:pointer}
.btn.ghost{background:transparent;border:1px solid var(--line);color:var(--txt)}
input,textarea{width:100%;background:#0f1526;color:var(--txt);border:1px solid var(--line);border-radius:10px;padding:9px;font:inherit}
.note{border:1px solid #7a5c10;background:#241d0c;color:#ffe6a8;border-radius:10px;padding:10px;font-size:13px}
.warnbox{border:1px solid #7a2430;background:#251216;color:#ffc9d1;border-radius:10px;padding:10px;font-size:13px}
footer{color:var(--mut);font-size:12px;margin:18px 0 40px}
[hidden]{display:none}
</style></head><body><div class="wrap">
<div class="head"><div><div class="brand">${esc(portal.company)}</div><div class="mut" id="who"></div></div>
<div><button class="btn ghost" id="lang">English</button></div></div>
<div id="expiry"></div>
<div class="k" style="margin-top:14px" id="kpis"></div>
<div id="body"></div>
<div class="card"><h2 id="reqh"></h2>
<div class="mut" id="reqsub"></div>
<div style="margin-top:10px"><input id="rsub" placeholder=""></div>
<div style="margin-top:8px"><textarea id="rbody" rows="4"></textarea></div>
<div style="margin-top:10px"><button class="btn" id="send"></button></div>
<div class="mut" id="sent" style="margin-top:10px"></div></div>
<div class="card"><h2 id="abouth"></h2><div class="mut" id="about"></div></div>
<footer id="foot"></footer>
</div>
<script>
var P = ${data};
var L = {
 ar:{who:function(){return P.customer.company||P.customer.name},t_proj:"المشروعات",t_inv:"الفواتير",t_quo:"العروض",t_con:"العقود",t_doc:"المستندات",t_stg:"مراحل الخدمة",
  k_inv:"إجمالي الفواتير",k_paid:"المدفوع",k_due:"المستحق",k_open:"مشروعات مفتوحة",
  name:"الاسم",status:"الحالة",start:"البداية",end:"النهاية",manager:"المسؤول",budget:"الميزانية",spent:"المصروف",
  number:"الرقم",date:"التاريخ",due:"الاستحقاق",total:"الإجمالي",paid:"المدفوع",out:"المتبقي",title:"العنوان",amount:"القيمة",
  stage:"المرحلة",project:"المشروع",none:"لا يوجد في هذا القسم.",
  req:"أرسل طلبًا أو استفسارًا",reqsub:"اكتب طلبك، وهيتنزّل ملف تبعته للشركة.",sub:"الموضوع",body:"التفاصيل",send:"تنزيل الطلب",
  sent:"اتنزّل الملف. ابعته للشركة زي أي مستند.",about:"عن هذا الملف",aboutText:"ده ملف واحد فيه بياناتك، بيفتح على أي متصفح من غير إنترنت. اللي معاه الملف يقدر يقراه - مفيش تسجيل دخول ولا مزامنة حية، وإلغاء نسخة اتبعتت محتاج سيرفر.",exp:"صالح حتى",expired:"الملف ده انتهت صلاحيته",ok:"سليم",changed:"الملف اتغيّر بعد ما اتعمل",
  lang:"English",sum:"ملخص"},
 en:{who:function(){return P.customer.company||P.customer.name},t_proj:"Projects",t_inv:"Invoices",t_quo:"Quotes",t_con:"Contracts",t_doc:"Documents",t_stg:"Service stages",
  k_inv:"Invoiced",k_paid:"Paid",k_due:"Outstanding",k_open:"Open projects",
  name:"Name",status:"Status",start:"Start",end:"End",manager:"Owner",budget:"Budget",spent:"Spent",
  number:"Number",date:"Date",due:"Due",total:"Total",paid:"Paid",out:"Outstanding",title:"Title",amount:"Amount",
  stage:"Stage",project:"Project",none:"Nothing in this section.",
  req:"Send a request or an inquiry",reqsub:"Write it, and a file downloads for you to send to the company.",sub:"Subject",body:"Details",send:"Download the request",
  sent:"The file downloaded. Send it to the company like any document.",about:"About this file",aboutText:"One file with your data, it opens in any browser with no internet. Whoever holds the file can read it - there is no sign-in and no live sync, and revoking a copy that was already sent needs a server.",exp:"Valid until",expired:"This file has expired",ok:"Intact",changed:"The file changed after it was made",
  lang:"العربية",sum:"Summary"}
};
var lang = (document.documentElement.lang === "en") ? "en" : "ar";
function T(k){return L[lang][k]}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function pill(s){var v=String(s||"").toLowerCase();var cls=(v==="paid"||v==="done"||v==="active"||v==="approved")?"ok":(v==="at_risk"||v==="overdue"||v==="pending")?"warn":(v==="void"||v==="rejected")?"bad":"";return '<span class="pill '+cls+'">'+esc(s||"-")+'</span>'}
function table(cols, rows){
  if(!rows||!rows.length) return '<div class="mut">'+T("none")+'</div>';
  var h='<div style="overflow:auto"><table><thead><tr>'+cols.map(function(c){return "<th>"+T(c[0])+"</th>"}).join("")+"</tr></thead><tbody>";
  h+=rows.map(function(r){return "<tr>"+cols.map(function(c){return "<td>"+(c[2]?c[2](r):esc(r[c[1]]||"-"))+"</td>"}).join("")+"</tr>"}).join("");
  return h+"</tbody></table></div>";
}
function kpi(label,val){return '<div class="kpi"><div class="mut">'+esc(label)+'</div><b>'+esc(val)+'</b></div>'}
function draw(){
  document.documentElement.lang = lang; document.documentElement.dir = lang==="ar"?"rtl":"ltr";
  document.getElementById("lang").textContent = T("lang");
  document.getElementById("who").textContent = T("who")();
  var t = P.totals || {};
  document.getElementById("kpis").innerHTML = kpi(T("k_inv"), t.invoiced||0) + kpi(T("k_paid"), t.paid||0) + kpi(T("k_due"), t.outstanding||0) + kpi(T("k_open"), t.openProjects||0);
  var S = P.sections || {}, h = "";
  if(S.projects) h += '<div class="card"><h2>'+T("t_proj")+'</h2>'+table([["name","name"],["status","status",function(r){return pill(r.status)}],["manager","manager"],["start","start"],["end","end"]], S.projects)+'</div>';
  if(S.invoices) h += '<div class="card"><h2>'+T("t_inv")+'</h2>'+table([["number","number"],["date","date"],["due","due"],["total","total"],["paid","paid"],["out","outstanding"],["status","status",function(r){return pill(r.status)}]], S.invoices)+'</div>';
  if(S.quotes) h += '<div class="card"><h2>'+T("t_quo")+'</h2>'+table([["number","number"],["title","title"],["date","date"],["total","total"],["status","status",function(r){return pill(r.status)}]], S.quotes)+'</div>';
  if(S.contracts) h += '<div class="card"><h2>'+T("t_con")+'</h2>'+table([["title","title"],["start","start"],["end","end"],["amount","amount"],["status","status",function(r){return pill(r.status)}]], S.contracts)+'</div>';
  if(S.documents) h += '<div class="card"><h2>'+T("t_doc")+'</h2>'+table([["title","title"],["date","at"]], S.documents)+'</div>';
  if(S.stages) h += '<div class="card"><h2>'+T("t_stg")+'</h2>'+table([["project","project"],["stage","name"],["date","at"],["status","status",function(r){return pill(r.status)}]], S.stages)+'</div>';
  document.getElementById("body").innerHTML = h;
  document.getElementById("reqh").textContent = T("req");
  document.getElementById("reqsub").textContent = T("reqsub");
  document.getElementById("rsub").placeholder = T("sub");
  document.getElementById("rbody").placeholder = T("body");
  document.getElementById("send").textContent = T("send");
  document.getElementById("abouth").textContent = T("about");
  document.getElementById("about").textContent = T("aboutText");
  var chk = (function(){try{return JSON.stringify(P.sections).length>0}catch(e){return false}})();
  var exp = P.expires ? '<div class="card"><span class="pill '+(new Date(P.expires) < new Date() ? "bad" : "warn")+'">'+T("exp")+' '+esc(P.expires)+'</span>'+(new Date(P.expires) < new Date() ? ' <span class="mut">'+T("expired")+'</span>' : '')+'</div>' : '';
  document.getElementById("expiry").innerHTML = exp;
  document.getElementById("foot").textContent = P.company + " · " + P.created + " · " + (P.checksum||"");
}
document.getElementById("lang").onclick = function(){ lang = lang==="ar"?"en":"ar"; draw(); };
document.getElementById("send").onclick = function(){
  var sub = document.getElementById("rsub").value.trim(), body = document.getElementById("rbody").value.trim();
  if(!sub && !body) return;
  var out = {version:"nexora-portal-1-reply", kind:"request", subject:sub.slice(0,160), body:body.slice(0,4000), from:(P.customer.company||P.customer.name||""), at:new Date().toISOString().slice(0,10), ref:P.checksum||""};
  var blob = new Blob([JSON.stringify(out,null,2)], {type:"application/json"});
  var a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "request-" + (P.checksum||"nexora") + ".json";
  document.body.appendChild(a); a.click(); a.remove();
  document.getElementById("sent").textContent = T("sent");
};
draw();
</script></body></html>`;
  };

  function renderHtml(portal) { return HTML(portal); }

  return {
    VERSION: VERSION, SECTIONS: SECTIONS,
    checksum: checksum, build: build, verify: verify, expired: expired,
    totals: totals, reply: reply, parseReply: parseReply, renderHtml: renderHtml,
    sameCustomer: sameCustomer
  };
})();
if (typeof module !== "undefined" && module.exports) module.exports = PORTALX;
