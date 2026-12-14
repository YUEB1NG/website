/** The glass dome is the hand-off point between the two WebGL scenes. */
export function bindAurora(canOpen:(restoring:boolean)=>boolean, travel:(away:boolean)=>void){
  const trigger=document.querySelector<HTMLButtonElement>('#tree-toggle')!;
  const dialog=document.querySelector<HTMLDialogElement>('#aurora-dialog')!;
  const status=dialog.querySelector<HTMLElement>('[role=status]')!;
  const treeURL='/aurora-christmas-tree.html';
  const historyKey=performance.timeOrigin;
  const native=typeof dialog.showModal==='function' && typeof dialog.close==='function';
  const background=native?null:document.getElementById('wabi');
  const isOpen=()=>dialog.hasAttribute('open');
  let frame:HTMLIFrameElement|undefined;
  let painted=false;
  let timer:number|undefined;
  let watchdog:{pause():void;resume():void}|undefined;
  function clearTimer(){
    clearTimeout(timer);
    watchdog=undefined;
  }
  // The child's first paint depends on rAF, which can be suspended in a
  // background tab. Only spend the loading budget while the page is visible.
  const pause=()=>watchdog?.pause(),resume=()=>watchdog?.resume();
  document.addEventListener('visibilitychange',()=>document.hidden?pause():resume());
  window.addEventListener('pagehide',pause);
  window.addEventListener('pageshow',resume);
  let leaving=false,pointerEntry=false;
  let modality:'pointer'|'keyboard'|undefined;

  function finish(){
    clearTimer();
    dialog.removeAttribute('data-horizon');
    dialog.removeAttribute('aria-busy');
    status.textContent='';
    frame?.remove();
    frame=undefined;
    // A key-initiated showModal() can otherwise leave :focus-visible stuck
    // after the visitor taps inside the child document and is returned here.
    if(modality)trigger.dataset.returnedBy=modality;
    if(native)dialog.close();
    else{
      dialog.removeAttribute('open');
      if(background)background.inert=false;
    }
    leaving=false;
    trigger.setAttribute('aria-expanded','false');
    // Forward may have opened the tree from the resting glass, where
    // the greeting is inert. Leave keyboard focus on its visible control.
    const destination=document.querySelector<HTMLElement>('#wabi[data-state="rest"] #start')??trigger;
    destination.focus({preventScroll:true});
  }

  function close(){
    if(!isOpen()||leaving)return;
    leaving=true;
    clearTimer();
    // Keep our outgoing image only until the underlying prism starts rising.
    travel(false);
    if(frame?.classList.contains('ready')){
      frame.classList.remove('ready');
      // Touch WebViews can dispatch a synthetic mouse click after pointerup.
      // Even with the fade disabled, keep the transparent shield for that click.
      const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
      timer=window.setTimeout(finish,reduce?60:200);
    }else finish();
    if(history.state?.aurora===historyKey)history.back();
  }

  function failed(){
    clearTimer();
    status.classList.remove('sr-only');
    status.textContent='暂时无法显示圣诞树，即将返回。';
    dialog.removeAttribute('data-horizon');
    dialog.removeAttribute('aria-busy');
    frame?.remove();
    frame=undefined;
    timer=window.setTimeout(close,1800);
  }

  function open(event?:MouseEvent){
    if(leaving)finish();
    const restoring=history.state?.aurora===historyKey;
    if(isOpen()||!canOpen(restoring))return;
    if(!restoring){
      try{history.pushState({...history.state,aurora:historyKey},'');}
      catch{/* Embedded browsers may disallow history changes. */}
    }
    pointerEntry=!!event?.detail;
    modality=undefined;
    trigger.setAttribute('aria-expanded','true');
    status.textContent='';
    if(native)dialog.showModal();
    else{
      if(background)background.inert=true;
      dialog.setAttribute('open','');
      dialog.tabIndex=-1;
      dialog.focus({preventScroll:true});
    }
    travel(true);
    // Start the network leg on intent, never on the homepage or on hover.
    // Parsing can overlap the descent. The two WebGL renderers should not.
    dialog.setAttribute('aria-busy','true');
    status.classList.add('sr-only');
    status.textContent='正在进入圣诞树';
    painted=false;
    frame=document.createElement('iframe');
    frame.id='aurora-frame';
    frame.title='Aurora Christmas tree';
    frame.tabIndex=-1;
    frame.setAttribute('data-approaching','');
    frame.setAttribute('data-hold-score','');
    frame.src=treeURL;
    dialog.append(frame);
  }

  // The prism and the incoming scene must agree on the same physical arc.
  // Start the watchdog only after landing, as in the previous serial path.
  function dock(){
    if(!frame||leaving||!frame.hasAttribute('data-approaching'))return;
    frame.removeAttribute('data-approaching');
    if(painted){reveal();return;}
    // Illuminate only the settled glass, never the moving globe. CSS delays
    // the light alone. A ready frame always takes over immediately.
    dialog.setAttribute('data-horizon','');
    const child=frame;
    let remaining=15_000,deadline=0,running=false,grace=false;
    const waiting=()=>frame===child&&!leaving&&!child.classList.contains('ready');
    watchdog={
      pause(){
        if(!running)return;
        clearTimeout(timer);
        remaining=Math.max(0,deadline-performance.now());
        running=false;
      },
      resume(){
        if(document.hidden||running||!waiting())return;
        running=true;
        deadline=performance.now()+remaining;
        timer=window.setTimeout(()=>{
          if(!waiting()||!running)return;
          running=false;
          // A stalled queue can hold both this timer and the child's ready
          // message. Allow one short turn for the message, not a retry loop.
          if(!grace&&performance.now()-deadline>1000){
            grace=true;
            remaining=2500;
            resume();
          }else failed();
        },remaining);
      }
    };
    resume();
  }

  function reveal(){
    if(!frame||frame.hasAttribute('data-approaching')||frame.classList.contains('ready'))return;
    clearTimer();
    dialog.removeAttribute('data-horizon');
    dialog.removeAttribute('aria-busy');
    status.textContent='';
    frame.removeAttribute('tabindex');
    frame.classList.add('ready');
    // Until this point even an expensive first paint must leave the
    // opening movement at time zero, not play it behind an invisible frame.
    frame.removeAttribute('data-hold-score');
    frame.contentDocument?.addEventListener('pointerdown',()=>{modality='pointer';},true);
    frame.contentDocument?.addEventListener('keydown',()=>{modality='keyboard';},true);
    // A new frame defaults to keyboard modality even after a pointer tap.
    const dome=frame.contentDocument?.getElementById('aurora-dome');
    dome?.classList.toggle('from-pointer',pointerEntry);
    dome?.focus({preventScroll:true});
  }

  trigger.addEventListener('click',open);
  trigger.addEventListener('blur',()=>{delete trigger.dataset.returnedBy;});
  trigger.addEventListener('keydown',()=>{delete trigger.dataset.returnedBy;});
  // Only the child's curved dome handles short taps / keyboard activation.
  // The browser's Back command still traverses our same-document entry.
  dialog.addEventListener('cancel',event=>event.preventDefault());
  window.addEventListener('popstate',()=>{
    if(history.state?.aurora===historyKey)open();
    else close();
  });
  window.addEventListener('message',event=>{
    if(leaving||!frame||event.source!==frame.contentWindow||event.origin!==location.origin)return;
    switch(event.data?.type){
      case 'aurora:ready':
        painted=true;
        reveal();
        break;
      case 'aurora:error':failed();break;
      case 'aurora:close':close();break;
    }
  });
  return {get open(){return isOpen();},get loading(){return dialog.hasAttribute('aria-busy');},dock};
}
