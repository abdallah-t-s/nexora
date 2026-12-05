  section("i18n");
  /* 11. language + direction */
  click('[data-act="lang"]');
  await wait(400);
  ok("i18n: switch to English sets LTR", D().documentElement.getAttribute("dir") === "ltr", D().documentElement.getAttribute("dir"));
  ok("i18n: labels translated", D().body.innerText.indexOf("Command Center") > -1);
  click('[data-act="lang"]');
  await wait(400);
  ok("i18n: back to Arabic sets RTL", D().documentElement.getAttribute("dir") === "rtl");
  const dnAr = ev("dn('تك لاين')");
  const dnEn = ev("(function(){var old=APP.lang;APP.lang='en';var a=dn('تك لاين'),b=dn(DB.data.customers[0].name),c=dn('اسم غير معروف');APP.lang=old;return JSON.stringify([a,b,c,DB.data.customers[0].nameEn]);})()");
  const dnr = JSON.parse(dnEn);
  ok("i18n: display names stay Arabic in Arabic mode", dnAr === "تك لاين");
  ok("i18n: English mode shows the English supplier and customer names", dnr[0] === "Tech Line" && dnr[1] === dnr[3], dnEn);
  ok("i18n: an unknown name is shown unchanged, never invented", dnr[2] === "اسم غير معروف");
