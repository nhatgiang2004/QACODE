const OUT=require('path').join(__dirname,'out')+'/';require('fs').mkdirSync(OUT,{recursive:true});
const fs=require('fs');const {chromium}=require('playwright');
const st=['live','dev','pause','arch'];
const apps=Array.from({length:40},(_,i)=>({id:'a'+i,name:'Ứng dụng số '+(i+1),url:'https://app'+i+'.example.com',repo:'',hasDatas:i%3===0,status:st[i%4],host:['Vercel','Netlify','Google Apps Script'][i%3],stack:['React'],desc:'Mô tả app '+i,domainExpiry:'',version:'v1.'+i,notes:'',pinned:i===0,createdAt:i,updatedAt:1765000000000-i*864e5,logo:''}));
const boot=JSON.stringify({apps:apps.map(x=>Object.assign(x,{assigned:true})),user:{username:'admin',name:'Quản trị',role:'admin'},sheetUrl:'',config:{theme:'xanh_duong',mode:'auto'}}).replace(/</g,'\\u003c');
fs.writeFileSync(OUT+'many.html',fs.readFileSync(process.argv[2],'utf8').replace('<?!= bootJson ?>',boot));
(async()=>{const b=await chromium.launch();
for (const vp of [{width:1280,height:800},{width:390,height:780}]){
  const p=await b.newPage({viewport:vp});const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.route(/fonts|google\.com|example/,r=>r.abort());
  await p.goto('file://'+OUT+'many.html');await p.waitForTimeout(300);await p.click('[data-view="table"]');await p.waitForTimeout(150);
  console.log('\n== viewport',vp.width,'| default view table?',await p.locator('table').count()===1);
  // scroll page so toolbar sticks
  await p.evaluate(()=>document.getElementById('listHead').scrollIntoView());await p.waitForTimeout(200);
  const r=await p.evaluate(()=>{const w=document.querySelector('.table-wrap');const th=document.querySelector('th');const lh=document.getElementById('listHead');
    const lhB=lh.getBoundingClientRect().bottom;window.scrollTo(0,99999);const before={lhBottom:Math.round(lh.getBoundingClientRect().bottom),wrapTop:w.getBoundingClientRect().top,thTop:th.getBoundingClientRect().top,lhTop:lh.getBoundingClientRect().top,wrapH:w.clientHeight,scrollH:w.scrollHeight,winH:innerHeight,wrapBottom:w.getBoundingClientRect().bottom};
    w.scrollTop=900;
    const after={thTop:th.getBoundingClientRect().top,scrolled:w.scrollTop,firstVisible:document.elementFromPoint(w.getBoundingClientRect().left+60,th.getBoundingClientRect().bottom+20).closest('tr')?.querySelector('.name-btn')?.textContent};
    return {before,after,stuck:lh.classList.contains('stuck')}});
  console.log(JSON.stringify(r));
  console.log('header not covered by toolbar even at page bottom:', r.before.thTop>=r.before.lhBottom-1);
  console.log('header stays put while data scrolls:', Math.abs(r.before.thTop-r.after.thTop)<1, '| table fits in window:', r.before.wrapBottom<=r.before.winH+1);
  if(vp.width>500){
    await p.evaluate(()=>{document.querySelector('.table-wrap').scrollLeft=0});
    await p.screenshot({path:OUT+'13-sticky-table.png'});
    // horizontal scroll keeps app column
    await p.setViewportSize({width:1000,height:800});await p.waitForTimeout(150);
    const h=await p.evaluate(()=>{const w=document.querySelector('.table-wrap');w.scrollLeft=300;const c=document.querySelector('tbody td');return {canScrollX:w.scrollWidth>w.clientWidth,firstColLeft:Math.round(c.getBoundingClientRect().left-w.getBoundingClientRect().left)}});
    console.log('horizontal:',JSON.stringify(h));
    await p.setViewportSize(vp);
    // card view: toolbar sticks under top bar
    await p.click('[data-view="grid"]');await p.waitForTimeout(150);
    await p.evaluate(()=>scrollTo(0,1400));await p.waitForTimeout(200);
    console.log('card view toolbar top:',await p.evaluate(()=>Math.round(document.getElementById('listHead').getBoundingClientRect().top)),'| stuck:',await p.evaluate(()=>document.getElementById('listHead').classList.contains('stuck')));
    await p.screenshot({path:OUT+'14-sticky-cards.png'});
    // search jumps to a row deep in table
    await p.click('[data-view="table"]');await p.evaluate(()=>scrollTo(0,0));
    await p.click('#gq');await p.keyboard.type('so 37');await p.waitForTimeout(150);await p.keyboard.press('Enter');await p.waitForTimeout(900);
    console.log('jump to row 37 visible:',await p.evaluate(()=>{const tr=[...document.querySelectorAll('tbody tr')].find(t=>t.textContent.includes('Ứng dụng số 37'));const w=document.querySelector('.table-wrap').getBoundingClientRect();const th=document.querySelector('th').getBoundingClientRect();const r=tr.getBoundingClientRect();return r.top>=th.bottom-1&&r.bottom<=w.bottom+1&&r.bottom<=innerHeight}));
  } else {
    await p.screenshot({path:OUT+'15-sticky-mobile.png'});
    console.log('mobile page overflow:',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));
  }
  console.log('errors:',errs);
}
await b.close()})();
