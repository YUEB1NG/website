/** The tree is a separate HTML/GL scene. Only instantiate it on demand. */
export function bindAurora(canOpen:()=>boolean, pause:(open:boolean)=>void){
  const trigger=document.querySelector<HTMLButtonElement>('#tree-toggle')!;
  const dialog=document.querySelector<HTMLDialogElement>('#aurora-dialog')!;
  const status=dialog.querySelector<HTMLElement>('[role=status]')!;
  const treeURL='/aurora-christmas-tree.html';
  const historyKey=performance.timeOrigin;
  // Keep even older WebViews on the same page so a single tap can always return.
  const native=typeof dialog.showModal==='function' && typeof dialog.close==='function';
  const background=native?null:document.getElementById('wabi');
  const isOpen=()=>dialog.hasAttribute('open');
  let frame:HTMLIFrameElement|undefined;
  let timer:number|undefined;

  function close(){
    if(!isOpen())return;
    clearTimeout(timer);
    frame?.remove();
    frame=undefined;
    if(native)dialog.close();
    else {
      dialog.removeAttribute('open');
      if(background)background.style.visibility='';
    }
    trigger.setAttribute('aria-expanded','false');
    trigger.focus({preventScroll:true});
    pause(false);
    // Only undo the same-document entry we created, never leave the site.
    if(history.state?.aurora===historyKey)history.back();
  }

  function failed(){
    clearTimeout(timer);
    status.textContent='Unable to open the tree. Tap to return.';
    dialog.removeAttribute('aria-busy');
    frame?.remove();
    frame=undefined;
    timer=window.setTimeout(close,2400);
  }

  function open(){
    if(isOpen()||!canOpen())return;
    if(history.state?.aurora!==historyKey){
      try{history.pushState({...history.state,aurora:historyKey},'');}
      catch{/* Embedded browsers may disallow history changes. */}
    }
    pause(true);
    trigger.setAttribute('aria-expanded','true');
    dialog.setAttribute('aria-busy','true');
    status.textContent='Loading the tree…';
    if(native)dialog.showModal();
    else{
      if(background)background.style.visibility='hidden';
      dialog.setAttribute('open','');
      dialog.tabIndex=-1;
      dialog.focus({preventScroll:true});
    }
    frame=document.createElement('iframe');
    frame.id='aurora-frame';
    frame.title='Aurora Christmas tree';
    frame.tabIndex=-1;
    frame.src=treeURL;
    timer=window.setTimeout(failed,15000);
    dialog.append(frame);
  }

  trigger.addEventListener('click',open);
  dialog.addEventListener('click',close);
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  window.addEventListener('popstate',()=>{
    if(history.state?.aurora===historyKey)open();
    else close();
  });
  window.addEventListener('message',event=>{
    if(!frame||event.source!==frame.contentWindow||event.origin!==location.origin)return;
    switch(event.data?.type){
      case 'aurora:ready':
        clearTimeout(timer);
        dialog.removeAttribute('aria-busy');
        status.textContent='';
        frame.classList.add('ready');
        break;
      case 'aurora:error':failed();break;
      case 'aurora:close':close();break;
    }
  });
  if(!native)window.addEventListener('keydown',event=>{
    if(isOpen()&&event.key==='Escape'){event.preventDefault();close();}
  });
  return {get open(){return isOpen();}};
}
