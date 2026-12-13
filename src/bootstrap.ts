import './style.css';
import { opening } from './blueprint';

if(document.documentElement.dataset.loadFailed!=='true'){
const app=document.querySelector<HTMLElement>('#wabi')!;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
// Set the label before measuring the blueprint so the wipe lands on identical type.
const pointer=matchMedia('(pointer: coarse)');
const start=document.querySelector<HTMLButtonElement>('#start')!;
function label(){
  start.textContent=pointer.matches?'Tap to start':'Click to start';
  if(opening.active)opening.measure();
}
label();
pointer.addEventListener('change',label);
app.inert=true;
if(!reduced)opening.start();
window.addEventListener('resize',()=>{if(opening.active)opening.measure();});
// The same sheet stays in place while the larger 3D module loads.
void import('./main').catch(error=>{
  console.error('Unable to start the scene',error);
  document.querySelector<HTMLElement>('#status')!.textContent='Unable to load the scene. Please reload.';
  opening.finish();
  window.dispatchEvent(new Event('wabi:load-failed'));
});

}
