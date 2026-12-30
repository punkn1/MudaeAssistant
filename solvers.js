/* Ourosphere minigame solvers for Mudae Assistant: Chest ($oc), Quest ($oq), Trace ($ot), Harvest ($oh).
   This file has only the math. index.html runs it as a Web Worker so the page stays responsive, and
   falls back to loading it as a normal script when workers are blocked (for example from file://).
   Cells are numbered 0 to 24, left to right, top to bottom.
   How often each color turns up in Harvest and Trace comes from the counts published at
   https://github.com/colblitz/mudae-sphere-games-evaluation */
(function(root){
'use strict';
var VAL={B:10,T:20,G:35,Y:55,O:90,L:76,D:104,R:150,W:500,P:5};
var RED4=0.9*VAL.R+0.1*VAL.W; /* Quest: the 4th purple turns red, or rainbow about 1 time in 10 */
var now=typeof performance!=='undefined'?function(){return performance.now()}:Date.now;

/* ============ Chest: exact solution ============
   Red is equally likely in the 24 non-center cells. Around it: 2 orange among its side neighbors, 3 yellow on
   its diagonals, 4 green in its row and column, teal on what is left of those lines, blue elsewhere. */
var OCC='BTGYOR',GN=0,GD=1,GF=2,GO=3,GR=4;
var ocGrp=[],ocPo=[],ocPd=[];
for(var r=0;r<25;r++){
  var g=[],po=0,pd=0;
  for(var x=0;x<25;x++){
    var dr=Math.abs((r/5|0)-(x/5|0)),dc=Math.abs(r%5-x%5),k=x===r?GR:dr+dc===1?GO:dr*dc===0?GF:dr===dc?GD:GN;
    if(k===GO)po++;if(k===GD)pd++;g.push(k);
  }
  ocGrp.push(g);ocPo.push(po);ocPd.push(pd);
}
/* chance of color c at x when red is at r. s holds what is already seen: orange, side cells, green, line cells that are not orange, yellow, diagonal cells */
function ocP(r,x,c,s){
  var g=ocGrp[r][x],q;
  if(g===GR)return c===5?1:0;
  if(c===5)return 0;
  if(g===GN)return c===0?1:0;
  if(g===GD){q=(3-s[4])/(ocPd[r]-s[5]);return c===3?q:c===1?1-q:0}
  var gq=6-s[3]>0?(4-s[2])/(6-s[3]):0;
  if(g===GF)return c===2?gq:c===1?1-gq:0;
  q=(2-s[0])/(ocPo[r]-s[1]);
  return c===4?q:c===2?(1-q)*gq:c===1?(1-q)*(1-gq):0;
}
function ocSee(r,x,c,s){
  var g=ocGrp[r][x],t=s.slice();
  if(g===GD){t[5]++;if(c===3)t[4]++}
  else if(g===GF){t[3]++;if(c===2)t[2]++}
  else if(g===GO){t[1]++;if(c===4)t[0]++;else{t[3]++;if(c===2)t[2]++}}
  return t;
}
function ocStep(bel,x,c){
  var out=[],tot=0;
  bel.forEach(function(b){var p=ocP(b.r,x,c,b.s);if(p>1e-12){out.push({r:b.r,w:b.w*p,s:ocSee(b.r,x,c,b.s)});tot+=b.w*p}});
  out.forEach(function(b){b.w/=tot});
  return {p:tot,bel:out};
}
var ocVals=[10,20,35,55,90,150],ocMemo=new Map();
function ocKey(cl){return cl.map(function(a){return a[0]*6+a[1]+1}).sort(function(a,b){return a-b}).reduce(function(k,v){return k*151+v},0)}
function ocCells(bel,cl,k){
  var res=[],used=0;cl.forEach(function(a){used|=1<<a[0]});
  for(var x=0;x<25;x++){
    if(used>>x&1)continue;
    var p=[0,0,0,0,0,0],i,c;
    for(i=0;i<bel.length;i++)for(c=0;c<6;c++)p[c]+=bel[i].w*ocP(bel[i].r,x,c,bel[i].s);
    var ev=0;
    for(c=0;c<6;c++)if(p[c]>1e-12){ev+=p[c]*ocVals[c];if(k>1)ev+=p[c]*ocV(null,cl.concat([[x,c]]),k-1,bel,x,c)}
    res.push({x:x,ev:ev,p:p});
  }
  return res;
}
function ocV(bel,cl,k,par,x,c){
  var key=ocKey(cl)*6+k,v=ocMemo.get(key);
  if(v!==undefined)return v;
  if(!bel)bel=ocStep(par,x,c).bel;
  v=0;ocCells(bel,cl,k).forEach(function(o){if(o.ev>v)v=o.ev});
  ocMemo.set(key,v);
  return v;
}
function ocBelief(cl){
  var bel=[];
  for(var r=0;r<25;r++)if(r!==12)bel.push({r:r,w:1/24,s:[0,0,0,0,0,0]});
  for(var i=0;i<cl.length;i++){bel=ocStep(bel,cl[i][0],cl[i][1]).bel;if(!bel.length)return null}
  return bel;
}
function solveChest(cells){
  var cl=[];cells.forEach(function(c,i){if(c)cl.push([i,OCC.indexOf(c)])});
  var left=5-cl.length,bel=ocBelief(cl);
  if(!bel)return {error:1};
  if(left<=0)return {over:1};
  if(ocMemo.size>600000)ocMemo.clear();
  if(!cl.length){ /* worked out once: these four cells tie for the best opening */
    var o=ocCells(bel,cl,1);o.forEach(function(a){a.ev=null});
    return {left:left,best:6,ev:OC_OPEN,cells:o.map(function(a){return ocOut(a)}),reds:24};
  }
  var res=ocCells(bel,cl,left),best=res[0];
  res.forEach(function(a){if(a.ev>best.ev+1e-9)best=a});
  return {left:left,best:best.x,ev:best.ev,cells:res.map(ocOut),reds:bel.length};
}
var OC_OPEN=344.7;
function ocOut(a){var p={};a.p.forEach(function(q,c){if(q>1e-9)p[OCC[c]]=q});return {x:a.x,ev:a.ev,p:p}}

/* ============ Quest and Trace: search over every board that still fits ============
   A set of boards is split by what each click could show. A fast rule of thumb plays every board to the end,
   and each possible next click is scored by how well that goes. Small sets get a deeper search. */
function Search(game,n,data,w){
  this.g=game;this.n=n;this.d=data;this.w=w;
  this.idx=new Int32Array(n*32);this.tmp=new Int32Array(n);
  this.stop=Infinity;
}
Search.prototype.counts=function(from,to,mask){
  var K=this.g.K,c=new Float64Array(25*K),d=this.d,w=this.w,ix=this.idx,cells=[],i,j;
  for(i=0;i<25;i++)if(!(mask>>i&1))cells.push(i);
  var m=cells.length;
  for(i=from;i<to;i++){var b=ix[i],o=b*25,q=w[b];for(j=0;j<m;j++){var x=cells[j];c[x*K+d[o+x]]+=q}}
  return {c:c,cells:cells};
};
/* sorts idx[from,to) into groups by the color at x; returns the group ends */
Search.prototype.split=function(from,to,x){
  var K=this.g.K,n=new Int32Array(K+1),d=this.d,ix=this.idx,t=this.tmp,i,c;
  for(i=from;i<to;i++)n[d[ix[i]*25+x]+1]++;
  for(c=0;c<K;c++)n[c+1]+=n[c];
  var at=n.slice();
  for(i=from;i<to;i++){var b=ix[i];t[at[d[b*25+x]]++]=b}
  for(i=0;i<to-from;i++)ix[from+i]=t[i];
  return n;
};
Search.prototype.total=function(from,to){var s=0;for(var i=from;i<to;i++)s+=this.w[this.idx[i]];return s};
/* expected reward summed over the boards in the group, when playing on with search depth dep */
Search.prototype.value=function(from,to,st,dep){
  var g=this.g,v=0,i;
  if(g.known(st)||to-from===1){for(i=from;i<to;i++)v+=this.w[this.idx[i]]*g.oracle(this.d,this.idx[i]*25,st);return v}
  if(g.over(st)||st.mask===0x1ffffff)return 0;
  var q=this.counts(from,to,st.mask),tot=this.total(from,to),r=g.rank(q.c,q.cells,tot,st);
  if(dep>0&&!r.sure&&to-from<=g.deep[dep]){
    var best=-1,n=Math.min(r.list.length,g.wide[dep]);
    for(i=0;i<n;i++){v=this.click(from,to,st,r.list[i].x,dep-1);if(v>best)best=v}
    return best;
  }
  return this.click(from,to,st,r.list[0].x,dep);
};
Search.prototype.click=function(from,to,st,x,dep){
  var g=this.g,at=this.split(from,to,x),v=0;
  for(var c=0;c<g.K;c++)if(at[c+1]>at[c]){
    var s=g.next(st,x,c);
    v+=g.reward(c,st)*this.total(from+at[c],from+at[c+1])+(s?this.value(from+at[c],from+at[c+1],s,dep):0);
  }
  return v;
};
Search.prototype.root=function(st,ms){
  var g=this.g,n=this.n,i,t0=now(),self=this;
  for(i=0;i<n;i++)this.idx[i]=i;
  var q=this.counts(0,n,st.mask),tot=this.total(0,n),r=g.rank(q.c,q.cells,tot,st),ev={};
  if(r.sure&&n>1){ev[r.list[0].x]=this.click(0,n,st,r.list[0].x,n<=g.deep[1]?1:0)/tot}
  else for(var dep=0;dep<=2;dep++){
    var t1=now(),e2={};
    if(dep&&n>g.deep[dep]*6)break;
    r.list.forEach(function(a){e2[a.x]=self.click(0,n,st,a.x,dep)/tot});
    ev=e2;
    if((now()-t1)*(dep?12:30)>ms-(now()-t0))break;
  }
  var best=null;
  r.list.forEach(function(a){if(ev[a.x]!==undefined&&(best===null||ev[a.x]>ev[best]+1e-9))best=a.x});
  return {best:best,ev:ev[best],sure:r.sure,cells:q.cells.map(function(x){
    var p={};for(var c=0;c<g.K;c++){var z=q.c[x*g.K+c]/tot;if(z>1e-9)p[g.C[c]]=z}
    return {x:x,ev:ev[x]===undefined?null:ev[x],p:p};
  })};
};
function info(c,o,K,tot){var h=0;for(var k=0;k<K;k++){var p=c[o+k]/tot;if(p>1e-12)h-=p*Math.log(p)}return h*1.4427}
function byScore(a,b){return b.s-a.s||a.x-b.x}
function maskOf(cells){var m=0;cells.forEach(function(c,i){if(c)m|=1<<i});return m}

/* ---- Quest: 4 hidden purples (free clicks), other colors count the purples touching them ---- */
var OQ={K:6,C:'BTGYOP',V:[10,20,35,55,90,5],deep:[0,700,60],wide:[0,8,6],bonus:[80,125,185],lam:14,
  known:function(st){return st.p>=3},over:function(st){return st.k<=0},
  reward:function(c){return this.V[c]},
  next:function(st,x,c){return {mask:st.mask|1<<x,k:c===5?st.k:st.k-1,p:c===5?st.p+1:st.p}},
  oracle:function(d,o,st){ /* everything is known: take the free purples, the red, then the best of the rest */
    var k=st.k,v=0,n=[0,0,0,0,0,0],i;
    if(k<=0)return 0;
    for(i=0;i<25;i++)if(!(st.mask>>i&1))n[d[o+i]]++;
    if(n[5]){v+=5*(n[5]-1)+RED4;k--}
    for(i=4;i>=0&&k>0;i--){var t=Math.min(k,n[i]);v+=t*this.V[i];k-=t}
    return v;
  },
  rank:function(c,cells,tot,st){
    var out=[],self=this;
    cells.forEach(function(x){
      var o=x*6,p=c[o+5]/tot,e=0,k;
      for(k=0;k<6;k++)e+=c[o+k]/tot*self.V[k];
      out.push({x:x,s:p>1-1e-9?1e6:e+p*self.bonus[st.p]+(st.k>1?self.lam*info(c,o,6,tot):0)});
    });
    out.sort(byScore);
    return {list:out,sure:out[0].s===1e6};
  }
};
var oqBoards=null;
function oqAll(){
  if(oqBoards)return oqBoards;
  var nb=[],i,j,B=[];
  for(i=0;i<25;i++){nb.push([]);for(j=0;j<25;j++)if(i!==j&&Math.abs((i/5|0)-(j/5|0))<2&&Math.abs(i%5-j%5)<2)nb[i].push(j)}
  for(var a=0;a<22;a++)for(var b=a+1;b<23;b++)for(var c=b+1;c<24;c++)for(var d=c+1;d<25;d++){
    var t=new Uint8Array(25);
    [a,b,c,d].forEach(function(p){nb[p].forEach(function(q){t[q]++})});
    t[a]=t[b]=t[c]=t[d]=5;B.push(t);
  }
  return oqBoards=B;
}
function solveQuest(cells,ms){
  var paid=0,p=0,red=-1,i;
  cells.forEach(function(c,i){if(!c)return;if(c==='P')p++;else paid++;if(c==='R'||c==='W')red=i});
  var fit=oqAll().filter(function(b){
    for(i=0;i<25;i++)if(cells[i]&&(cells[i]==='R'||cells[i]==='W'?b[i]!==5:OQ.C[b[i]]!==cells[i]))return false;
    return true;
  });
  if(!fit.length||p>3||(red>=0&&p<3))return {error:1};
  var left=7-paid;
  if(left<=0)return {over:1};
  if(!paid&&!p)return {left:left,best:7,ev:null,boards:fit.length,cells:oqOpen(fit)};
  var data=new Uint8Array(fit.length*25),w=new Float64Array(fit.length).fill(1);
  fit.forEach(function(b,i){data.set(b,i*25)});
  var st={mask:maskOf(cells),k:left,p:p};
  if(p>=3&&red<0&&fit.length>1)return {left:left,best:null,find:1,boards:fit.length,cells:oqOpen(fit).filter(function(a){return !cells[a.x]})};
  var out;
  if(fit.length===1){ /* the whole board is known */
    var b=fit[0],best=-1,bv=-1,o=[];
    for(i=0;i<25;i++)if(!cells[i]){
      var pr={};pr[OQ.C[b[i]]]=1;
      var v=b[i]===5?(p<3?1000:RED4):OQ.V[b[i]];
      o.push({x:i,ev:null,p:pr});if(v>bv){bv=v;best=i}
    }
    out={best:best,ev:OQ.oracle(b,0,st),cells:o};
  }else out=new Search(OQ,fit.length,data,w).root(st,ms||1500);
  out.left=left;out.boards=fit.length;
  return out;
}
function oqOpen(fit){
  var o=[];
  for(var x=0;x<25;x++){var p={};fit.forEach(function(b){var c=OQ.C[b[x]];p[c]=(p[c]||0)+1/fit.length});o.push({x:x,ev:null,p:p})}
  return o;
}

/* ---- Trace: hidden lines of color. Colored cells are free; the 4th blue ends the game, but only once 5 colored cells are hit ---- */
var OT={K:9,C:'BTGYOLDRW',V:[10,20,35,55,90,76,104,150,500],deep:[0,500,40],wide:[0,6,5],
  l1:1,bl:[2,2,2,1.2],l2:0.25,
  known:function(){return false},over:function(){return false},
  reward:function(c){return this.V[c]},
  next:function(st,x,c){
    if(c)return {mask:st.mask|1<<x,b:st.b,h:st.h+1};
    if(st.b>=3)return st.h>=5?null:{mask:st.mask|1<<x,b:3,h:st.h};
    return {mask:st.mask|1<<x,b:st.b+1,h:st.h};
  },
  oracle:function(d,o,st){
    var v=0,bl=0,i;
    for(i=0;i<25;i++)if(!(st.mask>>i&1)){var c=d[o+i];if(c)v+=this.V[c];else bl++}
    return v+10*(st.h<5?bl:Math.min(bl,4-st.b));
  },
  rank:function(c,cells,tot,st){
    var out=[],self=this,sure=false,early=st.h<5;
    cells.forEach(function(x){
      var o=x*9,pb=c[o]/tot,h=info(c,o,9,tot),s;
      if(early){
        if(st.b===3&&pb>1-1e-9){s=1e6;sure=true}
        else s=self.l1*h+self.bl[st.b]*pb*(1+st.h);
      }else if(pb<1e-9){s=1e6+h;sure=true}
      else s=1-pb+self.l2*h;
      out.push({x:x,s:s});
    });
    out.sort(byScore);
    return {list:out,sure:sure};
  }
};
var LINES={};
[2,3,4].forEach(function(n){
  var L=LINES[n]=[];
  for(var i=0;i<5;i++)for(var s=0;s+n<=5;s++){var h=0,v=0;for(var k=0;k<n;k++){h|=1<<(i*5+s+k);v|=1<<((s+k)*5+i)}L.push(h,v)}
});
/* chance of each set of rare colors, from how often they were seen; the small numbers keep unseen mixes possible */
var RW={6:[0.67,0.33,0.004,0.002],7:[0.818,0.607,0.416,0.159],8:[0.906,0.875,0.75,0.469],9:[1,1,1,1]};
function rareSets(nc){
  var w=RW[nc],n=nc-5,sets={};
  (function go(used,left,p,rem){
    if(!left){sets[used]=(sets[used]||0)+(nc===7&&!(used&3)?p*0.01:p);return}
    for(var c=0;c<4;c++)if(!(used>>c&1))go(used|1<<c,left-1,p*w[c]/rem,rem-w[c]);
  })(0,n,1,w[0]+w[1]+w[2]+w[3]);
  return sets;
}
function otBoards(cells,nc,cap,rnd){
  var at={},all=0;'BTGYOLDRW'.split('').forEach(function(c){at[c]=0});
  cells.forEach(function(c,i){if(c){at[c]|=1<<i;all|=1<<i}});
  function fit(n,c){return LINES[n].filter(function(m){return (m&at[c])===at[c]&&!(m&all&~at[c])})}
  var base=[fit(4,'T'),fit(3,'G'),fit(3,'Y'),fit(2,'O')],plans=[],sets=rareSets(nc),work=0;
  Object.keys(sets).forEach(function(k){
    var lists=base.slice(),ids=[1,2,3,4],ok=true;
    for(var c=0;c<4;c++)if(k>>c&1){lists.push(fit(2,'LDRW'[c]));ids.push(5+c)}else if(at['LDRW'[c]])ok=false;
    if(!ok||lists.some(function(l){return !l.length}))return;
    var o=lists.map(function(l,i){return i}).sort(function(a,b){return lists[a].length-lists[b].length});
    var p={w:sets[k],L:o.map(function(i){return lists[i]}),ids:o.map(function(i){return ids[i]})};
    plans.push(p);work+=p.size=p.L.reduce(function(a,l){return a*l.length},1);
  });
  var out=[],i;
  if(work>3e8){ /* too many to list: draw boards at random instead */
    /* each plan's weight is per board, so plans are picked by weight times size and overlapping boards are thrown away */
    var tw=0,tries=0;plans.forEach(function(p){tw+=p.w*p.size});
    while(out.length<cap&&tries++<4e7){
      var z=rnd()*tw,pl=plans[0];for(i=0;i<plans.length;i++){pl=plans[i];z-=pl.w*pl.size;if(z<0)break}
      var u=0,b=[];
      for(i=0;i<pl.L.length;i++){var m=pl.L[i][rnd()*pl.L[i].length|0];if(m&u)break;u|=m;b.push(m)}
      if(i===pl.L.length)out.push({p:pl,m:b,w:1});
    }
    return {list:out,exact:false,n:Infinity,ship:0,blue:0};
  }
  var W=0,N=0,and=0x1ffffff,or=0,step=0,next=0,keep;
  function run(pl,i,u,pass){
    var L=pl.L[i],last=i===pl.L.length-1,j,m;
    if(!last){for(j=0;j<L.length;j++){m=L[j];if(!(m&u)){pick[i]=m;run(pl,i+1,u|m,pass)}}return}
    for(j=0;j<L.length;j++){m=L[j];if(m&u)continue;
      if(!pass){W+=pl.w;N++;and&=u|m;or|=u|m}
      else{W+=pl.w;if(step===0||W>next){pick[i]=m;out.push({p:pl,m:pick.slice(0,i+1),w:step?1:pl.w});if(step)next+=Math.max(step,pl.w)}}
    }
  }
  var pick=[];
  plans.forEach(function(p){run(p,0,0,0)});
  if(!N)return {list:[],exact:true,n:0};
  if(N>cap){step=W/cap;next=step*rnd()}
  W=0;plans.forEach(function(p){run(p,0,0,1)});
  return {list:out,exact:N<=cap,n:N,ship:and,blue:0x1ffffff&~or};
}
/* small repeatable random generator, so the same board always gets the same advice */
function rng(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;var t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
var OT_OPEN={6:12,7:12,8:12,9:12};
function otState(cells){
  var b=0,h=0;cells.forEach(function(c){if(c==='B')b++;else if(c)h++});
  return {mask:maskOf(cells),b:Math.min(b,3),h:h,blues:b};
}
function otSearch(cells,nc,cap,seed){
  var B=otBoards(cells,nc,cap,rng(seed||12345)),n=B.list.length;
  if(!n)return null;
  var data=new Uint8Array(n*25),w=new Float64Array(n);
  B.list.forEach(function(b,i){
    w[i]=b.w;
    b.m.forEach(function(m,k){for(var x=0;x<25;x++)if(m>>x&1)data[i*25+x]=b.p.ids[k]});
  });
  return {s:new Search(OT,n,data,w),B:B};
}
/* order: colors in the order they were clicked, needed to tell when the game ended */
function otOver(order){
  var b=0,h=0;
  for(var i=0;i<order.length;i++){if(order[i]==='B'){if(b>=3){if(h>=5)return true}else b++}else h++}
  return false;
}
function solveTrace(cells,nc,order,ms,cap){
  var st=otState(cells),z=otSearch(cells,nc,cap||6000);
  if(!z)return {error:1};
  if(otOver(order||[]))return {over:1};
  if(st.mask===0x1ffffff)return {over:1,all:1};
  var out;
  if(!st.mask){
    z.s.idx.forEach(function(v,i,a){if(i<z.s.n)a[i]=i});
    out={best:OT_OPEN[nc],ev:null,cells:z.s.root(st,0).cells};
    out.cells.forEach(function(c){c.ev=null});
  }else out=z.s.root(st,ms||1500);
  if(z.s.n===1||(z.B.exact&&z.B.ship===(0x1ffffff&~z.B.blue)))out=otKnown(z,st,out);
  out.blues=st.b;out.hits=st.h;out.boards=z.B.n;out.exact=z.B.exact;
  /* sampled chances can round to 0 or 1; these two masks are always exact */
  out.ship=z.B.ship&~st.mask;out.blue=z.B.blue&~st.mask;
  return out;
}
/* where the blues are is certain: blues first while they are free, then every colored cell, then the blues that are left */
function otKnown(z,st,out){
  var ship=z.B.ship&~st.mask,blue=z.B.blue&~st.mask,m=st.h<5&&blue?blue:ship||blue,best=null;
  if(!z.B.exact)return out;
  /* with fewer than 5 hits and blues still hidden, take blues first: they cannot end the game yet */
  out.cells.forEach(function(c){if(m>>c.x&1){var v=0;for(var k in c.p)v+=c.p[k]*VAL[k];if(!best||v>best.v)best={x:c.x,v:v}}});
  if(best)out.best=best.x;
  out.solved=true;
  return out;
}

/* ============ Harvest: exact odds over what each click could turn up ============ */
var OHD={B:.5452,T:.2346,G:.0786,P:.0392,L:.0296,Y:.0258,D:.0146,O:.0098,R:.0023,W:.0004};
(function(){var s=0,k;for(k in OHD)s+=OHD[k];for(k in OHD)OHD[k]/=s})();
var CHEST=345,DP=0.102; /* a chest cell gives a free $oc game; dark turns purple, which is free, about 1 time in 10 */
var DV=(VAL.D-DP*VAL.P)/(1-DP); /* what dark is worth when it does not turn purple */
var FL=['G','Y','L','O','R','W'],FV=FL.map(function(c){return VAL[c]}),ohMemo=new Map(),ohStates=0;
/* state: k clicks, n covered cells, p chance of a chest among them, f counts of plain colors, d dark, b blue, t teal, m cells still to be shown */
function ohV(k,n,p,f,d,b,t,m){
  if(!k)return 0;
  if(m>n)m=n;
  /* only the best k plain cells can matter */
  var left=k,g=[0,0,0,0,0,0],i,key=0;
  for(i=5;i>=0&&left;i--){g[i]=Math.min(left,f[i]);left-=g[i]}
  d=Math.min(d,k);b=Math.min(b,k);t=Math.min(t,k);
  for(i=0;i<6;i++)key=key*6+g[i];
  key=((((((key*6+d)*6+b)*6+t)*4+m)*26+n)*6+k)*21+Math.round(p*20);
  var v=ohMemo.get(key);
  if(v!==undefined)return v;
  if(m)v=ohShow(k,n,p,g,d,b,t,m);
  else{v=0;ohActs(k,n,p,g,d,b,t).forEach(function(a){if(a.ev>v)v=a.ev})}
  ohMemo.set(key,v);
  return v;
}
function ohShow(k,n,p,f,d,b,t,m){
  var v=0;
  for(var c in OHD){
    var q=OHD[c],i=FL.indexOf(c),g=f;
    if(i>=0){g=f.slice();g[i]++}
    v+=q*((c==='P'?VAL.P:0)+ohV(k,n-1,p,g,d+(c==='D'),b+(c==='B'),t+(c==='T'),m-1));
  }
  return v;
}
function ohActs(k,n,p,f,d,b,t){
  var A=[],i,g;
  for(i=5;i>=0;i--)if(f[i]){g=f.slice();g[i]--;A.push({a:FL[i],ev:FV[i]+ohV(k-1,n,p,g,d,b,t,0)});break}
  if(d)A.push({a:'D',ev:DP*(VAL.P+ohV(k,n,p,f,d-1,b,t,0))+(1-DP)*(DV+ohV(k-1,n,p,f,d-1,b,t,0))});
  if(b)A.push({a:'B',ev:VAL.B+ohV(k-1,n,p,f,d,b-1,t,3)});
  if(t)A.push({a:'T',ev:VAL.T+ohV(k-1,n,p,f,d,b,t-1,1)});
  if(n){
    var q=p/n,p2=n>1?p*(1-1/n)/(1-q):0,e=0;
    for(var c in OHD){
      i=FL.indexOf(c);var x;
      if(i>=0)x=FV[i]+ohV(k-1,n-1,p2,f,d,b,t,0);
      else if(c==='P')x=VAL.P+ohV(k,n-1,p2,f,d,b,t,0);
      else if(c==='D')x=DP*(VAL.P+ohV(k,n-1,p2,f,d,b,t,0))+(1-DP)*(DV+ohV(k-1,n-1,p2,f,d,b,t,0));
      else x=VAL[c]+ohV(k-1,n-1,p2,f,d,b,t,c==='B'?3:1);
      e+=OHD[c]*x;
    }
    A.push({a:'U',ev:q*(CHEST+ohV(k-1,n-1,0,f,d,b,t,0))+(1-q)*e});
  }
  return A;
}
/* cells: [{c:color, done:clicked, how:'u' when it was covered when clicked, n: covered cells at that moment, free:1 when dark turned purple}] */
function solveHarvest(cells){
  var n=0,p=0.5,f=[0,0,0,0,0,0],cnt={},used=0,left,chest=false,hits=[];
  cells.forEach(function(a){
    if(!a){n++;return}
    if(a.done){if(a.c!=='P'&&!a.free)used++;if(a.c==='C')chest=true;else if(a.how==='u')hits.push(a.n)}
    else cnt[a.c]=(cnt[a.c]||0)+1;
  });
  left=5-used;
  if(left<0)return {error:1};
  if(!left)return {over:1};
  hits.sort(function(a,b){return b-a}).forEach(function(m){p=m>1?p*(1-1/m)/(1-p/m):0});
  if(chest||!n)p=0;
  FL.forEach(function(c,i){f[i]=cnt[c]||0});
  if(ohMemo.size>1500000)ohMemo.clear();
  var res={left:left,chest:n?p/n:0,ev:0,acts:{}},b=null;
  ohActs(left,n,p,f,cnt.D||0,cnt.B||0,cnt.T||0).forEach(function(a){res.acts[a.a]=a.ev;if(!b||a.ev>b.ev+1e-9)b=a});
  if(cnt.P){res.best='P';res.ev=(b?b.ev:0)+cnt.P*VAL.P}
  else if(b){res.best=b.a;res.ev=b.ev}
  else return {over:1};
  return res;
}

function solve(q){
  if(q.game==='oc')return solveChest(q.cells);
  if(q.game==='oq')return solveQuest(q.cells,q.ms);
  if(q.game==='ot')return solveTrace(q.cells,q.colors,q.order,q.ms,q.cap);
  return solveHarvest(q.cells);
}
root.SphereSolvers={solve:solve,VAL:VAL,_:{OQ:OQ,OT:OT,Search:Search,oqAll:oqAll,otSearch:otSearch,otState:otState,ocCells:ocCells,ocBelief:ocBelief,ohV:ohV,ohMemo:ohMemo,ocMemo:ocMemo}};
if(typeof module!=='undefined'&&module.exports)module.exports=root.SphereSolvers;
if(typeof WorkerGlobalScope!=='undefined'&&root instanceof WorkerGlobalScope)
  root.onmessage=function(e){var r;try{r=solve(e.data)}catch(x){r={error:2,msg:String(x)}}r.id=e.data.id;root.postMessage(r)};
})(typeof self!=='undefined'?self:globalThis);
