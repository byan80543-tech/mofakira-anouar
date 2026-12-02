/* Inline, scrollable writing-tool panels. Keep this behavior in an external file
 * so the application HTML remains free of inline JavaScript.
 */
'use strict';

(()=>{
 const rib=document.getElementById('rib');
 if(!rib||rib.dataset.inlinePanelsReady==='true')return;
 const tabs=rib.querySelector('.rib-tabs');
 if(!tabs)return;

 const host=document.createElement('div');
 host.id='rib-panels';
 host.setAttribute('aria-label','محتوى أدوات الكتابة');
 rib.appendChild(host);

 const menus=[...tabs.querySelectorAll(':scope > details.rib-menu')];
 menus.forEach((menu,index)=>{
  const summary=menu.querySelector(':scope > summary');
  const panel=menu.querySelector(':scope > .rib-pop');
  if(!summary||!panel)return;

  if(!panel.id)panel.id='anwar-ribbon-panel-'+(index+1);
  summary.setAttribute('aria-controls',panel.id);
  summary.setAttribute('aria-expanded',String(menu.open));
  panel.hidden=!menu.open;
  host.appendChild(panel);

  menu.addEventListener('toggle',()=>{
   panel.hidden=!menu.open;
   summary.setAttribute('aria-expanded',String(menu.open));
  });
 });

 rib.dataset.inlinePanelsReady='true';
})();
