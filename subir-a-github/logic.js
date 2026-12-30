// Lógica: fechas, frecuencia, porcentajes, rachas e informe. Sin interfaz.
const L = (() => {
  const DAYS = ["Lunes","Martes","Miércoles","Jueves","Viernes","Sábado","Domingo"];
  const DS = ["L","M","X","J","V","S","D"];
  const STATUS = {c:"Completado", m:"Mínimo viable", f:"Fallado"};
  const VAL = {c:1, m:.5, f:0};
  const PRIO = ["Alta","Media","Baja"];
  const p2 = n => String(n).padStart(2,"0");
  const iso = d => d.getFullYear()+"-"+p2(d.getMonth()+1)+"-"+p2(d.getDate());
  const date = s => { const [y,m,d]=s.split("-").map(Number); return new Date(y,m-1,d,12); };
  const add = (s,n) => { const d=date(s); d.setDate(d.getDate()+n); return iso(d); };
  const dow = s => (date(s).getDay()+6)%7;             // 0 = lunes
  const monday = s => add(s,-dow(s));
  const today = () => iso(new Date());
  const monthStart = s => s.slice(0,8)+"01";
  const addMonth = (s,n) => { const d=date(monthStart(s)); d.setMonth(d.getMonth()+n); return iso(d); };
  const monthEnd = s => add(addMonth(s,1),-1);
  const fmt = (s,o) => date(s).toLocaleDateString("es-ES",o);
  const range = (a,b) => { const r=[]; for(let d=a; d<=b; d=add(d,1)) r.push(d); return r; };
  const pct = x => x==null ? "–" : Math.round(x*100)+" %";

  // Un hábito guarda el historial de su frecuencia (fh) y sus pausas por archivado (off),
  // para que cambiarlo hoy no altere las estadísticas del pasado.
  const freqOn = (h,d) => { let f=h.fh[0]; for(const x of h.fh) if(x.from<=d) f=x; return f; };
  const freqNow = h => h.fh[h.fh.length-1];
  const archived = h => h.off.some(o=>!o.b);
  const active = (h,d) => h.start<=d && !h.off.some(o=>o.a<=d && (!o.b || d<o.b));
  const due = (h,d) => { if(!active(h,d)) return false; const f=freqOn(h,d); return f.t==="d" && f.days.includes(dow(d)); };
  const flex = (h,d) => active(h,d) && freqOn(h,d).t==="w";
  const ent = (days,d,id) => days[d]?.[id];
  const freqText = f => f.t==="w" ? f.n+(f.n===1?" vez/semana":" veces/semana")
    : f.days.length===7 ? "Todos los días" : f.days.join()==="0,1,2,3,4" ? "Lunes a viernes" : f.days.length===1 ? DAYS[f.days[0]] : f.days.map(i=>DS[i]).join(" · ");
  const weekCount = (h,days,d) => range(monday(d),add(monday(d),6)).filter(x=>{const e=ent(days,x,h.id); return e && e.s!=="f";}).length;

  // Progreso de un día. Los hábitos de «X veces/semana» solo suman el día en que se hacen.
  function day(hs,days,d){
    let exp=0, got=0;
    for(const h of hs){ const e=ent(days,d,h.id);
      if(due(h,d)){ exp++; if(e) got+=VAL[e.s]; }
      else if(flex(h,d) && e && e.s!=="f"){ exp++; got+=VAL[e.s]; } }
    return {exp, got, p: exp ? got/exp : null};
  }
  // Cumplimiento de un periodo. Lo pendiente de hoy no penaliza; lo pasado sin registrar cuenta 0.
  function score(hs,days,from,to,now){
    if(to>now) to=now;
    let exp=0, got=0;
    for(const h of hs){
      let wk=null, n=0, sum=0, goal=0;
      const close=()=>{ if(n){ const x=goal*n/7; exp+=x; got+=Math.min(sum,x); } n=0; sum=0; };
      for(const d of range(from<h.start?h.start:from,to)){
        const e=ent(days,d,h.id);
        if(due(h,d)){ if(e||d!==now){ exp++; if(e) got+=VAL[e.s]; } }
        else if(flex(h,d)){
          const w=monday(d), g=freqOn(h,d).n;
          if(w!==wk||g!==goal){ close(); wk=w; goal=g; }
          if(e||d!==now){ n++; if(e) sum+=VAL[e.s]; }
        }
      }
      close();
    }
    return exp ? got/exp : null;
  }
  // Rachas: el mínimo viable mantiene la racha. Un hábito → días previstos o semanas; varios → días con 50 % o más.
  function streak(hs,days,now){
    if(!hs.length) return {cur:0,best:0,unit:"días"};
    const one = hs.length===1 ? hs[0] : null;
    const start = hs.reduce((a,h)=>h.start<a?h.start:a, now);
    let cur=0, best=0;
    const hit=ok=>{ cur = ok ? cur+1 : 0; if(cur>best) best=cur; };
    if(one && freqNow(one).t==="w"){
      const thisWeek=monday(now);
      for(let w=monday(start); w<=thisWeek; w=add(w,7)){
        const wd=range(w,add(w,6)), av=wd.filter(d=>flex(one,d)).length;
        if(!av) continue;
        const ok=weekCount(one,days,w)>=freqOn(one,wd[6]).n;
        if(ok) hit(true); else if(w!==thisWeek && av===7) hit(false);
      }
      return {cur,best,unit:cur===1?"semana":"semanas"};
    }
    for(const d of range(start,now)){
      if(one){ if(!due(one,d)) continue; const e=ent(days,d,one.id);
        if(!e && d===now) continue; hit(!!e && e.s!=="f"); }
      else { const x=day(hs,days,d); if(x.p==null) continue; if(d===now && x.p<.5) continue; hit(x.p>=.5); }
    }
    return {cur,best,unit:cur===1?"día":"días"};
  }
  // Rendimiento por día de la semana en las últimas 12 semanas (solo hábitos con días fijos).
  function weekdays(hs,days,now){
    const r=DS.map(()=>({exp:0,got:0}));
    for(const d of range(add(now,-84),now)) for(const h of hs) if(due(h,d)){ const e=ent(days,d,h.id);
      if(!e && d===now) continue; const x=r[dow(d)]; x.exp++; if(e) x.got+=VAL[e.s]; }
    return r.map((x,i)=>({i, n:x.exp, p:x.exp?x.got/x.exp:null}));
  }
  const worst = w => w.filter(x=>x.n>=2 && x.p<1).sort((a,b)=>a.p-b.p)[0];
  function buckets(kind,count,now){
    const r=[];
    for(let i=count-1;i>=0;i--){
      if(kind==="w"){ const a=add(monday(now),-7*i); r.push({a, b:add(a,6), label:fmt(a,{day:"numeric",month:"short"})}); }
      else { const a=addMonth(now,-i); r.push({a, b:monthEnd(a), label:fmt(a,{month:"short",year:"2-digit"})}); }
    }
    return r;
  }
  const mins = t => { const [a,b]=t.split(":").map(Number); return a*60+b; };
  const hm = m => m<60 ? m+" min" : Math.floor(m/60)+" h"+(m%60?" "+m%60+" min":"");
  const sortH = hs => [...hs].sort((a,b)=>(a.time||"99").localeCompare(b.time||"99") || a.name.localeCompare(b.name));
  function overlaps(hs,d){
    const a=sortH(hs.filter(h=>h.time && (due(h,d)||flex(h,d)))), r=[];
    for(let i=0;i<a.length;i++) for(let j=i+1;j<a.length;j++) if(mins(a[j].time)<mins(a[i].time)+a[i].dur) r.push([a[i],a[j]]);
    return r;
  }

  function report(hs,days,from,to,now){
    const end = to>now ? now : to;
    const all = from<=end ? range(from,end) : [];
    const F = d => fmt(d,{weekday:"short",day:"2-digit",month:"2-digit"});
    const used = sortH(hs.filter(h=>all.some(d=>active(h,d))));
    const rows = used.map(h=>{
      const c={c:0,m:0,f:0}, bad=[], miss=[]; let exp=0;
      for(const d of all){ const e=ent(days,d,h.id);
        if(e && active(h,d)){ c[e.s]++; if(e.s==="f") bad.push(d); }
        if(due(h,d) && (e||d!==now)){ exp++; if(!e) miss.push(d); } }
      return {h,c,bad,miss,exp,p:score([h],days,from,end,now),st:streak([h],days,now)};
    });
    const len=all.length, pf=add(from,-len), pt=add(from,-1);
    const hasPrev = hs.some(h=>h.start<=pt);
    const load = all.map(d=>({d, m:used.filter(h=>due(h,d)).reduce((a,h)=>a+h.dur,0)}));
    const avg = len ? Math.round(load.reduce((a,x)=>a+x.m,0)/len) : 0;
    const max = load.reduce((a,x)=>x.m>a.m?x:a,{m:0,d:from});
    const flexLoad = used.filter(h=>freqNow(h).t==="w").reduce((a,h)=>a+h.dur*freqNow(h).n,0);
    const ov = new Map(); for(const d of all) for(const [a,b] of overlaps(used,d)) ov.set(a.id+b.id, a.name+" ("+a.time+", "+a.dur+" min) con "+b.name+" ("+b.time+")");
    const wk = DAYS.map((n,i)=>{ let e=0,g=0; for(const d of all) if(dow(d)===i) for(const h of used) if(due(h,d)){ const x=ent(days,d,h.id); if(x||d!==now){ e++; if(x) g+=VAL[x.s]; } } return e?n+": "+pct(g/e):null; }).filter(Boolean);
    const notes=[]; for(const d of all) for(const h of used){ const e=ent(days,d,h.id); if(e?.n) notes.push("- "+F(d)+" · "+h.name+" · "+STATUS[e.s]+": «"+e.n+"»"); }
    const ranking = rows.map(r=>({r,k:r.bad.length+r.miss.length})).filter(x=>x.k).sort((a,b)=>b.k-a.k);
    const mark={c:"C",m:"M",f:"F"};
    return [
"# Rol",
"Actúa como un mentor crítico y racional. No quiero motivación vacía, elogios de cortesía ni frases de ánimo. Quiero un análisis honesto basado solo en los datos de abajo.",
"",
"# Qué quiero que hagas",
"1. Resume en 3 frases qué dicen realmente los datos, sin suavizarlo.",
"2. Señala mis puntos ciegos: patrones por día, hora, categoría o prioridad que probablemente no estoy viendo.",
"3. Revisa mis notas de fricción una a una y distingue obstáculos reales de excusas recurrentes. Explica en qué te basas.",
"4. Evalúa si hay sobrecarga horaria o solapes, y si las prioridades que declaro coinciden con lo que cumplo.",
"5. Comprueba si abuso del «mínimo viable» o si dejo días sin registrar para no ver el fallo.",
"6. Propón como máximo 3 cambios concretos para el próximo periodo: qué eliminar, qué reducir y qué mover de hora. Cada uno con una métrica para saber si funcionó.",
"7. Termina con las 2 preguntas más incómodas que debería responderme.",
"Si los datos no bastan para una conclusión, dilo en lugar de inventarla. No des diagnósticos médicos ni psicológicos.",
"",
"# Cómo leer los datos",
"Completado = 100 %, mínimo viable = 50 % (mantiene la racha), fallado = 0 %. «Sin registrar» cuenta como 0 %. Lo pendiente de hoy no cuenta.",
"",
"# Periodo",
"Del "+fmt(from,{day:"numeric",month:"long",year:"numeric"})+" al "+fmt(end<from?from:end,{day:"numeric",month:"long",year:"numeric"})+" ("+len+(len===1?" día)":" días)"),
"Cumplimiento global: "+pct(score(used,days,from,end,now))+(hasPrev?" (periodo anterior de igual duración: "+pct(score(hs,days,pf,pt,now))+")":""),
"",
"# Resultado por hábito",
...rows.map(r=>"- "+r.h.name+" ["+r.h.cat+", prioridad "+r.h.prio.toLowerCase()+", "+(r.h.time||"sin hora")+", "+r.h.dur+" min, "+freqText(freqNow(r.h)).toLowerCase()+"]: "+pct(r.p)+" · completado "+r.c.c+", mínimo "+r.c.m+", fallado "+r.c.f+(r.exp?", sin registrar "+r.miss.length+" de "+r.exp+" previstos":"")+" · racha actual "+r.st.cur+" "+r.st.unit+", mejor "+r.st.best),
"",
"# Hábitos que más fallé",
...(ranking.length?ranking.map(({r,k})=>"- "+r.h.name+": "+k+(k===1?" vez":" veces")+(r.bad.length?" · fallado: "+r.bad.map(F).join("; "):"")+(r.miss.length?" · sin registrar: "+r.miss.map(F).join("; "):"")):["- Ninguno en este periodo."]),
"",
"# Cumplimiento por día de la semana",
...(wk.length?wk.map(x=>"- "+x):["- Sin datos."]),
"",
"# Carga horaria planificada",
"- Media diaria en hábitos con días fijos: "+hm(avg),
"- Día más cargado: "+F(max.d)+" con "+hm(max.m),
...(flexLoad?["- Además, hábitos de «X veces/semana»: "+hm(flexLoad)+" por semana"]:[]),
...(ov.size?[...ov.values()].map(x=>"- Solape: "+x):["- Sin solapes de horario."]),
"",
"# Notas de fricción",
...(notes.length?notes:["- No escribí ninguna nota en este periodo."]),
"",
"# Registro completo (C completado, M mínimo, F fallado, ? sin registrar)",
...all.map(d=>{ const x=used.map(h=>{ const e=ent(days,d,h.id); return e&&active(h,d)?h.name+" "+mark[e.s]:due(h,d)&&d!==now?h.name+" ?":null; }).filter(Boolean); return "- "+F(d)+": "+(x.length?x.join(", "):"nada previsto ni registrado"); })
    ].join("\n");
  }

  function csv(hs,days,now){
    const q=v=>{ v=String(v??""); if(/^[=+\-@\t]/.test(v)) v="'"+v; return /[";\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v; };
    const out=[["Fecha","Hábito","Categoría","Prioridad","Hora","Duración (min)","Estado","Porcentaje","Nota"]];
    const first=hs.reduce((a,h)=>h.start<a?h.start:a,now);
    for(const d of range(first,now)) for(const h of sortH(hs)){ const e=ent(days,d,h.id);
      if(!e && !(due(h,d)&&d!==now)) continue;
      out.push([d,h.name,h.cat,h.prio,h.time,h.dur,e?STATUS[e.s]:"Sin registrar",e?VAL[e.s]*100:0,e?.n]); }
    return "\ufeff"+out.map(r=>r.map(q).join(";")).join("\r\n");
  }

  // Revisa una copia importada: descarta lo que no tenga la forma esperada.
  function clean(o){
    if(!o || !Array.isArray(o.habits) || typeof o.days!=="object" || !o.days) return null;
    const isD=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&iso(date(s))===s, str=(v,n)=>String(v??"").slice(0,n), habits={}, days={};
    for(const h of o.habits){
      if(!h || !/^[\w-]{1,60}$/.test(h.id) || !h.name || !isD(h.start)) continue;
      const fh=(Array.isArray(h.fh)?h.fh:[]).filter(f=>f&&isD(f.from)).map(f=>f.t==="w"?{from:f.from,t:"w",n:Math.min(7,Math.max(1,f.n|0))}:{from:f.from,t:"d",days:[0,1,2,3,4,5,6].filter(i=>f.days?.includes?.(i))}).filter(f=>f.t==="w"||f.days.length);
      if(!fh.length) continue;
      habits[h.id]={id:h.id,name:str(h.name,80),cat:str(h.cat,40)||"Personal",time:/^\d\d:\d\d$/.test(h.time)?h.time:"",dur:Math.min(1440,Math.max(0,h.dur|0)),prio:PRIO.includes(h.prio)?h.prio:"Media",min:!!h.min,minText:str(h.minText,80),start:h.start,fh,
        off:(Array.isArray(h.off)?h.off:[]).filter(x=>x&&isD(x.a)).map(x=>({a:x.a,b:isD(x.b)?x.b:null})),sample:!!h.sample};
    }
    for(const [d,es] of Object.entries(o.days)) if(isD(d)&&es) for(const [id,e] of Object.entries(es))
      if(habits[id]&&e&&STATUS[e.s]) (days[d]??={})[id]=e.n?{s:e.s,n:str(e.n,300)}:{s:e.s};
    return {habits,days};
  }

  // Datos de ejemplo: 5 hábitos y 9 semanas de historial.
  function sample(now){
    const start=add(monday(now),-63), H=(id,name,cat,time,dur,prio,f,minText)=>({id:"ej-"+id,name,cat,time,dur,prio,min:!!minText,minText:minText||"",start,fh:[{from:start,...f}],off:[],sample:true});
    const D=(...days)=>({t:"d",days});
    const list=[
      H("movilidad","Movilidad matutina","Salud","07:30",10,"Media",D(0,1,2,3,4,5,6),"3 minutos de estiramientos"),
      H("estudio","Bloque de estudio","Estudios/Trabajo","16:00",90,"Alta",D(0,1,2,3,4),"25 minutos sin móvil"),
      H("lectura","Lectura","Personal","22:00",20,"Media",{t:"w",n:4},"2 páginas"),
      H("finanzas","Revisar gastos de la semana","Finanzas","11:00",30,"Media",D(6),""),
      H("descanso","Móvil fuera y a dormir","Salud","23:00",15,"Alta",D(0,1,2,3,4,5,6),"Móvil fuera de la cama")];
    const why={movilidad:["Me quedé dormido","Salí con prisa"],estudio:["Llegué cansado de clase","Me distraje con el móvil","Quedé con amigos"],lectura:["Muy tarde ya"],finanzas:["Se me olvidó"],descanso:["Me quedé viendo vídeos","Llegué tarde a casa"]};
    const habits={}, days={}; let seed=7; const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
    list.forEach(h=>habits[h.id]=h);
    range(start,add(now,-1)).forEach((d,i)=>list.forEach(h=>{
      const k=h.id.slice(3), w=dow(d), fx=flex(h,d); if(!fx&&!due(h,d)) return;
      let good=.55+i/63*.25; if(w===4||w===5) good-=.25; const r=rnd();
      let s = r<good ? "c" : r<good+.16&&h.min ? "m" : r<.96 ? "f" : null;
      if(fx){ if(r>.62) return; s=r<.5?"c":"m"; }
      if(!s) return;
      const e={s}; if(s==="f"&&rnd()<.6) e.n=why[k][Math.floor(rnd()*why[k].length)];
      (days[d]??={})[h.id]=e;
    }));
    return {habits,days};
  }
  return {DAYS,DS,STATUS,VAL,PRIO,iso,date,add,dow,monday,today,monthStart,monthEnd,addMonth,fmt,range,pct,freqOn,freqNow,archived,active,due,flex,ent,freqText,weekCount,day,score,streak,weekdays,worst,buckets,hm,sortH,report,csv,clean,sample};
})();
