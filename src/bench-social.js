import { tracks } from './music-config.js';
import { validVisitor, believe, believeName, believeWords } from './company/wire.js';
import { token, isToken, userOf } from './company/rooms.js';
export { validVisitor };
export function validMusic(s){return !!s&&Number.isInteger(s.track)&&s.track>=0&&s.track<tracks.length&&Number.isFinite(s.position)&&s.position>=0&&s.position<86400&&typeof s.playing==='boolean'&&Number.isFinite(s.sentAt);}
export function matchesRequest(pending,packet,now=Date.now()){return !!pending&&pending.id===packet.request&&pending.to===packet.from&&pending.expires>now;}

export function makeBenchSocial(){
  const $=id=>document.getElementById(id),peers=new Map();
  let rooms=null,name='Visitor',local=null,music=null,pending=null,incoming=null,session=null,lastInvite=0;
  const emit=(type,detail)=>window.dispatchEvent(new CustomEvent(type,{detail}));
  function status(text){$('bench-status').textContent=text;}
  // `send` is heard by everybody, `tell` only by the companion one shares a bench with. See company/rooms.js.
  async function send(kind,data={}){if(!rooms)return false;if(await rooms.say({kind,name,...data}))return true;status('Connection interrupted. Try again when reconnected.');return false;}
  const tell=(kind,data={})=>session?.room.say({kind,...data})??Promise.resolve(false);
  function end(notify=true){const room=session?.room;if(room){if(notify)tell('leave').finally(()=>room.close());else room.close();}session=null;pending=null;incoming=null;$('bench-invitation').hidden=true;$('bench-leave').hidden=true;$('bench-chat').hidden=true;emit('anshu:shared-end');}
  function say(text,own,who){const row=document.createElement('p');row.className=own?'own':'';const b=document.createElement('b');b.textContent=own?'You':who;row.append(b,document.createTextNode(' '+text));const log=$('bench-chat-log');log.querySelector('.empty')?.remove();log.append(row);while(log.children.length>40)log.firstChild.remove();log.scrollTop=log.scrollHeight;}
  async function sendChat(){const input=$('bench-chat-input'),text=input.value.trim().slice(0,200);if(!text||!session)return;if(await tell('say',{text})){say(text,true);emit('anshu:said',{own:true,text});input.value='';}else status('Not connected to your companion yet. Try again in a moment.');}
  $('bench-chat-form').addEventListener('submit',e=>{e.preventDefault();sendChat();});
  function start(peer,shared,host){
    const room=rooms.pair(userOf(peer),shared,{hear:(from,p)=>{if(session?.room===room&&from===session.peer)companion(p);},broken:()=>{if(session?.room===room){end(false);status('Could not reach your companion. Please ask again.');}}});
    session={peer,host,room};pending=null;incoming=null;$('bench-invitation').hidden=true;$('bench-leave').hidden=false;$('bench-chat').hidden=false;$('bench-chat-with').textContent=peers.get(peer)?.name||'your companion';$('bench-chat-log').replaceChildren(Object.assign(document.createElement('p'),{className:'empty',textContent:'Say hello to your companion.'}));status(host?'Sharing your song. You control playback.':'Listening together. Your host controls the song.');}
  /** The bench list shows who can be asked. */
  function seats(){const selected=$('bench-peers').value;$('bench-peers').replaceChildren(new Option('Choose an online listener',''));for(const [peer,entry] of peers)if(entry.state?.seated)$('bench-peers').add(new Option(`${entry.name} · ${entry.state.bench?'Riverside':'Blossom'} bench`,peer));if(peers.has(selected))$('bench-peers').value=selected;}
  function left(peer){if(!peers.delete(peer))return;emit('anshu:peer-left',peer);if(incoming?.from===peer){incoming=null;$('bench-invitation').hidden=true;}if(session?.peer===peer){end(false);status('Your companion went offline.');}seats();}
  /** `from` is known from the room the words came in. */
  function receive(from,p){
    if(!rooms)return;
    const known=peers.get(from),called=believeName(p.name),there=known??{name:called,state:null},sat=there.state?.seated?there.state.bench:null,renamed=there.name!==called;
    if(!known){peers.set(from,there);emit('anshu:peer',{id:from,name:called});}else if(renamed){there.name=called;emit('anshu:peer',{id:from,name:called});}
    if(p.kind==='hello'||p.kind==='state'){const state=believe(p.state);if(state){there.state=state;emit('anshu:peer-state',{id:from,state,name:called});}if(renamed||sat!==(there.state?.seated?there.state.bench:null))seats();return;}
    if(p.to!==rooms?.me)return;
    if(p.kind==='give'){emit('anshu:given',{from,gift:p.gift});return;}if(p.kind==='took'){emit('anshu:taken',{from});return;}
    if(p.kind==='request'){
      if(session||incoming||!local?.seated||typeof p.request!=='string'||p.request.length>80||!Number.isFinite(p.expires)||p.expires<Date.now()||p.expires>Date.now()+35000)return;
      incoming={from,request:p.request,expires:p.expires};$('bench-invitation-text').textContent=`${called} asks to sit beside you and listen to your song.`;$('bench-invitation').hidden=false;emit('anshu:bench-focus');
    }else if(p.kind==='accept'&&matchesRequest(pending,{from,request:p.request})&&isToken(p.token)&&[0,1].includes(p.bench)){
      start(from,p.token,false);emit('anshu:shared-start');emit('anshu:join-bench',{bench:p.bench});if(validMusic(p.music))emit('anshu:shared-music',p.music);
    }else if(p.kind==='decline'&&matchesRequest(pending,{from,request:p.request})){pending=null;status('The invitation was declined.');}
  }
  /** What the companion says in the room for two. */
  function companion(p){
    if(p.kind==='music'&&!session.host&&validMusic(p.music))emit('anshu:shared-music',p.music);
    if(p.kind==='leave'){end(false);status('Shared listening ended.');}
    if(p.kind==='say'&&typeof p.text==='string'&&p.text.trim()){const id=session.peer,who=peers.get(id)?.name||'Companion',text=p.text.trim().slice(0,200);say(text,false,who);emit('anshu:said',{id,name:who,text});if($('bench-panel').hidden)$('activity-status').textContent=`${who}: ${text}`;}
  }
  async function request(to){if(!rooms){status('Join Chat first to connect with other visitors.');return;}
    if(!local?.visible){status('Choose Walk or Listen first to bring in your avatar.');return;}
    if(session){status('Leave your current shared session first.');return;}
    if(!peers.get(to)?.state?.seated){status('Choose someone sitting on a bench.');return;}
    if(Date.now()-lastInvite<5000)return;lastInvite=Date.now();pending={id:crypto.randomUUID(),to,expires:Date.now()+30000};
    if(await send('request',{to,request:pending.id,expires:pending.expires}))status(`Request sent to ${peers.get(to).name}. Waiting for permission…`);else pending=null;
  }
  $('bench-request').addEventListener('click',()=>request($('bench-peers').value));
  // Walking up to someone who is seated offers a one-tap request.
  let nearby=null;
  function checkNearby(){
    let best=null,bestDistance=6;
    if(rooms&&local?.visible&&!local.seated&&!session)for(const [peer,entry] of peers){const s=entry.state;if(!s?.seated)continue;const distance=Math.hypot(s.x-local.x,s.z-local.z);if(distance<bestDistance){best=peer;bestDistance=distance;}}
    nearby=best;$('bench-nearby').hidden=!best;if(best)$('bench-nearby').textContent=`Ask ${peers.get(best).name} to sit together`;
  }
  $('bench-nearby').addEventListener('click',()=>{if(!nearby)return;$('bench-panel').hidden=false;if([...$('bench-peers').options].some(o=>o.value===nearby))$('bench-peers').value=nearby;request(nearby);});
  $('bench-accept').addEventListener('click',async()=>{
    if(!incoming||incoming.expires<Date.now()||!local?.seated||session){status('This request is no longer available.');$('bench-invitation').hidden=true;incoming=null;return;}
    const invite=incoming,shared=token();start(invite.from,shared,true);emit('anshu:host-bench');
    if(!await send('accept',{to:invite.from,request:invite.request,token:shared,bench:local.bench,music})){end(false);status('Could not accept. Please try again.');}
  });
  $('bench-decline').addEventListener('click',()=>{if(incoming)send('decline',{to:incoming.from,request:incoming.request});incoming=null;$('bench-invitation').hidden=true;});
  $('bench-leave').addEventListener('click',()=>{end();status('You left shared listening.');});
  for(const event of ['anshu:leave-seat','anshu:listen-cancel'])window.addEventListener(event,()=>end());
  window.addEventListener('anshu:scene-state',e=>{local=e.detail;checkNearby();if(rooms&&peers.size)send('state',{state:local});});
  window.addEventListener('anshu:give',e=>send('give',{to:e.detail.to,gift:e.detail.gift}));window.addEventListener('anshu:took',e=>send('took',{to:e.detail.to}));
  window.addEventListener('anshu:audio-snapshot',e=>{music=e.detail;if(session?.host)tell('music',{music});});
  setInterval(()=>{const now=Date.now();if(pending&&pending.expires<now){pending=null;status('Request expired. You can ask again.');}if(incoming&&incoming.expires<now){incoming=null;$('bench-invitation').hidden=true;status('Seat request expired.');}},1000);
  return {receive,left,
    /** For those who do not know us yet: our name, and where we are. */
    greet(){if(rooms)rooms.say({kind:'hello',name,...(local?{state:local}:{})});},
    /** What the visitor has written in the chat, over their own head. The others see it when the database has taken it. */
    speak(text){text=believeWords(text);if(text)emit('anshu:said',{own:true,text});},
    /** A message the database has taken, over the head of whoever wrote it. */
    wrote({user_id,content}){const from=[...peers.keys()].filter(key=>userOf(key)===user_id).pop(),who=peers.get(from),text=believeWords(content);if(who&&text)emit('anshu:said',{id:from,name:who.name,text});},
    connected(value,displayName){const arrived=!rooms;rooms=value;name=believeName(displayName);if(arrived)emit('anshu:online',{id:rooms.me,name});this.greet();$('bench-offline').hidden=false;if(arrived)status('Online. Choose a listener to request a shared seat.');},
    disconnected(){end(false);for(const peer of peers.keys())emit('anshu:peer-left',peer);peers.clear();if(rooms)emit('anshu:offline');rooms=null;$('bench-peers').replaceChildren(new Option('No listeners connected',''));$('bench-offline').hidden=true;status('Offline. Join Chat to meet visitors.');}
  };
}
