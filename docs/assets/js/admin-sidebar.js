/* Navigation uses the original buttons and role-aware setTab, not a second router. */
(function(){
 const dialog=document.getElementById('magnoSidebar'),toggle=document.getElementById('magnoSidebarToggle'),closeButton=document.getElementById('magnoSidebarClose'),nav=document.getElementById('panelTabs'),view=document.getElementById('adminView');
 if(!dialog||!toggle||!closeButton||!nav||!view)return;
 function sync(open){toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Ocultar menú':'Mostrar menú');}
 function open(){if(view.classList.contains('hidden')||dialog.open)return;dialog.showModal();sync(true);}
 function close(){if(dialog.open)dialog.close();sync(false);}
 function select(button){
  nav.querySelectorAll('.tab-btn').forEach(b=>{if(b===button)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  const title=document.getElementById('magnoCurrentSection');
  if(title&&button)title.textContent=button.textContent.trim().replace(/\s+/g,' ');
  close();
 }
 function setRole(role){document.getElementById('magnoSidebarRole').textContent=role==='admin'?'Portal administrativo':'Portal de reparto';}
 toggle.addEventListener('click',()=>{if(dialog.open)close();else open();});
 closeButton.addEventListener('click',close);
 dialog.addEventListener('close',()=>{if(dialog.open)return;sync(false);if(!view.classList.contains('hidden'))toggle.focus({preventScroll:true});});
 dialog.addEventListener('click',event=>{
  if(event.target!==dialog)return;
  const rect=dialog.getBoundingClientRect();
  if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)close();
 });
 window.MagnoAdminSidebar={open,close,select,setRole};
 const current=nav.querySelector('.tab-btn.active');if(current)select(current);
})();
