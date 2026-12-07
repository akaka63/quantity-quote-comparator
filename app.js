import {el,escape,fieldError} from './ui.js';
import {compareQuotes,decimal,yen} from './logic.js';

function candidate({name='',unit='',shipping='0'}={}) {
  return `<fieldset class="candidate"><legend>見積もり候補</legend>
    <div class="fields">
      <label>候補名<input data-name value="${escape(name)}" maxlength="45"><span class="error"></span></label>
      <label>税込単価（円）<input data-unit inputmode="decimal" value="${unit}"><span class="error"></span></label>
      <label>固定送料（円）<input data-shipping inputmode="decimal" value="${shipping}"><span class="error"></span></label>
      <label>割引の開始数量<input data-threshold type="number" min="1" max="10000" placeholder="任意"><span class="error"></span></label>
      <label>割引率（%）<input data-rate inputmode="decimal" placeholder="任意"><span class="error"></span></label>
    </div><button type="button" data-remove>この候補を削除</button></fieldset>`;
}
el('#app').innerHTML=`<form class="panel" novalidate>
  <div class="row between"><h2>見積もり条件</h2><button id="add" type="button">候補を追加</button></div>
  <div id="candidates">${candidate({name:'A',unit:'100',shipping:'500'})}${candidate({name:'B',unit:'120',shipping:'0'})}</div>
  <div class="fields quantity">
    <label>最小数量<input id="min" type="number" min="1" max="10000" value="20"><span class="error"></span></label>
    <label>最大数量<input id="max" type="number" min="1" max="10000" value="30"><span class="error"></span></label>
  </div><p class="error" id="candidates-error" aria-live="polite"></p><button class="primary">比較する</button>
</form>
<div class="grid work"><section class="panel"><h2>最安候補の切り替わり</h2><div id="switches" aria-live="polite"></div></section>
<section class="panel"><h2>数量別の比較</h2><p id="status" aria-live="polite"></p><div id="table"></div></section></div>`;
const form=el('form'), holder=el('#candidates'), min=el('#min'), max=el('#max');
const integer=(value)=>Number.isInteger(value)&&value>=1&&value<=10000;
let comparison, names, page=0;
const perPage=50;
form.addEventListener('click',event=>{
  if(event.target.id==='add'){
    holder.insertAdjacentHTML('beforeend',candidate());
    el('[data-name]',holder.lastElementChild).focus();
  }
  if(event.target.matches('[data-remove]')){
    event.target.closest('fieldset').remove();el('#add').focus();
  }
});
form.addEventListener('input',event=>{if(event.target.matches('input'))fieldError(event.target,'');});
form.addEventListener('submit',event=>{
  event.preventDefault();
  let invalid=false;
  const check=(control,message)=>{fieldError(control,message);if(message)invalid=true;};
  const from=Number(min.value),to=Number(max.value);
  check(min,integer(from)?'':'1〜10,000個で入力してください。');
  check(max,!integer(to)?'1〜10,000個で入力してください。':to<from?'最小数量以上にしてください。':'');
  const candidates=[...holder.children].map(item=>{
    const name=el('[data-name]',item),unit=el('[data-unit]',item),shipping=el('[data-shipping]',item);
    const threshold=el('[data-threshold]',item),rate=el('[data-rate]',item);
    const unitValue=decimal(unit.value),shipValue=decimal(shipping.value),rateValue=decimal(rate.value);
    const discount=Boolean(threshold.value.trim()||rate.value.trim());
    check(name,name.value.trim()?'':'候補名を入力してください。');
    check(unit,unitValue?'':'0以上の金額を入力してください。');
    check(shipping,shipValue?'':'0以上の金額を入力してください。');
    check(threshold,discount&&!integer(Number(threshold.value))?'1〜10,000個で入力してください。':'');
    check(rate,discount&&(!rateValue||rateValue.n>100n*rateValue.d)?'0〜100%で入力してください。':'');
    return {name:name.value.trim(),unit:unitValue,shipping:shipValue,discount:discount?{from:Number(threshold.value),rate:rateValue}:null};
  });
  el('#candidates-error').textContent=candidates.length?'':'候補を1件以上追加してください。';
  if(invalid||!candidates.length){
    el('#status').textContent='比較条件を確認してください。';el('#table').replaceChildren();el('#switches').replaceChildren();comparison=null;return;
  }
  comparison=compareQuotes(candidates,from,to);
  names=candidates.map(item=>item.name);page=0;
  const {switches}=comparison;
  el('#switches').innerHTML=switches.map((item,i)=>{
    const end=i+1<switches.length?switches[i+1].quantity-1:to;
    const range=item.quantity===end?item.quantity:item.quantity+'〜'+end;
    return `<div class="switch"><button data-quantity="${item.quantity}">${range}個</button><span>${winnerNames(item)}</span></div>`;
  }).join('');
  render();
});
const winnerNames=row=>row.winners.map(index=>escape(names[index])).join('、');
el('#switches').addEventListener('click',event=>{
  const value=Number(event.target.dataset.quantity);
  if(!value||!comparison)return;
  page=Math.floor((value-comparison.rows[0].quantity)/perPage);
  render();el('#row-'+value)?.focus();
});
el('#table').addEventListener('click',event=>{
  if(!comparison)return;
  const change=Number(event.target.dataset.page);
  if(!change)return;
  page=Math.max(0,Math.min(Math.ceil(comparison.rows.length/perPage)-1,page+change));
  render();el('#quantity-table')?.focus();
});
function render(){
  const {rows,scale}=comparison;
  const visible=rows.slice(page*perPage,(page+1)*perPage);
  el('#status').textContent=visible[0].quantity+'〜'+visible.at(-1).quantity+'個を表示（全'+rows.length+'数量）';
  el('#table').innerHTML=`<div class="scroll" tabindex="0" id="quantity-table" aria-label="数量別の見積もり"><table>
    <thead><tr><th>数量</th>${names.map(name=>'<th>'+escape(name)+'</th>').join('')}<th>最安候補</th></tr></thead>
    <tbody>${visible.map(row=>`<tr tabindex="-1" id="row-${row.quantity}"><th scope="row">${row.quantity}個</th>${row.totals.map((total,i)=>`<td class="${row.winners.includes(i)?'lowest':''}">${yen(total,scale)}</td>`).join('')}<td>${winnerNames(row)}</td></tr>`).join('')}</tbody>
  </table></div><div class="row pagination"><button data-page="-1" ${page===0?'disabled':''}>前の50件</button>
    <button data-page="1" ${(page+1)*perPage>=rows.length?'disabled':''}>次の50件</button></div>`;
}
form.requestSubmit();
