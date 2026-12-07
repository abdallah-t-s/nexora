#!/bin/sh
# Smoke: open every navigation route in both languages, on an empty account and on the
# sample, and fail on any page error. Runs in a few seconds, so run it before a publish.
set -e
cd "$(dirname "$0")/.."
python3 build.py > /dev/null
cat > dist/smoke.html <<'HTML'
<!doctype html><meta charset="utf-8"><title>smoke</title>
<script>
var Q=location.search, L=(Q.match(/lang=(ar|en)/)||[,'ar'])[1], MODE=(Q.match(/mode=(\w+)/)||[,'mine'])[1];
try{ localStorage.setItem('nexora.started', MODE); }catch(e){}
var errs=[];
window.addEventListener('load', function(){
  var f=document.createElement('iframe'); f.id='f'; f.style.cssText='width:1200px;height:800px';
  window.__f=f; f.src='app.html?lang='+L+'&storage=local'; document.body.appendChild(f);
  setTimeout(go,700);
});
function go(){
  var f=window.__f, d=f.contentDocument, w=f.contentWindow;
  if(!d||!w||!d.querySelector('a[data-nav]')) return setTimeout(go,200);
  if(!w.__hooked){
    w.__hooked=1;
    w.addEventListener('error',function(e){ errs.push('error:'+(e.message||'')); });
    var ce=w.console.error;
    w.console.error=function(){ errs.push('console:'+Array.prototype.slice.call(arguments).join(' ').slice(0,140)); ce.apply(w.console,arguments); };
  }
  var routes=Array.prototype.slice.call(d.querySelectorAll('a[data-nav]')).map(function(a){return a.getAttribute('href');});
  var i=0;
  (function step(){
    if(i>=routes.length){ document.title='SMOKE '+L+'/'+MODE+' routes='+routes.length+' errors='+errs.length+' :: '+errs.slice(0,3).join(' || '); return; }
    d.location.hash=routes[i++].replace('#','');
    setTimeout(step,600);
  })();
}
</script>
HTML
fail=0
for lang in ar en; do
  for mode in mine demo; do
    OUT=/tmp/nexora-smoke-$lang-$mode.html
    google-chrome --headless=new --disable-gpu --no-sandbox --allow-file-access-from-files \
      --host-resolver-rules='MAP * ~NOTFOUND' --virtual-time-budget=60000 \
      --dump-dom "file://$PWD/dist/smoke.html?lang=$lang&mode=$mode" > "$OUT" 2>/dev/null
    LINE=$(grep -o "<title>SMOKE[^<]*</title>" "$OUT" | head -1 | sed 's/<[^>]*>//g')
    echo "$LINE"
    case "$LINE" in *" errors=0 "*) ;; *) fail=1 ;; esac
  done
done
[ "$fail" = "0" ] && echo "SMOKE PASS" || { echo "SMOKE FAIL"; exit 1; }
