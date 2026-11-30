// A merchant composes a page tool from catalog selection, checklists, notes and cart actions.
export const defaultKit = {
  page:'product',title:'Monte seu kit',
  blocks:[{type:'catalog',label:'Escolha os itens e as quantidades'},{type:'total',label:'Total do kit'},{type:'add',label:'Adicionar kit à sacola'}]
}
const money = n => (n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
export function mergeSelection(cart, selected, catalog, limit = 100) {
  if (!selected.length) throw Error('Selecione pelo menos um item disponível.')
  const merged = new Map(cart.map(x=>[x.id,x.qty]))
  const seen = new Set()
  for (const {id,qty} of selected) {
    const product = catalog.find(p=>p.id===id), total=(merged.get(id)||0)+qty
    if (!product || seen.has(id) || !Number.isInteger(qty) || qty<1 || total>Math.min(limit,product.stock))
      throw Error('Confira as quantidades e o estoque. O kit inteiro precisa estar disponível.')
    seen.add(id); merged.set(id,total)
  }
  if (merged.size>100) throw Error('A sacola aceita até 100 itens diferentes.')
  return [...merged].map(([id,qty])=>({id,qty}))
}
export function mountPageTool(host,feature,products,used,apply) {
  const root=document.createElement('section')
  root.className='vjh-page-tool'
  function node(tag,label) { const el=document.createElement(tag); if(label!==undefined)el.textContent=label;return el }
  const chosen=new Map(), rows=[], totals=[], buttons=[]
  const status=node('p'); status.setAttribute('role','status')
  function refresh(){
    let sum=0
    for(const {p,box,qty} of rows){
      const remaining=Math.max(0,Math.min(100,p.stock)-(used[p.id]||0))
      qty.max=String(remaining); box.disabled=!remaining
      if(!remaining){box.checked=false;chosen.delete(p.id)}
      qty.disabled=!box.checked
      if(box.checked){chosen.set(p.id,qty.valueAsNumber);if(Number.isInteger(qty.valueAsNumber))sum+=p.price*qty.valueAsNumber}
    }
    for(const t of totals)t.textContent=money(sum)
    for(const b of buttons)b.disabled=!chosen.size || rows.some(r=>r.box.checked && !r.qty.validity.valid)
  }
  root.append(node('h2',feature.title))
  for(const part of feature.blocks) {
    if(part.type==='note'){root.append(node('p',part.label));continue}
    if(part.type==='checklist'){
      const group=node('fieldset');group.append(node('legend',part.label))
      for(const text of part.items||[]){const label=node('label'),box=node('input');box.type='checkbox';label.append(box,document.createTextNode(text));group.append(label)}
      root.append(group);continue
    }
    if(part.type==='catalog'){
      const group=node('fieldset');group.append(node('legend',part.label))
      for(const p of products){
        const row=node('div'),label=node('label'),box=node('input'),qty=node('input')
        row.className='vjh-kit-row';box.type='checkbox';box.dataset.item=p.id
        qty.type='number';qty.min='1';qty.step='1';qty.required=true;qty.value='1';qty.setAttribute('aria-label','Quantidade de '+p.name)
        label.append(box,document.createTextNode(p.name));row.append(label,node('span',p.stock?money(p.price):'Sem estoque'),qty)
        box.onchange=()=>{if(!box.checked)chosen.delete(p.id);status.textContent='';refresh()};qty.oninput=refresh
        rows.push({p,box,qty});group.append(row)
      }
      if(!products.length)group.append(node('p','Nenhum item disponível.'))
      root.append(group);continue
    }
    if(part.type==='total'){const line=node('p',part.label+' '),v=node('strong');line.append(v);root.append(line);totals.push(v)}
    if(part.type==='add'){
      const b=node('button',part.label);b.type='button';buttons.push(b)
      b.onclick=()=>{try{
        const items=[...chosen].map(([id,qty])=>({id,qty}))
        apply(items)
        for(const {box} of rows)box.checked=false
        chosen.clear();refresh();status.textContent='Kit adicionado à sacola.'
      }catch(e){status.textContent=e.message}}
      root.append(b)
    }
  }
  root.append(status);host.replaceChildren(root);refresh()
  return nextUsed=>{used=nextUsed;refresh()}
}
