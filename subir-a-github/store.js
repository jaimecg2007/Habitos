// Datos: copia local en el dispositivo + base de datos de Supabase.
const S = (() => {
  const EMPTY=()=>({habits:{},days:{},seeded:true}), UID="habitos-uid", key=u=>"habitos-2027-"+u;
  let sb=null, uid=null, mail="", auth={s:"load"}, st=EMPTY(), dirty=new Set(), sync="load", busy=false, pulling=false, rev=0, wait=0, timer=0, snap={st,sync,ready:false};
  const subs=new Set(), tell=()=>subs.forEach(f=>f());
  const emit=()=>{ snap={st,sync,ready:snap.ready}; tell(); };
  const setAuth=a=>{ auth=a; tell(); };
  const setSync=s=>{ if(sync!==s){ sync=s; emit(); } };
  const ls={get:k=>{ try{ return localStorage.getItem(k); }catch{ return null; } }, set:(k,v)=>{ try{ localStorage.setItem(k,v); }catch{} }, del:k=>{ try{ localStorage.removeItem(k); }catch{} }};
  const store=()=>uid&&ls.set(key(uid),JSON.stringify({st,dirty:[...dirty]}));

  // Claves de cambio: "h|id" (hábito) y "d|fecha|id" (registro de un día).
  function diff(a,b){
    const r=[];
    for(const id of new Set([...Object.keys(a.habits),...Object.keys(b.habits)])) if(a.habits[id]!==b.habits[id]) r.push("h|"+id);
    for(const d of new Set([...Object.keys(a.days),...Object.keys(b.days)])) if(a.days[d]!==b.days[d])
      for(const id of new Set([...Object.keys(a.days[d]||{}),...Object.keys(b.days[d]||{})])) if(a.days[d]?.[id]!==b.days[d]?.[id]) r.push("d|"+d+"|"+id);
    return r;
  }
  const at=(s,k)=>{ const [t,a,b]=k.split("|"); return t==="h"?s.habits[a]:s.days[a]?.[b]; };
  function commit(next){ const k=diff(st,next); if(!k.length) return; k.forEach(x=>dirty.add(x)); st=next; rev++; store(); emit(); flush(); }

  const retryable=x=>!x.status||x.status===401||x.status===429||x.status>=500;
  const run=async q=>{ const r=await q; if(r.error) throw Object.assign(new Error(r.error.message),{status:r.status}); return r.data; };
  function fail(x,again){
    if(retryable(x)){ wait=Math.min(60000,(wait||1500)*2); clearTimeout(timer); timer=setTimeout(again,wait); setSync("retry"); }
    else { console.error(x); setSync("error"); }
  }
  async function flush(){
    if(busy||!uid||!dirty.size) return;
    const me=uid; busy=true; clearTimeout(timer); setSync("save");
    try{
      while(dirty.size && uid===me){
        const keys=[...dirty].slice(0,400), base=st, hUp=[], hDel=[], dUp=[], dDel={};
        for(const k of keys){ const [t,a,b]=k.split("|"), v=at(base,k);
          if(t==="h") v?hUp.push({user_id:me,id:a,data:v}):hDel.push(a);
          else if(v) dUp.push({user_id:me,day:a,habit_id:b,status:v.s,note:v.n||""}); else (dDel[b]??=[]).push(a); }
        if(hUp.length) await run(sb.from("habits").upsert(hUp,{onConflict:"user_id,id"}));
        if(dUp.length) await run(sb.from("entries").upsert(dUp,{onConflict:"user_id,day,habit_id"}));
        for(const [id,ds] of Object.entries(dDel)) for(let i=0;i<ds.length;i+=100) await run(sb.from("entries").delete().eq("user_id",me).eq("habit_id",id).in("day",ds.slice(i,i+100)));
        if(hDel.length) await run(sb.from("habits").delete().eq("user_id",me).in("id",hDel));
        if(uid!==me) break;
        keys.forEach(k=>{ if(at(base,k)===at(st,k)) dirty.delete(k); });
        rev++; wait=0; store();
      }
      if(uid===me) setSync("ok");
    }catch(x){ if(uid===me) fail(x,flush); }
    busy=false;
  }
  async function all(table,order){
    const out=[]; for(let i=0;;i+=1000){ let q=sb.from(table).select("*"); order.forEach(o=>q=q.order(o)); const r=await run(q.range(i,i+999)); out.push(...r); if(r.length<1000) return out; }
  }
  // Trae lo guardado en la nube. Lo que aún no se ha subido desde aquí tiene prioridad.
  async function pull(){
    if(pulling||busy||!uid) return;
    const me=uid, v=rev; pulling=true; let stale=false;
    try{
      const [hs,es]=await Promise.all([all("habits",["id"]),all("entries",["day","habit_id"])]);
      if(uid!==me) return void(pulling=false);
      if(v!==rev||busy) stale=true;
      else {
        const r=EMPTY(); hs.forEach(x=>r.habits[x.id]=x.data);
        es.forEach(x=>(r.days[x.day]??={})[x.habit_id]=x.note?{s:x.status,n:x.note}:{s:x.status});
        for(const k of dirty){ const [t,a,b]=k.split("|"), y=at(st,k);
          if(t==="h"){ if(y) r.habits[a]=y; else delete r.habits[a]; }
          else { const o={...r.days[a]}; if(y) o[b]=y; else delete o[b]; if(Object.keys(o).length) r.days[a]=o; else delete r.days[a]; } }
        if(!snap.ready||JSON.stringify(sorted(r))!==JSON.stringify(sorted(st))) st=r;
        snap.ready=true; wait=0; store(); emit();
        if(!dirty.size) setSync("ok");
      }
    }catch(x){ if(uid===me) fail(x,refresh); }
    pulling=false;
    if(dirty.size) flush(); else if(stale) setTimeout(pull,300);
  }
  const sorted=o=>o&&typeof o==="object"&&!Array.isArray(o)?Object.fromEntries(Object.keys(o).sort().map(k=>[k,sorted(o[k])])):o;
  const refresh=()=>dirty.size?flush().then(pull):pull();

  function enter(id,email){
    mail=email||mail; if(uid===id) return refresh();
    uid=id; ls.set(UID,id); st=EMPTY(); dirty=new Set(); sync="load"; snap={st,sync,ready:false};
    try{ const o=JSON.parse(ls.get(key(id))); if(o?.st){ st=o.st; dirty=new Set(o.dirty); snap={st,sync,ready:true}; } }catch{}
    setAuth({s:"in"}); refresh();
  }
  function leave(){ uid=null; clearTimeout(timer); st=EMPTY(); dirty=new Set(); snap={st,sync:"load",ready:false}; setAuth({s:"login"}); }

  async function session(){
    const {data,error}=await sb.auth.getSession().catch(error=>({error}));
    if(data?.session) return enter(data.session.user.id,data.session.user.email);
    const old=ls.get(UID); if(uid) return;
    if((error||!navigator.onLine)&&old) return enter(old,"");             // sin conexión: abre la copia local
    setAuth({s:"login"});
  }
  function start(){
    const c=window.CONFIG||{}, url=String(c.url||"").trim().replace(/\/(rest\/v1\/?)?$/,""), k=String(c.key||"").trim();
    let role=""; try{ role=JSON.parse(atob(k.split(".")[1])).role; }catch{}
    if(k.startsWith("sb_secret_")||role==="service_role") return setAuth({s:"setup",msg:"La clave de config.js es la secreta y no debe estar ahí. Bórrala en Supabase, crea otra y pon en config.js la que se llama «publishable»."});
    if(!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)||k.length<20) return setAuth({s:"setup",msg:"Abre el archivo config.js en GitHub y pega la dirección de tu proyecto de Supabase y la clave «publishable»."});
    if(!window.supabase) return setAuth({s:"setup",msg:"No se ha podido cargar la app. Comprueba tu conexión y vuelve a abrirla."});
    sb=supabase.createClient(url,k,{auth:{detectSessionInUrl:false}});
    sb.auth.onAuthStateChange((ev,s)=>setTimeout(()=>{ if(ev==="SIGNED_OUT") leave(); else if(s&&ev!=="INITIAL_SESSION") enter(s.user.id,s.user.email); },0));
    session();
    const wake=()=>{ if(!document.hidden&&uid) refresh(); };
    document.addEventListener("visibilitychange",wake); addEventListener("online",wake); setInterval(wake,60000);
  }
  return {
    start, commit, get:()=>st, sub:f=>{subs.add(f);return()=>subs.delete(f);}, snap:()=>snap, auth:()=>auth, email:()=>mail, pending:()=>dirty.size>0,
    async login(email,password){ const {error}=await sb.auth.signInWithPassword({email,password}).catch(error=>({error})); if(!error) return "";
      return error.status===400?"Correo o contraseña incorrectos.":error.status===429?"Demasiados intentos. Espera un minuto.":"No se ha podido entrar. Comprueba tu conexión."; },
    async logout(){ const id=uid; await sb.auth.signOut({scope:"local"}).catch(()=>{}); ls.del(key(id)); ls.del(UID); leave(); },
    mark(d,id,s){ const o={...st.days[d]}, old=o[id]; if(!s) delete o[id]; else o[id]=old?.n?{s,n:old.n}:{s}; const days={...st.days}; if(Object.keys(o).length) days[d]=o; else delete days[d]; commit({...st,days}); },
    note(d,id,n){ const e=st.days[d]?.[id]; if(!e||(e.n||"")===n) return; commit({...st,days:{...st.days,[d]:{...st.days[d],[id]:n?{s:e.s,n}:{s:e.s}}}}); },
    habit(h){ commit({...st,habits:{...st.habits,[h.id]:h}}); },
    remove(ids){ const habits={...st.habits}, days={}; ids.forEach(i=>delete habits[i]); for(const [d,o] of Object.entries(st.days)){ if(!ids.some(i=>o[i])){ days[d]=o; continue; } const c={...o}; ids.forEach(i=>delete c[i]); if(Object.keys(c).length) days[d]=c; } commit({...st,habits,days}); }
  };
})();
