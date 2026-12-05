  section("theme");
  /* 12. theme */
  click('[data-act="theme"]');
  await wait(300);
  ok("Theme: toggles to light", D().documentElement.getAttribute("data-theme") === "light");
  click('[data-act="theme"]');
  await wait(300);
