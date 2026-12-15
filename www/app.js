'use strict';
const $=(s,e=document)=>e.querySelector(s),$$=(s,e=document)=>[...e.querySelectorAll(s)];
const {ymd,pad,parse,dueOn,itemsFor,progress,fireKey,validateItem,validateBackup,conflicts}=Logic;
const DAYN=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'],WORD=[6,0,1,2,3,4,5];
const CATS={
 meal:{breakfast:['الإفطار','🍳'],snack1:['سناك الصباح','🍎'],lunch:['الغداء','🥗'],snack2:['سناك العصر','🥜'],dinner:['العشاء','🍲'],drink:['المشروبات','🍋']},
 skin:{am:['روتين الصباح','☀️'],pm:['روتين المساء','🌙']},
 hair:{shampoo:['شامبو','🧴'],conditioner:['بلسم','💧'],mask:['ماسك','🫧'],leavein:['ليف إن','✨'],serum:['سيروم','💫'],oil:['زيت','🌿'],treatment:['علاج','💆'],trim:['قص الأطراف','✂️']}};
const TYPEN={meal:'وجبة / مشروب',skin:'منتج عناية بالبشرة',hair:'عناية بالشعر'};
const S={items:[],logs:{},meta:{settings:{goal:8,notif:false},notified:{},snooze:{}},date:ymd(new Date()),tab:'home',care:'skin',rt:'am'};
const NATIVE=!!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform());
const PL=n=>window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins[n];
let nsig='';
let db,FB=null,pendImg='',dlgRes=null;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const catInfo=i=>(CATS[i.type]||{})[i.cat]||['','✨'];

/* ---------- IndexedDB ---------- */
function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open('livaya',1);
 r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('items',{keyPath:'id'});d.createObjectStore('logs');d.createObjectStore('meta')};
 r.onsuccess=()=>{db=r.result;res()};r.onerror=()=>rej(r.error)})}
const tx=(s,m,f)=>new Promise((res,rej)=>{const t=db.transaction(s,m);const o=f(t.objectStore(s));t.oncomplete=()=>res(o&&o.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)});
const put=(s,v,k)=>tx(s,'readwrite',o=>k===undefined?o.put(v):o.put(v,k));
const del=(s,k)=>tx(s,'readwrite',o=>o.delete(k));
const getAll=s=>tx(s,'readonly',o=>o.getAll());
const getKeys=s=>tx(s,'readonly',o=>o.getAllKeys());
const getOne=(s,k)=>tx(s,'readonly',o=>o.get(k));
const clearS=s=>tx(s,'readwrite',o=>o.clear());
async function loadAll(){
 S.items=await getAll('items');
 const ks=await getKeys('logs'),vs=await getAll('logs');S.logs={};ks.forEach((k,i)=>S.logs[k]=vs[i]);
 for(const k of ['settings','notified','snooze','seeded']){const v=await getOne('meta',k);if(v!==undefined)S.meta[k]=v}
}
const saveMeta=k=>put('meta',S.meta[k],k);
const getLog=d=>S.logs[d]||(S.logs[d]={done:{},water:0});
const saveLog=d=>put('logs',S.logs[d],d);

/* ---------- UI helpers ---------- */
function toast(m,err){const t=$('#toast');t.textContent=m;t.className='on'+(err?' err':'');clearTimeout(toast.t);toast.t=setTimeout(()=>t.className='',2600)}
function sheet(h){const s=$('#sheet');s.innerHTML=`<div class="bd" data-a="close"></div><div class="pn">${h}</div>`;requestAnimationFrame(()=>s.classList.add('on'))}
function closeSheet(){const s=$('#sheet');s.classList.remove('on');setTimeout(()=>{if(!s.classList.contains('on'))s.innerHTML=''},300)}
function ask(msg,ok='تأكيد'){return new Promise(r=>{dlgRes=r;const d=$('#dlg');d.innerHTML=`<div class="bx"><p>${esc(msg)}</p><div class="btns"><button class="btn ghost" data-a="dlg" data-v="0">إلغاء</button><button class="btn warn" data-a="dlg" data-v="1">${esc(ok)}</button></div></div>`;d.classList.add('on')})}
function thumb(it,big){const e=catInfo(it)[1];return `<div class="th ${it.type}${big?' big':''}"><span>${e}</span>${it.img?`<img src="${it.img}" alt="" onerror="this.remove()">`:''}</div>`}
const freq=it=>it.every>0?`كل ${it.every} يوم`:it.days.length===7?'يوميًا':WORD.filter(d=>it.days.includes(d)).map(d=>DAYN[d]).join('، ');
const nowHM=()=>{const n=new Date();return pad(n.getHours())+':'+pad(n.getMinutes())};

/* ---------- Views ---------- */
function row(it){const dn=!!getLog(S.date).done[it.id];
 return `<div class="row ${dn?'dn':''}" data-a="open" data-id="${it.id}">${thumb(it)}<div class="ri"><b>${esc(it.name)}</b><small>${catInfo(it)[0]}${it.remind?' 🔔':''}${it.sample?' · نموذج':''}</small></div><span class="tm">${it.time}</span><button class="ck" data-a="tog" data-id="${it.id}" aria-label="تم">${dn?'✓':''}</button></div>`}
function vHome(){
 const d=parse(S.date),today=S.date===ymd(new Date()),all=itemsFor(S.items,d),p=progress(S.items,S.logs[S.date],d),l=getLog(S.date),g=S.meta.settings.goal;
 const hr=new Date().getHours(),gr=hr<12?'صباح الخير':hr<18?'نهارك سعيد':'مساء الخير';
 const dl=d.toLocaleDateString('ar',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
 const meals=all.filter(i=>i.type==='meal'),care=all.filter(i=>i.type!=='meal');
 const up=today?all.filter(i=>i.remind&&i.time>nowHM()&&!l.done[i.id]).slice(0,3):[];
 const list=a=>a.length?a.map(row).join(''):'<p class="empty">لا يوجد شيء مجدول</p>';
 return `<div class="brand"><b>LIVAYA</b><small>Live well. Care daily.</small></div>
 ${S.items.some(i=>i.sample)?`<div class="note">🌿 البيانات الحالية <b>نموذجية</b> للتجربة. عدّليها أو احذفيها من «المزيد».</div>`:''}
 <div class="card hero"><div><h2>${today?gr:'مراجعة يوم سابق'}</h2><p>${dl}</p>
 <div class="dnav"><button data-a="day" data-n="-1" aria-label="اليوم السابق">›</button><button data-a="day" data-n="1" aria-label="اليوم التالي">‹</button>${today?'':'<button style="width:auto;padding:0 12px;font-size:14px" data-a="day" data-n="0">اليوم</button>'}</div>
 <p>${p.done} من ${p.total} مكتملة</p></div><div class="ring" style="--p:${p.pct}"><b>${p.pct}%</b></div></div>
 ${up.length?`<div class="card"><b>التذكيرات القادمة</b><div class="chips" style="margin-top:8px">${up.map(i=>`<span class="chip s" data-a="open" data-id="${i.id}">${i.time} · ${esc(i.name)}</span>`).join('')}</div></div>`:''}
 <div class="card water"><button data-a="wat" data-n="-1" aria-label="أقل">−</button><div class="ri"><b>💧 الماء: ${l.water} / ${g} أكواب</b><div class="bar"><i style="width:${Math.min(100,l.water/g*100)}%"></i></div><small class="mu">${(l.water*0.25).toFixed(2).replace(/\.?0+$/,'')} لتر (الكوب ٢٥٠ مل)</small></div><button data-a="wat" data-n="1" aria-label="أكثر">+</button></div>
 <div class="sec"><h3>وجبات اليوم</h3></div>${list(meals)}
 <div class="sec"><h3>عناية اليوم</h3></div>${list(care)}
 <button class="fab" data-a="quick" aria-label="إضافة سريعة">+</button>`}
function vMeals(){
 const d=parse(S.date),start=new Date(d);start.setDate(d.getDate()-((d.getDay()+1)%7));
 const wk=[...Array(7)].map((_,i)=>{const x=new Date(start);x.setDate(start.getDate()+i);return x});
 const day=itemsFor(S.items,d).filter(i=>i.type==='meal'),kc=day.reduce((s,i)=>s+(Number(i.kcal)||0),0);
 return `<h2>التغذية</h2><div class="week">${wk.map(x=>`<button class="${ymd(x)===S.date?'on':''}" data-a="setday" data-d="${ymd(x)}"><small>${DAYN[x.getDay()]}</small><b>${x.getDate()}</b></button>`).join('')}</div>
 ${kc?`<p class="mu">إجمالي السعرات المُدخلة لهذا اليوم: ${kc}</p>`:''}
 ${Object.entries(CATS.meal).map(([k,v])=>{const a=day.filter(i=>i.cat===k);return `<div class="sec"><h3>${v[1]} ${v[0]}</h3><button class="add" data-a="new" data-type="meal" data-cat="${k}">+ إضافة</button></div>${a.length?a.map(row).join(''):'<p class="empty">لا شيء بعد</p>'}`}).join('')}`}
function crow(it,i,n){return `<div class="row" data-a="open" data-id="${it.id}">${thumb(it)}<div class="ri"><b>${esc(it.name)}</b><small>${catInfo(it)[0]}${it.pcat?' · '+esc(it.pcat):''} · ${it.time}</small><small>${freq(it)}${it.remind?' 🔔':''}${it.sample?' · نموذج':''}</small></div><div class="mv"><button data-a="mv" data-id="${it.id}" data-dir="-1" ${i?'':'disabled'} aria-label="أعلى">▲</button><button data-a="mv" data-id="${it.id}" data-dir="1" ${i<n-1?'':'disabled'} aria-label="أسفل">▼</button></div></div>`}
const grp=it=>S.items.filter(x=>x.type===it.type&&(it.type!=='skin'||x.cat===it.cat)).sort((a,b)=>(a.order||0)-(b.order||0));
function vCare(){
 const sk=S.care==='skin',list=sk?S.items.filter(i=>i.type==='skin'&&i.cat===S.rt).sort((a,b)=>(a.order||0)-(b.order||0)):S.items.filter(i=>i.type==='hair').sort((a,b)=>(a.order||0)-(b.order||0));
 const cf=sk?conflicts(S.items).filter(m=>true):[];
 return `<h2>العناية</h2><div class="seg"><button class="${sk?'on':''}" data-a="care" data-v="skin">البشرة</button><button class="${sk?'':'on'}" data-a="care" data-v="hair">الشعر</button></div>
 ${sk?`<div class="seg"><button class="${S.rt==='am'?'on':''}" data-a="rt" data-v="am">☀️ الصباح</button><button class="${S.rt==='pm'?'on':''}" data-a="rt" data-v="pm">🌙 المساء</button></div>`:''}
 ${cf.map(m=>`<div class="warn-box">⚠️ ${esc(m)}</div>`).join('')}
 <div class="sec"><h3>${sk?CATS.skin[S.rt][0]:'روتين الشعر'}</h3><button class="add" data-a="new" data-type="${sk?'skin':'hair'}" data-cat="${sk?S.rt:'shampoo'}">+ إضافة</button></div>
 ${list.length?list.map((it,i)=>crow(it,i,list.length)).join(''):'<p class="empty">أضيفي أول خطوة لروتينك</p>'}
 <p class="mu" style="font-size:13px">التنبيهات إرشادية عامة وليست نصيحة طبية. استشيري مختصة عند وجود حساسية أو حالة جلدية.</p>`}
function vStats(){
 const g=S.meta.settings.goal,t=new Date(),days=[...Array(7)].map((_,i)=>{const x=new Date(t);x.setDate(t.getDate()-6+i);return x});
 const P=days.map(x=>progress(S.items,S.logs[ymd(x)],x)),W=days.map(x=>(S.logs[ymd(x)]||{}).water||0);
 const td=progress(S.items,S.logs[ymd(t)],t),dn=(ty)=>{const it=itemsFor(S.items,t).filter(i=>ty?i.type!=='meal':i.type==='meal'),l=S.logs[ymd(t)]||{done:{}};return [it.filter(i=>l.done[i.id]).length,it.length]};
 const m=dn(0),c=dn(1),good=P.filter(p=>p.total&&p.pct>=80).length;
 return `<h2>التقدم</h2><div class="card hero"><div><b>اليوم</b><p>الوجبات: ${m[0]}/${m[1]}</p><p>العناية: ${c[0]}/${c[1]}</p><p>الاستمرارية: ${good} من ٧ أيام بإنجاز ٨٠٪ أو أكثر</p></div><div class="ring" style="--p:${td.pct}"><b>${td.pct}%</b></div></div>
 <div class="card"><b>الإنجاز آخر ٧ أيام</b><div class="cols">${P.map((p,i)=>`<div><i style="height:${p.pct}%"></i>${days[i].getDate()}</div>`).join('')}</div></div>
 <div class="card"><b>الماء (الهدف ${g} أكواب)</b><div class="cols w">${W.map((w,i)=>`<div><i style="height:${Math.min(100,w/g*100)}%"></i>${w}</div>`).join('')}</div></div>
 <div class="card"><label for="rv" style="margin:0">مراجعة يوم سابق</label><input id="rv" type="date" max="${ymd(t)}" value="${S.date}"><div class="btns"><button class="btn" data-a="review">عرض اليوم</button></div></div>`}
function vMore(){
 const st=S.meta.settings,perm='Notification' in window?Notification.permission:'unsupported';
 const pl=NATIVE?{granted:st.notif?'مفعّلة ✅':'غير مفعّلة بعد',denied:'',default:'',unsupported:''}:{granted:'مفعّلة ✅',denied:'مرفوضة — فعّليها من إعدادات المتصفح للموقع',default:'غير مفعّلة بعد',unsupported:'غير مدعومة في هذا المتصفح'}[perm];
 const pst=NATIVE?(st.notif?'مفعّلة ✅':'غير مفعّلة بعد'):pl;
 return `<h2>المزيد</h2>
 <div class="card"><b>🔔 التنبيهات</b><p>الحالة: ${pst}</p><div class="btns"><button class="btn" data-a="notif">تفعيل التنبيهات</button><button class="btn ghost" data-a="ntest">تجربة تنبيه</button></div>
 <div class="note" style="margin-top:12px">${NATIVE?'<b>في تطبيق الأندرويد:</b> التنبيهات مجدولة على نظام الهاتف وتصل حتى لو التطبيق مغلق. لو لم تصل: اسمحي بالتنبيهات والمنبّهات الدقيقة، واستثني LIVAYA من توفير البطارية. التنبيه يصل حتى لو أنجزتِ المهمة قبله.':''}<br><b>حدود مهمة (النسخة المتصفح):</b><br>• التنبيهات تصل عندما يكون التطبيق مفتوحًا أو يعمل في الخلفية.<br>• إن أغلقتِ التطبيق تمامًا أو أوقفه النظام (توفير البطارية)، قد تتأخر التنبيهات أو لا تصل، فالمتصفحات لا تضمن جدولة محلية بلا خادم.<br>• عند فتح التطبيق تظهر التنبيهات الفائتة خلال آخر ١٥ دقيقة فقط.<br>• للأمور المهمة (مثل مواعيد المكملات من طبيبك) استخدمي أيضًا منبّه الهاتف.<br>• الإصدار الأصلي (APK) لاحقًا سيدعم جدولة أكثر موثوقية.</div></div>
 <div class="card"><b>💧 هدف الماء اليومي</b><div class="two"><input id="goal" type="number" min="1" max="30" value="${st.goal}"><button class="btn" data-a="goal">حفظ الهدف</button></div></div>
 <div class="card"><b>💾 النسخ الاحتياطي</b><p class="mu">كل بياناتك محفوظة على هذا الجهاز فقط. صدّري نسخة بانتظام.</p><div class="btns"><button class="btn" data-a="export">تصدير JSON</button><button class="btn ghost" data-a="import">استيراد</button></div><input id="imp" type="file" accept="application/json,.json" hidden></div>
 <div class="card"><b>🧹 البيانات</b><div class="btns"><button class="btn ghost" data-a="delsample">حذف البيانات النموذجية</button><button class="btn warn" data-a="wipe">حذف كل شيء</button></div></div>
 <p class="empty">LIVAYA · Live well. Care daily.<br>الإصدار ١ — يعمل دون اتصال بعد أول تحميل</p>`}
const hash=s=>{let h=7;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return Math.abs(h)%2147483000};
async function syncNative(){
 const ln=PL('LocalNotifications');if(!NATIVE||!ln||!S.meta.settings.notif)return;
 const list=S.items.filter(i=>i.remind),sig=JSON.stringify(list.map(i=>[i.id,i.name,i.time,i.days,i.every,i.start,i.cat]));
 if(sig===nsig)return;nsig=sig;
 try{
  const p=await ln.getPending();if(p.notifications.length)await ln.cancel({notifications:p.notifications.map(n=>({id:n.id}))});
  const ns=[];
  for(const it of list){const [h,m]=it.time.split(':').map(Number),body=catInfo(it)[0]+' • '+it.time;
   if(it.every>0){let c=0;for(let k=0;k<400&&c<8;k++){const x=new Date();x.setDate(x.getDate()+k);x.setHours(h,m,0,0);if(x>new Date()&&dueOn(it,x)){ns.push({id:hash(it.id+'|'+x.getTime()),title:it.name,body,schedule:{at:x,allowWhileIdle:true}});c++}}}
   else for(const d of it.days)ns.push({id:hash(it.id+'|d'+d),title:it.name,body,schedule:{on:{weekday:d+1,hour:h,minute:m},allowWhileIdle:true}});
  }
  for(let i=0;i<ns.length;i+=60)await ln.schedule({notifications:ns.slice(i,i+60)});
 }catch(e){console.error(e);nsig=''}
}
function render(){const v={home:vHome,meals:vMeals,care:vCare,stats:vStats,more:vMore}[S.tab];$('#app').innerHTML=v();$$('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.t===S.tab));$('#imp')?.addEventListener('change',onImport);syncNative()}

/* ---------- Detail & form ---------- */
function detail(id){
 const it=S.items.find(i=>i.id===id);if(!it)return;
 const due=dueOn(it,parse(S.date)),dn=!!getLog(S.date).done[id],steps=(it.steps||'').split('\n').map(s=>s.trim()).filter(Boolean);
 sheet(`${thumb(it,1)}<h2 style="margin-bottom:4px">${esc(it.name)}</h2>
 <div class="chips"><span class="chip">${catInfo(it)[0]}</span><span class="chip">🕒 ${it.time}</span><span class="chip">${freq(it)}</span>${it.kcal?`<span class="chip">${esc(it.kcal)} سعرة</span>`:''}${it.pcat?`<span class="chip">${esc(it.pcat)}</span>`:''}<span class="chip">${it.remind?'🔔 تذكير':'🔕 بلا تذكير'}</span>${it.sample?'<span class="chip s">نموذج</span>':''}</div>
 ${it.ing.length?`<h3>${it.type==='skin'?'المكونات الفعالة':'المكونات والكميات'}</h3><table class="tbl">${it.ing.map(g=>`<tr><td>${esc([g.q,g.u].filter(Boolean).join(' ')||'—')}</td><td>${esc(g.n)}</td></tr>`).join('')}</table>`:''}
 ${steps.length?`<h3>${it.type==='meal'?'طريقة التحضير':'طريقة الاستخدام'}</h3><ol>${steps.map(s=>`<li>${esc(s)}</li>`).join('')}</ol>`:''}
 ${it.notes?`<h3>ملاحظات</h3><p>${esc(it.notes)}</p>`:''}
 <div class="btns">${due?`<button class="btn" data-a="tog" data-id="${id}">${dn?'تراجع عن الإنجاز':'تم ✓'}</button>`:''}${due&&it.remind&&!dn&&S.date===ymd(new Date())?`<button class="btn ghost" data-a="snz" data-id="${id}">غفوة ١٠ د</button>`:''}</div>
 <div class="btns"><button class="btn ghost" data-a="edit" data-id="${id}">تعديل</button><button class="btn ghost" data-a="dup" data-id="${id}">نسخ</button><button class="btn warn" data-a="rm" data-id="${id}">حذف</button></div>`)}
function ingRow(g={n:'',q:'',u:''}){return `<div class="ing"><input class="in" placeholder="المكوّن" value="${esc(g.n)}"><input class="iq" placeholder="الكمية" value="${esc(g.q)}"><input class="iu" placeholder="الوحدة" list="units" value="${esc(g.u)}"><button type="button" data-a="rmi" aria-label="حذف">✕</button></div>`}
function form(base){
 const it=Object.assign({name:'',time:'08:00',days:[0,1,2,3,4,5,6],ing:[],steps:'',notes:'',remind:true,kcal:'',pcat:'',every:0,img:''},base);FB=it;pendImg=it.img||'';
 const sk=it.type==='skin';
 sheet(`<h2>${it.id?'تعديل':'إضافة'} — ${TYPEN[it.type]}</h2>
 <label>الاسم<input id="f-name" maxlength="60" value="${esc(it.name)}"></label>
 <div class="two"><label>الفئة<select id="f-cat">${Object.entries(CATS[it.type]).map(([k,v])=>`<option value="${k}" ${k===it.cat?'selected':''}>${v[0]}</option>`).join('')}</select></label><label>الوقت<input id="f-time" type="time" value="${it.time}"></label></div>
 ${sk?`<label>نوع المنتج (غسول، سيروم…)<input id="f-pcat" value="${esc(it.pcat)}"></label>`:''}
 ${it.type==='meal'?`<label>السعرات (اختياري)<input id="f-kcal" type="number" min="0" value="${esc(it.kcal)}"></label>`:''}
 <label>${sk?'المكونات الفعالة':'المكونات والكميات'}</label><div id="ings">${it.ing.map(ingRow).join('')}</div><button class="add" data-a="addi" type="button">+ مكوّن</button>
 <datalist id="units">${['جرام','مل','حبة','ملعقة صغيرة','ملعقة كبيرة','كوب','شريحة','قطرات','بخّات'].map(u=>`<option value="${u}">`).join('')}</datalist>
 <label>${it.type==='meal'?'طريقة التحضير':'طريقة الاستخدام'} (سطر لكل خطوة)<textarea id="f-steps" rows="4">${esc(it.steps)}</textarea></label>
 <label>ملاحظات<textarea id="f-notes" rows="2">${esc(it.notes)}</textarea></label>
 <label>أيام التكرار</label><div class="days">${WORD.map(d=>`<label><input type="checkbox" class="dy" value="${d}" ${it.days.includes(d)?'checked':''}>${DAYN[d]}</label>`).join('')}</div>
 <label>أو كل عدد من الأيام (اختياري، يتجاوز الأيام أعلاه)<input id="f-every" type="number" min="0" max="365" value="${it.every||''}"></label>
 <label><span><input id="f-rem" type="checkbox" ${it.remind?'checked':''}> تذكير في الوقت المحدد</span></label>
 <label>صورة (اختياري)<input id="f-img" type="file" accept="image/*"></label><div id="f-prev">${pendImg?thumb({...it,img:pendImg},1):''}</div>
 ${pendImg?'<button class="add" data-a="rmimg" type="button">إزالة الصورة</button>':''}
 <div class="btns"><button class="btn" data-a="save">حفظ</button><button class="btn ghost" data-a="close">إلغاء</button></div>`);
 $('#f-img').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{pendImg=await readImg(f);$('#f-prev').innerHTML=thumb({...FB,img:pendImg},1)}catch(_){toast('تعذّرت قراءة الصورة',1)}});
}
function readImg(f){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const s=Math.min(1,640/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=im.width*s;c.height=im.height*s;c.getContext('2d').drawImage(im,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',.8))};im.onerror=rej;im.src=r.result};r.onerror=rej;r.readAsDataURL(f)})}
async function saveForm(){
 const v=id=>($(id)||{}).value||'',every=parseInt(v('#f-every'))||0;
 const ing=$$('.ing').map(r=>({n:$('.in',r).value.trim(),q:$('.iq',r).value.trim(),u:$('.iu',r).value.trim()})).filter(g=>g.n||g.q||g.u);
 const it={...FB,name:v('#f-name').trim(),cat:v('#f-cat'),time:v('#f-time'),pcat:v('#f-pcat').trim(),kcal:v('#f-kcal'),ing,steps:v('#f-steps').trim(),notes:v('#f-notes').trim(),days:$$('.dy:checked').map(x=>+x.value),every,remind:$('#f-rem').checked,img:pendImg,sample:false};
 it.start=every>0?(FB.every===every&&FB.start?FB.start:ymd(new Date())):FB.start;
 const err=validateItem(it);if(err)return toast(err,1);
 if(!it.id){it.id=uid();it.order=Math.max(0,...grp(it).map(x=>x.order||0))+1}
 await put('items',it);const i=S.items.findIndex(x=>x.id===it.id);i<0?S.items.push(it):S.items[i]=it;
 delete S.meta.snooze[it.id];saveMeta('snooze');
 closeSheet();render();toast('تم الحفظ ✓');tick();
}

/* ---------- Actions ---------- */
const A={
 tab(d){S.tab=d.t;render();scrollTo(0,0)},
 close(){closeSheet()},
 dlg(d){$('#dlg').classList.remove('on');dlgRes&&dlgRes(d.v==='1')},
 open(d){detail(d.id)},
 async tog(d){const l=getLog(S.date);l.done[d.id]?delete l.done[d.id]:l.done[d.id]=true;await saveLog(S.date);closeSheet();render()},
 day(d){const n=+d.n;if(!n)S.date=ymd(new Date());else{const x=parse(S.date);x.setDate(x.getDate()+n);if(x>new Date())return toast('لا يمكن تجاوز اليوم',1);S.date=ymd(x)}render()},
 setday(d){S.date=d.d;render()},
 async wat(d){const l=getLog(S.date);l.water=Math.max(0,Math.min(40,l.water+ +d.n));await saveLog(S.date);render()},
 quick(){sheet(`<h2>ماذا تريدين أن تضيفي؟</h2><div class="btns" style="flex-direction:column"><button class="btn" data-a="new" data-type="meal" data-cat="breakfast">🍳 وجبة أو مشروب</button><button class="btn" data-a="new" data-type="skin" data-cat="am">🧴 خطوة عناية بالبشرة</button><button class="btn" data-a="new" data-type="hair" data-cat="shampoo">💆 عناية بالشعر</button></div>`)},
 new(d){form({type:d.type,cat:d.cat})},
 edit(d){form(S.items.find(i=>i.id===d.id))},
 async dup(d){const o=S.items.find(i=>i.id===d.id),c={...o,ing:o.ing.map(g=>({...g})),id:uid(),name:o.name+' (نسخة)',order:(o.order||0)+1,sample:false};await put('items',c);S.items.push(c);closeSheet();render();toast('تم النسخ ✓')},
 async rm(d){const o=S.items.find(i=>i.id===d.id);if(!await ask(`حذف «${o.name}» نهائيًا؟ سيُلغى تذكيرها أيضًا.`,'حذف'))return;await del('items',d.id);S.items=S.items.filter(i=>i.id!==d.id);delete S.meta.snooze[d.id];saveMeta('snooze');closeSheet();render();toast('تم الحذف')},
 addi(){$('#ings').insertAdjacentHTML('beforeend',ingRow())},
 rmi(d,el){el.closest('.ing').remove()},
 rmimg(){pendImg='';$('#f-prev').innerHTML=''},
 save:saveForm,
 care(d){S.care=d.v;render()},rt(d){S.rt=d.v;render()},
 async mv(d){const it=S.items.find(i=>i.id===d.id),g=grp(it),i=g.indexOf(it),j=i+ +d.dir;if(j<0||j>=g.length)return;[g[i],g[j]]=[g[j],g[i]];for(let k=0;k<g.length;k++){g[k].order=k+1;await put('items',g[k])}render()},
 review(){const v=$('#rv').value;if(!v||v>ymd(new Date()))return toast('اختاري تاريخًا صالحًا',1);S.date=v;S.tab='home';render()},
 async goal(){const n=parseInt($('#goal').value);if(!(n>=1&&n<=30))return toast('الهدف بين ١ و ٣٠ كوبًا',1);S.meta.settings.goal=n;await saveMeta('settings');render();toast('تم حفظ الهدف ✓')},
 async notif(){
 if(NATIVE){const ln=PL('LocalNotifications');if(!ln)return toast('إضافة التنبيهات غير متاحة',1);const r=await ln.requestPermissions(),ok=r.display==='granted';S.meta.settings.notif=ok;await saveMeta('settings');nsig='';render();return toast(ok?'تم تفعيل التنبيهات ✓':'لم يتم منح الإذن',!ok)}
if(!('Notification' in window))return toast('المتصفح لا يدعم التنبيهات',1);const p=await Notification.requestPermission();S.meta.settings.notif=p==='granted';await saveMeta('settings');render();toast(p==='granted'?'تم تفعيل التنبيهات ✓':'لم يتم منح الإذن',p!=='granted')},
 async ntest(){
 if(NATIVE){const ln=PL('LocalNotifications');if(!ln)return toast('إضافة التنبيهات غير متاحة',1);if((await ln.checkPermissions()).display!=='granted')return toast('فعّلي التنبيهات أولًا',1);await ln.schedule({notifications:[{id:1,title:'LIVAYA',body:'هذا تنبيه تجريبي',schedule:{at:new Date(Date.now()+3000),allowWhileIdle:true}}]});return toast('سيصلك التنبيه بعد ثوانٍ')}
if(!('Notification' in window)||Notification.permission!=='granted')return toast('فعّلي التنبيهات أولًا',1);notify({id:'test',name:'LIVAYA',time:nowHM(),type:'meal',cat:'drink'},'هذا تنبيه تجريبي')},
 async snz(d){await snooze(d.id);closeSheet()},
 async export(){const o={app:'LIVAYA',version:1,exported:new Date().toISOString(),items:S.items,logs:S.logs,settings:S.meta.settings};if(NATIVE){const fs=PL('Filesystem'),sh=PL('Share');if(fs&&sh){const name=`livaya-backup-${ymd(new Date())}.json`;await fs.writeFile({path:name,data:JSON.stringify(o,null,1),directory:'CACHE',encoding:'utf8'});const u=await fs.getUri({path:name,directory:'CACHE'});await sh.share({title:'نسخة LIVAYA الاحتياطية',url:u.uri,dialogTitle:'احفظي النسخة'});return}}
const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(o,null,1)],{type:'application/json'}));a.download=`livaya-backup-${ymd(new Date())}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast('تم تصدير النسخة ✓')},
 import(){$('#imp').click()},
 async delsample(){if(!S.items.some(i=>i.sample))return toast('لا توجد بيانات نموذجية');if(!await ask('حذف كل العناصر النموذجية؟ عناصرك الخاصة لن تتأثر.','حذف'))return;for(const i of S.items.filter(i=>i.sample))await del('items',i.id);S.items=S.items.filter(i=>!i.sample);render();toast('تم الحذف')},
 async wipe(){if(!await ask('سيتم حذف كل العناصر وسجل الإنجاز نهائيًا. صدّري نسخة احتياطية أولًا إن لزم.','حذف كل شيء'))return;await clearS('items');await clearS('logs');S.items=[];S.logs={};render();toast('تم حذف كل البيانات')}
};
document.addEventListener('click',e=>{const t=e.target.closest('[data-a]');if(t&&A[t.dataset.a]){try{const r=A[t.dataset.a](t.dataset,t);r&&r.catch&&r.catch(x=>{console.error(x);toast('حدث خطأ، حاولي مجددًا',1)})}catch(x){console.error(x);toast('حدث خطأ، حاولي مجددًا',1)}}});
async function onImport(e){
 const f=e.target.files[0];e.target.value='';if(!f)return;
 let o;try{o=JSON.parse(await f.text())}catch(_){return toast('الملف ليس JSON صالحًا',1)}
 const err=validateBackup(o);if(err)return toast(err,1);
 if(!await ask(`سيتم استبدال بياناتك الحالية بـ ${o.items.length} عنصرًا من النسخة. متابعة؟`,'استبدال'))return;
 await clearS('items');await clearS('logs');for(const i of o.items)await put('items',i);for(const k of Object.keys(o.logs))await put('logs',o.logs[k],k);
 if(o.settings){S.meta.settings={...S.meta.settings,goal:o.settings.goal};await saveMeta('settings')}
 await loadAll();render();toast('تمت الاستعادة ✓');
}

/* ---------- Notifications ---------- */
async function notify(it,body){
 const o={body:body||`${catInfo(it)[0]} • ${it.time}`,tag:it.id,icon:'icons/icon-192.png',badge:'icons/icon-192.png',dir:'rtl',lang:'ar',data:{id:it.id},actions:[{action:'done',title:'تم ✓'},{action:'snooze',title:'غفوة ١٠ د'}]};
 try{const r=await navigator.serviceWorker.ready;await r.showNotification(it.name,o)}catch(_){try{new Notification(it.name,o)}catch(__){}}
}
async function snooze(id){S.meta.snooze[id]=Date.now()+10*60000;await saveMeta('snooze');toast('سيُذكّرك بعد ١٠ دقائق')}
let ticking=false;
async function tick(){
 if(NATIVE)return;
 if(ticking||!('Notification' in window)||Notification.permission!=='granted')return;ticking=true;
 try{
  const now=new Date(),td=ymd(now),n=S.meta.notified;let ch=false;
  for(const k of Object.keys(n))if(!k.startsWith(td)){delete n[k];ch=true}
  for(const it of S.items){const k=fireKey(it,now,S.logs[td],n);if(k){n[k]=1;ch=true;await notify(it)}}
  for(const id of Object.keys(S.meta.snooze)){if(S.meta.snooze[id]<=Date.now()){const it=S.items.find(i=>i.id===id);delete S.meta.snooze[id];await saveMeta('snooze');if(it&&!(S.logs[td]&&S.logs[td].done[id]))await notify(it,'تذكير بعد الغفوة')}}
  if(ch)await saveMeta('notified');
 }finally{ticking=false}
}
async function handleAct(m){
 if(!m||!m.id)return;
 if(m.act==='done'){const td=ymd(new Date()),l=getLog(td);l.done[m.id]=true;await saveLog(td);render();toast('تم تسجيل الإنجاز ✓')}
 if(m.act==='snooze')await snooze(m.id);
}

/* ---------- Sample data & boot ---------- */
function seed(){
 const all=[0,1,2,3,4,5,6],o=i=>i,g=(n,q,u)=>({n,q,u}),t=ymd(new Date()),f=new Date();f.setDate(f.getDate()+56);
 const m=(cat,name,time,ing,steps,notes='')=>({type:'meal',cat,name,time,days:all,every:0,ing,steps,notes,kcal:'',remind:true,sample:true});
 const s=(cat,name,time,pcat,ing,steps,days=all,notes='')=>({type:'skin',cat,name,time,pcat,days,every:0,ing,steps,notes,kcal:'',remind:true,sample:true});
 const h=(cat,name,time,days,steps,ing=[],every=0,start)=>({type:'hair',cat,name,time,days,every,start,ing,steps,notes:'',kcal:'',remind:true,sample:true});
 const L=[
  m('breakfast','فطور البيض والأفوكادو','08:00',[g('بيض','2','حبة'),g('أفوكادو','½','حبة'),g('خيار','1','حبة'),g('طماطم','1','حبة'),g('زيت زيتون','1','ملعقة صغيرة')],'اسلقي البيض ٨ دقائق\nقطّعي الأفوكادو والخيار والطماطم\nقدّميها في طبق مع رشة زيت زيتون','مثال قابل للتعديل'),
  m('drink','ماء بالليمون','10:30',[g('ماء','250','مل'),g('ليمون','2','شريحة')],'اعصري الليمون أو ضعي الشرائح في الماء\nقدّميه باردًا'),
  m('snack1','زبادي بالتوت واللوز','11:30',[g('زبادي','150','جرام'),g('توت','50','جرام'),g('لوز','10','حبات')],'ضعي الزبادي في وعاء\nأضيفي التوت واللوز'),
  m('lunch','سلطة دجاج مشوي','14:00',[g('صدر دجاج','150','جرام'),g('خس','2','كوب'),g('طماطم كرزية','8','حبات'),g('زيت زيتون','1','ملعقة كبيرة')],'تبّلي الدجاج واشويه ٦ دقائق لكل جهة\nقطّعيه وضعيه فوق الخضار'),
  m('dinner','شوربة خضار دافئة','20:00',[g('جزر','1','حبة'),g('كوسا','1','حبة'),g('بصل','½','حبة'),g('ماء أو مرق','2','كوب')],'قطّعي الخضار\nاسلقيها ٢٠ دقيقة\nاهرسي جزءًا منها للقوام'),
  s('am','غسول لطيف','07:30','غسول',[g('غسول لطيف للوجه','','')],'بلّلي الوجه\nدلّكي ٣٠ ثانية\nاشطفي بماء فاتر'),
  s('am','سيروم فيتامين C','07:35','سيروم',[g('فيتامين C','','')],'ضعي ٢-٣ قطرات على بشرة جافة\nانتظري دقيقة',undefined,'جرّبيه على منطقة صغيرة أولًا'),
  s('am','مرطب','07:40','مرطب',[g('مرطب خفيف','','')],'وزّعي طبقة رقيقة على الوجه والرقبة'),
  s('am','واقي الشمس SPF 50','07:45','واقي شمس',[g('واقي شمس','','')],'ضعي كمية كافية كخطوة أخيرة\nأعيدي الوضع كل ساعتين عند التعرض للشمس'),
  s('pm','غسول الوجه','21:30','غسول',[g('غسول لطيف','','')],'أزيلي المكياج أولًا إن وُجد\nاغسلي الوجه جيدًا'),
  s('pm','سيروم هيالورونيك','21:35','سيروم',[g('حمض الهيالورونيك','','')],'ضعيه على بشرة رطبة قليلًا'),
  s('pm','مرطب الليل','21:40','مرطب',[g('كريم مرطب','','')],'دلّكي بلطف حتى يمتص'),
  h('shampoo','غسل الشعر','18:00',[1,4],'بلّلي الشعر جيدًا\nدلّكي فروة الرأس بالشامبو\nاشطفي جيدًا',[g('شامبو لطيف','','')]),
  h('conditioner','البلسم','18:10',[1,4],'وزّعيه على الأطوال والأطراف\nاتركيه ٣ دقائق ثم اشطفي',[g('بلسم','','')]),
  h('mask','ماسك الشعر الأسبوعي','19:00',[0],'ضعي الماسك على الشعر الرطب\nاتركيه ١٥-٢٠ دقيقة\nاشطفي بماء فاتر',[g('ماسك مغذٍّ','','')]),
  h('trim','تذكير قص الأطراف','17:00',[],'احجزي موعد قص الأطراف',[],56,ymd(f))
 ];
 return L.map((x,i)=>({...x,id:uid()+i,order:i+1,img:'',pcat:x.pcat||'',notes:x.notes||''}));
}
async function boot(){
 await openDB();await loadAll();
 if(!S.meta.seeded&&!S.items.length){S.items=seed();for(const i of S.items)await put('items',i)}
 S.meta.seeded=true;await saveMeta('seeded');
 navigator.storage&&navigator.storage.persist&&navigator.storage.persist();
 if('serviceWorker' in navigator){navigator.serviceWorker.register('service-worker.js').catch(()=>{});navigator.serviceWorker.addEventListener('message',e=>handleAct(e.data))}
 render();setTimeout(()=>$('#splash').classList.add('off'),700);
 const q=new URLSearchParams(location.search);if(q.get('act')){await handleAct({act:q.get('act'),id:q.get('id')});history.replaceState(null,'',location.pathname)}
 setInterval(tick,20000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();if(S.tab==='home')render()}});tick();
}
boot().catch(e=>{console.error(e);$('#splash').classList.add('off');$('#app').innerHTML='<div class="card"><h2>تعذّر فتح التخزين</h2><p>المتصفح منع قاعدة البيانات المحلية. جرّبي الخروج من وضع التصفح الخفي ثم أعيدي التحميل.</p></div>'});
