import { tracks } from './music-config.js';
import { validVisitor, believe, believeWords } from './company/wire.js';
export { validVisitor };
export function validMusic(s){return !!s&&Number.isInteger(s.track)&&s.track>=0&&s.track<tracks.length&&Number.isFinite(s.position)&&s.position>=0&&s.position<86400&&typeof s.playing==='boolean'&&Number.isFinite(s.sentAt);}
export function matchesRequest(pending,packet,now=Date.now()){return !!pending&&pending.id===packet.request&&pending.to===packet.from&&pending.expires>now;}

export function makeBenchSocial(){
  const $=id=>document.getElementById(id),id=crypto.randomUUID();
  let channel=null,name='Visitor',peers=new Map(),local=null,music=null,pending=null,incoming=null,session=null,lastTrack=0,lastInvite=0;
  const emit=(type,detail)=>window.dispatchEvent(new CustomEvent(type,{detail}));
  function status(text){$('bench-status').textContent=text;}
  async function send(kind,data={}){if(!channel)return false;try{const result=await channel.send({type:'broadcast',event:'bench',payload:{kind,from:id,...data}});if(result!=='ok'){status('Connection interrupted. Try again when reconnected.');return false;}return true;}catch{status('Connection interrupted.');return false;}}
  function end(notify=true){if(session&&notify)send('leave',{to:session.peer,token:session.token});session=null;pending=null;incoming=null;$('bench-invitation').hidden=true;$('bench-leave').hidden=true;$('bench-chat').hidden=true;emit('anshu:shared-end');}
  // Messages are addressed to the shared session; the room transport is public.
  function say(text,own,who){const row=document.createElement('p');row.className=own?'own':'';const b=document.createElement('b');b.textContent=own?'You':who;row.append(b,document.createTextNode(' '+text));const log=$('bench-chat-log');log.querySelector('.empty')?.remove();log.append(row);while(log.children.length>40)log.firstChild.remove();log.scrollTop=log.scrollHeight;}
  async function sendChat(){const input=$('bench-chat-input'),text=input.value.trim().slice(0,200);if(!text||!session)return;if(await send('say',{to:session.peer,token:session.token,text})){say(text,true);emit('anshu:said',{own:true,text});input.value='';}}
  $('bench-chat-form').addEventListener('submit',e=>{e.preventDefault();sendChat();});
  function start(peer,token,host){session={peer,token,host};pending=null;incoming=null;$('bench-invitation').hidden=true;$('bench-leave').hidden=false;$('bench-chat').hidden=false;$('bench-chat-with').textContent=peers.get(peer)?.name||'your companion';$('bench-chat-log').replaceChildren(Object.assign(document.createElement('p'),{className:'empty',textContent:'Say hello to your companion.'}));status(host?'Sharing your song. You control playback.':'Listening together. Your host controls the song.');}
  function presence(state){
    // What they told us directly is newer than what stands in the list of who is there.
    const next=new Map(),fresh=[];for(const list of Object.values(state||{}))for(const p of list){if(typeof p.visitor_id==='string'&&p.visitor_id!==id&&p.visitor_id.length<=80&&typeof p.display_name==='string'){const known=peers.get(p.visitor_id);if(!known)fresh.push(p.visitor_id);next.set(p.visitor_id,{name:p.display_name.slice(0,40),state:known?.state??believe(p.scene)});}}
    for(const peer of peers.keys())if(!next.has(peer)){emit('anshu:peer-left',peer);if(session?.peer===peer){end(false);status('Your companion went offline.');}}
    peers=next;const selected=$('bench-peers').value;$('bench-peers').replaceChildren(new Option('Choose an online listener',''));
    for(const [peer,entry] of peers){if(entry.state?.seated)$('bench-peers').add(new Option(`${entry.name} · ${entry.state.bench?'Riverside':'Blossom'} bench`,peer));}
    for(const peer of fresh){const {name:who,state:theirs}=peers.get(peer);emit('anshu:peer',{id:peer,name:who});if(theirs)emit('anshu:peer-state',{id:peer,state:theirs,name:who});}
    if(fresh.length&&local)send('state',{state:local});
    if(peers.has(selected))$('bench-peers').value=selected;
  }
  function receive(p){
    if(!p||typeof p!=='object'||p.from===id||!peers.has(p.from))return;
    if(p.kind==='state'){const state=believe(p.state);if(state){peers.get(p.from).state=state;emit('anshu:peer-state',{id:p.from,state,name:peers.get(p.from).name});}return;}
    // Words spoken aloud, for everybody to see over the speaker's head. Nobody can fill the valley with them.
    if(p.kind==='said'){const who=peers.get(p.from),text=believeWords(p.text),now=Date.now();if(text&&now-(who.spoke??0)>1200){who.spoke=now;emit('anshu:said',{id:p.from,name:who.name,text});}return;}
    if(p.to!==id)return;
    if(p.kind==='give'){emit('anshu:given',{from:p.from,gift:p.gift});return;}if(p.kind==='took'){emit('anshu:taken',{from:p.from});return;}
    if(p.kind==='request'){
      if(session||incoming||!local?.seated||typeof p.request!=='string'||p.request.length>80||!Number.isFinite(p.expires)||p.expires<Date.now()||p.expires>Date.now()+35000)return;
      incoming={...p};$('bench-invitation-text').textContent=`${peers.get(p.from).name} asks to sit beside you and listen to your song.`;$('bench-invitation').hidden=false;emit('anshu:bench-focus');
    }else if(p.kind==='accept'&&matchesRequest(pending,p)&&typeof p.token==='string'&&p.token.length<=80&&[0,1].includes(p.bench)){
      start(p.from,p.token,false);emit('anshu:shared-start');emit('anshu:join-bench',{bench:p.bench});if(validMusic(p.music))emit('anshu:shared-music',p.music);
    }else if(p.kind==='decline'&&matchesRequest(pending,p)){pending=null;status('The invitation was declined.');}
    else if(session&&p.from===session.peer&&p.token===session.token){
      if(p.kind==='music'&&!session.host&&validMusic(p.music))emit('anshu:shared-music',p.music);
      if(p.kind==='leave'){end(false);status('Shared listening ended.');}
      if(p.kind==='say'&&typeof p.text==='string'&&p.text.trim()){const who=peers.get(p.from)?.name||'Companion',text=p.text.trim().slice(0,200);say(text,false,who);emit('anshu:said',{id:p.from,name:who,text});if($('bench-panel').hidden)$('activity-status').textContent=`${who}: ${text}`;}
    }
  }
  async function request(to){if(!channel){status('Join Chat first to connect with other visitors.');return;}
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
    if(channel&&local?.visible&&!local.seated&&!session)for(const [peer,entry] of peers){const s=entry.state;if(!s?.seated)continue;const distance=Math.hypot(s.x-local.x,s.z-local.z);if(distance<bestDistance){best=peer;bestDistance=distance;}}
    nearby=best;$('bench-nearby').hidden=!best;if(best)$('bench-nearby').textContent=`Ask ${peers.get(best).name} to sit together`;
  }
  $('bench-nearby').addEventListener('click',()=>{if(!nearby)return;$('bench-panel').hidden=false;if([...$('bench-peers').options].some(o=>o.value===nearby))$('bench-peers').value=nearby;request(nearby);});
  $('bench-accept').addEventListener('click',async()=>{
    if(!incoming||incoming.expires<Date.now()||!local?.seated||session){status('This request is no longer available.');$('bench-invitation').hidden=true;incoming=null;return;}
    const invite=incoming,token=crypto.randomUUID();start(invite.from,token,true);emit('anshu:host-bench');
    if(!await send('accept',{to:invite.from,request:invite.request,token,bench:local.bench,music})){end(false);status('Could not accept. Please try again.');}
  });
  $('bench-decline').addEventListener('click',()=>{if(incoming)send('decline',{to:incoming.from,request:incoming.request});incoming=null;$('bench-invitation').hidden=true;});
  $('bench-leave').addEventListener('click',()=>{end();status('You left shared listening.');});
  for(const event of ['anshu:leave-seat','anshu:listen-cancel'])window.addEventListener(event,()=>end());
  // Where everybody is goes straight from page to page; the list of who is there only keeps the outline, for whoever comes later.
  const outline=({visible,seated,bench,x,y,z,angle,offset}={})=>({visible,seated,bench,x,y,z,angle,offset}),track=()=>channel?.track({visitor_id:id,display_name:name,scene:local&&outline(local)}).catch(()=>{});let tracked='';
  window.addEventListener('anshu:scene-state',e=>{local=e.detail;checkNearby();if(!channel)return;if(peers.size)send('state',{state:local});const now=JSON.stringify(outline(local));if(now!==tracked&&Date.now()-lastTrack>5000){lastTrack=Date.now();tracked=now;track();}});
  window.addEventListener('anshu:give',e=>send('give',{to:e.detail.to,gift:e.detail.gift}));window.addEventListener('anshu:took',e=>send('took',{to:e.detail.to}));
  window.addEventListener('anshu:audio-snapshot',e=>{music=e.detail;if(session?.host)send('music',{to:session.peer,token:session.token,music});});
  setInterval(()=>{const now=Date.now();if(pending&&pending.expires<now){pending=null;status('Request expired. You can ask again.');}if(incoming&&incoming.expires<now){incoming=null;$('bench-invitation').hidden=true;status('Seat request expired.');}},1000);
  return {receive,presence,
    /** What the visitor has written in the chat, over their own head and on everybody's screen. */
    speak(text){text=believeWords(text);if(!text)return;emit('anshu:said',{own:true,text});send('said',{text});},
    connected(value,displayName){const arrived=!channel;channel=value;name=displayName||'Visitor';if(arrived)emit('anshu:online',{id,name});track();$('bench-offline').hidden=false;status('Online. Choose a listener to request a shared seat.');},
    disconnected(){end(false);for(const peer of peers.keys())emit('anshu:peer-left',peer);peers.clear();if(channel)emit('anshu:offline');channel=null;$('bench-peers').replaceChildren(new Option('No listeners connected',''));$('bench-offline').hidden=true;status('Offline. Join Chat to meet visitors.');}
  };
}
