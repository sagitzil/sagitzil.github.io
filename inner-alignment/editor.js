(() => {
  'use strict';
  const main = document.querySelector('main');
  const api = 'https://api.github.com/repos/sagitzil/sagitzil.github.io/contents/inner-alignment/thoughts.json';
  const githubEdit = 'https://github.com/sagitzil/sagitzil.github.io/edit/main/inner-alignment/thoughts.json';
  const draftKey = 'inner-alignment-editor-draft-v1';
  const initialIds = ['fruit-tree','music','garden','freedom','cats','home'];
  const artwork = new Map();
  const original = [...main.querySelectorAll('article')];
  original.forEach((article,i) => {
    const art = article.querySelector('svg,img');
    if (art) artwork.set(article.id || initialIds[i], art.cloneNode(true));
  });
  let saved, working, editing = false, busy = false, onlyFavorites = false;
  let canEdit = false;
  const copy = x => JSON.parse(JSON.stringify(x));
  const canonical = x => JSON.stringify(x);
  const valid = x => x && x.version === 1 && Array.isArray(x.cards) &&
    x.cards.length <= 200 && new Set(x.cards.map(c=>c.id)).size === x.cards.length &&
    x.cards.every(c=>typeof c.id==='string' && /^[a-z0-9-]+$/.test(c.id) && typeof c.title==='string' && Array.isArray(c.blocks) &&
      c.blocks.every(b=>['p','h2','blockquote'].includes(b.type) && typeof b.text==='string' && typeof b.favorite==='boolean'));
  const el = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const button = (label, fn, cls='') => {
    const n=el('button',label,cls); n.type='button'; n.addEventListener('click',fn); return n;
  };
  const toolbar = el('section',undefined,'ia-toolbar');
  const controls = el('div',undefined,'ia-controls');
  const status = el('p','טוענת את הספרייה…','ia-status'); status.setAttribute('role','status');
  const edit = button('✎ עריכת הספרייה', async () => {
    if (!canEdit) return;
    editing=true; onlyFavorites=false;
    try {
      const d=JSON.parse(localStorage.getItem(draftKey)||'null');
      if(d && valid(d.working) && canonical(d.working)===canonical(saved)) clearDraft();
      else if(d && valid(d.working) && d.base===canonical(saved)) working=d.working;
      else if (d && valid(d.working)) {
        if (!confirm('נמצאה טיוטה ישנה במכשיר. הספרייה השתנתה מאז. לפתוח עריכה מחדש? הטיוטה הישנה תישאר עד שתבצעי שינוי.')) {editing=false; return;}
      }
    } catch {}
    render();
    message('מצב עריכה · השינויים נשמרים כטיוטה במכשיר עד לפרסום.');
  },'ia-main');
  edit.disabled=true;
  const favorites = button('☆ המשפטים האהובים',()=>{onlyFavorites=!onlyFavorites;render();});
  const add = button('+ כרטיס חדש',()=>{
    const title=prompt('מה שם הכרטיס החדש?');
    if(!title?.trim())return;
    const id='card-'+(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36));
    working.cards.push({id,title:title.trim(),blocks:[{type:'p',text:'',favorite:false}]}); changed(); render();
    document.getElementById(id)?.scrollIntoView({behavior:'smooth',block:'center'});
    document.getElementById(id)?.querySelector('textarea')?.focus();
  });
  const publish = button('שמירה ב-GitHub',()=>{if(!busy) dialog.showModal();},'ia-main');
  const cancel = button('סיום עריכה',()=>{
    if(canonical(saved)!==canonical(working)&&!confirm('לצאת ממצב העריכה? הטיוטה תישמר במכשיר, אך לא תפורסם.'))return;
    editing=false; working=copy(saved); render(); message('מצב קריאה.');
  });
  const discard = button('ביטול הטיוטה',()=>{
    if(!confirm('למחוק את השינויים שטרם פורסמו?'))return;
    working=copy(saved); clearDraft(); render(); message('הטיוטה נמחקה.');
  });
  controls.append(edit,favorites,add,publish,cancel,discard);
  toolbar.append(controls,status);
  main.querySelector('header').after(toolbar);
  const list=el('div',undefined,'ia-list');
  toolbar.after(list);
  function message(txt){status.textContent=txt;}
  function clearDraft(){try{localStorage.removeItem(draftKey);}catch{}}
  function changed(){
    try {localStorage.setItem(draftKey,JSON.stringify({base:canonical(saved),working})); message('טיוטה נשמרה במכשיר בלבד · לפרסום לחצי ״שמירה ב-GitHub״.');}
    catch {message('השינוי פתוח בדף אך לא נשמר במכשיר. מומלץ לפרסם לפני סגירה.');}
  }
  function render(){
    if (!saved) return;
    edit.hidden=editing; favorites.hidden=editing;
    add.hidden=publish.hidden=cancel.hidden=discard.hidden=!editing;
    favorites.textContent=onlyFavorites?'כל המשפטים':'☆ המשפטים האהובים';
    const open=new Set([...list.querySelectorAll('article details[open]')].map(d=>d.parentElement.id));
    const first=!list.children.length;
    list.replaceChildren();
    working.cards.forEach((card,i)=>{
      const blocks=onlyFavorites?card.blocks.filter(b=>b.favorite):card.blocks;
      if(onlyFavorites&&!blocks.length)return;
      const article=el('article');article.id=card.id;
      const details=el('details'); details.open=editing||first||open.has(card.id)||onlyFavorites||location.hash==='#'+card.id;
      details.append(el('summary',String(i+1).padStart(2,'0')+' · '+card.title));
      if(editing){
        const title=el('input');title.className='ia-title';title.value=card.title;title.setAttribute('aria-label','שם הכרטיס');
        title.addEventListener('input',()=>{card.title=title.value;details.querySelector('summary').textContent=String(i+1).padStart(2,'0')+' · '+card.title;changed();});details.append(title);
      }
      const art=artwork.get(card.id);
      if(art&&!onlyFavorites)details.append(art.cloneNode(true));
      blocks.forEach((b,j)=>{
        if(editing){
          const wrap=el('div',undefined,'ia-edit-row');
          const field=el('textarea');field.value=b.text;field.rows=Math.min(5,Math.max(2,Math.ceil(b.text.length/65)));field.setAttribute('aria-label','משפט '+(j+1));
          field.addEventListener('input',()=>{b.text=field.value;changed();});
          const actions=el('div',undefined,'ia-row-actions');
          const star=button(b.favorite?'★ אהוב':'☆ סימון',()=>{b.favorite=!b.favorite;star.textContent=b.favorite?'★ אהוב':'☆ סימון';star.setAttribute('aria-pressed',String(b.favorite));changed();});star.setAttribute('aria-pressed',String(b.favorite));
          const kind=el('select');kind.setAttribute('aria-label','סוג המשפט');
          [['p','מחשבה'],['blockquote','משפט מפתח'],['h2','כותרת משנה']].forEach(([v,t])=>{const o=el('option',t);o.value=v;kind.append(o);});kind.value=b.type;kind.addEventListener('change',()=>{b.type=kind.value;changed();});
          actions.append(kind,star,button('מחיקה',()=>{if(!confirm('למחוק את המשפט?'))return;card.blocks.splice(j,1);changed();render();},'ia-delete'));
          wrap.append(field,actions);details.append(wrap);
        }else{
          const n=el(b.type,b.text);
          if(b.favorite){const mark=el('span','★','ia-star');mark.setAttribute('aria-label','משפט אהוב');n.append(' ',mark);}
          details.append(n);
        }
      });
      if(editing){
        const row=el('div',undefined,'ia-row-actions');
        row.append(button('+ הוספת מחשבה',()=>{card.blocks.push({type:'p',text:'',favorite:false});changed();render();[...document.getElementById(card.id).querySelectorAll('.ia-edit-row textarea')].at(-1)?.focus();},'ia-main'));
        if(!artwork.has(card.id))row.append(button('מחיקת כרטיס',()=>{if(confirm('למחוק את הכרטיס?')){working.cards.splice(i,1);changed();render();}},'ia-delete'));
        details.append(row);
      }
      article.append(details);list.append(article);
    });
    if(onlyFavorites&&!list.children.length)list.append(el('p','עדיין לא סומנו משפטים אהובים.'));
  }
  const dialog=el('dialog',undefined,'ia-dialog');
  const heading=el('h2','פרסום השינויים');
  const info=el('p','הספרייה ציבורית. כל משפט שתפרסמי יהיה זמין לכל מי שפותח את האתר, וגם בהיסטוריית GitHub. אל תפרסמי מידע אישי רגיש.');
  const safeInfo=el('p','ללא מפתח: העתיקי את התוכן, פתחי את העורך של GitHub, החליפי את התוכן ולחצי Commit changes. יש להתחבר לחשבון GitHub שלך.');
  const manual=button('הכנת תוכן להעתקה',async()=>{
    if(!check())return;
    try {const latest=await getRemote();if(canonical(latest.data)!==canonical(saved)){showError('הספרייה השתנתה ב-GitHub מאז התחלת העריכה. לא מחליפים תוכן ישן.');return;}}
    catch{showError('לא ניתן לבדוק את הגרסה העדכנית כרגע. נסי שוב.');return;}
    const output=JSON.stringify(working,null,2)+'\n';
    manualText.value=output;manualText.hidden=false;manualText.select();
    try{await navigator.clipboard.writeText(output);showError('הועתק. פתחי את העורך בקישור, החליפי את כל התוכן ולחצי Commit changes.');}
    catch{showError('סמני והעתיקי את התוכן שבתיבה באופן ידני.');}
    manualLink.hidden=false;
  });
  const manualText=el('textarea');manualText.hidden=true;manualText.readOnly=true;manualText.rows=5;manualText.dir='ltr';manualText.setAttribute('aria-label','תוכן להעתקה');
  const manualLink=el('a','פתיחת עורך GitHub');manualLink.href=githubEdit;manualLink.target='_blank';manualLink.rel='noopener noreferrer';manualLink.hidden=true;
  const advanced=el('details');advanced.append(el('summary','שמירה ישירה (מפתח גישה מוגבל)'));
  advanced.append(el('p','אם כבר יש לך מפתח Fine-grained המוגבל למאגר sagitzil.github.io ולהרשאת Contents: Read and write בלבד, אפשר לשמור ישירות. המפתח נשלח רק ל-GitHub, אינו נכתב באתר או נשמר בדפדפן. אין לשלוח אותו בצ׳אט. בחרי תוקף קצר.'));
  const setup=el('a','יצירת מפתח מוגבל ב-GitHub');setup.href='https://github.com/settings/personal-access-tokens/new';setup.target='_blank';setup.rel='noopener noreferrer';advanced.append(setup);
  const token=el('input');token.type='password';token.autocomplete='off';token.placeholder='מפתח GitHub (fine-grained)';token.setAttribute('aria-label','מפתח GitHub');advanced.append(token);
  const direct=button('פרסום ישיר',async()=>{
    if(busy||!check())return;
    const key=token.value.trim();token.value='';
    if(!key.startsWith('github_pat_')){showError('נדרש מפתח Fine-grained של GitHub.');return;}
    busy=true;direct.disabled=true;manual.disabled=true;showError('שומרת ב-GitHub…');
    try{
      const latest=await getRemote(key);
      if(canonical(latest.data)!==canonical(saved))throw Error('הספרייה השתנתה מאז פתיחת העריכה. הטיוטה נשמרה; לא דרסתי שינויים אחרים.');
      const res=await fetch(api,{method:'PUT',headers:{...headers(key),'Content-Type':'application/json'},body:JSON.stringify({message:'Update Inner Alignment thoughts',content:encode(JSON.stringify(working,null,2)+'\n'),sha:latest.sha,branch:'main'})});
      if(!res.ok)throw Error('GitHub לא אישר את השמירה ('+res.status+'). בדקי את ההרשאה או נסי את העורך הרגיל.');
      saved=copy(working);clearDraft();editing=false;render();dialog.close();message('נשמר בהצלחה ב-GitHub. הפרסום באתר עשוי להתעדכן תוך מספר דקות.');
    }catch(e){showError(e.message||'השמירה נכשלה. הטיוטה נשארה במכשיר.');}
    finally{busy=false;direct.disabled=false;manual.disabled=false;}
  },'ia-main');
  advanced.append(direct);
  const error=el('p','','ia-status');error.setAttribute('role','status');
  const close=button('סגירה',()=>{if(!busy)dialog.close();});
  dialog.append(heading,info,safeInfo,manual,manualText,manualLink,advanced,error,close);document.body.append(dialog);
  dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  dialog.addEventListener('close',()=>{token.value='';manualText.hidden=true;manualLink.hidden=true;manualText.value='';error.textContent='';});
  function showError(t){error.textContent=t;}
  function check(){
    if(working.cards.some(c=>!c.title.trim()||c.blocks.some(b=>!b.text.trim()))){showError('יש כותרת או מחשבה ריקה. מלאי או מחקי אותה לפני הפרסום.');return false;}
    return true;
  }
  const headers=key=>({'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...(key?{'Authorization':'Bearer '+key}:{})});
  function encode(s){const a=new TextEncoder().encode(s);let str='';for(let i=0;i<a.length;i+=8192)str+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(str);}
  function decode(s){return new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)));}
  async function getRemote(key){
    const r=await fetch(api+'?ref=main',{headers:headers(key),cache:'no-store'}); if(!r.ok)throw Error('GitHub '+r.status);
    const file=await r.json(),data=JSON.parse(decode(file.content));
    if(!valid(data))throw Error('מבנה ספרייה לא נתמך.');
    return {data,sha:file.sha};
  }
  async function init(){
    let remote=false;
    try {saved=(await getRemote()).data;remote=true;}
    catch {
      try {const r=await fetch('thoughts.json',{cache:'no-store'});if(!r.ok)throw Error();const d=await r.json();if(!valid(d))throw Error();saved=d;}
      catch{message('לא ניתן לטעון את העורך כעת. מוצגת הגרסה המקורית לקריאה.');return;}
    }
    working=copy(saved);original.forEach(n=>n.remove());canEdit=true;edit.disabled=false;render();
    message(remote?'':'הוצגה הגרסה שפורסמה באתר. בעת שמירה תיבדק גם הגרסה העדכנית ב-GitHub.');
    if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }
  init();
})();
