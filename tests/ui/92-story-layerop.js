section("Story layers: opacity and order");

ev("DB.data.stories=[];STORY.id='';STORY.tab='components';STORY.q='';STORY.type='';STORY.tag='';STORY.cat='';STORY.branch='main';STORY.sel='';STORY.padState=null;STORY.padHist=[];");
await go("#/story", 600);
ev("renderPage()"); await wait(400);
setv("#st_title", "layers"); click("[data-act='st-new']"); await wait(500);
setv("#sc_type", "character"); setv("#sc_name", "Hero"); click("[data-act='st-add']"); await wait(400);
const layCid92 = ev("stCur().components[0].id");
click("[data-act='st-sel'][data-id='" + layCid92 + "']"); await wait(600);

const layR = () => { const c = q("#st_pad"); const r = c.getBoundingClientRect(); return { c, r }; };
const layP = (t, x, y) => { const r = layR().r; return new (W().PointerEvent)(t, { bubbles: true, clientX: r.left + x, clientY: r.top + y, pointerId: 1 }); };
async function layStroke(x1, y1, x2, y2) {
  q("#st_pad").dispatchEvent(layP("pointerdown", x1, y1));
  for (let i = 1; i <= 14; i++) q("#st_pad").dispatchEvent(layP("pointermove", x1 + (x2 - x1) * i / 14, y1 + (y2 - y1) * i / 14));
  D().dispatchEvent(layP("pointerup", x2, y2));
  await wait(200);
}
const layPix = (x, y) => ev("(function(){var c=stPadComposite();var d=c.getContext('2d').getImageData(" + x + "," + y + ",1,1).data;return d[0]+','+d[1]+','+d[2]+','+d[3];})()");
const layOrder = () => ev("JSON.stringify(stPadState().layers.map(function(l){return l.name}))");

ok("Layers: a selected component starts with one layer", ev("stPadState().layers.length") === 1);
ok("Layers: the opacity control is on the pad at 100% and the layer is solid", !!q("#st_layop") && q("#st_layop").value === "100" && String(q("[data-padcanvas='0']").style.opacity) === "1");
ok("Layers: each layer has raise and lower buttons", qa("[data-act='st-padlayerup']").length === 1 && qa("[data-act='st-padlayerdown']").length === 1);

q("#st_ink").value = "#ff0000";
await layStroke(30, 110, 330, 110);
let p = String(layPix(180, 110)).split(",").map(Number);
ok("Layers: the first stroke lands on layer 1", p[0] > 200 && p[1] < 60 && p[3] === 255, String(layPix(180, 110)));

click("[data-act='st-padlayeradd']"); await wait(500);
ok("Layers: adding a layer makes it the active one", ev("stPadState().layers.length") === 2 && ev("stPadState().active") === 1);
q("#st_ink").value = "#0000ff";
await layStroke(180, 20, 180, 200);
p = String(layPix(180, 110)).split(",").map(Number);
ok("Layers: the newer layer draws on top of the older one", p[2] > 200 && p[0] < 60, String(layPix(180, 110)));

const layTopName = ev("stPadState().layers[1].name"), layOrderBefore = layOrder();
click("[data-act='st-padlayerdown'][data-i='1']"); await wait(500);
ok("Layers: lower moves a layer under the one below it", layOrder() !== layOrderBefore && ev("stPadState().layers[0].name") === layTopName, layOrder());
p = String(layPix(180, 110)).split(",").map(Number);
ok("Layers: after lowering, the other layer shows on top", p[0] > 200 && p[2] < 60, String(layPix(180, 110)));
ok("Layers: the active layer follows its own layer when it moves", ev("stPadState().active") === 0);

const layOrder2 = layOrder();
click("[data-act='st-padlayerup'][data-i='1']"); await wait(400);
ok("Layers: raise on the top layer changes nothing", layOrder() === layOrder2, layOrder());
click("[data-act='st-padlayerdown'][data-i='0']"); await wait(400);
ok("Layers: lower on the bottom layer changes nothing", layOrder() === layOrder2, layOrder());

click("[data-act='st-padlayer'][data-i='1']"); await wait(400);
setv("#st_layop", "50"); await wait(400);
ok("Layers: the opacity slider sets the active layer's opacity", ev("stPadState().layers[stPadState().active].op") === 0.5, String(ev("stPadState().layers[stPadState().active].op")));
ok("Layers: the pad canvas of that layer is drawn at that opacity", String(q("[data-padcanvas='" + ev("stPadState().active") + "']").style.opacity) === "0.5");
ok("Layers: the percentage next to the slider follows it", q("#st_layopv").textContent === "50%", q("#st_layopv").textContent);
p = String(layPix(180, 110)).split(",").map(Number);
ok("Layers: a half-transparent top layer lets the layer under it show through", p[0] > 90 && p[0] < 170 && p[2] > 90 && p[2] < 170 && p[3] === 255, String(layPix(180, 110)));

setv("#st_layop", "100"); await wait(400);
p = String(layPix(180, 110)).split(",").map(Number);
ok("Layers: going back to 100% restores the solid colour", p[0] > 200 && p[2] < 60, String(layPix(180, 110)));
ok("Layers: the opacity slider and the arrows are named for screen readers", !!q("#st_layop").getAttribute("aria-label") && !!q("[data-act='st-padlayerup']").getAttribute("aria-label") && !!q("[data-act='st-padlayerdown']").getAttribute("aria-label"));

click("[data-act='st-padlayerdel'][data-i='0']"); await wait(500);
ok("Layers: deleting a layer leaves the other one and keeps the pad usable", ev("stPadState().layers.length") === 1 && !!q("#st_pad"));
