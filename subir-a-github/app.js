// Interfaz de la app.
{
const {useState,useEffect,useRef,useMemo,useSyncExternalStore}=React, h=React.createElement;
const D=(c,...k)=>h("div",{className:c},...k), T=(c,...k)=>h("span",{className:c},...k);
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);

const ICON={
  check:"M5 12.5l4.5 4.5L19 7.5", min:"M6 12h12", x:"M7 7l10 10M17 7L7 17", left:"M15 5l-7 7 7 7", right:"M9 5l7 7-7 7", plus:"M12 5v14M5 12h14",
  hoy:"M4 6h16M4 12h10M4 18h13", semana:"M4 5h16v14H4zM4 10h16M10 10v9M15 10v9", calendario:"M5 6h14v14H5zM5 10h14M9 3v4M15 3v4", evolucion:"M4 18l5-6 4 3 7-9", auditoria:"M10.5 17a6.5 6.5 0 100-13 6.5 6.5 0 000 13zM15.5 15.5L20 20", habitos:"M5 7l1.5 1.5L9 6M12 7h8M5 13l1.5 1.5L9 12M12 13h8M12 19h8M6 19h1", datos:"M12 4v11M8 11l4 4 4-4M5 20h14", mas:"M5 12h.01M12 12h.01M19 12h.01" };
const I=(n,s=22,w=2)=>h("svg",{width:s,height:s,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:n==="mas"?3.5:w,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":true,className:"shrink-0"},h("path",{d:ICON[n]}));
const VIEWS=[["hoy","Hoy"],["evolucion","Evolución"],["auditoria","Auditoría IA"],["habitos","Hábitos"],["datos","Ajustes y datos"]];
const PER=[["hoy","Día"],["semana","Semana"],["mes","Mes"],["ano","Año"]], isPer=v=>PER.some(x=>x[0]===v);
const SI={c:"check",m:"min",f:"x"}, SBG={c:"bg-ok text-bg",m:"bg-min text-bg",f:"bg-bad text-bg"};
const HEAT=["#5d6573","#4b7565","#469b74","#4db583","#55cd90"], NONE="#383d46";
const heat=p=>p==null?NONE:p<=0?HEAT[0]:p<.4?HEAT[1]:p<.7?HEAT[2]:p<1?HEAT[3]:HEAT[4];
const SC={c:"#55cd90",m:"#f2cb50",f:"#f27b70"};

let toast=()=>{};
const withUndo=(msg,fn)=>{ const before=S.get(); fn(); toast(msg,()=>S.commit(before)); };
async function copy(t){
  try{ await navigator.clipboard.writeText(t); return true; }catch{}
  const a=document.createElement("textarea"); a.value=t; a.style.cssText="position:fixed;opacity:0"; document.body.append(a); a.select(); let ok=false; try{ ok=document.execCommand("copy"); }catch{} a.remove(); return ok;
}
async function saveFile(filename,data){
  const file=new File([data],filename,{type:filename.endsWith(".csv")?"text/csv":"application/json"});
  if(matchMedia("(pointer:coarse)").matches && navigator.canShare?.({files:[file]})){          // móvil: hoja de compartir
    try{ await navigator.share({files:[file]}); toast("Archivo listo: "+filename); return; }catch(x){ if(x?.name==="AbortError") return; } }
  const a=document.createElement("a"); a.href=URL.createObjectURL(file); a.download=filename; document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),5000); toast("Archivo guardado: "+filename);
}

const Chips=({value,set,opts,label})=>h("div",{role:"group","aria-label":label,className:"flex flex-wrap gap-1 bg-panel rounded-xl w-fit max-w-full"},opts.map(([v,t])=>h("button",{key:v,className:"chip","aria-pressed":value===v,onClick:()=>set(v)},t)));
const Head=(title,...right)=>D("flex flex-wrap items-center justify-between gap-3 mb-5",h("h1",{className:"text-3xl font-semibold leading-tight"},title),D("flex flex-wrap items-center gap-2",...right));
const Nav=({prev,next,mid,onMid,pl,nl,noNext})=>D("flex items-center gap-1",
  h("button",{className:"btn px-0 w-11","aria-label":pl,onClick:prev},I("left")),
  h("button",{className:"btn",onClick:onMid},mid),
  h("button",{className:"btn px-0 w-11","aria-label":nl,onClick:next,disabled:noNext},I("right")));
const Empty=({add})=>D("panel py-12 text-center",h("p",{className:"text-xl font-semibold"},"Aún no hay hábitos"),h("p",{className:"text-dim mt-1 mb-5"},"Crea el primero, o trae tu copia desde Más → Ajustes y datos → Importar JSON."),h("button",{className:"btn btn-main",onClick:add},I("plus"),"Crear hábito"));
const Scope=({value,set,hs,id})=>{ const cats=[...new Set(hs.map(x=>x.cat))].sort();
  return h("select",{id,"aria-label":"Qué hábitos mostrar",className:"field w-auto max-w-full",value,onChange:e=>set(e.target.value)},
    h("option",{value:"all"},"Global"),
    h("optgroup",{label:"Por categoría"},cats.map(c=>h("option",{key:c,value:"c:"+c},c))),
    h("optgroup",{label:"Por hábito"},L.sortH(hs).map(x=>h("option",{key:x.id,value:"h:"+x.id},x.name+(L.archived(x)?" (archivado)":""))))); };
const scoped=(hs,v)=>{ const r=v.startsWith("c:")?hs.filter(x=>x.cat===v.slice(2)):v.startsWith("h:")?hs.filter(x=>x.id===v.slice(2)):hs; return r.length?r:hs; };

/* ---------- Hoy ---------- */
function Note({d,x,e}){
  const [v,set]=useState(e.n||""), ref=useRef(v), t=useRef(0), foc=useRef(false);
  const save=()=>{ clearTimeout(t.current); S.note(d,x.id,ref.current.trim()); };
  useEffect(()=>{ if(!foc.current){ set(e.n||""); ref.current=e.n||""; } },[e.n]);
  useEffect(()=>()=>{ if(foc.current) save(); },[]);
  return h("input",{id:"nota-"+x.id,className:"field mt-3",maxLength:300,value:v,"aria-label":"Nota de "+x.name,
    placeholder:e.s==="c"?"Nota (opcional)":"Motivo del fallo o fricción (opcional)",
    onFocus:()=>foc.current=true,onBlur:()=>{foc.current=false;save();},onKeyDown:k=>k.key==="Enter"&&k.target.blur(),
    onChange:k=>{ set(k.target.value); ref.current=k.target.value; clearTimeout(t.current); t.current=setTimeout(save,800); }});
}
function Row({x,d,st,now,edit}){
  const e=L.ent(st.days,d,x.id), fx=L.flex(x,d), [open,setOpen]=useState(false), future=d>now;
  const sk=useMemo(()=>L.streak([x],st.days,now),[x,st.days,now]);
  const B=(s)=>h("button",{key:s,disabled:future,"aria-pressed":e?.s===s,"aria-label":L.STATUS[s]+": "+x.name,title:L.STATUS[s],onClick:()=>S.mark(d,x.id,e?.s===s?null:s),
    className:"h-12 rounded-xl grid place-items-center cursor-pointer transition-colors disabled:opacity-30 disabled:cursor-default "+(s==="c"?"w-16 ":"w-11 ")+(e?.s===s?SBG[s]:"bg-raise text-dim hover:text-ink hover:bg-line")},I(SI[s],s==="c"?26:20,2.5));
  return h("li",{className:"grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-3"},
    D("pt-4 text-right",h("div",{className:"font-semibold"},x.time||"–"),h("div",{className:"text-sm text-dim"},x.dur?x.dur+" min":"")),
    D("bg-panel rounded-2xl p-3 pl-4",
      D("flex flex-wrap items-center gap-x-3 gap-y-2",
        h("button",{className:"flex-1 basis-40 text-left cursor-pointer rounded-lg py-1",onClick:()=>edit(x),"aria-label":"Editar "+x.name},
          h("div",{className:"font-semibold leading-snug "+(e?.s==="c"?"text-dim":"")},x.name),
          h("div",{className:"text-sm text-dim"},[x.cat,x.prio==="Alta"?"Prioridad alta":null,fx?L.weekCount(x,st.days,d)+" de "+L.freqOn(x,d).n+" esta semana":null,sk.cur>1?"Racha "+sk.cur+" "+sk.unit:null].filter(Boolean).join(" · ")),
          x.min&&x.minText?h("div",{className:"text-sm text-dim"},"Mínimo: "+x.minText):null),
        D("flex gap-1.5 ml-auto",B("f"),x.min||e?.s==="m"?B("m"):null,B("c"))),
      e&&(e.s!=="c"||e.n||open)?h(Note,{key:d+x.id,d,x,e}):e?h("button",{className:"text-sm text-dim underline underline-offset-4 min-h-9 cursor-pointer",onClick:()=>setOpen(true)},"Añadir nota"):null));
}
function Hoy({st,hs,now,d,setD,edit,add}){
  const act=hs.filter(x=>L.active(x,d)), list=L.sortH(act.filter(x=>L.due(x,d)||L.flex(x,d)));
  const s=L.day(hs,st.days,d), wk=L.range(L.monday(d),L.add(L.monday(d),6));
  const load=list.filter(x=>L.due(x,d)).reduce((a,x)=>a+x.dur,0), done=list.filter(x=>L.ent(st.days,d,x.id)).length;
  return h(React.Fragment,null,
    Head(d===now?"Hoy":d===L.add(now,-1)?"Ayer":cap(L.fmt(d,{weekday:"long"})),h(Nav,{pl:"Día anterior",nl:"Día siguiente",prev:()=>setD(L.add(d,-1)),next:()=>setD(L.add(d,1)),mid:d===now?L.fmt(d,{day:"numeric",month:"long"}):"Volver a hoy",onMid:()=>setD(now)})),
    D("grid grid-cols-7 gap-1.5 mb-4",wk.map(x=>{ const p=L.day(hs,st.days,x).p;
      return h("button",{key:x,"aria-label":L.fmt(x,{weekday:"long",day:"numeric",month:"long"})+(p==null||x>now?"":", "+L.pct(p)),"aria-current":x===d?"date":undefined,onClick:()=>setD(x),className:"rounded-xl pt-2 pb-2.5 px-1.5 cursor-pointer "+(x===d?"bg-raise":"bg-panel hover:bg-raise")},
        h("div",{className:"text-sm "+(x===now?"text-ink font-semibold":"text-dim")},L.DS[L.dow(x)]),h("div",{className:"text-lg font-semibold leading-tight"},+x.slice(8)),
        D("h-1.5 rounded-full bg-line mt-1.5 overflow-hidden",h("div",{className:"h-full bg-ok",style:{width:(x>now?0:(p||0)*100)+"%"}}))); })),
    hs.some(x=>!L.archived(x))?h(React.Fragment,null,
      D("panel mb-5",
        D("flex items-end justify-between gap-3",D("text-5xl font-semibold leading-none",s.p==null?"0 %":L.pct(s.p)),
          D("text-right text-sm text-dim",h("div",null,done+" de "+list.length+" registrados"),h("div",null,L.hm(load)+" planificados"))),
        h("div",{role:"progressbar","aria-label":"Progreso del día","aria-valuenow":Math.round((s.p||0)*100),className:"h-3 rounded-full bg-line mt-4 overflow-hidden"},h("div",{className:"h-full bg-ok transition-[width] duration-300",style:{width:(s.p||0)*100+"%"}}))),
      list.length?h("ul",{className:"grid gap-2.5"},list.map(x=>h(Row,{key:x.id,x,d,st,now,edit}))):D("panel text-dim","No hay nada previsto este día."),
      h("button",{className:"btn w-full mt-3 md:hidden",onClick:add},I("plus"),"Nuevo hábito"),
      d>now?h("p",{className:"text-sm text-dim mt-3"},"Es un día futuro: podrás registrarlo cuando llegue."):null
    ):h(Empty,{add}));
}

/* ---------- Semana ---------- */
function Semana({st,hs,now,add,edit}){
  const [m,setM]=useState(L.monday(now)), wk=L.range(m,L.add(m,6));
  const list=L.sortH(hs.filter(x=>wk.some(d=>L.active(x,d)))), cyc=x=>({undefined:"c",c:x.min?"m":"f",m:"f",f:null});
  return h(React.Fragment,null,
    Head("Semana",h(Nav,{pl:"Semana anterior",nl:"Semana siguiente",prev:()=>setM(L.add(m,-7)),next:()=>setM(L.add(m,7)),noNext:m>=L.monday(now),mid:L.fmt(m,{day:"numeric",month:"short"})+" – "+L.fmt(L.add(m,6),{day:"numeric",month:"short"}),onMid:()=>setM(L.monday(now))})),
    list.length?h(React.Fragment,null,
      D("bg-panel rounded-2xl p-2 sm:p-4",h("table",{className:"w-full border-separate border-spacing-x-0.5 sm:border-spacing-x-1.5 border-spacing-y-1 table-fixed"},
        h("thead",null,h("tr",null,h("th",{className:"text-left text-sm text-dim font-medium w-[30%] px-1"},"Hábito"),wk.map(d=>h("th",{key:d,scope:"col",className:"font-medium text-sm "+(d===now?"text-ink":"text-dim")},L.DS[L.dow(d)],h("div",{className:"text-base font-semibold"},+d.slice(8)))),h("th",{className:"text-sm text-dim font-medium w-14 max-sm:hidden"},"Total"))),
        h("tbody",null,list.map(x=>h("tr",{key:x.id},
          h("th",{scope:"row",className:"text-left font-medium text-sm sm:text-base leading-tight px-1 [overflow-wrap:anywhere]"},h("button",{className:"text-left cursor-pointer min-h-11",onClick:()=>edit(x)},x.name)),
          wk.map(d=>{ const e=L.ent(st.days,d,x.id), on=L.due(x,d)||L.flex(x,d), can=L.active(x,d)&&d<=now;
            return h("td",{key:d,className:"p-0"},h("button",{disabled:!can,title:e?.n||undefined,"aria-label":x.name+", "+L.fmt(d,{weekday:"long",day:"numeric"})+": "+(e?L.STATUS[e.s]:on?"sin registrar":"no previsto"),onClick:()=>S.mark(d,x.id,cyc(x)[e?.s]),
              className:"w-full h-11 rounded-lg grid place-items-center "+(can?"cursor-pointer ":"")+(e?SBG[e.s]:on?(can?"bg-raise hover:bg-line":"bg-raise opacity-40"):(can?"hover:bg-raise":""))},e?I(SI[e.s],20,2.5):!on?h("span",{className:"size-1 rounded-full bg-line"}):null)); }),
          h("td",{className:"text-center font-semibold max-sm:hidden"},L.pct(L.score([x],st.days,m,L.add(m,6),now))))),
          h("tr",null,h("th",{className:"text-left text-sm text-dim font-medium px-1 pt-2"},"Total del día"),wk.map(d=>h("td",{key:d,className:"text-center text-sm font-semibold pt-2"},d>now?"":L.pct(L.day(hs,st.days,d).p).replace(" %",""))),h("td",{className:"text-center font-semibold pt-2 max-sm:hidden"},L.pct(L.score(hs,st.days,m,L.add(m,6),now))))))),
      h("p",{className:"text-sm text-dim mt-3"},"Un toque marca completado. Si repites, pasa a mínimo viable, fallado y vacío. Un punto indica que ese día no estaba previsto. La última fila está en %.")
    ):h(Empty,{add}));
}

/* ---------- Calendario ---------- */
function Calendario({st,hs,now,go,add,k}){
  const [sc,setSc]=useState("all"), [m,setM]=useState(L.monthStart(now)), [y,setY]=useState(+now.slice(0,4)), box=useRef();
  const sel=scoped(hs,sc), one=sel.length===1&&sc.startsWith("h:")?sel[0]:null;
  const info=d=>{ if(d>now) return {c:"transparent",t:"",f:1}; if(one){ const e=L.ent(st.days,d,one.id); return e?{c:SC[e.s],t:L.STATUS[e.s]}:L.due(one,d)&&d!==now?{c:HEAT[0],t:"Sin registrar"}:{c:NONE,t:"No previsto"}; }
    const p=L.day(sel,st.days,d).p; return {c:heat(p),t:p==null?"Nada previsto":L.pct(p),p}; };
  useEffect(()=>{ const b=box.current; if(k==="ano"&&b) b.scrollLeft=y===+now.slice(0,4)?(L.date(now)-L.date(y+"-01-01"))/6048e5*15-b.clientWidth/2:0; },[k,y,now]);
  if(!hs.length) return h(React.Fragment,null,Head(k==="mes"?"Mes":"Año"),h(Empty,{add}));
  const legend=one?[["#55cd90","Completado"],["#f2cb50","Mínimo"],["#f27b70","Fallado"],[HEAT[0],"Sin registrar"]]:[[HEAT[0],"0 %"],[HEAT[1],"1–39"],[HEAT[2],"40–69"],[HEAT[3],"70–99"],[HEAT[4],"100 %"]];
  let body;
  if(k==="mes"){ const a=L.monday(m), days=L.range(a,L.add(L.monday(L.monthEnd(m)),6));
    body=D("panel",D("grid grid-cols-7 gap-1 sm:gap-2",L.DS.map(x=>h("div",{key:x,className:"text-center text-sm text-dim"},x)),
      days.map(d=>{ if(d.slice(0,7)!==m.slice(0,7)) return h("div",{key:d}); const i=info(d), lightBg=one?["#55cd90","#f2cb50","#f27b70"].includes(i.c):i.p>=.4;
        return h("button",{key:d,disabled:!!i.f,onClick:()=>go(d),"aria-label":L.fmt(d,{day:"numeric",month:"long"})+(i.t?": "+i.t:""),className:"aspect-square sm:aspect-[4/3] rounded-lg p-1.5 sm:p-2 text-left flex flex-col justify-between border "+(d===now?"border-ink ":"border-transparent ")+(i.f?"text-dim":"cursor-pointer ")+(lightBg?" text-bg":""),style:{background:i.c}},
          h("span",{className:"text-sm font-semibold leading-none"},+d.slice(8)),!one&&i.p!=null?h("span",{className:"text-sm leading-none max-sm:hidden"},L.pct(i.p)):null); })));
  } else { const a=L.monday(y+"-01-01"), days=L.range(y+"-01-01",y+"-12-31"), wkOf=d=>Math.round((L.date(L.monday(d))-L.date(a))/6048e5);
    body=D("panel",h("div",{ref:box,className:"overflow-x-auto pb-2"},h("svg",{width:15*54+20,height:130,role:"img","aria-label":"Mapa de calor de "+y,className:"block"},
      Array.from({length:12},(_,i)=>{ const d=y+"-"+String(i+1).padStart(2,"0")+"-01"; return h("text",{key:i,x:20+(wkOf(d)+(L.dow(d)?1:0))*15,y:13,fill:"#cdd3dc",fontSize:13},L.fmt(d,{month:"short"})); }),
      ["L","X","V"].map((t,i)=>h("text",{key:t,x:0,y:33+i*30,fill:"#cdd3dc",fontSize:13},t)),
      days.map(d=>{ const i=info(d); return h("rect",{key:d,x:20+wkOf(d)*15,y:22+L.dow(d)*15,width:12,height:12,rx:3,fill:i.f?NONE:i.c,stroke:d===now?"#f4f5f7":i.f||i.c===NONE?"#565e6b":"none",style:{cursor:i.f?"default":"pointer"},onClick:()=>!i.f&&go(d)},h("title",null,L.fmt(d,{day:"numeric",month:"long"})+(i.t?": "+i.t:""))); }))),
      D("grid grid-cols-3 sm:grid-cols-6 gap-3 mt-4",Array.from({length:12},(_,i)=>{ const f=y+"-"+String(i+1).padStart(2,"0")+"-01"; return h("div",{key:i},h("div",{className:"text-sm text-dim"},cap(L.fmt(f,{month:"long"}))),h("div",{className:"text-lg font-semibold"},f>now?"–":L.pct(L.score(sel,st.days,f,L.monthEnd(f),now)))); }))); }
  const mes=k==="mes";
  return h(React.Fragment,null,Head(mes?"Mes":"Año",h(Nav,{pl:mes?"Mes anterior":"Año anterior",nl:mes?"Mes siguiente":"Año siguiente",prev:()=>mes?setM(L.addMonth(m,-1)):setY(y-1),next:()=>mes?setM(L.addMonth(m,1)):setY(y+1),mid:mes?cap(L.fmt(m,{month:"long",year:"numeric"})):String(y),onMid:()=>{setM(L.monthStart(now));setY(+now.slice(0,4));}})),
    D("mb-4",h(Scope,{id:"cal-scope",value:sc,set:setSc,hs})),
    body,D("flex flex-wrap gap-x-4 gap-y-1 mt-3 text-sm text-dim",legend.map(([c,t])=>h("span",{key:t,className:"inline-flex items-center gap-1.5"},h("i",{className:"size-3 rounded-sm",style:{background:c}}),t)),h("span",null,"Toca un día para abrirlo.")));
}

/* ---------- Evolución ---------- */
function Grafica({data,type}){
  const ref=useRef(), key=JSON.stringify(data)+type;
  useEffect(()=>{ if(!window.Chart||!ref.current) return;
    const c=new Chart(ref.current,{type,data:{labels:data.map(x=>x.label),datasets:[{label:"Cumplimiento",data:data.map(x=>x.p==null?null:Math.round(x.p*100)),borderColor:"#55cd90",backgroundColor:type==="bar"?"#55cd90":"rgba(85,205,144,.14)",fill:type==="line",tension:.25,spanGaps:true,borderWidth:type==="bar"?0:3,pointRadius:4,pointHoverRadius:6,pointBackgroundColor:"#55cd90",borderRadius:6,maxBarThickness:44}]},
      options:{responsive:true,maintainAspectRatio:false,animation:false,interaction:{mode:"index",intersect:false},plugins:{legend:{display:false},tooltip:{displayColors:false,callbacks:{label:t=>t.parsed.y+" % de cumplimiento"}}},
        scales:{y:{min:0,max:100,border:{display:false},grid:{color:"#5a6270"},ticks:{color:"#cdd3dc",stepSize:25,font:{size:13},callback:v=>v+" %"}},x:{border:{display:false},grid:{display:false},ticks:{color:"#cdd3dc",font:{size:13},maxRotation:0,autoSkip:true,autoSkipPadding:12}}}}});
    return ()=>c.destroy(); },[key]);
  if(!window.Chart) return D("grid gap-2",data.map(x=>D("grid grid-cols-[4.5rem_minmax(0,1fr)_3.5rem] items-center gap-2 text-sm",x.label,D("h-3 bg-line rounded-full overflow-hidden",h("div",{className:"h-full bg-ok",style:{width:(x.p||0)*100+"%"}})),L.pct(x.p))));
  return D("relative h-64 sm:h-80",h("canvas",{ref,role:"img","aria-label":"Cumplimiento: "+data.map(x=>x.label+" "+L.pct(x.p)).join(", ")}));
}
const Bar=({t,p,hot,sub})=>D("grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1",T("text-sm sm:text-base",t,sub?T("text-dim"," · "+sub):null),T("font-semibold",L.pct(p)),D("col-span-2 h-2.5 rounded-full bg-line overflow-hidden",h("div",{className:"h-full "+(hot?"bg-bad":"bg-ok"),style:{width:(p||0)*100+"%"}})));
function Evolucion({st,hs,now,add}){
  const [sc,setSc]=useState("all"), [k,setK]=useState("w"), [ty,setTy]=useState("line");
  const sel=useMemo(()=>scoped(hs,sc),[hs,sc]);
  const v=useMemo(()=>{ const first=sel.reduce((a,x)=>x.start<a?x.start:a,now), all=L.buckets(k,12,now), b=all.filter((x,i)=>x.b>=first||i>=all.length-2);
    const wd=L.weekdays(sel,st.days,now), pm=L.addMonth(now,-1);
    return {data:b.map(x=>({...x,p:L.score(sel,st.days,x.a,x.b,now)})),sk:L.streak(sel,st.days,now),mon:L.score(sel,st.days,L.monthStart(now),now,now),prev:L.score(sel,st.days,pm,L.monthEnd(pm),now),wd,worst:L.worst(wd),
      per:sel.filter(x=>!L.archived(x)).map(x=>({x,p:L.score([x],st.days,L.add(now,-29),now,now)})).sort((a,b)=>(a.p??2)-(b.p??2))}; },[sel,st.days,k,now]);
  if(!hs.length) return h(React.Fragment,null,Head("Evolución"),h(Empty,{add}));
  const dif=v.mon!=null&&v.prev!=null?Math.round(v.mon*100)-Math.round(v.prev*100):null, multi=sel.length>1;
  const Tile=(t,n,s)=>D("panel",h("div",{className:"text-sm text-dim"},t),h("div",{className:"text-3xl font-semibold leading-tight mt-1"},n),h("div",{className:"text-sm text-dim mt-1"},s));
  return h(React.Fragment,null,Head("Evolución",h(Scope,{id:"evo-scope",value:sc,set:setSc,hs})),
    D("grid grid-cols-2 lg:grid-cols-4 gap-2.5 mb-2.5",
      Tile("Racha actual",v.sk.cur+" "+v.sk.unit,multi?"Todos juntos":"De este hábito"),
      Tile("Mejor racha",String(v.sk.best),"Récord histórico"),
      Tile("Este mes",L.pct(v.mon),dif==null?"Sin mes anterior para comparar":dif===0?"Igual que el mes anterior":(dif>0?"+":"−")+Math.abs(dif)+" puntos frente al mes anterior"),
      Tile("Peor día",v.worst?L.DAYS[v.worst.i]:"–",v.worst?L.pct(v.worst.p)+" en 12 semanas":"Aún no hay un patrón claro")),
    D("panel mb-2.5",D("flex flex-wrap items-center justify-between gap-2 mb-4",h("h2",{className:"text-xl font-semibold"},"Cumplimiento"),D("flex flex-wrap gap-2",h(Chips,{label:"Agrupar por",value:k,set:setK,opts:[["w","Semanas"],["m","Meses"]]}),h(Chips,{label:"Tipo de gráfica",value:ty,set:setTy,opts:[["line","Líneas"],["bar","Barras"]]}))),h(Grafica,{data:v.data,type:ty})),
    D("grid lg:grid-cols-2 gap-2.5",
      D("panel",h("h2",{className:"text-xl font-semibold mb-4"},"Por día de la semana"),v.wd.some(x=>x.n)?D("grid gap-3",v.wd.map(x=>h(Bar,{key:x.i,t:L.DAYS[x.i],p:x.p,hot:v.worst?.i===x.i}))):h("p",{className:"text-dim"},"Los hábitos de «X veces por semana» no tienen días fijos que comparar.")),
      D("panel",h("h2",{className:"text-xl font-semibold mb-4"},"Por hábito, últimos 30 días"),D("grid gap-3",v.per.map(({x,p})=>h(Bar,{key:x.id,t:x.name,sub:x.cat,p}))))));
}

/* ---------- Auditoría IA ---------- */
function Auditoria({st,hs,now}){
  const w=L.monday(now), pm=L.addMonth(now,-1);
  const R={sem:["Esta semana",w,now],ps:["Semana pasada",L.add(w,-7),L.add(w,-1)],mes:["Este mes",L.monthStart(now),now],pm:["Mes pasado",pm,L.monthEnd(pm)],libre:["Otro rango"]};
  const [k,setK]=useState("sem"), [a,setA]=useState(L.add(now,-29)), [b,setB]=useState(now), [out,setOut]=useState(""), [msg,setMsg]=useState("");
  const from=k==="libre"?a:R[k][1], to=k==="libre"?b:R[k][2], bad=!from||!to||from>to||from>now;
  useEffect(()=>{ setOut(""); setMsg(""); },[from,to]);
  const say=ok=>setMsg(ok?"Copiado. Pégalo en un chat con Claude u otra IA.":"El navegador no dejó copiar. Selecciona el texto de abajo y cópialo a mano.");
  const gen=async()=>{ const t=L.report(hs,st.days,from,to,now); setOut(t); say(await copy(t)); };
  return h(React.Fragment,null,Head("Auditoría IA"),
    D("panel",h("p",{className:"text-dim max-w-prose mb-4"},"Crea un informe con tus datos, tus fallos y tus notas, y lo copia listo para que una IA lo analice como mentor crítico."),
      h(Chips,{label:"Rango de fechas",value:k,set:setK,opts:Object.entries(R).map(([i,x])=>[i,x[0]])}),
      k==="libre"?D("grid grid-cols-2 gap-3 mt-4 max-w-md",h("label",null,T("lab","Desde"),h("input",{id:"aud-a",type:"date",className:"field",value:a,max:now,onChange:e=>setA(e.target.value)})),h("label",null,T("lab","Hasta"),h("input",{id:"aud-b",type:"date",className:"field",value:b,max:now,onChange:e=>setB(e.target.value)}))):null,
      h("p",{className:"text-sm text-dim mt-4"},bad?"Elige un rango en el que la fecha inicial sea anterior a la final.":"Del "+L.fmt(from,{day:"numeric",month:"long"})+" al "+L.fmt(to,{day:"numeric",month:"long",year:"numeric"})),
      h("button",{className:"btn btn-main mt-3 max-sm:w-full",disabled:bad||!hs.length,onClick:gen},"Generar reporte para IA"),
      h("p",{role:"status",className:"mt-3 font-medium"},msg)),
    out?D("panel mt-2.5",D("flex items-center justify-between gap-3 mb-3",h("h2",{className:"text-xl font-semibold"},"Informe"),h("button",{className:"btn",onClick:async()=>say(await copy(out))},"Copiar otra vez")),h("textarea",{id:"aud-out",readOnly:true,"aria-label":"Informe para IA",className:"field h-96 py-3 text-sm leading-relaxed",value:out})):null);
}

/* ---------- Hábitos ---------- */
function Habitos({hs,edit,add,now,ask}){
  const on=L.sortH(hs.filter(x=>!L.archived(x))), off=L.sortH(hs.filter(L.archived));
  const line=x=>h("li",{key:x.id,className:"bg-panel rounded-2xl p-4 flex flex-wrap items-center gap-3"},
    D("flex-1 basis-52",h("div",{className:"font-semibold"},x.name),h("div",{className:"text-sm text-dim"},[x.time||"Sin hora",x.dur?x.dur+" min":null,x.cat,L.freqText(L.freqNow(x)),"Prioridad "+x.prio.toLowerCase()].filter(Boolean).join(" · "))),
    D("flex gap-2",L.archived(x)?h(React.Fragment,null,
        h("button",{className:"btn",onClick:()=>S.habit({...x,off:x.off.map(o=>o.b?o:{...o,b:now}).filter(o=>o.a!==o.b)})},"Recuperar"),
        h("button",{className:"btn btn-bad",onClick:()=>ask({t:"¿Eliminar «"+x.name+"»?",p:"Se borra también todo su historial.",ok:"Eliminar",fn:()=>withUndo("Hábito eliminado",()=>S.remove([x.id]))})},"Eliminar"))
      :h(React.Fragment,null,h("button",{className:"btn",onClick:()=>edit(x)},"Editar"),h("button",{className:"btn",onClick:()=>withUndo("Hábito archivado. Su historial se conserva.",()=>S.habit({...x,off:[...x.off,{a:now,b:null}]}))},"Archivar"))));
  return h(React.Fragment,null,Head("Hábitos",h("button",{className:"btn btn-main",onClick:add},I("plus"),"Nuevo hábito")),
    on.length?h("ul",{className:"grid gap-2.5"},on.map(line)):h(Empty,{add}),
    off.length?h(React.Fragment,null,h("h2",{className:"text-xl font-semibold mt-8 mb-3"},"Archivados"),h("ul",{className:"grid gap-2.5"},off.map(line))):null);
}
const blank=now=>({id:"",name:"",cat:"Salud",time:"07:30",dur:20,prio:"Media",min:true,minText:"",start:now,t:"d",days:[0,1,2,3,4,5,6],n:3});
const toDraft=x=>{ const f=L.freqNow(x); return {...x,t:f.t,days:f.t==="d"?f.days:[0,1,2,3,4,5,6],n:f.t==="w"?f.n:3}; };
function Form({draft:q,set,close,hs,now,ask}){
  const [err,setErr]=useState(""), up=o=>set({...q,...o}), cats=[...new Set(["Estudios/Trabajo","Salud","Proyectos","Personal","Finanzas",...hs.map(x=>x.cat)])], old=hs.find(x=>x.id===q.id);
  const save=e=>{ e.preventDefault(); const name=q.name.trim();
    if(!name) return setErr("Escribe un nombre."); if(q.t==="d"&&!q.days.length) return setErr("Elige al menos un día."); if(!q.start) return setErr("Elige la fecha de inicio.");
    const f=q.t==="d"?{t:"d",days:[...q.days].sort()}:{t:"w",n:q.n}, key=x=>x.t+(x.days||x.n);
    let fh=old?old.fh:[{from:q.start,...f}];
    if(old&&key(L.freqNow(old))!==key(f)) fh=[...old.fh.filter(x=>x.from<now),{from:old.start>now?old.start:now,...f}];
    S.habit({id:q.id||"h"+Date.now().toString(36)+Math.random().toString(36).slice(2,6),name,cat:q.cat.trim()||"Personal",time:q.time||"",dur:Math.min(1440,Math.max(0,+q.dur||0)),prio:q.prio,min:q.min,minText:q.min?q.minText.trim():"",start:q.start,fh,off:old?old.off:[],sample:!!old?.sample});
    close(); toast(old?"Cambios guardados":"Hábito creado"); };
  const seg=(v,opts,fn,week)=>D(week?"grid grid-cols-7 gap-1.5 max-w-sm":"flex flex-wrap gap-1.5",opts.map(([a,t,l])=>h("button",{key:a,type:"button","aria-pressed":Array.isArray(v)?v.includes(a):v===a,"aria-label":l,className:"chip border-line"+(week?" px-0":""),onClick:()=>fn(a)},t)));
  return h(Modal,{close,title:old?"Editar hábito":"Nuevo hábito"},h("form",{onSubmit:save,className:"grid gap-4"},
    h("label",null,T("lab","Nombre"),h("input",{id:"f-name",className:"field",maxLength:80,value:q.name,autoFocus:!old,onChange:e=>up({name:e.target.value})})),
    D("",T("lab","Categoría"),seg(q.cat,cats.map(c=>[c,c]),c=>up({cat:c})),h("input",{id:"f-cat",className:"field mt-2",maxLength:40,"aria-label":"Otra categoría",placeholder:"O escribe otra categoría",value:cats.includes(q.cat)?"":q.cat,onChange:e=>up({cat:e.target.value})})),
    D("grid grid-cols-[8.5rem_7rem] gap-4",h("label",{className:"min-w-0"},T("lab","Hora"),h("input",{id:"f-time",type:"time",className:"field",value:q.time,onChange:e=>up({time:e.target.value})})),h("label",{className:"min-w-0"},T("lab","Duración (min)"),h("input",{id:"f-dur",type:"number",inputMode:"numeric",min:0,max:1440,className:"field",value:q.dur,onChange:e=>up({dur:e.target.value})}))),
    D("",T("lab","Frecuencia"),seg(q.t,[["d","Días fijos"],["w","Veces por semana"]],t=>up({t})),D("mt-2",q.t==="d"?seg(q.days,L.DS.map((s,i)=>[i,s,L.DAYS[i]]),i=>up({days:q.days.includes(i)?q.days.filter(x=>x!==i):[...q.days,i]}),1):seg(q.n,[1,2,3,4,5,6,7].map(n=>[n,String(n),n+" veces por semana"]),n=>up({n}),1)),
      old?h("p",{className:"text-sm text-dim mt-2"},"Si cambias la frecuencia, se aplica desde hoy y no altera tu historial."):null),
    D("",T("lab","Prioridad"),seg(q.prio,L.PRIO.map(p=>[p,p]),p=>up({prio:p}))),
    D("",h("label",{className:"flex items-center gap-3 min-h-11 cursor-pointer"},h("input",{id:"f-min",type:"checkbox",className:"size-5 accent-[#f2cb50]",checked:q.min,onChange:e=>up({min:e.target.checked})}),"Permitir mínimo viable"),
      q.min?h("input",{id:"f-mintext",className:"field mt-1",maxLength:80,"aria-label":"Tu versión mínima",placeholder:"Tu versión mínima, por ejemplo: 5 minutos",value:q.minText,onChange:e=>up({minText:e.target.value})}):null),
    old?null:h("label",null,T("lab","Empieza el"),h("input",{id:"f-start",type:"date",className:"field",value:q.start,onChange:e=>up({start:e.target.value})})),
    err?h("p",{role:"alert",className:"text-badink font-medium"},err):null,
    D("flex flex-wrap gap-2 justify-end pt-1",old?h("button",{type:"button",className:"btn btn-bad mr-auto",onClick:()=>{close();ask({t:"¿Eliminar «"+old.name+"»?",p:"Se borra también todo su historial. Si solo quieres dejarlo un tiempo, archívalo.",ok:"Eliminar",fn:()=>withUndo("Hábito eliminado",()=>S.remove([old.id]))});}},"Eliminar"):null,h("button",{type:"button",className:"btn",onClick:close},"Cancelar"),h("button",{className:"btn btn-main"},"Guardar"))));
}
function Modal({title,close,children}){
  const ref=useRef();
  useEffect(()=>{ const d=ref.current; if(!d.open) d.showModal(); return ()=>d.open&&d.close(); },[]);
  return h("dialog",{ref,"aria-label":title,onCancel:e=>{e.preventDefault();close();},onMouseDown:e=>e.target===ref.current&&close(),className:"m-auto w-[min(34rem,calc(100vw-1.5rem))] top-[env(safe-area-inset-top)] bottom-[env(safe-area-inset-bottom)] max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-1.5rem)] rounded-2xl bg-panel text-ink p-0 backdrop:bg-black/70"},D("p-5 overflow-y-auto",h("h2",{className:"text-2xl font-semibold mb-4"},title),children));
}

/* ---------- Ajustes y datos ---------- */
const SYNC={ok:"Guardado y sincronizado entre tus dispositivos.",save:"Guardando…",retry:"Sin conexión. Tus cambios están en este dispositivo y se subirán solos.",load:"Conectando…",error:"No se puede guardar en la nube. Tus cambios siguen en este dispositivo: exporta una copia y avisa a Claude."};
function Datos({st,hs,now,sync,ask}){
  const file=useRef(), n=Object.values(st.days).reduce((a,o)=>a+Object.keys(o).length,0);
  const load=async e=>{ const f=e.target.files[0]; e.target.value=""; if(!f) return; let o=null; try{ o=L.clean(JSON.parse(await f.text())); }catch{}
    if(!o) return toast("Ese archivo no es una copia de seguridad de esta app.");
    const c=Object.values(o.days).reduce((a,x)=>a+Object.keys(x).length,0);
    ask({t:"¿Importar esta copia?",p:"Contiene "+Object.keys(o.habits).length+" hábitos y "+c+" registros. Sustituye a todo lo que tienes ahora ("+hs.length+" hábitos y "+n+" registros).",ok:"Importar",fn:()=>withUndo("Copia importada",()=>S.commit({...o,seeded:true}))}); };
  const Item=(t,p,...b)=>D("panel flex flex-wrap items-center gap-3",D("flex-1 basis-56",h("h2",{className:"font-semibold"},t),h("p",{className:"text-sm text-dim"},p)),...b);
  return h(React.Fragment,null,Head("Ajustes y datos"),D("grid gap-2.5",
    Item("Estado",SYNC[sync]+" "+hs.length+" hábitos y "+n+" registros."),
    Item("Sesión",S.email()||"Sesión iniciada",h("button",{className:"btn",onClick:()=>S.pending()?ask({t:"¿Cerrar sesión?",p:"Hay cambios sin subir a la nube. Si cierras ahora, se pierden.",ok:"Cerrar sesión",fn:S.logout}):S.logout()},"Cerrar sesión")),
    Item("Copia de seguridad","Un archivo JSON con todo. Haz una de vez en cuando.",h("button",{className:"btn",onClick:()=>saveFile("habitos-copia-"+now+".json",JSON.stringify({app:"habitos",v:1,exported:now,habits:hs,days:st.days},null,1))},"Exportar JSON"),h("button",{className:"btn",onClick:()=>file.current.click()},"Importar JSON"),h("input",{ref:file,id:"imp",type:"file",accept:".json,application/json","aria-label":"Archivo de copia",className:"hidden",onChange:load})),
    Item("Hoja de cálculo","Un CSV con cada registro, listo para Excel o Google Sheets.",h("button",{className:"btn",onClick:()=>saveFile("habitos-"+now+".csv",L.csv(hs,st.days,now))},"Exportar CSV")),
    Item("Borrar historial","Conserva tus hábitos y borra todos los registros.",h("button",{className:"btn btn-bad",disabled:!n,onClick:()=>ask({t:"¿Borrar el historial?",p:"Se borran "+n+" registros. Los hábitos se quedan y empiezan a contar desde hoy.",ok:"Borrar historial",fn:()=>withUndo("Historial borrado",()=>restart(now))})},"Borrar historial")),
    Item("Borrar todo","Elimina hábitos y registros.",h("button",{className:"btn btn-bad",disabled:!hs.length,onClick:()=>ask({t:"¿Borrar todo?",p:"Se eliminan "+hs.length+" hábitos y "+n+" registros. Exporta antes una copia si quieres conservarlos.",ok:"Borrar todo",fn:()=>withUndo("Todo borrado",()=>S.commit({habits:{},days:{},seeded:true}))})},"Borrar todo"))));
}
const restart=now=>{ const s=S.get(), habits={}; for(const x of Object.values(s.habits)) habits[x.id]={...x,start:now,fh:[{...L.freqNow(x),from:now}],off:L.archived(x)?[{a:now,b:null}]:[],sample:false}; S.commit({...s,habits,days:{}}); };

/* ---------- Acceso ---------- */
const Gate=({title,children})=>D("min-h-dvh grid place-items-center px-4",D("w-full max-w-sm",h("img",{src:"icon-192.png",width:72,height:72,alt:"",className:"rounded-2xl mb-5"}),h("h1",{className:"text-3xl font-semibold mb-2"},title),children));
const Setup=({msg})=>h(Gate,{title:"Falta un paso"},h("p",{className:"text-dim"},msg));
function Login(){
  const [mail,setMail]=useState(""), [pass,setPass]=useState(""), [err,setErr]=useState(""), [busy,setBusy]=useState(false);
  const go=async e=>{ e.preventDefault(); setErr(""); setBusy(true); const x=await S.login(mail.trim(),pass); setBusy(false); if(x) setErr(x); };
  return h(Gate,{title:"Hábitos 2027"},h("form",{onSubmit:go,className:"grid gap-4 mt-4"},
    h("label",null,T("lab","Correo"),h("input",{id:"l-mail",type:"email",autoComplete:"username",autoCapitalize:"none",required:true,className:"field",value:mail,onChange:e=>setMail(e.target.value)})),
    h("label",null,T("lab","Contraseña"),h("input",{id:"l-pass",type:"password",autoComplete:"current-password",required:true,className:"field",value:pass,onChange:e=>setPass(e.target.value)})),
    err?h("p",{role:"alert",className:"text-badink font-medium"},err):null,
    h("button",{className:"btn btn-main",disabled:busy},busy?"Entrando…":"Entrar")));
}
function Root(){
  const a=useSyncExternalStore(S.sub,S.auth);
  return a.s==="in"?h(App):a.s==="login"?h(Login):a.s==="setup"?h(Setup,{msg:a.msg}):D("p-8 text-dim","Abriendo tus hábitos…");
}

/* ---------- App ---------- */
let hot={};
function App(){
  const {st,sync,ready}=useSyncExternalStore(S.sub,S.snap);
  const route=()=>{ const x=location.hash.slice(1); return x==="calendario"?"mes":x==="mas"||isPer(x)||VIEWS.some(v=>v[0]===x)?x:null; };
  const [view,setView]=useState(()=>route()||hot.view||"hoy"), [now,setNow]=useState(L.today), [d,setD]=useState(()=>hot.d||L.today()), [draft,setDraft]=useState(hot.draft||null), [dlg,setDlg]=useState(null), [note,setNote]=useState(null);
  const hs=useMemo(()=>Object.values(st.habits),[st.habits]), sample=hs.filter(x=>x.sample);
  hot={view,d:d===now?null:d,draft};
  useEffect(()=>{ const f=()=>setView(route()||"hoy"); addEventListener("hashchange",f); return ()=>removeEventListener("hashchange",f); },[]);
  useEffect(()=>{ const f=()=>{ const t=L.today(); if(t!==now){ setNow(t); setD(x=>x===now?t:x); } }; const i=setInterval(f,30000); document.addEventListener("visibilitychange",f); return ()=>{clearInterval(i);document.removeEventListener("visibilitychange",f);}; },[now]);
  useEffect(()=>{ if(!note) return; const t=setTimeout(()=>setNote(null),note.undo?8000:4000); return ()=>clearTimeout(t); },[note]);
  toast=(m,undo)=>setNote({m,undo});
  const nav=v=>{ setView(v); try{ location.hash=v; }catch{} scrollTo(0,0); };
  const add=()=>setDraft(blank(now)), edit=x=>setDraft(toDraft(x)), p={st,hs,now,add,edit,ask:setDlg,sync};
  const cal=k=>h(Calendario,{...p,k,go:x=>{setD(x);nav("hoy");}}), home=v=>{ if(v==="hoy") setD(now); nav(v); }, cur=isPer(view)?"hoy":view;
  const page={hoy:()=>h(Hoy,{...p,d,setD}),semana:()=>h(Semana,p),mes:()=>cal("mes"),ano:()=>cal("ano"),evolucion:()=>h(Evolucion,p),auditoria:()=>h(Auditoria,p),habitos:()=>h(Habitos,p),datos:()=>h(Datos,p),
    mas:()=>h(React.Fragment,null,Head("Más"),D("grid gap-2.5",VIEWS.slice(2).map(([v,t])=>h("button",{key:v,className:"panel flex items-center gap-4 text-lg font-medium cursor-pointer min-h-16",onClick:()=>nav(v)},I(v),t,T("ml-auto text-dim",I("right",18))))))};
  const low=["retry","error"].includes(sync);
  return D("min-h-dvh md:grid md:grid-cols-[13.5rem_minmax(0,1fr)]",
    h("nav",{"aria-label":"Secciones",className:"max-md:hidden sticky top-0 h-dvh p-4 flex flex-col gap-1 bg-panel"},
      D("text-xl font-semibold px-3 py-2 mb-2","Hábitos 2027"),
      VIEWS.map(([v,t])=>h("button",{key:v,"aria-current":cur===v?"page":undefined,onClick:()=>home(v),className:"flex items-center gap-3 min-h-11 px-3 rounded-xl text-left cursor-pointer font-medium "+(cur===v?"bg-raise text-ink":"text-dim hover:text-ink")},I(v),t)),
      h("button",{className:"btn btn-main mt-4",onClick:add},I("plus"),"Nuevo hábito"),
      h("p",{className:"mt-auto px-3 text-sm text-dim"},sync==="ok"?"Sincronizado":sync==="save"?"Guardando…":sync==="load"?"Conectando…":"Sin sincronizar")),
    h("main",{className:"w-full max-w-5xl mx-auto px-4 sm:px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pb-28 md:pb-10"},
      low?h("p",{role:"status",className:"text-sm bg-raise rounded-xl px-4 py-2.5 mb-4"},SYNC[sync]):null,
      sample.length?D("bg-raise rounded-2xl px-4 py-3 mb-4 flex flex-wrap items-center gap-2",h("p",{className:"flex-1 basis-56 text-sm"},"Estás viendo datos de ejemplo."),
        h("button",{className:"btn bg-line",onClick:()=>withUndo("Hábitos conservados, historial de ejemplo borrado",()=>restart(now))},"Conservar hábitos"),
        h("button",{className:"btn bg-line",onClick:()=>withUndo("Ejemplos borrados",()=>S.remove(sample.map(x=>x.id)))},"Empezar de cero")):null,
      ready&&isPer(view)?h("div",{role:"group","aria-label":"Periodo",className:"grid grid-cols-4 md:w-96 bg-panel rounded-xl p-1 mb-4"},PER.map(([v,t])=>h("button",{key:v,className:"chip px-1 rounded-lg","aria-pressed":view===v,onClick:()=>nav(v)},t))):null,
      ready?page[view]():h("p",{className:"text-dim py-10"},sync==="retry"||sync==="error"?"No he podido cargar tus hábitos. Reintentando…":"Cargando tus hábitos…")),
    h("nav",{"aria-label":"Secciones",className:"md:hidden fixed inset-x-0 bottom-0 z-10 bg-panel border-t border-line grid grid-cols-3 px-1 pt-1 pb-[max(.25rem,env(safe-area-inset-bottom))]"},
      [...VIEWS.slice(0,2),["mas","Más"]].map(([v,t])=>{ const on=cur===v||(v==="mas"&&VIEWS.slice(2).some(x=>x[0]===view)); return h("button",{key:v,"aria-current":on?"page":undefined,onClick:()=>home(v),className:"flex flex-col items-center justify-center min-h-14 text-[13px] font-medium cursor-pointer rounded-xl "+(on?"text-ink":"text-dim")},I(v,24,on?2.5:2),t); })),
    draft?h(Form,{draft,set:setDraft,close:()=>setDraft(null),hs,now,ask:setDlg}):null,
    dlg?h(Modal,{title:dlg.t,close:()=>setDlg(null)},h("p",{className:"text-dim mb-5"},dlg.p),D("flex justify-end gap-2",h("button",{className:"btn",onClick:()=>setDlg(null)},"Cancelar"),h("button",{className:"btn bg-bad text-bg hover:bg-bad",onClick:()=>{setDlg(null);dlg.fn();}},dlg.ok))):null,
    note?h("div",{role:"status",className:"fixed z-20 left-4 right-4 md:left-auto md:right-6 md:max-w-md bottom-24 md:bottom-6 bg-ink text-bg rounded-xl pl-4 pr-2 py-2 min-h-12 flex items-center justify-between gap-3 font-medium"},note.m,note.undo?h("button",{className:"min-h-11 px-3 underline underline-offset-4 cursor-pointer",onClick:()=>{note.undo();setNote(null);}},"Deshacer"):null):null);
}
ReactDOM.createRoot(document.getElementById("root")).render(h(Root)); S.start();
if("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(console.error);
}
