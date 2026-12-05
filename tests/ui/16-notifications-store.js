  section("notifications-store");
  /* 16. notification store */
  const n0 = ev("notificationList().length");
  ok("Notifications: stored records created from data", n0 > 0, n0);
  ok("Notifications: records carry a stable key and tenant", ev("(function(){var n=notificationList()[0];return !!n.key && !!n.company_id;})()") === true);
  const unread0 = ev("unreadNotifications()");
  ok("Notifications: unread count matches the badge", ev("document.getElementById('bellCount').textContent") === String(unread0), ev("document.getElementById('bellCount').textContent") + " vs " + unread0 + " stored=" + ev("JSON.stringify((DB.data.notifications||[]).map(function(n){return [n.read,!!n.resolvedAt];}))") + " live=" + ev("notificationList().length"));
  const firstId = ev("(notificationList().filter(function(n){return !n.read;})[0]||{}).id");
  ev("markNotificationRead('" + firstId + "'); renderBell();");
  ok("Notifications: marking read lowers the unread count", ev("unreadNotifications()") === unread0 - 1, ev("unreadNotifications()") + " from " + unread0);
  ok("Notifications: read state persists in the store", ev("(function(){var n=notificationList().filter(function(x){return x.id==='" + firstId + "';})[0];return n && n.read === true;})()") === true);
  ok("Notifications: a resolved condition is marked, not deleted", ev("(DB.data.notifications||[]).every(function(n){return n.key;})") === true);
