const $=id=>document.getElementById(id), KEY='gymnote';
const T={
ru:{skin:'Стиль',skins:{neon:'Неон',dark:'Тёмный',ocean:'Океан',fire:'Огонь',light:'Светлый'},load:'Загружаю…',loadfail:'Не удалось загрузить записи. Закройте и откройте приложение снова.',date:'Дата',ex:'Упражнение',ph:'Например, жим лёжа',w:'Вес, кг',r:'Повторы',add:'Добавить подход',save:'Сохранить упражнение',hist:'История',kg:'кг',body:'свой вес',del:'Удалить',sure:'Точно удалить?',x:'Убрать подход',empty:'Пока пусто. Запишите первое упражнение выше.',last:'Прошлый раз',broken:'Не удалось открыть память браузера, сохранить нельзя.',fail:'Не получилось. Проверьте интернет и попробуйте ещё раз.',bad:'Укажите дату, упражнение и повторы в каждом подходе (вес — числом).',ok:'Сохранено',loc:'ru-RU',other:'EN'},
en:{skin:'Style',skins:{neon:'Neon',dark:'Dark',ocean:'Ocean',fire:'Fire',light:'Light'},load:'Loading…',loadfail:'Could not load your entries. Close the app and open it again.',date:'Date',ex:'Exercise',ph:'For example, bench press',w:'Weight, kg',r:'Reps',add:'Add set',save:'Save exercise',hist:'History',kg:'kg',body:'bodyweight',del:'Delete',sure:'Delete for sure?',x:'Remove set',empty:'Nothing here yet. Log your first exercise above.',last:'Last time',broken:'Browser storage could not be opened, so saving is off.',fail:'That did not work. Check your connection and try again.',bad:'Enter a date, an exercise and reps for every set (weight as a number).',ok:'Saved',loc:'en-GB',other:'RU'}};
let lang='ru';
try{if(localStorage.getItem(KEY+'-lang')==='en')lang='en'}catch(e){}
const t=k=>T[lang][k];
const tg=window.Telegram&&window.Telegram.WebApp;
if(tg&&tg.initData){tg.ready();tg.expand();document.documentElement.dataset.theme=tg.colorScheme}
let data=[], loading=true, loadError=false;
async function api(method,path,body){
  const res=await fetch('api/'+path,{method,headers:{'Content-Type':'application/json','X-Lang':lang,'X-Telegram-Init-Data':tg?tg.initData:''},body:body&&JSON.stringify(body)});
  if(!res.ok)throw new Error(res.status);
  return res.json();
}
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
const day=d=>new Date(d+'T12:00').toLocaleDateString(t('loc'),{day:'numeric',month:'long',year:'numeric',weekday:'short'});
const fmt=s=>(s.w?s.w+' '+t('kg'):t('body'))+' × '+s.r;
async function load(){
  try{
    const res=await api('GET','entries');
    data=[...res.entries,...data.filter(x=>!res.entries.some(e=>e.id===x.id))];
    meta={...meta,...res.meta};
    if(res.admin)api('GET','stats').then(x=>{stats=x;$('admin').hidden=false;$('atab').hidden=false;showStats();showUsers()},()=>{});
  }catch(e){loadError=true}
  loading=false;render();hint();
}
function addRow(w='',r=''){
  const row=el('div','','row'), n=el('span','','n');
  const a=el('input'), b=el('input'), x=el('button','✕');
  a.inputMode='decimal';a.value=w;a.setAttribute('aria-label',t('w'));
  b.inputMode='numeric';b.value=r;b.setAttribute('aria-label',t('r'));
  x.type='button';x.setAttribute('aria-label',t('x'));
  x.onclick=()=>{if($('rows').children.length>1){row.remove();number()}};
  row.append(n,a,b,x);$('rows').append(row);number();
}
function number(){[...$('rows').children].forEach((r,i)=>r.firstChild.textContent=i+1)}
function hint(){
  const q=$('ex').value.trim().toLowerCase();
  const last=[...data].sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id).find(e=>e.name.toLowerCase()===q);
  $('hint').textContent=last?t('last')+' ('+day(last.date)+'): '+last.sets.map(fmt).join(', '):'';
  if(last&&last.sets.every(x=>x.r>=8&&x.r>=last.sets[0].r)){const w=top1([last]);if(w)$('hint').textContent+='. '+u('more')+' '+(w+2.5)+' '+t('kg')}
}
function render(){
  extra();
  const h=$('hist');h.replaceChildren();
  $('names').replaceChildren(...[...new Set(data.map(e=>e.name))].map(n=>{const o=el('option');o.value=n;return o}));
  if(loading||loadError){h.append(el('p',t(loading?'load':'loadfail')));if(!data.length)return}
  if(!data.length){h.append(el('p',t('empty')));return}
  let prev='';
  [...data].sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id).forEach(e=>{
    if(e.date!==prev){h.append(el('h3',day(e.date)));prev=e.date}
    const card=el('div','','entry'), top=el('header'), del=el('button',t('del'),'del'), sets=el('div','','sets');
    del.onclick=()=>{
      if(del.dataset.sure){del.disabled=true;api('DELETE','entries/'+e.id).then(()=>{data=data.filter(x=>x.id!==e.id);render();hint()},()=>{del.disabled=false;$('msg').textContent=t('fail')});return}
      del.dataset.sure=1;del.textContent=t('sure');
      setTimeout(()=>{delete del.dataset.sure;del.textContent=t('del')},3000);
    };
    top.append(el('b',e.name),btn(u('edit'),'',()=>edit(e)),del);
    e.sets.forEach(s=>sets.append(el('span',fmt(s))));
    card.append(top,sets);h.append(card);
  });
}
$('add').onclick=()=>{const l=$('rows').lastChild.querySelectorAll('input');addRow(l[0].value,l[1].value)};
const BASE={ru:['Жим лёжа','Жим гантелей лёжа','Жим на наклонной скамье','Жим стоя','Жим гантелей сидя','Жим ногами','Французский жим','Приседания со штангой','Становая тяга','Румынская тяга','Тяга верхнего блока','Тяга штанги в наклоне','Тяга гантели в наклоне','Подтягивания','Отжимания','Отжимания на брусьях','Подъём штанги на бицепс','Молотки','Разгибания на трицепс','Разведения гантелей','Махи в стороны','Выпады','Разгибания ног','Сгибания ног','Подъём на носки','Скручивания','Планка'],
en:['Bench press','Dumbbell bench press','Incline bench press','Overhead press','Dumbbell shoulder press','Leg press','Skull crushers','Barbell squat','Deadlift','Romanian deadlift','Lat pulldown','Barbell row','Dumbbell row','Pull-ups','Push-ups','Dips','Barbell curl','Hammer curl','Triceps extension','Dumbbell fly','Lateral raise','Lunges','Leg extension','Leg curl','Calf raise','Crunches','Plank']};
const norm=x=>x.toLowerCase().replaceAll('ё','е').trim();
function suggest(){
  const q=norm($('ex').value);
  const all=[...new Set([...data.map(e=>e.name),...BASE[lang]])];
  const found=q?all.filter(n=>norm(n).includes(q)&&norm(n)!==q).slice(0,6):[];
  $('sug').replaceChildren(...found.map(n=>{
    const b=el('button',n);b.type='button';
    b.onclick=()=>{$('ex').value=n;$('sug').replaceChildren();hint()};
    return b;
  }));
}
$('ex').oninput=()=>{suggest();hint()};
$('f').onsubmit=ev=>{
  ev.preventDefault();
  const name=$('ex').value.trim(), sets=[];
  let bad=!name||!$('date').value;
  [...$('rows').children].forEach(row=>{
    const [a,b]=row.querySelectorAll('input');
    const w=Number(a.value.replace(',','.')||0), r=Number(b.value);
    if(!Number.isInteger(r)||r<1||!(w>=0))bad=true; else sets.push({w,r});
  });
  if(bad){$('msg').textContent=t('bad');return}
  const btn=document.querySelector('.save');
  if(btn.disabled)return;
  const entry={id:editing||Date.now(),date:$('date').value,name,sets};
  btn.disabled=true;
  api('POST','entries',entry).then(()=>{
    const before=top1(data.filter(x=>x.name===name&&x.id!==entry.id));
    data=[...data.filter(x=>x.id!==entry.id),entry];
    $('msg').textContent=t('ok')+(before&&top1([entry])>before?' · '+u('rec'):'');
    reset();render();
  },()=>{$('msg').textContent=t('fail')}).finally(()=>{btn.disabled=false});
};
const SKINS=['dark','neon','ocean','fire','light'];
let skin='dark';
try{const v=localStorage.getItem(KEY+'-skin');if(SKINS.includes(v))skin=v}catch(e){}
function applySkin(){document.documentElement.dataset.skin=skin;$('skin').textContent=t('skin')+': '+t('skins')[skin]}
$('skin').onclick=()=>{skin=SKINS[(SKINS.indexOf(skin)+1)%SKINS.length];try{localStorage.setItem(KEY+'-skin',skin)}catch(e){}applySkin()};
function translate(){
  applySkin();
  document.documentElement.lang=lang;
  document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
  $('ex').placeholder=t('ph');$('lang').textContent=t('other');$('msg').textContent='';
  [...$('rows').children].forEach(row=>{const c=row.children;c[1].setAttribute('aria-label',t('w'));c[2].setAttribute('aria-label',t('r'));c[3].setAttribute('aria-label',t('x'))});
  render();hint();
}
$('lang').onclick=()=>{lang=lang==='ru'?'en':'ru';try{localStorage.setItem(KEY+'-lang',lang)}catch(e){}translate()};
const X={
ru:{adm:'Админ-панель',total:'Всего пользователей',week:'Заходили за 7 дней',finish:'Завершить и сохранить тренировку',finished:'Тренировка сохранена',t0:'Тренировка',t1:'История',t2:'Прогресс',rest:'Отдых, секунд',stop:'Стоп',prog:'Программы',pname:'Название, например «День груди»',psave:'Сохранить тренировку за эту дату как программу',pnone:'Сначала запишите упражнения за выбранную дату и введите название.',chart:'Лучший вес по дням',recs:'Личные рекорды',body:'Вес тела, кг (на выбранную в тренировке дату)',bsave:'Записать вес',edit:'Изменить',cancel:'Отменить изменение',rec:'Новый рекорд!',nodata:'Пока нет данных.',reps:'повт.'},
en:{adm:'Admin panel',total:'Total users',week:'Active in the last 7 days',finish:'Finish and save workout',finished:'Workout saved',t0:'Workout',t1:'History',t2:'Progress',rest:'Rest, seconds',stop:'Stop',prog:'Programs',pname:'Name, e.g. “Chest day”',psave:'Save this date’s workout as a program',pnone:'Log exercises for the chosen date and enter a name first.',chart:'Best weight by day',recs:'Personal records',body:'Body weight, kg (for the date chosen in Workout)',bsave:'Save weight',edit:'Edit',cancel:'Cancel editing',rec:'New record!',nodata:'No data yet.',reps:'reps'}};
const u=k=>X[lang][k];
let stats=null, meta={programs:[],weights:{}}, editing=null, month=new Date(), timer;
const btn=(text,cls,fn)=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b};
const top1=list=>Math.max(0,...list.flatMap(e=>e.sets.map(s=>s.w)));
function fill(name,sets){$('ex').value=name;$('rows').replaceChildren();sets.forEach(s=>addRow(s.w||'',s.r));hint()}
function tab(i){[0,1,2,3,4].forEach(n=>{$('p'+n).hidden=n!==i;$('tabs').children[n].classList.toggle('on',n===i)})}
function edit(e){editing=e.id;$('date').value=e.date;fill(e.name,e.sets);$('cancel').hidden=false;tab(0);scrollTo(0,0)}
function reset(){$('sug').replaceChildren();editing=null;$('cancel').hidden=true;$('ex').value='';$('hint').textContent='';$('rows').replaceChildren();addRow()}
async function saveMeta(next){
  if(loading||loadError){$('msg').textContent=t('fail');return}
  try{await api('PUT','meta',next);meta=next;extra()}catch(e){alert(t('fail'))}
}
function rest(sec){
  clearInterval(timer);const end=Date.now()+sec*1000;
  const tick=()=>{const left=Math.max(0,Math.ceil((end-Date.now())/1000));$('clock').textContent=left;
    if(!left){clearInterval(timer);if(navigator.vibrate)navigator.vibrate([300,150,300]);if(tg&&tg.HapticFeedback)tg.HapticFeedback.notificationOccurred('success')}};
  tick();timer=setInterval(tick,250);
}
function graph(box,pts){
  if(!pts.length){box.replaceChildren(el('p',u('nodata')));return}
  const v=pts.map(p=>p[1]), lo=Math.min(...v), hi=Math.max(...v);
  const xy=v.map((y,i)=>[v.length>1?8+i*284/(v.length-1):150, hi>lo?100-(y-lo)*80/(hi-lo):60]);
  box.innerHTML='<svg viewBox="0 0 300 120" width="100%"><polyline fill="none" stroke="var(--blue)" stroke-width="3" points="'+xy.join(' ')+'"/>'+xy.map(p=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="4" fill="var(--blue)"/>').join('')+'</svg>';
  const last=pts[pts.length-1];
  box.append(el('p',lo+' – '+hi+' · '+day(last[0])+': '+last[1]));
}
function drawChart(){
  const list=data.filter(e=>e.name===$('pick').value), by={};
  const weighted=top1(list)>0;
  list.forEach(e=>e.sets.forEach(s=>{by[e.date]=Math.max(by[e.date]||0,weighted?s.w:s.r)}));
  graph($('chart'),Object.entries(by).sort());
}
function calendar(){
  const y=month.getFullYear(), m=month.getMonth(), box=$('cal'), head=el('div','','mh'), grid=el('div','','grid');
  const go=d=>{month=new Date(y,m+d,1);calendar()};
  head.append(btn('‹','',()=>go(-1)),el('b',month.toLocaleDateString(t('loc'),{month:'long',year:'numeric'})),btn('›','',()=>go(1)));
  for(let i=(new Date(y,m,1).getDay()+6)%7;i>0;i--)grid.append(el('span'));
  for(let d=1;d<=new Date(y,m+1,0).getDate();d++){
    const iso=y+'-'+String(m+1).padStart(2,'0')+'-'+String(d).padStart(2,'0');
    grid.append(el('span',String(d),data.some(e=>e.date===iso)?'done':''));
  }
  box.replaceChildren(head,grid);
}
function showStats(){$('stats').textContent=stats?u('total')+': '+stats.total+' · '+u('week')+': '+stats.week:''}
function showUsers(){
  $('ulist').replaceChildren(...(stats?.users||[]).filter(x=>((x.name||'')+' @'+(x.username||'')+' '+x.id).toLowerCase().includes($('find').value.trim().toLowerCase())).map(x=>{
    const a=el('a',(x.name||'ID '+x.id)+(x.username?' @'+x.username:' (ID '+x.id+')')+' · '+new Date(x.seen).toLocaleDateString(t('loc')));
    a.href=x.username?'https://t.me/'+x.username:'tg://user?id='+x.id;
    if(x.username)a.onclick=ev=>{if(tg&&tg.openTelegramLink){ev.preventDefault();tg.openTelegramLink(a.href)}};
    return a;
  }));
}
function extra(){
  $('find').placeholder=u('find');$('bsend').textContent=u('csend');delete $('bsend').dataset.sure;
  drawDays();plates();
  showUsers();
  showStats();
  document.querySelectorAll('[data-x]').forEach(e=>e.textContent=u(e.dataset.x));
  $('pname').placeholder=u('pname');
  const names=[...new Set(data.map(e=>e.name))], chosen=$('pick').value;
  $('pick').replaceChildren(...names.map(n=>el('option',n)));
  if(names.includes(chosen))$('pick').value=chosen;
  drawChart();calendar();
  $('recs').replaceChildren(...names.map(n=>{
    const list=data.filter(e=>e.name===n), w=top1(list);
    const r=Math.max(...list.flatMap(e=>e.sets.filter(s=>s.w===w).map(s=>s.r)));
    return el('p',n+': '+(w?w+' '+t('kg')+' × ':'')+r+(w?'':' '+u('reps')),'entry');
  }));
  graph($('bchart'),Object.entries(meta.weights).sort());
  $('progs').replaceChildren(...meta.programs.map((p,i)=>{
    const d=el('details','','entry');d.append(el('summary',p.name));
    p.items.forEach(it=>d.append(btn(it.name,'add',()=>{reset();fill(it.name,it.sets);scrollTo(0,0)})));
    d.append(btn(t('del'),'del',()=>saveMeta({...meta,programs:meta.programs.filter((_,n)=>n!==i)})));
    return d;
  }));
}
[...$('tabs').children].forEach((b,i)=>b.onclick=()=>tab(i));
document.querySelectorAll('[data-sec]').forEach(b=>b.onclick=()=>rest(+b.dataset.sec));
$('stop').onclick=()=>{clearInterval(timer);$('clock').textContent=''};
$('cancel').onclick=reset;
$('finish').onclick=()=>api('POST','finish').then(()=>{$('msg').textContent=u('finished')},()=>{$('msg').textContent=t('fail')});
$('pick').onchange=drawChart;
$('psave').onclick=()=>{
  const name=$('pname').value.trim(), items=data.filter(e=>e.date===$('date').value).map(e=>({name:e.name,sets:e.sets}));
  if(!name||!items.length){$('msg').textContent=u('pnone');return}
  saveMeta({...meta,programs:[...meta.programs,{name,items}]});$('pname').value='';
};
$('bsave').onclick=()=>{
  const w=Number($('bw').value.replace(',','.'));
  if(w>0&&w<500){saveMeta({...meta,weights:{...meta.weights,[$('date').value]:w}});$('bw').value=''}
};
tab(0);
Object.assign(X.ru,{t4:'Админ',cast:'Рассылка всем пользователям',csend:'Отправить всем',csure:'Точно отправить всем?',cok:'Рассылка запущена. Бот пришлёт итог.',fb:'Обратная связь',send:'Отправить',fok:'Сообщение отправлено',find:'Поиск по имени или username',t3:'Ещё',settings:'Настройки',data:'Мои данные',repeat:'Повторить прошлую тренировку',noprev:'Прошлых тренировок пока нет.',more:'Все подходы получились, попробуйте',calc:'Калькулятор блинов',target:'Вес на штанге, кг',bar:'Вес грифа, кг',side:'На каждую сторону',nobar:'без блинов',left:'не набрать ещё',remind:'Напоминания о тренировке',rsave:'Сохранить напоминания',roff:'Напоминания выключены',ron:'Напоминания сохранены',csv:'Прислать историю для Excel в бота',sent:'Файл отправлен в чат с ботом',wd:['Пн','Вт','Ср','Чт','Пт','Сб','Вс']});
Object.assign(X.en,{t4:'Admin',cast:'Message all users',csend:'Send to everyone',csure:'Really send to everyone?',cok:'Sending started. The bot will report the result.',fb:'Feedback',send:'Send',fok:'Message sent',find:'Search by name or username',t3:'More',settings:'Settings',data:'My data',repeat:'Repeat last workout',noprev:'No previous workouts yet.',more:'All sets done, try',calc:'Plate calculator',target:'Total bar weight, kg',bar:'Bar weight, kg',side:'On each side',nobar:'no plates',left:'cannot load',remind:'Workout reminders',rsave:'Save reminders',roff:'Reminders are off',ron:'Reminders saved',csv:'Send my history for Excel to the bot',sent:'The file was sent to the bot chat',wd:['Mon','Tue','Wed','Thu','Fri','Sat','Sun']});
let days=new Set(), filled=false;
function drawDays(){
  $('days').replaceChildren(...u('wd').map((n,i)=>btn(n,days.has(i+1)?'on':'',()=>{days.has(i+1)?days.delete(i+1):days.add(i+1);drawDays()})));
  if(!filled&&!loading&&meta.schedule){filled=true;days=new Set(meta.schedule.days);$('rtime').value=meta.schedule.time;drawDays()}
}
function plates(){
  let rest=(Number($('target').value.replace(',','.'))-Number($('bar').value.replace(',','.')))/2;
  if(!$('target').value||!(rest>=0)||rest>500){$('plates').textContent='';return}
  const out=[];
  [25,20,15,10,5,2.5,1.25].forEach(p=>{while(rest>=p-1e-9){out.push(p);rest-=p}});
  $('plates').textContent=u('side')+': '+(out.join(' + ')||u('nobar'))+(rest>0.001?' ('+u('left')+' '+ +rest.toFixed(2)+' '+t('kg')+')':'');
}
$('target').oninput=$('bar').oninput=plates;
$('repeat').onclick=()=>{
  const prev=data.map(e=>e.date).filter(d=>d<$('date').value).sort().pop();
  if(!prev){$('msg').textContent=u('noprev');return}
  $('queue').replaceChildren(...data.filter(e=>e.date===prev).sort((a,b)=>a.id-b.id).map((e,i)=>{
    const b=btn(e.name,'add',()=>{reset();fill(e.name,e.sets);b.remove()});
    return b;
  }));
  $('queue').firstChild.click();
};
$('rsave').onclick=async()=>{
  const schedule={days:[...days],time:$('rtime').value||'18:00',tz:Intl.DateTimeFormat().resolvedOptions().timeZone,lang};
  await saveMeta({...meta,schedule});
  if(meta.schedule===schedule){if(tg&&tg.requestWriteAccess)tg.requestWriteAccess();$('rmsg').textContent=u(days.size?'ron':'roff')}
};
$('find').oninput=showUsers;
$('fsend').onclick=async()=>{
  const text=$('ftext').value.trim();if(!text)return;
  $('fsend').disabled=true;
  try{await api('POST','feedback',{text});$('ftext').value='';$('fmsg').textContent=u('fok')}catch(e){$('fmsg').textContent=t('fail')}
  $('fsend').disabled=false;
};
$('bsend').onclick=async()=>{
  const b=$('bsend'), text=$('btext').value.trim();if(!text)return;
  if(!b.dataset.sure){b.dataset.sure=1;b.textContent=u('csure');return}
  delete b.dataset.sure;b.textContent=u('csend');
  try{await api('POST','broadcast',{text});$('btext').value='';$('bmsg').textContent=u('cok')}catch(e){$('bmsg').textContent=t('fail')}
};
$('csv').onclick=()=>api('POST','export').then(()=>{$('cmsg').textContent=u('sent')},()=>{$('cmsg').textContent=t('fail')});
const now=new Date();
$('date').value=new Date(now-now.getTimezoneOffset()*6e4).toISOString().slice(0,10);
addRow();translate();load();
