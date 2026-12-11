const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const docs=path.resolve(__dirname,'../../docs');
const html=fs.readFileSync(path.join(docs,'admin.html'),'utf8');
const css=fs.readFileSync(path.join(docs,'assets/css/admin-sidebar.css'),'utf8');
const js=fs.readFileSync(path.join(docs,'assets/js/admin-sidebar.js'),'utf8');
test('sidebar retains all original sections, removes bottom navigation and respects delivery role',()=>{
 const nav=html.slice(html.indexOf('<nav id="panelTabs"'),html.indexOf('</nav>',html.indexOf('<nav id="panelTabs"')));
 for(const id of ['products','orders','sales','marketing','delivery','gallery','heroBackgrounds','specialDates','settings'])assert.ok(nav.includes('id="'+id+'TabButton"'));
 assert.doesNotMatch(html,/class="tabs-card glass" id="panelTabs"/);
 assert.match(css,/#panelTabs\{position:static/);
 assert.match(html,/setElementVisible\('specialDatesTabButton',isAdmin\)/);
 assert.match(html,/if\(panelRole!=='admin'&&tab!=='delivery'\)return;/);
 assert.match(html,/window\.MagnoAdminSidebar\?\.close\(\)/);
});
test('drawer opens, closes on selection or outside click, restores focus, and is unavailable on login',()=>{
 function element(textContent=''){return {textContent,attrs:{},events:{},open:false,hidden:false,classList:{contains(){return this.owner.hidden},owner:null},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},addEventListener(k,f){this.events[k]=f},focus(){this.focused=true},showModal(){this.open=true},close(){this.open=false;this.events.close?.()},getBoundingClientRect(){return {left:0,right:300,top:0,bottom:700}}};}
 const els=Object.fromEntries(['magnoSidebar','magnoSidebarToggle','magnoSidebarClose','panelTabs','adminView','magnoCurrentSection','magnoSidebarRole'].map(id=>[id,element()]));
 for(const e of Object.values(els))e.classList.owner=e;
 const tabs=[element('Catálogo'),element('Marketing inteligente')];els.panelTabs.querySelectorAll=()=>tabs;els.panelTabs.querySelector=()=>tabs[0];
 const w={};new Function('document','window',js)({getElementById:id=>els[id]},w);
 const menu=w.MagnoAdminSidebar,dialog=els.magnoSidebar,toggle=els.magnoSidebarToggle;
 els.adminView.hidden=true;menu.open();assert.equal(dialog.open,false);
 els.adminView.hidden=false;toggle.events.click();assert.equal(dialog.open,true);assert.equal(toggle.attrs['aria-expanded'],'true');
 menu.select(tabs[1]);assert.equal(dialog.open,false);assert.equal(tabs[1].attrs['aria-current'],'page');assert.equal(els.magnoCurrentSection.textContent,'Marketing inteligente');
 menu.open();dialog.events.click({target:dialog,clientX:100,clientY:100});assert.equal(dialog.open,true);
 dialog.events.click({target:dialog,clientX:350,clientY:100});assert.equal(dialog.open,false);
 menu.open();els.magnoSidebarClose.events.click();assert.equal(dialog.open,false);assert.equal(toggle.focused,true);
 menu.setRole('repartidor');assert.equal(els.magnoSidebarRole.textContent,'Portal de reparto');
});
