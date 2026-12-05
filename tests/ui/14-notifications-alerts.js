  section("notifications-alerts");
  /* 14. notifications computed */
  const alerts = ev("computeAlerts().length");
  ok("Notifications: computed from data", alerts > 0, alerts);
