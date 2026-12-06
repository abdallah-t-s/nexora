section("Subscription & plans");

await go("#/plans", 1500);
ok("Plans: the screen loads its own bundle", ev("typeof viewPlans") === "function", String(ev("typeof viewPlans")));
ok("Plans: the nav lists the subscription", qa("a[href='#/plans']").length >= 1);
ok("Plans: the module note says it is complete", !!q(".modnote-complete") && /Complete|مكتمل/.test(q(".modnote-complete").textContent), q(".modnote-complete") ? q(".modnote-complete").textContent.slice(0, 40) : "none");
ok("Plans: the five plans are all offered", qa("[data-act='pl-set']").length === 5, String(qa("[data-act='pl-set']").length));
ok("Plans: the screen states that payment needs a server", /سيرفر|server/i.test(D().body.innerText));

click("[data-act='pl-set'][data-v='starter']");
await wait(500);
ok("Plans: choosing a plan stores it with the data", ev("DB.data.plan && DB.data.plan.key") === "starter", String(ev("DB.data.plan && DB.data.plan.key")));
ok("Plans: the chosen plan carries its limits", ev("DB.data.plan.limits.members") === 3 && ev("DB.data.plan.limits.companies") === 1);
ok("Plans: a module outside the plan is marked in the nav", qa("a[href='#/crm'] .soon").length === 1, String(qa("a[href='#/crm'] .soon").length));

await go("#/crm", 1200);
ok("Plans: a module outside the plan refuses to open", /مش في خطتك|not in your plan/i.test((q("#page") || D().body).innerText), ((q("#page") || D().body).innerText || "").slice(0, 60));
ok("Plans: the refusal points at the plans screen", qa("a[href='#/plans']").length >= 1);

ev("(function(){DB.data.members=[{id:'pl1'},{id:'pl2'},{id:'pl3'}];DB.save();return 1;})()");
ok("Plans: adding a member past the limit is refused", ev("DB.add('members',{id:'pl4',name:'x'}) === null") === true);
ok("Plans: adding a member under the limit is allowed", ev("(function(){DB.data.members=[{id:'pl1'}];DB.save();return !!DB.add('members',{id:'pl2',name:'y'});})()") === true);
ok("Plans: adding a company past the limit is refused", ev("(function(){return DB.planAllows('companies', DB.companies.length);})()") === false);

await go("#/plans", 1200);
click("[data-act='pl-set'][data-v='enterprise']");
await wait(500);
ok("Plans: the top plan is stored", ev("DB.data.plan.key") === "enterprise");
ok("Plans: the nav lock disappears with the top plan", qa("a[href='#/crm'] .soon").length === 0);
await go("#/crm", 1200);
ok("Plans: the top plan opens every module", !/مش في خطتك|not in your plan/i.test((q("#page") || D().body).innerText));

ev("(function(){DB.data.plan=null;DB.data.members=[];DB.save();return 1;})()");

section("Plans: usage against the plan (15)");
await go("#/plans", 1200);
ok("Plans: the usage panel is on the screen", /الاستهلاك الحالي|Current usage/.test((q("#page") || D().body).innerText));
ok("Plans: the usage panel counts this device's members", ev("PLANSX.usage(DB.data.plan || PLANSX.resolve('enterprise'), DB.data, []).rows[0].used") === ev("(DB.data.members||[]).length"));
ok("Plans: the panel states where the numbers come from", /مقروءة من بياناتك|read from your data/.test((q("#page") || D().body).innerText));
ok("Plans: the module note says it is complete", !!q(".modnote-complete") && /Complete|مكتمل/.test(q(".modnote-complete").textContent));
