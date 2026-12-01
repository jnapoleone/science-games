/* Science Games: parent view of progress from ALL devices.
   The progress Sheet's Apps Script answers GET requests carrying the parent key with a summary (sync/parent-doGet.gs).
   The key is typed in once on a parent's device and kept only in that browser under "parent.key". That name is shared
   with the Geography and English sites (same origin), so one key unlocks every subject; the combined parents page is
   https://jnapoleone.github.io/geography-games/parents/. An older Science-only key ("scienceParent.key") is moved over. A device with a key saved never records answers, so
   checking and testing can't get mixed into his record. Nothing here changes the games' own saved progress. */
(function(){
var URL='https://script.google.com/macros/s/AKfycbyfIdk8HRTSDfdA7hsgoI2300RxOVMcJEwDwO5XCWy9UzwEuO-qoDtfjjCl3mnFQDtc5A/exec';
var K='parent.key',OLD='scienceParent.key',WARN='#e0662f',cache=null;
try{var o=localStorage.getItem(OLD);if(o){if(!localStorage.getItem(K))localStorage.setItem(K,o);localStorage.removeItem(OLD)}if(localStorage.getItem(K))localStorage.removeItem('scienceSyncQueue')}catch(e){}
function get(){try{return localStorage.getItem(K)||''}catch(e){return ''}}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function fmt(iso){if(!iso)return '';var d=new Date(iso);return d.toLocaleDateString('en-CA',{weekday:'short',month:'short',day:'numeric'})+', '+d.toLocaleTimeString('en-CA',{hour:'numeric',minute:'2-digit'})}
function day(iso){return new Date(iso).toLocaleDateString('en-CA',{month:'short',day:'numeric'})}

var P={
  /* Saving a key also drops anything this device had queued to send: a parent's device never counts toward his record. */
  key:function(v){if(v===undefined)return get();try{if(v){localStorage.setItem(K,v);localStorage.removeItem('scienceSyncQueue')}else localStorage.removeItem(K)}catch(e){}cache=null;return get()},
  isParent:function(){return !!get()},
  /* Resolves to the summary {ok, decks, items, days, lastActive} or {ok:false, error}. Cached for a minute. */
  progress:function(){
    var k=get();if(!k)return Promise.resolve({ok:false,error:'nokey'});
    if(cache&&Date.now()-cache.t<60000)return cache.p;
    var p=fetch(URL+'?key='+encodeURIComponent(k),{redirect:'follow',credentials:'omit',cache:'no-store'})
      .then(function(r){return r.json()}).catch(function(){return {ok:false,error:'net'}});
    cache={t:Date.now(),p:p};return p;
  },
  /* A key box. onSaved runs after a key is saved. */
  keyForm:function(el,onSaved,intro){
    el.innerHTML='<p style="margin:0 0 8px;font-size:14px;line-height:1.45">'+(intro||'See his progress from <b>every</b> device. Enter the parent key once on this device (it\'s the PARENT_KEY you set in the progress sheet\'s script). This device then stops recording answers.')+'</p>'+
      '<form style="display:flex;gap:8px"><input type="password" autocomplete="off" aria-label="Parent key" placeholder="Parent key" style="flex:1;min-width:0;font:inherit;font-size:15px;padding:8px 10px;border-radius:10px;border:2px solid currentColor;background:transparent;color:inherit">'+
      '<button type="submit" style="font:inherit;font-weight:700;padding:8px 14px;border-radius:10px;border:2px solid currentColor;background:none;color:inherit;cursor:pointer">Save</button></form>';
    el.querySelector('form').onsubmit=function(e){e.preventDefault();var v=el.querySelector('input').value.trim();if(v.length<12){el.querySelector('input').value='';el.querySelector('input').placeholder='At least 12 characters';return}P.key(v);onSaved&&onSaved()};
  },
  /* "All devices" section for one game, drawn from its window.StudyManifest:
     {subject, app, title, decks:[{id, name, checks, qids?, quiz?}], items:{questionId: text}} */
  mount:function(el,opts){
    if(!el)return;
    var head='<p style="margin:0 0 8px"><b>All devices</b> <span style="opacity:.7;font-size:13px">(from the progress sheet)</span></p>';
    if(!get()){el.innerHTML=head+'<div></div>';P.keyForm(el.lastChild,function(){P.mount(el,opts)});return}
    el.innerHTML=head+'<p style="margin:0;font-size:14px;opacity:.7">Loading…</p>';
    P.progress().then(function(s){
      var forget='<p style="margin:10px 0 0;font-size:12px;opacity:.75">Parent key saved: this device doesn\'t record answers. <a href="#" data-forget style="color:inherit">Forget key</a></p>';
      if(!s||!s.ok){
        var msg=s&&s.error==='key'?'The sheet didn\'t accept this key. Check PARENT_KEY in the script\'s Script properties, and that the script was redeployed as a new version.':s&&s.error==='busy'?'The sheet is busy. Try again in a minute.':'Couldn\'t reach the progress sheet. Check the connection and try again.';
        el.innerHTML=head+'<p style="margin:0;font-size:14px;color:'+WARN+'">'+msg+'</p>'+forget;
      }else{
        var app=opts.app,h='';
        // Answers per day, last 7 days
        var days=[],t=new Date();for(var i=6;i>=0;i--){var d=new Date(t.getFullYear(),t.getMonth(),t.getDate()-i);days.push(d)}
        h+='<p style="margin:0 0 4px;font-size:13px;opacity:.75">Answers in all games, last 7 days'+(s.lastActive?' · last active '+esc(fmt(s.lastActive)):'')+'</p>';
        h+='<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-bottom:12px;text-align:center;font-size:12px">'+days.map(function(d){
          var k=d.toLocaleDateString('en-CA'),n=(s.days||{})[k]||0;
          return '<div style="border:1.5px solid currentColor;border-radius:8px;padding:4px 0;'+(n?'':'opacity:.45')+'"><div style="font-size:10px;opacity:.75">'+d.toLocaleDateString('en-CA',{weekday:'short'})+'</div><b style="font-size:15px">'+n+'</b></div>'}).join('')+'</div>';
        // Decks: same wording as the combined parents page
        var items=s.items||{};
        h+='<table style="width:100%;border-collapse:collapse;font-size:14px">'+opts.decks.map(function(dk){
          var r=(s.decks||{})[app+':'+dk.id]||{},v,warn=false;
          var a=Math.min((dk.qids||[]).filter(function(q){return items[app+':'+q]}).length,dk.checks||0);
          if(dk.quiz)v=r.runs?r.runs+' round'+(r.runs>1?'s':'')+' · best '+r.best+'% · '+esc(day(r.lastAt)):(warn=true,'no round finished yet');
          else if(r.runs)v='best '+r.best+'% · '+a+'/'+dk.checks+' answered · '+esc(day(r.lastAt));
          else if(a)v=(warn=true,a+'/'+dk.checks+' answered, not finished');
          else v=(warn=true,'nothing answered yet');
          return '<tr><td style="padding:5px 8px 5px 0;border-bottom:1px solid rgba(127,127,127,.25)">'+esc(dk.name)+'</td><td style="padding:5px 0;border-bottom:1px solid rgba(127,127,127,.25);text-align:right;white-space:nowrap'+(warn?';color:'+WARN:'')+'">'+v+'</td></tr>'}).join('')+'</table>';
        // Most missed first tries in this game
        var miss=Object.keys(s.items||{}).filter(function(k){return k.indexOf(app+':')===0&&s.items[k].w>0}).map(function(k){return [k.slice(app.length+1),s.items[k]]})
          .sort(function(a,b){return b[1].w-a[1].w||a[1].r-b[1].r}).slice(0,6);
        if(miss.length)h+='<p style="margin:12px 0 4px"><b>Most missed (first try)</b></p><ol style="margin:0;padding-left:20px;font-size:14px;line-height:1.4">'+miss.map(function(m){
          var q=opts.items&&opts.items[m[0]];return '<li style="margin-bottom:4px">'+esc(q||m[0])+' <span style="opacity:.7">(wrong '+m[1].w+'×, right '+m[1].r+'×)</span></li>'}).join('')+'</ol>';
        el.innerHTML=head+h+forget;
      }
      var f=el.querySelector('[data-forget]');if(f)f.onclick=function(e){e.preventDefault();P.key('');P.mount(el,opts)};
    });
  }
};
window.SciParent=P;
})();
