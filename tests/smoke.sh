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
function accName(el,d){
  var n=(el.getAttribute('aria-label')||'').trim();
  if(!n && el.getAttribute('aria-labelledby')){ var r=d.getElementById(el.getAttribute('aria-labelledby')); if(r) n=(r.textContent||'').trim(); }
  if(!n && el.getAttribute('title')) n=(el.getAttribute('title')||'').trim();
  if(!n && el.id){ var l=d.querySelector('label[for="'+el.id+'"]'); if(l) n=(l.textContent||'').trim(); }
  if(!n){ var up=el.closest('label'); if(up) n=(up.textContent||'').trim(); }
  if(!n) n=(el.getAttribute('placeholder')||'').trim();
  if(!n && (el.tagName==='BUTTON'||el.tagName==='A')) n=(el.textContent||'').trim();
  return n;
}
/* a control with no name a screen reader can say is a defect, so the smoke run counts them too */
function bad(d){
  var out=[];
  Array.prototype.slice.call(d.querySelectorAll('button,a[href],input,select,textarea,img')).forEach(function(el){
    if (el.type === 'hidden') return;
    if (el.tagName === 'IMG') { if (!el.hasAttribute('alt')) out.push('img.'+(el.className||'')); return; }
    if (!accName(el,d)) out.push(el.tagName.toLowerCase()+(el.className?'.'+String(el.className).split(' ')[0]:'')+':'+(el.getAttribute('data-act')||el.id||el.type||''));
  });
  return out;
}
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
  var i=0, unnamed=0, kinds={};
  (function step(){
    if(i>=routes.length){ document.title='SMOKE '+L+'/'+MODE+' routes='+routes.length+' errors='+errs.length+' unnamed='+unnamed+' :: '+errs.slice(0,3).join(' || ')+Object.keys(kinds).slice(0,6).join(' '); return; }
    d.location.hash=routes[i++].replace('#','');
    setTimeout(function(){
      bad(d).forEach(function(k){ unnamed++; kinds[k]=(kinds[k]||0)+1; });
      step();
    },500);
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
    case "$LINE" in *" errors=0 unnamed=0 "*) ;; *) fail=1 ;; esac
  done
done
[ "$fail" = "0" ] && echo "SMOKE PASS" || { echo "SMOKE FAIL"; exit 1; }
