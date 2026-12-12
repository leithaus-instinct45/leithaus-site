/* Tafsela order builder — private working copy.
   Same 11 steps and same content as the original preview (data.js is copied verbatim).
   No prices. WhatsApp message is the only output. */
(function(){
'use strict';
var WA_NUMBER = '201129234241';
var DRAFT_KEY = 'tafsela-order-claude-draft-v1';
var LAST = STAGES.length - 1;                      // index of the confirm step

function fresh(){
  return {
    aud:null, count:null, countNum:null,
    uni:null, uniOther:'', college:'', year:null,
    product:null, fabric:null, exec:null,
    dcontent:null, dplace:null, dnaming:null, notes:'',
    colorMode:'one', color:null, cBody:null, cSleeve:null, colorNote:'', colorHelp:false, colorImg:null,
    designImg:null, sizes:{}, sizesLater:false, adds:{}, noAdds:false, tier:null,
    date:'', gov:'', contact:'', phone:''
  };
}
var state = fresh();
var openStep = 0;
var lastMsg = {cls:'msg', text:'', html:false};

var stepsEl  = document.getElementById('steps');
var rowsEl   = document.getElementById('sumRows');
var progBar  = document.getElementById('progBar');
var progTxt  = document.getElementById('progTxt');
var sumState = document.getElementById('sumState');
var mbarState= document.getElementById('mbarState');
var mbarBtn  = document.getElementById('mbarBtn');
var msgEl    = document.getElementById('msg');
var peekBody = document.getElementById('peekBody');
var totCount = document.getElementById('totCount');
var persoEl  = document.getElementById('perso');
var persoV   = document.getElementById('persoV');
var resetBtn = document.getElementById('resetBtn');
var uniSearchEl = null, uniListEl = null;

/* ---------- storage (every access guarded: it can be blocked or empty) ---------- */
function save(){
  try{
    var c = {};
    for (var k in state){ if (k !== 'designImg' && k !== 'colorImg') c[k] = state[k]; }
    localStorage.setItem(DRAFT_KEY, JSON.stringify(c));
  }catch(e){}
}
function load(){
  try{
    var raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return false;
    var c = JSON.parse(raw), f = fresh();
    for (var k in f){ if (k !== 'designImg' && k !== 'colorImg' && Object.prototype.hasOwnProperty.call(c, k)) f[k] = c[k]; }
    if (!f.sizes || typeof f.sizes !== 'object') f.sizes = {};
    if (!f.adds  || typeof f.adds  !== 'object') f.adds  = {};
    state = f;
    return true;
  }catch(e){ return false; }
}
function clearDraft(){ try{ localStorage.removeItem(DRAFT_KEY); }catch(e){} }

/* ---------- helpers ---------- */
function ar(n){ return String(n).replace(/[0-9]/g, function(d){ return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]; }); }
function digits(s){
  return String(s||'').replace(/[٠-٩]/g, function(c){ return String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)); }).replace(/[^0-9]/g,'');
}
function iso(s){ return '⁦' + s + '⁩'; }
function arDate(v){
  if (!v) return '';
  var p = String(v).split('-');
  if (p.length !== 3) return String(v);
  var d = parseInt(p[2],10), m = parseInt(p[1],10) - 1;
  if (isNaN(d) || m < 0 || m > 11) return String(v);
  return ar(d) + ' ' + MONTHS[m] + ' ' + ar(p[0]);
}
function todayISO(){
  var t = new Date(), m = t.getMonth()+1, d = t.getDate();
  return t.getFullYear() + '-' + (m<10?'0':'') + m + '-' + (d<10?'0':'') + d;
}
function idxOf(id){ for (var i=0;i<STAGES.length;i++){ if (STAGES[i].id===id) return i; } return 0; }
function productObj(){ for (var i=0;i<PRODUCTS.length;i++){ if (PRODUCTS[i].name === state.product) return PRODUCTS[i]; } return null; }
function uniValue(){
  if (state.uni === 'أخرى'){ var o=(state.uniOther||'').trim(); return o || 'أخرى'; }
  return state.uni || '';
}
function addsList(){ return ADDS.filter(function(a){ return state.adds[a.id]; }); }
function addsCount(){ return addsList().length; }
function sizeTotal(){ var t=0; for (var k in state.sizes){ t += (parseInt(state.sizes[k],10)||0); } return t; }
function sizeText(){
  if (state.sizesLater) return 'هيتحددوا بعدين على واتساب';
  return SIZES.filter(function(s){ return (parseInt(state.sizes[s],10)||0) > 0; })
    .map(function(s){ return iso(s + ' ' + ar(state.sizes[s])); }).join(' · ');
}
function sameSet(a, b){
  if (a.length !== b.length) return false;
  for (var i=0;i<a.length;i++){ if (b.indexOf(a[i]) < 0) return false; }
  return true;
}
function tierName(){
  if (!state.tier) return '';
  var t = null;
  for (var i=0;i<TIERS.length;i++){ if (TIERS[i].id===state.tier) t = TIERS[i]; }
  if (!t) return '';
  var cur = addsList().map(function(a){ return a.id; });
  return sameSet(cur, t.adds) ? t.name : 'مخصص';
}
function countLabel(){
  if (state.countNum) return ar(state.countNum) + ' قطعة';
  return state.count || '';
}
function colorLabel(){
  var parts = [];
  if (state.colorHelp) parts.push('محتاج ترشيح من تفصيلة');
  if (state.colorMode === 'mix'){
    if (state.cBody) parts.push('الجسم ' + state.cBody);
    if (state.cSleeve) parts.push('الأكمام ' + state.cSleeve);
  } else if (state.color){
    parts.push(state.color);
  }
  if (state.colorNote) parts.push('لون مطلوب: ' + state.colorNote);
  return parts.join(' · ');
}
function colorReady(){
  if (state.colorHelp || state.colorNote) return true;
  if (state.colorMode === 'mix') return !!(state.cBody && state.cSleeve);
  return !!state.color;
}

/* ---------- completion ---------- */
function done(id){
  if (id==='who')      return !!(state.aud && state.count);
  if (id==='school')   return !!(uniValue() && state.year);
  if (id==='product')  return !!state.product;
  if (id==='fabric')   return !!state.fabric;
  if (id==='exec')     return !!state.exec;
  if (id==='design')   return !!(state.dcontent && state.dplace && state.dnaming);
  if (id==='size')     return !!(colorReady() && (state.sizesLater || sizeTotal() > 0));
  if (id==='add')      return addsCount() > 0 || state.noAdds;
  if (id==='tier')     return !!state.tier;
  if (id==='delivery') return !!(state.date && state.gov);
  if (id==='confirm')  return !!((state.contact || '').trim() && digits(state.phone).length >= 9);
  return false;
}
function filledCount(){ return STAGES.filter(function(s){ return done(s.id); }).length; }
function firstIncomplete(){
  for (var i=0;i<STAGES.length;i++){ if (!done(STAGES[i].id)) return i; }
  return LAST;
}

/* ---------- small builders ---------- */
function chips(field, opts, cur){
  return '<div class="chips">' + opts.map(function(o){
    return '<button class="chip'+(cur===o?' on':'')+'" type="button" data-pick="'+field+'" data-v="'+esc(o)+'" aria-pressed="'+(cur===o)+'">'+esc(o)+'</button>';
  }).join('') + '</div>';
}
function optList(field, opts, cur){
  return '<div class="fab">' + opts.map(function(o){
    var on = (cur === o.n);
    return '<button class="fopt'+(on?' on':'')+(o.d?'':' bare')+'" type="button" data-pick="'+field+'" data-v="'+esc(o.n)+'" aria-pressed="'+on+'">'
      + '<span class="fn">'+esc(o.n)+'</span>'+(o.d ? '<span class="fd">'+esc(o.d)+'</span>' : '')+'</button>';
  }).join('') + '</div>';
}
function palette(field, cur){
  return '<div class="pal">' + PALETTE.map(function(c){
    var on = (cur === c.n);
    return '<button type="button" class="sw'+(on?' on':'')+'" data-pick="'+field+'" data-v="'+esc(c.n)+'" aria-pressed="'+on+'">'
      + '<span class="c" style="background:'+c.h+'"></span><span class="n">'+esc(c.n)+'</span></button>';
  }).join('') + '</div>';
}
function uploadHTML(kind, label, hint){
  var cur = state[kind];
  return '<div class="upl">'
    + '<label class="upl-btn"><input type="file" accept="image/*" data-upload="'+kind+'"><span>'+esc(label)+'</span></label>'
    + (cur ? '<div class="upl-prev"><img src="'+cur.url+'" alt=""><div><p class="mini">'+esc(cur.name)+'</p>'
            + '<button type="button" class="upl-x" data-clear="'+kind+'">شيل الصورة</button></div></div>' : '')
    + (hint ? '<p class="mini">'+esc(hint)+'</p>' : '')
    + '</div>';
}

/* ---------- step bodies ---------- */
function whoBody(){
  var h = '<div class="grp"><span class="grp-l">الطلب لمين</span>' + chips('aud', AUD, state.aud) + '</div>';
  if (state.aud === 'دفعة'){
    h += '<div class="grp"><span class="grp-l">عدد القطع التقريبي</span>' + chips('count', BATCH_CHIPS, state.count) + '</div>';
  } else if (state.aud === 'شلة' || state.aud === 'مؤسسة'){
    h += '<div class="grp field"><label for="countInput">عدد القطع</label>'
      + '<input id="countInput" type="text" inputmode="numeric" placeholder="'+(state.aud==='شلة'?'من ١٠ قطع وأكثر':'عدد القطع')+'" value="'+esc(state.countNum? ar(state.countNum):'')+'">'
      + '<p class="mini" id="countNote">'+countNoteText()+'</p></div>';
  }
  return h;
}
function countNoteText(){
  if (state.aud === 'شلة'){
    if (state.countNum && state.countNum < 10) return 'أقل طلب للشلة ١٠ قطع، اكتب رقم ١٠ أو أكتر.';
    return 'أقل طلب للشلة ١٠ قطع.';
  }
  return '';
}
function schoolBody(){
  var otherOpen = (state.uni === 'أخرى');
  var h = '<div class="who-fields">'
    + '<div class="field"><label for="uniSearch">الجامعة <span class="opt">لو مش موجودة اختار «أخرى»</span></label>'
    +   '<div class="pick"><input id="uniSearch" type="text" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="uniList" aria-autocomplete="list" placeholder="اكتب اسم الجامعة" value="'+esc(state.uni || '')+'">'
    +   '<div class="pick-list" id="uniList" role="listbox" hidden></div></div>'
    +   '<input id="uniOther" class="uni-other" type="text" aria-label="اسم الجامعة بالكامل" placeholder="اكتب اسم الجامعة بالكامل" value="'+esc(state.uniOther || '')+'"'+(otherOpen?'':' hidden')+'></div>'
    + '<div class="field"><label for="collegeInput">الكلية <span class="opt">اختياري</span></label>'
    +   '<input id="collegeInput" type="text" placeholder="مثال: كلية الألسن" value="'+esc(state.college)+'"></div>'
    + '</div>'
    + '<div class="grp"><span class="grp-l">سنة التخرج</span>' + chips('year', YEARS, state.year) + '</div>';
  return h;
}
function prevSubText(){
  return [uniValue() || 'الجامعة', (state.college||'').trim() || 'الكلية', state.year ? ('دفعة ' + state.year) : 'السنة'].join(' · ');
}
function productBody(){
  var h = '<div class="prod-row">' + PRODUCTS.map(function(p){
    var on = (state.product === p.name);
    var media = p.img
      ? '<img src="'+p.img.split('?')[0]+'" alt="'+esc(p.alt)+'" width="900" height="1350" loading="lazy" decoding="async">'
      : '<span class="q" aria-hidden="true">؟</span>';
    return '<button class="ph'+(on?' on':'')+'" type="button" data-pick="product" data-v="'+esc(p.name)+'" aria-pressed="'+on+'">'
      + '<span class="frame'+(p.img?'':' empty')+'">'+media
      + '<span class="check">✓</span></span>'
      + '<span class="cap">'+esc(p.name)+'</span>'
      + '<span class="pdesc">'+esc(p.desc)+'</span></button>';
  }).join('') + '</div>';
  h += '<p class="mini">كل القطع دي من شغل تفصيلة الفعلي. اختار اللي قريبة من اللي دفعتك محتاجاها، ولو مش موجودة اختار «حاجة تانية».</p>';
  return h;
}
function fabricBody(){
  var cur = productObj();
  if (!cur) return '<p class="mini" style="margin-top:0">اختار القطعة الأول من خطوة المنتج عشان تشوف الخامات اللي تنفع ليها.</p>';
  return '<p class="mini" style="margin:0 0 12px">الخامات دي للـ' + esc(cur.name) + '.</p>' + optList('fabric', cur.fab, state.fabric);
}
function designBody(){
  var h = prevHTML();
  h += '<div class="grp"><span class="grp-l">إيه اللي بيتكتب</span>' + chips('dcontent', DES_CONTENT, state.dcontent) + '</div>';
  h += '<div class="grp"><span class="grp-l">مكانه فين</span>' + chips('dplace', DES_PLACE, state.dplace) + '</div>';
  h += '<div class="grp"><span class="grp-l">الأسماء</span>' + chips('dnaming', DES_NAMING, state.dnaming)
    + '<p class="mini" id="namingNote">'+namingNoteText()+'</p></div>';
  h += '<div class="grp"><span class="grp-l">صورة الديزاين</span>'
    + uploadHTML('designImg', 'اختار صورة الديزاين', 'الصورة بتفضل على جهازك. بعد ما واتساب يفتح، ارفقها بإيدك في نفس المحادثة (زرار المشبك).')
    + '</div>';
  h += '<div class="grp field"><label for="notesInput">ملاحظات على الديزاين <span class="opt">اختياري</span></label>'
    + '<textarea id="notesInput" placeholder="مثال: الشعار على الصدر الشمال، والاسم بخط عريض…">'+esc(state.notes)+'</textarea></div>';
  return h;
}
function namingNoteText(){
  if (state.dnaming === 'كل طالب اسمه') return 'هتبعتلنا قايمة الأسماء على واتساب بعد الطلب (رسالة أو ملف).';
  return '';
}
function prevHTML(){
  return '<div class="prev"><span class="pt">الطبعة على القطعة</span>'
    + '<span class="pn">' + esc('اسم الطالب') + '</span>'
    + '<span class="ps" id="prevSub">' + esc(prevSubText()) + '</span></div>';
}
function sizeSumInfo(){
  var t = sizeTotal();
  if (state.sizesLater) return {cls:'ok', text:'تمام، هنحدد المقاسات معاك على واتساب.'};
  if (!t) return {cls:'', text:'اكتب عدد القطع في كل مقاس، أو اختار «هحدد المقاسات بعدين».'};
  if (state.countNum){
    var d = state.countNum - t;
    if (d === 0) return {cls:'ok', text:'تمام: ' + ar(t) + ' قطعة، مطابقة للعدد.'};
    if (d > 0)  return {cls:'warn', text:'فاضل ' + ar(d) + ' من ' + ar(state.countNum) + '. تقدر تكمّل، وإحنا نظبطها معاك.'};
    return {cls:'warn', text:'زيادة ' + ar(-d) + ' عن ' + ar(state.countNum) + '. تقدر تكمّل، وإحنا نظبطها معاك.'};
  }
  return {cls:'ok', text:'الإجمالي ' + ar(t) + ' قطعة.'};
}
function sizeBody(){
  var h = '<div class="part">اللون</div>';
  h += '<div class="chips">'
    + [['one','لون واحد للقطعة'],['mix','ألوان مختلطة (جسم وأكمام)']].map(function(m){
        var on = (state.colorMode === m[0]);
        return '<button class="chip'+(on?' on':'')+'" type="button" data-cmode="'+m[0]+'" aria-pressed="'+on+'">'+m[1]+'</button>';
      }).join('') + '</div>';
  if (state.colorMode === 'mix'){
    h += '<div class="grp"><span class="grp-l">لون الجسم</span>' + palette('cBody', state.cBody) + '</div>';
    h += '<div class="grp"><span class="grp-l">لون الأكمام</span>' + palette('cSleeve', state.cSleeve) + '</div>';
  } else {
    h += '<div class="grp"><span class="grp-l">اختار اللون من الباليتة</span>' + palette('color', state.color) + '</div>';
  }
  h += '<div class="grp"><span class="grp-l">مش عارف تختار؟</span><div class="chips">'
    + '<button class="chip'+(state.colorHelp?' on':'')+'" type="button" data-colorhelp="1" aria-pressed="'+state.colorHelp+'">محتاج ترشيح من تفصيلة</button></div>'
    + (state.colorHelp ? '<p class="mini ok">تمام، هنرشح لك ألوان مع العرض.</p>' : '') + '</div>';
  h += '<div class="grp field"><label for="colorNote">لون مش في القايمة</label>'
    + '<input id="colorNote" type="text" placeholder="اكتب اللون اللي في دماغك، مثال: تركواز غامق" value="'+esc(state.colorNote||'')+'">'
    + uploadHTML('colorImg', 'اختار صورة اللون المرجعية', 'ارفقها بإيدك في محادثة واتساب بعد ما تفتح.')
    + '</div>';

  h += '<div class="part second">المقاسات</div>';
  h += '<div class="chips"><button class="chip'+(state.sizesLater?' on':'')+'" type="button" data-sizeslater="1" aria-pressed="'+state.sizesLater+'">هحدد المقاسات بعدين</button></div>';
  if (!state.sizesLater){
    h += '<div class="grp"><div class="sizegrid">'
      + SIZES.map(function(s){
          var v = state.sizes[s] ? ar(state.sizes[s]) : '';
          return '<label class="sz"><span>'+s+'</span><input type="text" inputmode="numeric" data-size="'+s+'" aria-label="عدد قطع مقاس '+s+'" value="'+esc(v)+'" placeholder="٠"></label>';
        }).join('') + '</div></div>';
  }
  var si = sizeSumInfo();
  h += '<p class="mini '+si.cls+'" id="szSum">'+esc(si.text)+'</p>';
  h += '<details class="guide"><summary>دليل المقاسات: الوزن والطول والعرض</summary>'
    + '<p class="mini" style="margin-top:0">المقاسات دي بتنطبق على الهودي والجاكيت والتيشرت.</p>'
    + '<table class="gt"><thead><tr><th>المقاس</th><th>الوزن (كجم)</th><th>الطول (سم)</th><th>العرض (سم)</th></tr></thead><tbody>'
    + SIZE_GUIDE.map(function(r){ return '<tr><td>'+r.s+'</td><td dir="ltr">'+r.w+'</td><td>'+r.l+'</td><td>'+r.d+'</td></tr>'; }).join('')
    + '</tbody></table></details>';
  return h;
}
function addBody(){
  return '<span class="refbadge">تصور مبدئي</span>'
    + '<div class="adds">' + ADDS.map(function(a){
        var on = !!state.adds[a.id];
        return '<button class="add'+(on?' on':'')+'" type="button" data-add="'+a.id+'" aria-pressed="'+on+'">'
          + '<img src="'+a.img.split('?')[0]+'" alt="'+esc(a.name)+'" width="700" height="525" loading="lazy" decoding="async">'
          + '<span class="tx"><span class="an">'+esc(a.name)+'</span><span class="ad">'+esc(a.note)+'</span></span>'
          + '<span class="bx" aria-hidden="true">✓</span></button>';
      }).join('') + '</div>'
    + '<div class="chips noadd"><button class="chip'+(state.noAdds?' on':'')+'" type="button" data-noadds="1" aria-pressed="'+state.noAdds+'">من غير إضافات</button></div>'
    + '<p class="mini">الصور دي تصور مبدئي من مرجع العميل للشكل اللي مستهدفينه، مش المنتج النهائي.</p>';
}
function tierBody(){
  return '<div class="tiers">' + TIERS.map(function(t){
      var on = (state.tier === t.id);
      return '<button class="tier'+(on?' on':'')+'" type="button" data-tier="'+t.id+'" aria-pressed="'+on+'">'
        + '<span class="tn">'+esc(t.name)+'</span><span class="td">'+esc(t.desc)+'</span>'
        + '<span class="td">'+(t.adds.length ? (ar(t.adds.length)+' إضافات') : 'من غير إضافات')+'</span></button>';
    }).join('') + '</div>'
    + '<p class="mini">الباكدج بتضيف إضافاتها من غير ما تشيل اللي انت مختاره، وبعدها تزوّد أو تشيل براحتك من خطوة الإضافات.</p>';
}
function deliveryBody(){
  return '<div class="who-fields">'
    + '<div class="field"><label for="dateInput">التاريخ المطلوب للتسليم</label>'
    +   '<input id="dateInput" type="date" min="'+todayISO()+'" value="'+esc(state.date)+'"></div>'
    + '<div class="field"><label for="govSelect">المحافظة</label>'
    +   '<select id="govSelect"><option value="">اختار المحافظة</option>'
    +   GOVS.map(function(g){ return '<option value="'+esc(g)+'"'+(state.gov===g?' selected':'')+'>'+esc(g)+'</option>'; }).join('')
    +   '</select></div></div>'
    + '<p class="mini">اكتب التاريخ اللي محتاجه، وهنأكد معاك الجدول الزمني على واتساب.</p>'
    + '<p class="mini">بنعرض عليك عينة قبل التنفيذ الكامل، تتصور وتتبعت لك على واتساب قبل ما نبدأ الدفعة.</p>';
}
function recapHTML(){
  var rows = [
    ['الطلب لمين', state.aud ? (state.aud + (countLabel()? ' · ' + countLabel() : '')) : '—'],
    ['الجامعة', uniValue() || '—'],
    ['الكلية', (state.college||'').trim() || '—'],
    ['سنة التخرج', state.year || '—'],
    ['المنتج', state.product || '—'],
    ['الخامة', state.fabric || '—'],
    ['التنفيذ', state.exec || '—'],
    ['الديزاين', [state.dcontent, state.dplace, state.dnaming].filter(Boolean).join(' · ') || '—'],
    ['اللون', colorLabel() || '—'],
    ['المقاسات', sizeText() || '—'],
    ['الإضافات', addsCount() ? addsList().map(function(a){ return a.name; }).join('، ') : (state.noAdds ? 'من غير إضافات' : '—')],
    ['الباكدج', tierName() || '—'],
    ['التسليم', [arDate(state.date), state.gov].filter(Boolean).join(' · ') || '—']
  ];
  return rows.map(function(r){
    return '<div class="rl"><span class="rk">'+esc(r[0])+'</span><span class="rv">'+esc(r[1])+'</span></div>';
  }).join('');
}
function missingHTML(){
  var miss = [];
  for (var i=0;i<LAST;i++){ if (!done(STAGES[i].id)) miss.push(i); }
  if (!miss.length) return '';
  return '<div class="missing"><b>لسه ناقص '+ar(miss.length)+' خطوات</b>'
    + '<p>مش لازم تكملهم دلوقتي، تقدر تبعت الطلب وتكملهم معانا على واتساب. بس لو عندك الإجابة، كمّلها هنا.</p>'
    + '<div class="chips">' + miss.map(function(i){
        return '<button type="button" class="chip" data-jump="'+i+'">'+esc(STAGES[i].q.replace('؟',''))+'</button>';
      }).join('') + '</div></div>';
}
function confirmBody(){
  return '<div class="recap">' + recapHTML() + '</div>' + missingHTML()
    + '<div class="contact"><div class="who-fields">'
    + '<div class="field"><label for="fName">الاسم</label><input id="fName" type="text" autocomplete="name" placeholder="اسمكم" value="'+esc(state.contact)+'"></div>'
    + '<div class="field"><label for="fPhone">رقم الواتساب</label><input id="fPhone" type="tel" inputmode="tel" autocomplete="tel" dir="ltr" placeholder="01xxxxxxxxx" value="'+esc(state.phone)+'"></div>'
    + '</div>'
    + '<button class="btn send" type="button" data-send="1">ابعت الطلب على واتساب</button>'
    + '<p class="msg'+(lastMsg.cls==='msg err'?' err':'')+'" id="msg2" role="status" aria-live="polite">'+msgContent()+'</p>'
    + '<p class="mech">الزرار بيفتح واتساب والرسالة جاهزة فيها كل اختياراتك — إنت بس تدوس إرسال.</p></div>';
}
function msgContent(){ return lastMsg.html ? lastMsg.text : esc(lastMsg.text); }

function stageBody(id){
  var s = STAGES[idxOf(id)];
  var h = '<p class="hint">' + esc(s.hint) + '</p>';
  if (id==='who')      return h + whoBody();
  if (id==='school')   return h + schoolBody();
  if (id==='product')  return h + productBody();
  if (id==='fabric')   return h + fabricBody();
  if (id==='exec')     return h + optList('exec', EXEC, state.exec);
  if (id==='design')   return h + designBody();
  if (id==='size')     return h + sizeBody();
  if (id==='add')      return h + addBody();
  if (id==='tier')     return h + tierBody();
  if (id==='delivery') return h + deliveryBody();
  if (id==='confirm')  return h + confirmBody();
  return h;
}
function navHTML(i){
  var ok = done(STAGES[i].id);
  var prev = i > 0 ? '<button type="button" class="nav-b back" data-nav="'+(i-1)+'">رجوع</button>' : '<span></span>';
  var next = i < LAST ? '<button type="button" class="nav-b next'+(ok?' ready':'')+'" data-nav="'+(i+1)+'">'+(ok?'كمّل':'تخطي دلوقتي')+'</button>' : '';
  return '<div class="nav">'+prev+next+'</div>';
}
function summaryLine(id){
  if (id==='who')      return state.aud ? (state.aud + (countLabel()? ' · ' + countLabel() : '')) : '';
  if (id==='school')   return [uniValue(), state.year ? ('دفعة '+state.year) : ''].filter(Boolean).join(' · ');
  if (id==='product')  return state.product || '';
  if (id==='fabric')   return state.fabric || '';
  if (id==='exec')     return state.exec || '';
  if (id==='design')   return [state.dcontent, state.dplace].filter(Boolean).join(' · ');
  if (id==='size')     return [colorLabel(), state.sizesLater ? 'مقاسات بعدين' : (sizeTotal() ? (ar(sizeTotal())+' قطعة') : '')].filter(Boolean).join(' · ');
  if (id==='add')      return addsCount() ? (ar(addsCount()) + ' إضافات') : (state.noAdds ? 'من غير إضافات' : '');
  if (id==='tier')     return tierName();
  if (id==='delivery') return [arDate(state.date), state.gov].filter(Boolean).join(' · ');
  return '';
}

/* ---------- render ---------- */
function headHTML(i){
  var s = STAGES[i], ok = done(s.id), open = (i === openStep), line = summaryLine(s.id);
  return '<button class="step-head" type="button" data-toggle="'+i+'" id="h-'+i+'" aria-expanded="'+open+'" aria-controls="b-'+i+'">'
    + '<span class="num">'+(ok ? '✓' : ar(i+1))+'</span>'
    + '<span class="qh"><span class="q">'+esc(s.q)+'</span>'+(line?'<span class="picked">'+esc(line)+'</span>':'')+'</span>'
    + '<span class="chev" aria-hidden="true"></span></button>';
}
function renderSteps(){
  stepsEl.innerHTML = STAGES.map(function(s, i){
    var ok = done(s.id), open = (i === openStep);
    return '<div class="step'+(open?' open':'')+(ok?' done':'')+'" data-i="'+i+'">'
      + headHTML(i)
      + (open ? '<div class="step-body" id="b-'+i+'" role="region" aria-labelledby="h-'+i+'">'+stageBody(s.id)+navHTML(i)+'</div>' : '')
      + '</div>';
  }).join('');
  uniSearchEl = null; uniListEl = null;
}
function rowHTML(k, v, jump){
  return '<li><button class="row" type="button" data-jump="'+jump+'">'
    + '<span class="k">'+esc(k)+'</span><span class="v"'+(v?'':' data-empty="1"')+'>'+(v?esc(v):'—')+'</span></button></li>';
}
function renderSummary(){
  var addNames = addsList().map(function(a){ return a.name; });
  var addTxt = '';
  if (addNames.length){
    addTxt = addNames.slice(0,2).join('، ');
    if (addNames.length > 2) addTxt += ' +' + ar(addNames.length-2);
  } else if (state.noAdds){ addTxt = 'من غير إضافات'; }
  rowsEl.innerHTML = [
    rowHTML('الطلب لمين', state.aud ? (state.aud + (countLabel()? ' · ' + countLabel() : '')) : '', 0),
    rowHTML('الجامعة', uniValue(), 1),
    rowHTML('سنة التخرج', state.year || '', 1),
    rowHTML('المنتج', state.product || '', 2),
    rowHTML('الخامة', state.fabric || '', 3),
    rowHTML('التنفيذ', state.exec || '', 4),
    rowHTML('الديزاين', [state.dcontent, state.dplace, state.dnaming].filter(Boolean).join(' · '), 5),
    rowHTML('اللون والمقاسات', [colorLabel(), sizeText()].filter(Boolean).join(' · '), 6),
    rowHTML('الإضافات', addTxt, 7),
    rowHTML('الباكدج', tierName(), 8),
    rowHTML('التسليم', [arDate(state.date), state.gov].filter(Boolean).join(' · '), 9)
  ].join('');

  var n = filledCount(), total = STAGES.length;
  progBar.style.width = Math.round(n/total*100) + '%';
  progTxt.textContent = ar(n) + ' من ' + ar(total);
  sumState.textContent = n === 0 ? 'لسه فاضي' : (n === total ? 'جاهز للواتساب' : ar(n) + ' من ' + ar(total));
  sumState.className = 'state' + (n > 0 && n < total ? ' part' : '');
  mbarState.textContent = n === 0 ? 'لسه فاضي' : (n === total ? 'كل الخطوات جاهزة' : 'مكتمل ' + ar(n) + ' من ' + ar(total));
  mbarBtn.textContent = n === total ? 'ابعت الطلب' : (n === 0 ? 'ابدأ الطلب' : 'كمّل الطلب');
  totCount.textContent = ar(addsCount());
  resetBtn.hidden = !(n > 0 || state.contact || state.phone);

  var pv = [uniValue(), (state.college||'').trim(), state.year ? ('دفعة '+state.year) : ''].filter(Boolean);
  if (pv.length){ persoEl.className = 'perso on'; persoV.textContent = pv.join(' · '); }
  else { persoEl.className = 'perso'; persoV.textContent = ''; }
  peekBody.textContent = buildMessage();
}
/* light refresh while typing: no rebuild, so focus and caret stay put */
function refresh(){
  renderSummary();
  for (var i=0;i<STAGES.length;i++){
    var el = stepsEl.children[i]; if (!el) continue;
    var ok = done(STAGES[i].id);
    el.classList.toggle('done', ok);
    var head = el.querySelector('.step-head');
    if (head){
      var num = head.querySelector('.num'); if (num) num.textContent = ok ? '✓' : ar(i+1);
      var qh = head.querySelector('.qh'), pk = head.querySelector('.picked'), line = summaryLine(STAGES[i].id);
      if (line){
        if (!pk){ pk = document.createElement('span'); pk.className = 'picked'; qh.appendChild(pk); }
        pk.textContent = line;
      } else if (pk){ pk.remove(); }
    }
  }
  var nb = stepsEl.querySelector('.nav-b.next');
  if (nb){
    var okNow = done(STAGES[openStep].id);
    nb.classList.toggle('ready', okNow);
    nb.textContent = okNow ? 'كمّل' : 'تخطي دلوقتي';
  }
  save();
}
function render(){ renderSteps(); refresh(); }

function goTo(i, focusId){
  openStep = i;
  render();
  var el = stepsEl.children[i];
  if (el && el.scrollIntoView) el.scrollIntoView({block:'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  if (focusId){ var f = document.getElementById(focusId); if (f) setTimeout(function(){ try{ f.focus({preventScroll:true}); }catch(e){ f.focus(); } }, 60); }
}

/* ---------- university combobox ---------- */
function normAr(s){
  return String(s || '').replace(/[ً-ْـ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[^ء-ي0-9a-zA-Z ]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
}
function renderUniList(){
  if (!uniListEl) return;
  var raw = (uniSearchEl && uniSearchEl.value) ? uniSearchEl.value.trim() : '';
  if (state.uni && raw === state.uni) raw = '';
  var q = normAr(raw), items = UNIS;
  if (q){
    var words = q.split(' ');
    items = UNIS.filter(function(n){ var t = normAr(n); return words.every(function(w){ return t.indexOf(w) >= 0; }); });
  }
  var h = items.map(function(n){
    return '<button type="button" role="option" data-uni="'+esc(n)+'"'+(state.uni===n?' class="on"':'')+'>'+esc(n)+'</button>';
  }).join('');
  if (!items.length) h = '<p class="none">مفيش نتيجة بالاسم ده — اختار «أخرى» واكتبها.</p>';
  h += '<button type="button" role="option" class="pick-other" data-uni="أخرى">أخرى — اكتب اسم الجامعة بنفسك</button>';
  uniListEl.innerHTML = h;
  uniListEl.hidden = false;
  if (uniSearchEl) uniSearchEl.setAttribute('aria-expanded', 'true');
}
function closeUniList(){
  if (uniListEl){ uniListEl.hidden = true; uniListEl.innerHTML = ''; }
  if (uniSearchEl) uniSearchEl.setAttribute('aria-expanded', 'false');
}
function refreshPrev(){ var ps = document.getElementById('prevSub'); if (ps) ps.textContent = prevSubText(); }
function pickUni(name){
  state.uni = name;
  var otherEl = document.getElementById('uniOther');
  if (uniSearchEl) uniSearchEl.value = name;
  if (name === 'أخرى'){ if (otherEl){ otherEl.hidden = false; otherEl.focus(); } }
  else { state.uniOther = ''; if (otherEl){ otherEl.value = ''; otherEl.hidden = true; } }
  closeUniList();
  refreshPrev();
  refresh();
}

/* ---------- events ---------- */
stepsEl.addEventListener('click', function(e){
  var t = e.target;
  var p = t.closest('[data-pick]');
  if (p){
    var field = p.getAttribute('data-pick'), v = p.getAttribute('data-v');
    if (field === 'aud'){
      if (state.aud !== v){ state.count = null; state.countNum = null; }
      state.aud = (state.aud === v) ? null : v;
    } else if (field === 'product'){
      if (state.product !== v){ state.fabric = null; }
      state.product = (state.product === v) ? null : v;
    } else {
      state[field] = (state[field] === v) ? null : v;
    }
    if (field === 'color' || field === 'cBody' || field === 'cSleeve'){ /* palette pick clears the "help" shortcut */ state.colorHelp = false; }
    render(); return;
  }
  var go = t.closest('[data-nav]');
  if (go){ goTo(+go.getAttribute('data-nav')); return; }
  var jmp = t.closest('[data-jump]');
  if (jmp){ goTo(+jmp.getAttribute('data-jump')); return; }
  if (t.closest('[data-send]')){ send(); return; }
  if (t.closest('[data-colorhelp]')){ state.colorHelp = !state.colorHelp; render(); return; }
  var cm = t.closest('[data-cmode]');
  if (cm){ state.colorMode = cm.getAttribute('data-cmode'); render(); return; }
  if (t.closest('[data-sizeslater]')){ state.sizesLater = !state.sizesLater; render(); return; }
  var cl = t.closest('[data-clear]');
  if (cl){ var kind = cl.getAttribute('data-clear'); if (state[kind] && state[kind].url){ try{ URL.revokeObjectURL(state[kind].url); }catch(x){} } state[kind] = null; render(); return; }
  var a = t.closest('[data-add]');
  if (a){ var aid = a.getAttribute('data-add'); state.adds[aid] = !state.adds[aid]; if (state.adds[aid]) state.noAdds = false; render(); return; }
  if (t.closest('[data-noadds]')){
    state.noAdds = !state.noAdds;
    if (state.noAdds){ state.adds = {}; state.tier = null; }
    render(); return;
  }
  var tr = t.closest('[data-tier]');
  if (tr){
    var tid = tr.getAttribute('data-tier'), tier = null;
    for (var i=0;i<TIERS.length;i++){ if (TIERS[i].id===tid) tier = TIERS[i]; }
    if (tier){
      var next = {};
      for (var kk in state.adds){ if (state.adds[kk]) next[kk] = true; }
      tier.adds.forEach(function(x){ next[x] = true; });
      state.adds = next; state.tier = tid;
      state.noAdds = (tier.adds.length === 0 && Object.keys(next).length === 0);
    }
    render(); return;
  }
  var u = t.closest('[data-uni]');
  if (u){ e.preventDefault(); pickUni(u.getAttribute('data-uni')); return; }
  var h = t.closest('[data-toggle]');
  if (h){
    var idx = +h.getAttribute('data-toggle');
    openStep = (openStep === idx) ? -1 : idx;
    renderSteps();
    if (openStep === idx){ var el = stepsEl.children[idx]; if (el && el.scrollIntoView) el.scrollIntoView({block:'nearest'}); }
  }
});

stepsEl.addEventListener('focusin', function(e){
  if (e.target && e.target.id === 'uniSearch'){
    uniSearchEl = e.target; uniListEl = document.getElementById('uniList'); renderUniList();
  }
});
stepsEl.addEventListener('focusout', function(e){
  if (e.target && e.target.id === 'uniSearch'){
    var rt = e.relatedTarget;
    if (!rt || !rt.closest || !rt.closest('.pick')) setTimeout(function(){ if (!document.activeElement || !document.activeElement.closest || !document.activeElement.closest('.pick')) closeUniList(); }, 120);
  }
});
stepsEl.addEventListener('keydown', function(e){
  var t = e.target;
  if (t && t.id === 'uniSearch'){
    if (e.key === 'ArrowDown'){ var f = uniListEl && uniListEl.querySelector('button'); if (f){ e.preventDefault(); f.focus(); } }
    if (e.key === 'Escape') closeUniList();
  } else if (t && t.closest && t.closest('.pick-list')){
    var bs = [].slice.call(uniListEl.querySelectorAll('button')), i = bs.indexOf(t);
    if (e.key === 'ArrowDown' && bs[i+1]){ e.preventDefault(); bs[i+1].focus(); }
    if (e.key === 'ArrowUp'){ e.preventDefault(); (bs[i-1] || uniSearchEl).focus(); }
    if (e.key === 'Escape'){ closeUniList(); if (uniSearchEl) uniSearchEl.focus(); }
  }
});

stepsEl.addEventListener('input', function(e){
  var t = e.target; if (!t) return;
  if (t.id === 'countInput'){
    var d = digits(t.value);
    state.countNum = d ? parseInt(d,10) : null;
    if (state.aud === 'شلة' && state.countNum && state.countNum < 10) state.count = null;
    else state.count = state.countNum ? String(state.countNum) : null;
    var cn = document.getElementById('countNote'); if (cn) cn.textContent = countNoteText();
    var ss = document.getElementById('szSum'); if (ss) { /* size step not open */ }
    refresh(); return;
  }
  if (t.id === 'collegeInput'){ state.college = t.value; refreshPrev(); refresh(); return; }
  if (t.id === 'uniSearch'){
    uniSearchEl = t; uniListEl = document.getElementById('uniList');
    if (state.uni && t.value.trim() !== state.uni){
      state.uni = null; state.uniOther = '';
      var o = document.getElementById('uniOther'); if (o){ o.value = ''; o.hidden = true; }
    }
    renderUniList(); refreshPrev(); refresh(); return;
  }
  if (t.id === 'uniOther'){ state.uniOther = t.value; refreshPrev(); refresh(); return; }
  if (t.id === 'dateInput'){ state.date = t.value; refresh(); return; }
  if (t.id === 'notesInput'){ state.notes = t.value; refresh(); return; }
  if (t.id === 'colorNote'){ state.colorNote = t.value; refresh(); return; }
  if (t.id === 'fName'){ state.contact = t.value; refresh(); return; }
  if (t.id === 'fPhone'){ state.phone = t.value; refresh(); return; }
  if (t.getAttribute && t.getAttribute('data-size')){
    var s = t.getAttribute('data-size'), n = digits(t.value);
    if (n) state.sizes[s] = parseInt(n,10); else delete state.sizes[s];
    var si = sizeSumInfo(), el = document.getElementById('szSum');
    if (el){ el.textContent = si.text; el.className = 'mini ' + si.cls; }
    refresh();
  }
});
stepsEl.addEventListener('change', function(e){
  var f = e.target; if (!f) return;
  if (f.getAttribute && f.getAttribute('data-upload')){
    var kind = f.getAttribute('data-upload'), file = f.files && f.files[0];
    if (!file) return;
    if (file.type && file.type.indexOf('image') !== 0) return;
    if (state[kind] && state[kind].url){ try{ URL.revokeObjectURL(state[kind].url); }catch(x){} }
    state[kind] = { name: file.name, url: URL.createObjectURL(file) };
    render(); return;
  }
  if (f.id === 'govSelect'){ state.gov = f.value; refresh(); }
});

rowsEl.addEventListener('click', function(e){
  var r = e.target.closest('[data-jump]'); if (!r) return;
  goTo(+r.getAttribute('data-jump'));
});
document.addEventListener('click', function(e){
  if (e.target && e.target.closest && e.target.closest('.pick')) return;
  closeUniList();
});
resetBtn.addEventListener('click', function(){
  if (!confirm('تمسح كل اختياراتك وتبدأ من الأول؟')) return;
  ['designImg','colorImg'].forEach(function(k){ if (state[k] && state[k].url){ try{ URL.revokeObjectURL(state[k].url); }catch(x){} } });
  state = fresh(); openStep = 0; lastMsg = {cls:'msg', text:'', html:false}; setMsg(lastMsg.cls, '', false);
  clearDraft(); render();
});
mbarBtn.addEventListener('click', function(){
  var n = filledCount();
  if (n === STAGES.length) goTo(LAST, null);
  else goTo(firstIncomplete());
});

/* ---------- message + send ---------- */
function buildMessage(){
  var L = [];
  L.push('طلب جديد من صفحة تفصيلة جراديويشن');
  L.push('');
  L.push('الاسم: ' + ((state.contact || '').trim() || '—'));
  L.push('رقم الواتساب: ' + (state.phone.trim() || '—'));
  L.push('');
  L.push('— الطلب لمين —');
  L.push('النوع: ' + (state.aud || '—'));
  L.push('العدد: ' + (countLabel() || '—'));
  L.push('الجامعة: ' + (uniValue() || '—'));
  L.push('الكلية: ' + ((state.college||'').trim() || '—'));
  L.push('سنة التخرج: ' + (state.year || '—'));
  L.push('');
  L.push('— المنتج —');
  L.push('القطعة: ' + (state.product || '—'));
  L.push('الخامة: ' + (state.fabric || '—'));
  L.push('التنفيذ: ' + (state.exec || '—'));
  L.push('');
  L.push('— الديزاين —');
  L.push('المحتوى: ' + (state.dcontent || '—'));
  L.push('المكان: ' + (state.dplace || '—'));
  L.push('الأسماء: ' + (state.dnaming || '—') + (state.dnaming === 'كل طالب اسمه' ? ' (قايمة الأسماء هتتبعت في المحادثة)' : ''));
  L.push('صورة الديزاين: ' + (state.designImg ? state.designImg.name + ' — هترفقها في المحادثة' : 'مفيش'));
  if ((state.notes||'').trim()) L.push('ملاحظات: ' + state.notes.trim());
  L.push('');
  L.push('— اللون والمقاسات —');
  L.push('طريقة اللون: ' + (state.colorMode === 'mix' ? 'ألوان مختلطة (جسم وأكمام)' : 'لون واحد للقطعة'));
  L.push('اللون: ' + (colorLabel() || '—'));
  if (state.colorImg) L.push('صورة اللون: ' + state.colorImg.name + ' — هترفقها في المحادثة');
  L.push('المقاسات: ' + (sizeText() || '—'));
  L.push('');
  L.push('— الإضافات (' + ar(addsCount()) + ') —');
  if (addsCount()){ addsList().forEach(function(a){ L.push('• ' + a.name); }); }
  else { L.push('• مفيش إضافات'); }
  L.push('الباكدج: ' + (tierName() || '—'));
  L.push('');
  L.push('— التسليم —');
  L.push('التاريخ المطلوب: ' + (arDate(state.date) || '—'));
  L.push('المحافظة: ' + (state.gov || '—'));
  L.push('');
  L.push('السعر بيتحدد بعد مراجعة الطلب.');
  return L.join('\n');
}
function waUrl(){ return 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(buildMessage()); }
function setMsg(cls, text, isHtml){
  lastMsg = {cls:cls, text:text, html:!!isHtml};
  [document.getElementById('msg'), document.getElementById('msg2')].forEach(function(el){
    if (!el) return;
    el.className = cls;
    if (isHtml) el.innerHTML = text; else el.textContent = text;
  });
}
var orderId = null, sending = false;
function plain(t){ return String(t||'').replace(/[⁦-⁩]/g,''); }
function orderPayload(){
  if (!orderId) orderId = TafselaSubmit.newId();
  return {
    id: orderId, source: 'الطلب الكامل',
    audience: state.aud || '', count: countLabel() || '', product: state.product || '',
    sizes: plain(sizeText()), date: arDate(state.date) || '', governorate: state.gov || '',
    name: state.contact.trim(), phone: state.phone.trim(),
    adds: addsList().map(function(a){ return a.name; }).join(' | '),
    notes: [(state.notes||'').trim(), (state.colorNote||'').trim()].filter(Boolean).join(' | '),
    message: plain(buildMessage())
  };
}
function setBusy(on){
  sending = on;
  [].forEach.call(document.querySelectorAll('#sendBtn, [data-send]'), function(b){
    if (on){ b.setAttribute('data-label', b.textContent); b.textContent = 'بنحفظ طلبك…'; b.disabled = true; }
    else { if (b.hasAttribute('data-label')) b.textContent = b.getAttribute('data-label'); b.removeAttribute('data-label'); b.disabled = false; }
  });
}
function send(){
  if (sending) return;
  setMsg('msg', '', false);
  if (!done('who'))   { setMsg('msg err', 'اختار الطلب لمين والعدد الأول.', false); goTo(0); return; }
  if (!state.product) { setMsg('msg err', 'اختار القطعة من خطوة المنتج.', false); goTo(idxOf('product')); return; }
  if (!(state.contact || '').trim()){ goTo(LAST, 'fName'); setMsg('msg err', 'اكتبوا اسمكم الأول.', false); return; }
  if (digits(state.phone).length < 9){ goTo(LAST, 'fPhone'); setMsg('msg err', 'رقم الواتساب مش كامل — اكتبه بالكود زي 01xxxxxxxxx.', false); return; }
  if (!TafselaSubmit.enabled){ openWhatsApp(false); return; }
  setBusy(true);
  setMsg('msg', 'بنحفظ طلبك… استنى ثواني.', false);
  TafselaSubmit.save(orderPayload()).then(function(){
    orderId = null;
    setBusy(false);
    openWhatsApp(true);
  }).catch(function(){
    setBusy(false);
    setMsg('msg err', 'ماقدرناش نسجل طلبك، ومافتحناش واتساب. اتأكد من النت وجرب تاني. <button type="button" class="btn ghost" data-retry="1">جرب تاني</button>', true);
  });
}
function openWhatsApp(saved){
  {
    var url = waUrl();
    var w = window.open(url, '_blank');
    peekBody.textContent = buildMessage();
    var att = [];
    if (state.designImg) att.push('صورة الديزاين');
    if (state.colorImg) att.push('صورة اللون');
    var tail = att.length ? ' ولا تنسى ترفق في نفس المحادثة: ' + att.join(' و') + '.' : '';
    var lead = saved ? 'طلبك اتسجل عندنا. ' : '';
    if (w) setMsg('msg', lead + 'فتحنا واتساب والرسالة جاهزة — دوس إرسال هناك.' + tail, false);
    else setMsg('msg', lead + 'المتصفح منع الفتح التلقائي. <a href="' + esc(url) + '" target="_blank" rel="noopener">دوس هنا لفتح واتساب</a>.' + esc(tail), true);
  }
}
document.addEventListener('click', function(e){
  if (e.target && e.target.closest && e.target.closest('[data-retry]')) send();
});
document.getElementById('sendBtn').addEventListener('click', send);

/* ---------- start ---------- */
var restored = load();
openStep = restored ? firstIncomplete() : 0;
preselectFromQuery();
render();

function preselectFromQuery(){
  var qp = '';
  try { qp = new URLSearchParams(location.search).get('p') || ''; } catch (e) { qp = ''; }
  if (!qp) return;
  var q = qp.trim();
  for (var j=0;j<PRODUCTS.length;j++){ if (PRODUCTS[j].name === q){ state.product = PRODUCTS[j].name; return; } }
  var keys = [['بيسبول','بيسبول جاكت كحلي'], ['هودي أخضر','هودي أخضر'], ['هودي أبيض','هودي أبيض'],
              ['هودي','هودي أخضر'], ['سويت','سويت كحلي'], ['تيشرت','حاجة تانية']];
  for (var i=0;i<keys.length;i++){
    if (q.indexOf(keys[i][0]) > -1){
      for (var k=0;k<PRODUCTS.length;k++){ if (PRODUCTS[k].name.indexOf(keys[i][1]) === 0){ state.product = PRODUCTS[k].name; return; } }
    }
  }
}
})();
