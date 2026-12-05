  section("tenancy");
  /* 15. tenancy + permissions model */
  const stamped = ev("(function(){var r={id:'tnt1',name:'TENANT',nameEn:'TENANT',value:1};DB.add('customers',r);var g=DB.get('customers','tnt1');return (g.company_id||'')+'|'+(g.owner_id||'')+'|'+(g.role_scope||'');})()");
  ok("Tenancy: new record stamped with company, owner and role", /^cmp_.+\|usr_.+\|owner$/.test(String(stamped)), stamped);
  ok("Tenancy: seeded records carry the fields", ev("DB.data.invoices.every(function(r){return !!r.company_id && !!r.owner_id;})") === true);
  ok("Permissions: owner can delete", ev("Tenancy.can('delete')") === true);
  ok("Permissions: viewer cannot write", ev("Tenancy.can('write','viewer')") === false);
  ok("Permissions: four roles defined", ev("Object.keys(Tenancy.roles).length") === 4, ev("Object.keys(Tenancy.roles).length"));
