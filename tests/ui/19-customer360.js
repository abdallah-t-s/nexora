  section("customer360");
  /* 19. customer 360 */
  const c360 = JSON.parse(ev("(function(){var c=DB.data.customers[0];var s=customer360(c.id);return JSON.stringify({id:c.id,n:s.invoices.length,exp:DB.data.invoices.filter(function(i){return i.customer===c.name;}).length,billed:s.billed,expb:DB.data.invoices.filter(function(i){return i.customer===c.name;}).reduce(function(a,i){return a+Number(i.amount);},0),out:s.outstanding,paid:s.paid});})()"));
  ok("Customer360: invoices linked by customer name", c360.n === c360.exp, c360.n + " vs " + c360.exp);
  ok("Customer360: billed equals paid plus outstanding", c360.billed === c360.expb && c360.billed === c360.paid + c360.out, JSON.stringify(c360));
  await go("#/crm/customer/" + c360.id, 600);
  ok("Customer360: page renders KPIs and linked cards", qa(".kpi").length === 4 && qa(".card").length >= 3, qa(".kpi").length);
  await go("#/crm/customers", 500);
  ok("Customer360: customer name in the CRM table links to the page", qa("a.cell-main[href^='#/crm/customer/']").length > 0);
  await go("#/crm/customer/does_not_exist", 400);
  ok("Customer360: unknown id shows a not-found page", ev("document.getElementById('page').innerHTML.length") > 0 && qa(".kpi").length === 0);
