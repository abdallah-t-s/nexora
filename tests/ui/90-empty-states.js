  section("empty-states");
  /* every screen must render sanely with no records at all: no NaN, undefined or crash */
  const keepBackup = ev("DB.exportJSON()");
  ev("['customers','leads','projects','tasks','invoices','expenses','employees','inventory','notifications','autoLog'].forEach(function(k){DB.data[k]=[];}); DB.personal.tasks=[];DB.personal.goals=[];DB.personal.habits=[];DB.personal.expenses=[];");
  const emptyRoutes = ["dashboard","crm/customers","crm/leads","projects","tasks","finance","finance/invoices","finance/expenses","finance/cash","hr","inventory","bi","twin","or","aior","salesagent","knowledgeagent","opsagent","portal","integrations","workforce","industry","esg","ai","automation","personal","settings","crm/customer/none"];
  for (const r of emptyRoutes) {
    await go("#/" + r, 450);
    const txt = ev("(document.getElementById('page')||{}).innerText || ''");
    ok("Empty state: " + r + " renders text without NaN, undefined or [object]", txt.length > 40 && !/NaN|undefined|Infinity|\[object/.test(txt), txt.slice(0, 60));
  }
  ok("Empty state: insights say there is not enough data instead of inventing findings", ev("computeInsights().length") === 0 || ev("computeInsights().every(function(i){return i.evidence;})") === true);
  ok("Empty state: asking a question on empty data returns zero counts, not an error", ev("answerQuery('overdue invoices').rows[0][1]") === "0");
  ev("DB.importJSON(" + JSON.stringify(keepBackup) + ")");
  ok("Empty state: the saved backup restores the data afterwards", ev("DB.data.customers.length") > 0);
