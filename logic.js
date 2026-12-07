export function decimal(value) {
  const text=value.trim();
  const match=/^(\d+)(?:\.(\d+))?$/.exec(text);
  if(!match)return null;
  const fraction=match[2]||'';
  return {n:BigInt(match[1]+fraction),d:10n**BigInt(fraction.length)};
}

export function quoteAt(candidate,quantity,scale) {
  const {unit,shipping,discount}=candidate;
  const active=discount&&quantity>=discount.from;
  const denominator=active?100n*discount.rate.d:1n;
  const factor=active?denominator-discount.rate.n:1n;
  const numerator=unit.n*BigInt(quantity)*factor;
  const divisor=unit.d*denominator;
  const subtotal=(2n*numerator+divisor)/(2n*divisor);
  return subtotal*scale+shipping.n*(scale/shipping.d);
}

export function compareQuotes(candidates,min,max) {
  const scale=candidates.reduce((max,item)=>item.shipping.d>max?item.shipping.d:max,1n);
  const rows=[], switches=[];
  for(let quantity=min;quantity<=max;quantity++){
    const totals=candidates.map(candidate=>quoteAt(candidate,quantity,scale));
    const low=totals.reduce((least,total)=>total<least?total:least);
    const winners=totals.flatMap((total,index)=>total===low?[index]:[]);
    const row={quantity,totals,winners};
    if(!rows.length||rows.at(-1).winners.join(',')!==winners.join(','))switches.push(row);
    rows.push(row);
  }
  return {scale,rows,switches};
}

const number=new Intl.NumberFormat('ja-JP');
export function yen(value,scale) {
  const width=String(scale).length-1;
  const fraction=String(value%scale).padStart(width,'0').replace(/0+$/,'');
  return number.format(value/scale)+(fraction?'.'+fraction:'')+' 円';
}
