  section("search");
  /* 13. global search */
  setv("#gsearch", "شركة");
  await wait(300);
  ok("Search: returns grouped results", qa("#gresults a").length > 0, qa("#gresults a").length);
  setv("#gsearch", "zzzz");
  await wait(250);
  ok("Search: empty state for no match", qa("#gresults a").length === 0);
