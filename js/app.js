const ROOT = new URL('../', import.meta.url);
// ఇక్కడ కొత్త ఫైల్స్ పేర్లు ముందే ఇచ్చాను. ఫైల్ లేకపోతే ఆటోమేటిక్‌గా స్కిప్ అవుతుంది.
const DATA_FILES = [
 '../data/recipes-001-500.json',
 '../data/recipes-501-1000.json',
 '../data/recipes-1001-1500.json',
 '../data/recipes-1501-2000.json',
 '../data/recipes.json' // పాత ఫైల్ ఉంటే దీన్ని కూడా చదువుతుంది
];
const PAGE_SIZE = 12;
let recipes = [];
let page = 1;
let activeDiet = 'all';
let searchTerm = '';
let activeCategory = 'all';
let sortMode = 'default';

const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const esc = (v='') => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clean = v => String(v ?? '').toLowerCase().trim();
const isVeg = r => clean(r.diet).includes('veg') && !clean(r.diet).includes('non');
const isNonVeg = r => /non.?veg|nonvegetarian/.test(clean(r.diet));
const recipeUrl = r => `recipe-details.html?id=${encodeURIComponent(r.id)}`;
const pagePrefix = location.pathname.includes('/pages/') ? '../' : '';
const imgFallback = 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=800&q=75';

function card(r){
 const img = r.img || imgFallback;
 return `<article class="recipe-card"><a href="${pagePrefix}pages/recipe-details.html?id=${encodeURIComponent(r.id)}" aria-label="View ${esc(r.name)} recipe"><img src="${esc(img)}" alt="${esc(r.name)}" width="600" height="400" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${imgFallback}'"></a><div class="card-body"><div class="card-tag">${esc(r.category || 'Recipe')} · ${isVeg(r)?'Vegetarian':isNonVeg(r)?'Non-Vegetarian':'Recipe'}</div><h3><a href="${pagePrefix}pages/recipe-details.html?id=${encodeURIComponent(r.id)}">${esc(r.name)}</a></h3><p>${esc((r.description||'Discover this delicious recipe.').slice(0,105))}${(r.description||'').length>105?'…':''}</p><div class="card-meta"><span>⏱ ${esc(r.time||r.cook||'Time varies')}</span><span>🍽 ${esc(r.serves||'')}</span></div></div></article>`;
}

function renderCards(target, list, limit=PAGE_SIZE){
 const el=$(target); if(!el)return;
 el.innerHTML=list.length?list.slice(0,limit).map(card).join(''):'<div class="empty-state">No recipes found. Try another search.</div>';
}

async function load(){
 try{
  const urls = DATA_FILES.map(f => new URL(f, import.meta.url));
  const responses = await Promise.all(
   urls.map(url => fetch(url, { cache: 'default' }).catch(() => null))
  );
  const chunks = await Promise.all(
   responses.map(async res => {
    if (!res || !res.ok) return [];
    try {
     const raw = await res.json();
     return Array.isArray(raw) ? raw : (Array.isArray(raw.recipes) ? raw.recipes : []);
    } catch (err) {
     console.warn('[I AM CHEF] Invalid JSON in:', res.url, err);
     return [];
    }
   })
  );
  const merged = chunks.flat();
  const seen = new Set();
  recipes = merged.filter(r => {
   if (!r || r.id === undefined || !r.name) return false;
   const key = String(r.id);
   if (seen.has(key)) return false;
   seen.add(key);
   return true;
  });
  if (!recipes.length) {
   throw new Error('No recipe data found in any data file.');
  }
  document.dispatchEvent(new CustomEvent('recipes:ready',{detail:{count:recipes.length}}));
 }catch(error){
  console.error('[I AM CHEF]',error);
  $$('.loading-state').forEach(el=>el.textContent='Recipes could not be loaded. Check that data/recipes-001-500.json is available.');
 }
}

function initHome(){
 const featured=[...recipes].slice(0,6);
 const popular=recipes.filter(r=>r.popular===true || Number(r.views)>0).sort((a,b)=>(Number(b.views)||0)-(Number(a.views)||0));
 const latest=[...recipes].reverse();
 renderCards('#homeFeatured',featured,6);
 renderCards('#homePopular',popular.length?popular:featured,6);
 renderCards('#homeLatest',latest,6);
}

function initListing(){
 const grid=$('#recipeGrid'); if(!grid)return;
 const pageType=document.body.dataset.page;
 const search=$('#recipeSearch'), category=$('#categoryFilter'), sort=$('#sortSelect'), pagination=$('#pagination');
 const categories=[...new Set(recipes.map(r=>r.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 if(category){
  category.innerHTML='<option value="all">All categories</option>'+categories.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('');
 }
 if(pageType==='vegetarian')activeDiet='vegetarian';
 if(pageType==='non-vegetarian')activeDiet='non-vegetarian';
 if(pageType==='popular')sortMode='popular';
 if(pageType==='latest')sortMode='latest';
 function filtered(){
  let out=[...recipes];
  if(pageType==='vegetarian')out=out.filter(isVeg);
  if(pageType==='non-vegetarian')out=out.filter(isNonVeg);
  if(pageType==='popular')out=out.filter(r=>r.popular===true || Number(r.views)>0).sort((a,b)=>(Number(b.views)||0)-(Number(a.views)||0));
  if(pageType==='latest')out.reverse();
  if(activeDiet==='vegetarian')out=out.filter(isVeg);
  if(activeDiet==='non-vegetarian')out=out.filter(isNonVeg);
  if(activeCategory!=='all')out=out.filter(r=>r.category===activeCategory);
  if(searchTerm){out=out.filter(r=>[r.name,r.category,r.description,...(r.ingredients||[])].join(' ').toLowerCase().includes(searchTerm));}
  if(sortMode==='name')out.sort((a,b)=>a.name.localeCompare(b.name));
  if(sortMode==='name-desc')out.sort((a,b)=>b.name.localeCompare(a.name));
  return out;
 }
 function draw(){
  const list=filtered(), totalPages=Math.max(1,Math.ceil(list.length/PAGE_SIZE));
  page=Math.min(page,totalPages);
  const countEl=$('#resultCount');
  if(countEl){
   countEl.textContent=`Showing ${list.length?((page-1)*PAGE_SIZE+1):0}–${Math.min(page*PAGE_SIZE,list.length)} of ${list.length} recipes`;
  }
  grid.innerHTML=list.length?list.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE).map(card).join(''):'<div class="empty-state">No matching recipes. Try changing your search or filters.</div>';
  if(pagination){
   pagination.innerHTML='';
   if(totalPages>1){
    const prev=document.createElement('button');prev.textContent='← Previous';prev.disabled=page===1;prev.onclick=()=>{page--;draw();};pagination.append(prev);
    for(let n=Math.max(1,page-2);n<=Math.min(totalPages,page+2);n++){const b=document.createElement('button');b.textContent=n;b.className=n===page?'active':'';b.setAttribute('aria-label',`Page ${n}`);b.onclick=()=>{page=n;draw();};pagination.append(b);}
    const next=document.createElement('button');next.textContent='Next →';next.disabled=page===totalPages;next.onclick=()=>{page++;draw();};pagination.append(next);
   }
  }
 }
 search?.addEventListener('input',e=>{searchTerm=clean(e.target.value);page=1;draw();});
 category?.addEventListener('change',e=>{activeCategory=e.target.value;page=1;draw();});
 sort?.addEventListener('change',e=>{sortMode=e.target.value;page=1;draw();});
 $$('#dietFilters [data-diet]').forEach(btn=>btn.addEventListener('click',()=>{$$('#dietFilters .chip').forEach(b=>b.classList.remove('active'));btn.classList.add('active');activeDiet=btn.dataset.diet;page=1;draw();}));
 draw();
}

function initDetail(){
 const host=$('#recipeDetail');if(!host)return;
 const id=new URLSearchParams(location.search).get('id');
 const r=recipes.find(item=>String(item.id)===String(id));
 if(!r){host.innerHTML='<div class="empty-state"><h2>Recipe not found</h2><p>The requested recipe may have been moved or the link is incorrect.</p><a class="btn btn-primary" href="recipes.html">Browse recipes</a></div>';return;}
 document.title=`${r.name} | I AM CHEF – Premium Recipes`;
 const ingredients=(r.ingredients||[]).map(x=>`<li>${esc(x)}</li>`).join('');
 const steps=(r.steps||[]).map(x=>`<li>${esc(x)}</li>`).join('');
 const tips=(r.tips||[]).map(x=>`<li>${esc(x)}</li>`).join('');
 host.innerHTML=`<div class="detail-layout"><div><img class="detail-image" src="${esc(r.img||imgFallback)}" alt="${esc(r.name)}" width="900" height="700" onerror="this.onerror=null;this.src='${imgFallback}'"></div><div class="detail-copy"><div class="eyebrow">${esc(r.category||'Recipe')}</div><h1>${esc(r.name)}</h1><p>${esc(r.description||'')}</p><div class="detail-meta"><span class="meta-pill">Prep: ${esc(r.prep||'—')}</span><span class="meta-pill">Cook: ${esc(r.cook||'—')}</span><span class="meta-pill">Total: ${esc(r.time||'—')}</span><span class="meta-pill">Serves: ${esc(r.serves||'—')}</span></div><div class="detail-actions"><button class="btn btn-primary" id="printRecipe">Print Recipe</button><button class="btn btn-outline" id="shareRecipe">Share Recipe</button></div></div></div><section class="detail-section"><h2>Ingredients</h2><ul>${ingredients||'<li>Ingredients have not been added yet.</li>'}</ul></section><section class="detail-section"><h2>Step-by-Step Instructions</h2><ol>${steps||'<li>Cooking instructions have not been added yet.</li>'}</ol></section>${tips?`<section class="detail-section"><h2>Chef’s Tips</h2><ul>${tips}</ul></section>`:''}<section class="detail-section"><h2>More Recipes</h2><div class="recipe-grid" id="relatedRecipes"></div></section>`;
 const related=recipes.filter(x=>String(x.id)!==String(r.id)&&x.category===r.category).slice(0,3);
 renderCards('#relatedRecipes',related,3);
 $('#printRecipe')?.addEventListener('click',()=>window.print());
 $('#shareRecipe')?.addEventListener('click',async()=>{const shareData={title:r.name,text:r.description||r.name,url:location.href};try{if(navigator.share)await navigator.share(shareData);else if(navigator.clipboard){await navigator.clipboard.writeText(location.href);alert('Recipe link copied.');}}catch(e){console.info('Share cancelled',e);}});
 const schema={"@context":"https://schema.org","@type":"Recipe","name":r.name,"description":r.description||"","image":r.img?[r.img]:[],"recipeIngredient":r.ingredients||[],"recipeInstructions":(r.steps||[]).map((text,i)=>({"@type":"HowToStep","position":i+1,"text":text}))};
 const ld=document.createElement('script');ld.type='application/ld+json';ld.textContent=JSON.stringify(schema);document.head.append(ld);
}

function initNav(){
 const toggle=$('#menuToggle'),nav=$('#navLinks'),drop=$('#recipesDrop');
 toggle?.addEventListener('click',()=>{const open=nav.classList.toggle('open');toggle.setAttribute('aria-expanded',String(open));});
 drop?.querySelector('button')?.addEventListener('click',()=>{const open=drop.classList.toggle('open');drop.querySelector('button').setAttribute('aria-expanded',String(open));});
 document.addEventListener('click',e=>{if(nav?.classList.contains('open')&&!nav.contains(e.target)&&!toggle.contains(e.target)){nav.classList.remove('open');toggle.setAttribute('aria-expanded','false');}});
 const y=$('[data-year]');if(y)y.textContent=new Date().getFullYear();
}

function initContact(){
 const form=$('#contactForm');form?.addEventListener('submit',e=>{e.preventDefault();const d=new FormData(form);const subject=encodeURIComponent(d.get('subject')||'I AM CHEF website inquiry');const body=encodeURIComponent(`Name: ${d.get('name')}\nEmail: ${d.get('email')}\n\n${d.get('message')}`);$('#contactNotice').textContent='Opening your email application…';location.href=`mailto:?subject=${subject}&body=${body}`;});
}

document.addEventListener('DOMContentLoaded',async()=>{
 initNav();initContact();await load();
 const type=document.body.dataset.page;
 if(type==='home')initHome();
 else if(['all','vegetarian','non-vegetarian','popular','latest'].includes(type))initListing();
 else if(type==='detail')initDetail();
});
