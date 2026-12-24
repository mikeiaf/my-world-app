/* ---------- start: the family app says who is playing and which screen to open ---------- */
function __open(kid, view){
  PROFILE = kid; document.body.classList.toggle('boy', kid === 'boy');
  if(kid === 'boy'){ eHome(); if(view === 'parent') eParent(); return; }
  if(!S.onboarded && view !== 'parent'){ showView('home'); return showOnb('egg'); }
  if(view === 'review' && dueFacts().length){ showView('home'); return startReview(); }
  showView(['home', 'games', 'pet', 'table', 'parent'].includes(view) ? view : 'home');
}
window.__busy = () => document.body.classList.contains('in-stage');
/* one step back inside this page; false means there is nowhere left to go */
window.__back = () => {
  if(!$('#sheet').hidden){ if($('#stay')) $('#stay').click(); else closeSheet(); return true; }
  if(window.__busy()){ if($('#xBtn')) askExit(); else leaveStage(); return true; }
  return false;
};
try{ speechSynthesis.onvoiceschanged = null; }catch(e){}
if(parent.__say) heVoice = heVoice || {};
document.addEventListener('pointerdown', () => parent.document.dispatchEvent(new Event('pointerdown')), true);
/* opening all levels is the parent's switch in the family app */
if(window.__KID === 'boy'){ E.unlockAll = !!window.__UNLOCK; saveE(); } else { S.unlockAll = !!window.__UNLOCK; save(); }
__open(window.__KID, window.__VIEW);
