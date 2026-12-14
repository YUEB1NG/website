const treeURL='/aurora-christmas-tree.html';

/** The glass dome is the hand-off point between the two WebGL scenes. */
export function bindAurora(canOpen:(restoring:boolean)=>boolean, travel:(away:boolean)=>void){
  const trigger=document.querySelector<HTMLButtonElement>('#tree-toggle')!;
  const dialog=document.querySelector<HTMLDialogElement>('#aurora-dialog')!;
  const status=dialog.querySelector<HTMLElement>('[role=status]')!;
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
    cancelTap();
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
    cancelTap();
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
    // Always navigate normally on intent, even if idle prefetch failed or
    // is still in flight. The browser owns validation and frame security.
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
  // The modal makes the parent prism inert. While the child is loading,
  // hit-test that same glass (not the rotating glint's bounding box). This
  // also follows the last part of its descent and any viewport changes.
  const orb=document.querySelector<HTMLElement>('#orb')!;
  function onGlass(e:MouseEvent){
    const {left,top,width,bottom}=orb.getBoundingClientRect(),r=width/2;
    return bottom>=dialog.clientHeight&&e.clientY<=dialog.clientHeight&&
      Math.hypot(e.clientX-left-r,e.clientY-top-r)<=r;
  }
  let tap:{id:number;x:number;y:number;at:number;child:HTMLIFrameElement}|undefined;
  const cancelTap=()=>{tap=undefined;};
  let lastRelease=-Infinity;
  dialog.addEventListener('pointerdown',e=>{
    if(tap||!e.isPrimary){cancelTap();return;}
    if(!frame||leaving||!dialog.hasAttribute('aria-busy')||e.button!==0||!onGlass(e))return;
    e.preventDefault();
    tap={id:e.pointerId,x:e.clientX,y:e.clientY,at:e.timeStamp,child:frame};
    // Finish a tap begun on the glass even when ready lands mid-press.
    if(e.isTrusted)dialog.setPointerCapture(e.pointerId);
  });
  function checkTap(e:PointerEvent){
    if(tap?.id===e.pointerId&&(Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>8||!onGlass(e)))cancelTap();
  }
  dialog.addEventListener('pointermove',checkTap);
  dialog.addEventListener('pointerup',e=>{
    lastRelease=e.timeStamp;
    checkTap(e);
    if(!tap||tap.id!==e.pointerId)return;
    const {at,child}=tap;
    cancelTap();
    if(frame!==child||e.timeStamp-at>=550)return;
    modality='pointer';
    close();
  });
  // WebKit may send a standalone click while an iframe navigation is
  // pending. Ignore a paired pointerup's click, especially after a drag.
  dialog.addEventListener('click',e=>{
    if(!e.isTrusted||e.timeStamp-lastRelease<32||!dialog.hasAttribute('aria-busy')||!onGlass(e))return;
    modality='pointer';
    close();
  });
  // No compatibility click on the home page just uncovered by pointerup.
  dialog.addEventListener('touchend',e=>{
    if(e.cancelable&&(leaving||!isOpen()))e.preventDefault();
  },{passive:false});
  for(const type of ['pointercancel','lostpointercapture'])dialog.addEventListener(type,cancelTap);
  for(const type of ['pagehide','resize'])window.addEventListener(type,cancelTap);
  window.addEventListener('blur',()=>{if(tap&&!document.hasFocus())cancelTap();});
  document.addEventListener('visibilitychange',cancelTap);
  dialog.addEventListener('keydown',e=>{
    if(!dialog.hasAttribute('data-horizon')||e.repeat||e.isComposing||e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.key==='Enter'||e.key===' '){
      e.preventDefault();
      modality='keyboard';
      close();
    }
  });
  // Once ready, only the child's curved dome handles new gestures.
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

/** Warm only the HTTP cache. No child document, scripts or WebGL until a tap. */
export function treePrefetch(homeSettled:()=>boolean){
  let scheduled=false,done=false,waiting:AbortController|undefined;
  const allowed=()=>!done&&homeSettled()&&!document.hidden;
  function warm(){
    scheduled=false;
    // An idle callback may run after a tap, drag, replay or backgrounding.
    if(!allowed())return;
    done=true;
    const connection=(navigator as Navigator & {
      connection?:{saveData?:boolean;effectiveType?:string;downlink?:number};
    }).connection;
    if(!navigator.onLine||connection?.saveData||matchMedia('(prefers-reduced-data: reduce)').matches||
       ['slow-2g','2g','3g'].includes(connection?.effectiveType??'')||(connection?.downlink??Infinity)<1.5)return;
    // Same URL and default cache semantics as the iframe. Drain the body
    // without decoding or retaining it; no-cache still revalidates its ETag.
    const request=waiting=new AbortController();
    const expiry=setTimeout(()=>request.abort(),5000);
    void fetch(treeURL,{mode:'same-origin',priority:'low',redirect:'error',signal:request.signal})
      .then(response=>response.blob())
      .catch(()=>{/* The normal entry remains available. */})
      .finally(()=>{waiting=undefined;clearTimeout(expiry);});
  }
  return {
    schedule(){
      if(scheduled||!allowed())return;
      scheduled=true;
      if(typeof window.requestIdleCallback==='function')window.requestIdleCallback(warm);
      else window.setTimeout(warm,250);
    },
    // Give intent priority. WebKit can otherwise run two full transfers
    // concurrently, even when the speculative response has begun streaming.
    visited(){done=true;waiting?.abort();}
  };
}
