/* Sphere upgrade planner: the math. The page part is in index.html (search for "Sphere planner").
   Costs and effects per level are Mudae's. How often things happen, and what a $oq or $ot is worth, are estimates. */
(function(root){
'use strict';
var COST=[200,400,600,800,1000,2000],UNLOCK=1000,SHOPSTEP=4000;
var P5=[0,3,6,9,12,15,19],P5FULL=23;           /* spheres per kakera button at each perk 5 level, and when fully upgraded */
var WORTH=[[10,.5958],[20,.2410],[35,.0788],[76,.0298],[55,.0267],[104,.0145],[90,.0099],[150,.0031],[500,.0004]]; /* perk 9 buttons: spheres, how often */
var OQ=356,OQCLICKS=10,OT=835,OTCLICKS=21;     /* average $oq and $ot, and how many spheres you click in one */
var MEGA=WORTH.reduce(function(a,w){return a+w[0]*w[1]},0);

function maxLv(p){return p<=5?6:1}
function lvCost(p,next){return p<=5?COST[next-1]:UNLOCK}
function costTo(p,from,to){var s=0;for(var l=from+1;l<=to;l++)s+=lvCost(p,l);return s}
function empty(){return [0,0,0,0,0,0,0,0,0,0]}
function spent(lv){return lv.reduce(function(a,l,i){return a+costTo(i+1,0,l)},0)}
function isFull(lv){return lv.every(function(l,i){return l>=maxLv(i+1)})}
function clamp(x){return Math.max(0,Math.min(1,x))}

/* "5 (x5), 6, 8" or "Full" -> levels. null when it is not a perk list. */
function parsePerks(t){
  t=t.trim();
  if(/^full$/i.test(t))return [6,6,6,6,6,1,1,1,1,1];
  var lv=empty(),bits=t.split(',');
  for(var i=0;i<bits.length;i++){
    var m=bits[i].trim().match(/^(10|[1-9])(?:\s*\(?\s*[x\u00d7]\s*(\d)\s*\)?)?$/i);if(!m)return null;
    var p=+m[1];lv[p-1]=Math.min(maxLv(p),lv[p-1]+(m[2]?+m[2]:1));
  }
  return lv;
}
function showPerks(lv){
  if(isFull(lv))return 'Full';
  return lv.map(function(l,i){return l?(i+1)+(l>1?' (x'+l+')':''):''}).filter(Boolean).join(', ');
}
/* One pasted line -> {head, sp, lv, owned}. Lines without spheres keep empty levels. */
function parseLine(line){
  var m=line.replace(/[*`]/g,'').match(/^(.*?)\s*\u00b7\s*([\d][\d.,]*)\s*(?:<?:?sp(?:\w*:\d+>|:)?)\s*(?:[-\u2013\u2014]\s*(.*))?$/i);
  var o={head:line.trim(),sp:null,lv:empty(),bad:false,owned:line.indexOf('\u2705')>-1};
  if(m){
    o.head=m[1].trim();o.sp=parseInt(m[2].replace(/[.,]/g,''),10);
    var lv=m[3]?parsePerks(m[3]):null;
    if(lv){o.lv=lv;o.bad=spent(lv)!==o.sp}else o.bad=o.sp>0;
  }
  return o;
}
/* $shop text -> {lv:[10 levels], sp}. lv is null when the ten levels are not all there. */
function parseShop(t){
  t=t.replace(/[*`]/g,'');
  var tags=t.match(/\[\s*(?:LVL\s*\d+|MAX)\s*\]/gi)||[],s=t.match(/You have\s+([\d.,]+)/i);
  return {n:tags.length,sp:s?parseInt(s[1].replace(/[.,]/g,''),10):null,
    lv:tags.length===10?tags.map(function(x){return /max/i.test(x)?10:Math.min(10,parseInt(x.match(/\d+/)[0],10))}):null};
}

/* ---- spheres per day ---- */
var memo={};
function buttons(r,c,bonus){ /* best use of c clicks on r sphere buttons that come one at a time */
  var M=memo[c+'|'+bonus],k=Math.ceil(r);
  if(!M)M=memo[c+'|'+bonus]={T:[new Array(c+1).fill(0)],ev:WORTH.map(function(w){return (w[0]+bonus)*(1+(c-10)*.1)+(OQ+OQCLICKS*bonus)/7})}; /* 1 in 7 also gives a $oq */
  var T=M.T,ev=M.ev;
  while(T.length<=k){
    var prev=T[T.length-1],row=[0];
    for(var j=1;j<=c;j++){var v=0;for(var i=0;i<ev.length;i++)v+=WORTH[i][1]*Math.max(ev[i]+prev[j-1],prev[j]);row.push(v)}
    T.push(row);
  }
  var a=T[Math.floor(r)][c],b=T[k][c];return a+(b-a)*(r-Math.floor(r));
}
function tally(chars){
  var a={n9:0,n10:0,n2:0,full:0,k:[0,0,0,0,0,0,0,0]};
  chars.forEach(function(c){count(a,c.lv,1)});return a;
}
function count(a,lv,d){
  var f=isFull(lv);
  if(lv[8])a.n9+=d;if(lv[9])a.n10+=d;if(lv[1]>=5)a.n2+=d;if(f)a.full+=d;
  if(lv[7])a.k[f?7:lv[4]]+=d;
}
function income(a,shop,o){
  var oq=OQ+OQCLICKS*o.bonus,ot=OT+OTCLICKS*o.bonus,s=shop,r={};
  r.p9=a.n9?buttons(a.n9*o.p,10+s[8],o.bonus):0;
  var left=o.clicks,used=0,sp=0;
  for(var l=7;l>=0&&left>1e-9;l--){var t=Math.min(left,a.k[l]*4*o.p);sp+=t*(l===7?P5FULL:P5[l]);used+=t;left-=t}
  r.p5=used?sp/used*(Math.min(used,40)+2*Math.max(0,used-40)):0;
  r.s5=r.p5*s[4]*.00014*ot;
  var n=a.n10;
  r.p10=Math.min(n,100)*20+Math.min(Math.max(n-100,0),100)*8+Math.min(Math.max(n-200,0),100)*4+Math.max(n-300,0)*2
    +(Math.min(n,100)*.01+Math.min(Math.max(n-100,0),400)*.005)*oq;
  r.s10=s[9]*.0025*Math.min(a.full,120)*ot;
  var ps=1-Math.pow(.98,o.rolls),e=0,f=1;
  for(var k=1;k<=5;k++){e+=Math.pow(ps,k)*f;f*=clamp((a.n2-100*(k-1))/100)}
  r.s2=e*3*s[1]*MEGA;
  r.total=r.p9+r.p5+r.s5+r.p10+r.s10+r.s2;
  return r;
}

/* ---- what can be bought next ---- */
function plus(lv,to){var n=lv.slice();for(var p in to)n[p-1]=Math.max(n[p-1],to[p]);return n}
function price(a,b){return b.reduce(function(s,l,i){return s+costTo(i+1,a[i],l)},0)}
function moves(lv,shop){
  var out=[];
  function add(to,label){var n=plus(lv,to);if(price(lv,n)>0)out.push({lv:n,to:to,label:label})}
  if(!lv[8])add({9:1},'Perk 9');
  if(!lv[9])add({10:1},'Perk 10');
  for(var l=1;l<=6;l++)if(l>lv[4]||!lv[7])if(l>=lv[4])add({8:1,5:l},lv[7]?'Perk 5 to level '+l:l>lv[4]?'Perk 8, and perk 5 to level '+l:'Perk 8');
  if(shop&&shop[1]&&lv[1]<5)add({2:5},'Perk 2 to level 5');
  add({1:6,2:6,3:6,4:6,5:6,6:1,7:1,8:1,9:1,10:1},'Fully upgrade');
  return out;
}
function planSpheres(chars,shop,budget,o){
  chars=chars.map(function(c){return {name:c.name,id:c.id,lv:c.lv.slice()}});
  var hasShop=!!shop;shop=shop?shop.slice():empty();
  var a=tally(chars),start=income(a,shop,o),now=start.total,buy=[],later=[],left=budget,need=null,over=false;
  for(var step=0;step<3000&&later.length<6;step++){
    var best=null,seen={};
    chars.forEach(function(c){
      var sig=c.lv.join('');if(seen[sig])return;seen[sig]=1;
      count(a,c.lv,-1);
      moves(c.lv,hasShop?shop:null).forEach(function(m){
        count(a,m.lv,1);var gain=income(a,shop,o).total-now;count(a,m.lv,-1);
        cand({c:c,lv:m.lv,label:m.label,cost:price(c.lv,m.lv),gain:gain});
      });
      count(a,c.lv,1);
    });
    if(hasShop)[2,5,9,10].forEach(function(p){
      if(shop[p-1]>=10)return;
      shop[p-1]++;var gain=income(a,shop,o).total-now;shop[p-1]--;
      cand({shop:p,level:shop[p-1]+1,label:'$shop perk '+p+' to level '+(shop[p-1]+1),cost:SHOPSTEP*(shop[p-1]+1),gain:gain});
    });
    if(!best)break;
    if(!over&&best.cost>left){over=true;need=best.cost-left}
    if(over){
      var g=later[later.length-1];
      if(!g||g.label!==best.label){if(later.length===5)break;later.push(g=row(best))}
      put(g,best);
    }else{
      left-=best.cost;
      var b=buy.filter(function(x){return x.label===best.label})[0];if(!b)buy.push(b=row(best));
      put(b,best);
    }
    if(best.c){count(a,best.c.lv,-1);best.c.lv=best.lv;count(a,best.lv,1)}else shop[best.shop-1]++;
    now=income(a,shop,o).total;
    if(!over)var bought={chars:chars.map(function(c){return {id:c.id,name:c.name,lv:c.lv.slice()}}),shop:shop.slice(),total:now};
  }
  return {buy:buy,later:later,left:left,need:need,from:start,to:bought?bought.total:start.total,after:bought||null};
  function cand(m){if(m.gain<.01)return;m.r=m.gain/m.cost;if(!best||m.r>best.r*1.0000001)best=m}
}
/* A row of the plan holds one item per character (or one $shop level). d says which perks change: {perk:[from,to]}. */
function row(m){return {label:m.label,shop:m.shop||0,items:[],cost:0,gain:0}}
function put(g,m){
  var d={};
  if(m.c)m.lv.forEach(function(l,i){if(l>m.c.lv[i])d[i+1]=[m.c.lv[i],l]});else d[m.shop]=[m.level-1,m.level];
  g.items.push({name:m.c?m.c.name:'',shop:!m.c,d:d,cost:m.cost});g.cost+=m.cost;g.gain+=m.gain;
}

/* Perks the player picked, in their order. deep: finish one character before the next. */
function planPicked(chars,perks,budget,deep){
  chars=chars.map(function(c){return {name:c.name,id:c.id,lv:c.lv.slice()}});
  var buy=[],left=budget,next=null,rest=0;
  function add(list,c,p,from,to,cost){
    var label='Perk '+p+(p<6?' to level '+to:''),g=list[list.length-1],d={};d[p]=[from,to];
    if(!g||g.label!==label)list.push(g={label:label,shop:0,items:[],cost:0});
    g.items.push({name:c.name,shop:false,d:d,cost:cost});g.cost+=cost;
  }
  function each(c,p){
    var from=c.lv[p-1],cost=0;
    while(c.lv[p-1]<maxLv(p)){
      var x=lvCost(p,c.lv[p-1]+1);
      if(next||x>left){
        rest+=costTo(p,c.lv[p-1],maxLv(p));
        if(!next){next=[];next.need=x-left;add(next,c,p,c.lv[p-1],c.lv[p-1]+1,x)}
        break;
      }
      c.lv[p-1]++;left-=x;cost+=x;
    }
    if(cost)add(buy,c,p,from,c.lv[p-1],cost);
  }
  if(deep)chars.forEach(function(c){perks.forEach(function(p){each(c,p)})});
  else perks.forEach(function(p){chars.forEach(function(c){each(c,p)})});
  return {buy:buy,later:next||[],left:left,need:next?next.need:null,rest:rest,after:buy.length?{chars:chars}:null};
}

/* Items still to buy -> commands. */
function commands(items,limit){
  var at={},list=[];
  items.forEach(function(it){
    if(it.shop)return;
    var c=at['$'+it.name],ps=Object.keys(it.d);
    if(!c)list.push(c=at['$'+it.name]={name:it.name,add:empty(),whole:false});
    ps.forEach(function(p){c.add[p-1]+=it.d[p][1]-it.d[p][0]});
    if(ps.length>1)c.whole=true;
  });
  return build(list,limit);
}
/* [{name, add: levels to buy per perk, whole: keep its perks in one command}] -> [{names, n, perk, text}].
   Mudae's formats: "$oiy name $5$5$8" is one character with any perks, "$oic name $ name $ 8" is several characters with ONE perk.
   Whether $oic buys more than one level is unknown, so it is only used for perks 6 to 10, and only where it takes fewer commands. */
function build(list,limit){
  var sets={},on={},by={},out=[],one=[];
  function perks(c){var r=[];c.add.forEach(function(l,k){if(l>0)r.push(k+1)});return r}
  function single(c){return !c.whole&&perks(c).every(function(p){return p>5})}
  list=list.filter(function(c){return perks(c).length});
  list.forEach(function(c){if(single(c)){var s=perks(c).join();sets[s]=(sets[s]||0)+1}});
  for(var s in sets)if(s.split(',').length<sets[s])s.split(',').forEach(function(p){on[p]=1});
  list.forEach(function(c){
    var ps=perks(c);
    if(single(c)&&ps.every(function(p){return on[p]}))ps.forEach(function(p){(by[p]=by[p]||[]).push(c.name)});
    else one.push(c);
  });
  for(var p in by)split(by[p],limit,'$oic ',' $ '+p).forEach(function(x){
    if(x.n===1)x.text='$oiy '+x.names[0]+' $'+p;
    x.perk=+p;out.push(x);
  });
  one.forEach(function(c){
    var t='';c.add.forEach(function(l,k){for(var x=0;x<l;x++)t+='$'+(k+1)});
    out.push({n:1,names:[c.name],perk:0,text:'$oiy '+c.name+' '+t});
  });
  return out;
}
/* Names joined with $, in as many commands as Discord's message limit needs. */
function split(names,limit,head,tail){
  var out=[],set=[];limit=limit||2000;
  function text(l){return head+l.join(' $ ')+tail}
  function flush(){if(set.length)out.push({n:set.length,names:set,text:text(set)});set=[]}
  names.forEach(function(n){if(set.length&&text(set.concat(n)).length>limit)flush();set.push(n)});
  flush();return out;
}
root.SpherePlanner={maxLv:maxLv,lvCost:lvCost,spent:spent,parsePerks:parsePerks,showPerks:showPerks,parseLine:parseLine,parseShop:parseShop,
  tally:tally,income:income,planSpheres:planSpheres,planPicked:planPicked,commands:commands,build:build,split:split,isFull:isFull};
})(typeof self!=='undefined'?self:this);
