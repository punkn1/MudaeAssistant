/* Ourosphere minigame solvers for Mudae Assistant: Chest ($oc), Quest ($oq), Trace ($ot), Harvest ($oh).
   This file has only the math. index.html runs it as a Web Worker so the page stays responsive, and
   falls back to loading it as a normal script when workers are blocked (for example from file://).
   Cells are numbered 0 to 24, left to right, top to bottom.
   How often each color turns up in Harvest and Trace comes from the counts published at
   https://github.com/colblitz/mudae-sphere-games-evaluation */
(function(root){
'use strict';
var VAL={B:10,T:20,G:35,Y:55,O:90,L:76,D:104,R:150,W:500,P:5};
var BONUS=0; /* extra spheres for every click, from $bonus */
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
function ocBonus(r){if(r.left&&r.ev)r.ev+=BONUS*r.left;return r}
function ocOut(a){var p={};a.p.forEach(function(q,c){if(q>1e-9)p[OCC[c]]=q});return {x:a.x,ev:a.ev,p:p}}

/* ============ Quest and Trace: search over every board that still fits ============
   A set of boards is split by what each click could show. A fast rule of thumb plays every board to the end,
   and each possible next click is scored by how well that goes. Small sets get a deeper search. */
function Search(game,n,data,w){
  this.g=game;this.n=n;this.d=data;this.w=w;
  this.idx=new Int32Array(n);this.tmp=new Int32Array(n);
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
  reward:function(c){return this.V[c]+BONUS},
  next:function(st,x,c){return {mask:st.mask|1<<x,k:c===5?st.k:st.k-1,p:c===5?st.p+1:st.p}},
  oracle:function(d,o,st){ /* everything is known: take the free purples, the red, then the best of the rest */
    var k=st.k,v=0,n=[0,0,0,0,0,0],i;
    if(k<=0)return 0;
    for(i=0;i<25;i++)if(!(st.mask>>i&1))n[d[o+i]]++;
    if(n[5]){v+=(5+BONUS)*(n[5]-1)+RED4+BONUS;k--}
    for(i=4;i>=0&&k>0;i--){var t=Math.min(k,n[i]);v+=t*(this.V[i]+BONUS);k-=t}
    return v;
  },
  rank:function(c,cells,tot,st){
    var out=[],self=this;
    cells.forEach(function(x){
      var o=x*6,p=c[o+5]/tot,e=0,k;
      for(k=0;k<6;k++)e+=c[o+k]/tot*self.V[k];e+=p*BONUS;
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

/* ---- Trace: hidden lines of color. Colored cells are free; the 4th blue ends the game, but only once 5 colored cells are hit ----
   LOSS holds how many spheres are usually still lost with h colored cells hit, b blues found and 2^l boards left,
   learned by playing out every board. The next click is the one with the smallest expected loss. When few boards are left,
   the likely clicks are played out to the end instead. The first clicks come from a small opening book. */
var OTC='BTGYOLDRW',MX=0x1ffffff,LG=new Float64Array(4097);
for(var li=1;li<4097;li++)LG[li]=Math.log2(li);
function lg2(n){return n<4097?LG[n]:Math.log2(n)}
function Trace(n,data,V,T,scale){
  this.d=data;this.V=V;this.T=T;this.n=n;this.up=Math.log2(Math.max(1,scale));
  this.idx=new Int32Array(n);this.tmp=new Int32Array(n);this.near=20;this.kn=3;this.wide=0;this.memo=new Map();this.stop=Infinity;
  this.z=new Float64Array(n);var r=rng(99);for(var i=0;i<n;i++){this.z[i]=Math.floor(r()*8796093022208);this.idx[i]=i}
}
Trace.prototype={
  loss:function(h,b,n){
    var l=lg2(n);l+=this.up*Math.min(1,l/12);
    var g=Math.min(23,l|0),f=l-g,i=(h*12+Math.min(11,b))*25+g;return this.T[i]*(1-f)+this.T[i+1]*f;
  },
  count:function(from,to,mask){
    var c=new Int32Array(225),d=this.d,ix=this.idx,cells=[],i,j,R=0,V=this.V;
    for(i=0;i<25;i++)if(!(mask>>i&1))cells.push(i);
    var m=cells.length;
    for(i=from;i<to;i++){var o=ix[i]*25;for(j=0;j<m;j++){var x=cells[j];c[x*9+d[o+x]]++}}
    for(j=0;j<m;j++)for(i=0;i<9;i++)R+=c[cells[j]*9+i]*V[i];
    return {c:c,cells:cells,R:R};
  },
  /* expected loss after clicking x, as a sum over boards */
  score:function(q,n,b,h,x){
    var s=0,o=x*9,c;
    for(c=0;c<9;c++){var k=q.c[o+c];if(k)s+=k*(!c&&b>=3&&h>=5?q.R/n-this.V[0]:this.loss(c?h+1:h,c?b:b+1,k))}
    return s;
  },
  /* a click that cannot hurt: a sure color once blues are dangerous, or a sure blue while blues are free */
  safe:function(q,n,b,h){
    var best=-1,e=-1;
    for(var j=0;j<q.cells.length;j++){
      var x=q.cells[j],o=x*9;
      if(h>=5?q.c[o]===0:b>=3&&q.c[o]===n){var t=0;for(var c=0;c<9;c++)if(q.c[o+c])t-=q.c[o+c]*lg2(q.c[o+c]);if(best<0||t>e){best=x;e=t}}
    }
    return best;
  },
  split:function(from,to,x){
    var n=new Int32Array(10),d=this.d,ix=this.idx,t=this.tmp,i,c;
    for(i=from;i<to;i++)n[d[ix[i]*25+x]+1]++;
    for(c=0;c<9;c++)n[c+1]+=n[c];
    var at=n.slice();
    for(i=from;i<to;i++)t[at[d[ix[i]*25+x]]++]=ix[i];
    for(i=0;i<to-from;i++)ix[from+i]=t[i];
    return n;
  },
  /* score that looks one click further */
  score2:function(q,from,to,mask,b,h,x){
    var at=this.split(from,to,x),s=0,n=to-from;
    for(var c=0;c<9;c++){
      var k=at[c+1]-at[c];if(!k)continue;
      if(!c&&b>=3&&h>=5){s+=k*(q.R/n-this.V[0]);continue}
      if(q.cells.length===1)continue;
      var e=this.count(from+at[c],from+at[c+1],mask|1<<x),b2=c?b:b+1,h2=c?h+1:h,w=this.safe(e,k,b2,h2),m=Infinity;
      if(w>=0)m=this.score(e,k,b2,h2,w);else for(var j=0;j<e.cells.length;j++)m=Math.min(m,this.score(e,k,b2,h2,e.cells[j]));
      s+=m;
    }
    return s;
  },
  rank:function(q,n,b,h){var self=this;return q.cells.map(function(x){return {x:x,s:self.score(q,n,b,h,x)}}).sort(function(a,b){return a.s-b.s||a.x-b.x})},
  /* spheres still to come, summed over the boards */
  play:function(from,to,mask,b,h){
    var n=to-from,i,v=0,V=this.V;
    if(mask===MX)return 0;
    if(n===1){
      var o=this.idx[from]*25,bl=0;
      for(i=0;i<25;i++)if(!(mask>>i&1)){var c=this.d[o+i];if(c)v+=V[c];else bl++}
      return v+V[0]*(h<5?bl:Math.min(bl,4-Math.min(b,3)));
    }
    var key,deep=n<=this.near;
    if(deep){
      key=mask;for(i=from;i<to;i++)key+=this.z[this.idx[i]];
      v=this.memo.get(key);if(v!==undefined)return v;
    }
    var q=this.count(from,to,mask),x=this.safe(q,n,b,h);v=-1;
    if(x<0){
      var r=this.rank(q,n,b,h);
      if(deep)for(i=0;i<r.length&&i<this.kn;i++)v=Math.max(v,this.click(from,to,mask,b,h,r[i].x));
      else if(this.wide&&n<=this.wide){
        var bs=Infinity,self=this;
        r.slice(0,4).forEach(function(a){var t=self.score2(q,from,to,mask,b,h,a.x);if(t<bs){bs=t;x=a.x}});
      }else x=r[0].x;
    }
    if(v<0)v=this.click(from,to,mask,b,h,x);
    if(deep)this.memo.set(key,v);
    return v;
  },
  click:function(from,to,mask,b,h,x){
    var at=this.split(from,to,x),v=0;
    if(now()>this.stop)throw this;
    for(var c=0;c<9;c++){
      var k=at[c+1]-at[c];if(!k)continue;
      v+=k*this.V[c];
      if(!c&&b>=3&&h>=5)continue;
      v+=this.play(from+at[c],from+at[c+1],mask|1<<x,c?b:b+1,c?h+1:h);
    }
    return v;
  },
  /* tries deeper and deeper settings until the time is up; keeps the last one that finished */
  best:function(st,ms,exact){
    var n=this.n,b=st.b,h=st.h,q=this.count(0,n,st.mask),x=this.safe(q,n,b,h),self=this,t0=now(),ev={},r;
    if(x>=0)r=[{x:x}];
    else{
      r=this.rank(q,n,b,h);
      if(n<=20000){r.forEach(function(a){a.s=self.score2(q,0,n,st.mask,b,h,a.x)});r.sort(function(a,b){return a.s-b.s||a.x-b.x})}
    }
    var steps=[[1,3,0,12],[20,3,0,8],[60,4,0,6],[60,4,n,5],[200,4,n,5],[600,5,n,6]],best=r[0].x;
    if(exact)for(var i=0;i<steps.length;i++){
      var p=steps[i],e2={},m=null;this.near=p[0];this.kn=p[1];this.wide=p[2];this.memo.clear();
      this.stop=i?t0+ms:Infinity;
      try{r.slice(0,p[3]).forEach(function(a){e2[a.x]=self.click(0,n,st.mask,b,h,a.x)/n;if(m===null||e2[a.x]>e2[m]+1e-9)m=a.x})}
      catch(e){if(e!==this)throw e;break}
      ev=e2;best=m;
      if(p[1]>1&&n<=p[0]||now()-t0>ms*.6)break;
      var ord={};r.forEach(function(a,k){ord[a.x]=e2[a.x]===undefined?-k:1e4+e2[a.x]});r.sort(function(a,b){return ord[b.x]-ord[a.x]});
    }
    this.stop=Infinity;
    return {best:best,ev:ev[best]===undefined?null:ev[best],cells:q.cells.map(function(x){
      var p={};for(var c=0;c<9;c++){var z=q.c[x*9+c]/n;if(z)p[OTC[c]]=z}
      return {x:x,ev:ev[x]===undefined?null:ev[x],p:p};
    })};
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
/* Rare colors all make lines of 2, so which ones are still hidden changes only their value, not where things can be.
   Hidden ones share stand-in colors: ids lists the color codes in play, odds the chance that a hidden one is each color */
function rares(nc,seen){
  var sets=rareSets(nc),tot=0,odds=[0,0,0,0],ids=[],c,n=nc-5;
  for(c=0;c<4;c++)if(seen[c])ids.push(5+c);
  var hid=n-ids.length;
  if(hid<0)return null;
  Object.keys(sets).forEach(function(k){
    for(var c=0;c<4;c++)if(seen[c]&&!(k>>c&1))return;
    tot+=sets[k];for(c=0;c<4;c++)if(k>>c&1&&!seen[c])odds[c]+=sets[k];
  });
  for(c=0;c<4;c++)odds[c]=hid?odds[c]/tot/hid:0;
  var hide=[];for(c=0;c<4&&hide.length<hid;c++)if(!seen[c]){hide.push(5+c);ids.push(5+c)}
  return {ids:ids,odds:odds,hide:hide};
}
function otBoards(cells,nc,cap,rnd){
  var at={},all=0;'BTGYOLDRW'.split('').forEach(function(c){at[c]=0});
  cells.forEach(function(c,i){if(c){at[c]|=1<<i;all|=1<<i}});
  var ra=rares(nc,'LDRW'.split('').map(function(c){return at[c]}));
  if(!ra)return {list:[],n:0,exact:true};
  function fit(n,c){return LINES[n].filter(function(m){return (m&at[c])===at[c]&&!(m&all&~at[c])})}
  var L=[fit(4,'T'),fit(3,'G'),fit(3,'Y'),fit(2,'O')],ids=[1,2,3,4],i;
  ra.ids.forEach(function(k){L.push(fit(2,'BTGYOLDRW'[k]));ids.push(k)});
  var ord=L.map(function(l,i){return i}).sort(function(a,b){return L[a].length-L[b].length});
  L=ord.map(function(i){return L[i]});ids=ord.map(function(i){return ids[i]});
  var out=[],pick=[],n=L.length,N=0,and=0x1ffffff,or=0,size=L.reduce(function(a,l){return a*l.length},1),every=1;
  if(!size)return {list:[],n:0,exact:true};
  if(size>4e9){ /* too many to list: draw boards at random instead, throwing away those with overlaps */
    for(var tries=0;tries<4e7&&out.length<cap;tries++){
      var u=0,b=[];
      for(i=0;i<n;i++){var m=L[i][rnd()*L[i].length|0];if(m&u)break;u|=m;b.push(m)}
      if(i===n)out.push(b);
    }
    return {list:out,ids:ids,ra:ra,exact:false,n:size*out.length/tries,ship:0,blue:0};
  }
  /* list them all; past the cap keep an evenly spread sample by dropping every other one */
  (function run(i,u){
    var l=L[i],j,m;
    for(j=0;j<l.length;j++){
      m=l[j];if(m&u)continue;pick[i]=m;
      if(i<n-1){run(i+1,u|m);continue}
      and&=u|m;or|=u|m;
      if(N++%every===0){
        if(out.length>=cap*2){every*=2;out=out.filter(function(b,k){return k%2===0});if((N-1)%every)continue}
        out.push(pick.slice());
      }
    }
  })(0,0);
  return {list:out,ids:ids,ra:ra,exact:N===out.length,n:N,ship:and,blue:0x1ffffff&~or};
}
/* which colors each covered cell could still be, as a list of 25 strings. Always exact, even when there are too many
   boards to list: for every line and every blue it looks for one full board that has it. */
function otCan(cells,nc){
  var at={},all=0,can=[],i;
  OTC.split('').forEach(function(c){at[c]=0});
  for(i=0;i<25;i++)can.push('');
  cells.forEach(function(c,i){if(c){at[c]|=1<<i;all|=1<<i}});
  var ra=rares(nc,'LDRW'.split('').map(function(c){return at[c]}));
  if(!ra)return can;
  var C=[1,2,3,4].concat(ra.ids),L=C.map(function(k){var a=at[OTC[k]];return LINES[k===1?4:k<4?3:2].filter(function(m){return (m&a)===a&&!(m&all&~a)})});
  /* can the lines of every color except skip be placed around the cells in u? */
  function room(u,skip){
    var o=[],bad=new Set();
    L.forEach(function(l,i){if(i!==skip)o.push(l.filter(function(m){return !(m&u)}))});
    o.sort(function(a,b){return a.length-b.length});
    return (function go(i,u){
      if(i===o.length)return true;
      var key=u*16+i;if(bad.has(key))return false;
      for(var j=0;j<o[i].length;j++)if(!(o[i][j]&u)&&go(i+1,u|o[i][j]))return true;
      bad.add(key);return false;
    })(0,u);
  }
  var hid='';ra.odds.forEach(function(p,c){if(p>0)hid+=OTC[5+c]});
  C.forEach(function(k,i){
    var name=ra.hide.indexOf(k)<0?OTC[k]:hid,m=0;
    if(k===ra.hide[0]||ra.hide.indexOf(k)<0)L[i].forEach(function(l){if((l&~all&~m)&&room(l,i))m|=l});
    for(var x=0;x<25;x++)if(m>>x&1&&!cells[x])can[x]+=name;
  });
  for(i=0;i<25;i++)if(!cells[i]&&room(at.B|1<<i,-1))can[i]+='B';
  return can;
}
/* small repeatable random generator, so the same board always gets the same advice */
function rng(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;var t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
/*TABLES*/
/* rows are "hits.blues:25 losses"; rows that never come up are filled in by a formula */
var OT_LOSS={},OT_BOOK={};
function lossTable(t){var T=new Float64Array(22*12*25),h,b,g;for(h=0;h<22;h++)for(b=0;b<12;b++)for(g=0;g<25;g++)T[(h*12+b)*25+g]=h<5?g*8+2*(11-b):g*(20+10*Math.min(b,3));
  t.split(";").forEach(function(r){var a=r.split(":"),k=a[0].split(".");a[1].split(" ").forEach(function(v,g){T[(k[0]*12+ +k[1])*25+g]=+v})});return T}
OT_LOSS[6]=lossTable('0.0:22 30 38 46 54 62 70 78 86 94 102 110 118 126 134 142 150 158 166 174 79 79 198 206 214;0.1:20 28 36 44 52 60 68 76 84 92 100 108 116 124 132 140 148 156 52 65 68 188 196 204 212;0.2:18 26 34 42 50 58 66 74 82 90 98 106 114 122 130 138 146 63 52 54 178 186 194 202 210;0.3:16 24 32 40 48 56 64 72 80 88 96 104 112 120 128 136 42 42 45 168 176 184 192 200 208;0.4:14 22 30 38 46 54 62 70 78 86 94 102 110 118 50 21 20 41 42 166 174 182 190 198 206;0.5:12 20 28 36 44 52 60 68 76 84 92 100 108 116 18 28 28 148 156 164 172 180 188 196 204;0.6:10 18 26 34 42 50 58 66 74 82 90 6 11 10 10 25 27 146 154 162 170 178 186 194 202;0.7:8 16 24 32 40 48 56 64 3 1 54 96 5 13 14 128 136 144 152 160 168 176 184 192 200;0.8:6 14 22 21 38 30 17 62 41 23 1 1 37 110 118 126 134 142 150 158 166 174 182 190 198;0.9:4 12 20 12 36 44 1 0 0 76 84 92 100 108 116 124 132 140 148 156 164 172 180 188 196;0.10:2 10 18 11 34 42 8 3 66 74 82 90 98 106 114 122 130 138 146 154 162 170 178 186 194;0.11:0 8 16 12 32 40 48 56 64 72 80 88 96 104 112 120 128 136 144 152 160 168 176 184 192;1.0:22 30 38 46 54 62 70 78 86 94 102 110 118 126 134 142 83 97 108 174 182 190 198 206 214;1.1:20 28 36 44 52 60 68 76 84 92 100 108 116 124 38 68 84 104 131 172 180 188 196 204 212;1.2:18 26 34 42 50 58 66 74 82 90 98 106 114 31 50 69 91 103 162 170 178 186 194 202 210;1.3:16 24 32 40 48 56 64 72 80 88 96 51 52 28 59 70 85 152 160 168 176 184 192 200 208;1.4:14 22 30 38 46 54 62 70 78 19 41 17 19 39 56 72 142 150 158 166 174 182 190 198 206;1.5:12 20 28 36 44 52 60 68 76 21 27 13 25 40 62 73 140 148 156 164 172 180 188 196 204;1.6:10 18 26 34 42 12 8 4 6 5 8 18 32 49 64 130 138 146 154 162 170 178 186 194 202;1.7:8 16 24 32 15 2 1 1 2 5 10 21 27 32 120 128 136 144 152 160 168 176 184 192 200;1.8:6 14 12 7 6 1 1 1 2 5 9 13 32 110 118 126 134 142 150 158 166 174 182 190 198;1.9:4 12 6 4 0 0 0 1 3 6 8 92 100 108 116 124 132 140 148 156 164 172 180 188 196;1.10:2 5 1 0 0 0 0 0 3 74 82 90 98 106 114 122 130 138 146 154 162 170 178 186 194;1.11:0 0 0 0 0 0 48 56 64 72 80 88 96 104 112 120 128 136 144 152 160 168 176 184 192;2.0:22 30 38 46 54 62 70 78 86 94 102 69 78 94 108 138 265 309 166 174 182 190 198 206 214;2.1:20 28 36 44 52 60 68 76 84 92 51 60 82 106 127 145 288 272 164 172 180 188 196 204 212;2.2:18 26 34 42 50 58 66 74 82 22 44 64 89 117 134 315 231 233 162 170 178 186 194 202 210;2.3:16 24 32 40 48 56 64 28 17 26 46 72 97 118 138 153 144 152 160 168 176 184 192 200 208;2.4:14 22 30 38 46 54 24 9 15 31 52 75 97 121 134 134 142 150 158 166 174 182 190 198 206;2.5:12 20 28 24 15 6 16 9 18 33 51 76 91 120 133 132 140 148 156 164 172 180 188 196 204;2.6:10 15 19 4 2 3 5 9 20 35 58 86 99 120 122 130 138 146 154 162 170 178 186 194 202;2.7:8 6 3 1 1 3 4 11 22 40 58 79 87 112 120 128 136 144 152 160 168 176 184 192 200;2.8:6 2 1 0 0 1 5 10 22 35 45 81 102 110 118 126 134 142 150 158 166 174 182 190 198;2.9:4 0 0 0 0 2 5 14 27 37 84 92 100 108 116 124 132 140 148 156 164 172 180 188 196;2.10:2 0 0 0 0 2 4 6 66 74 82 90 98 106 114 122 130 138 146 154 162 170 178 186 194;2.11:0 0 0 0 0 0 48 56 64 72 80 88 96 104 112 120 128 136 144 152 160 168 176 184 192;3.0:22 30 38 46 54 62 70 78 76 83 98 117 138 152 167 215 265 309 166 174 182 190 198 206 214;3.1:20 28 36 44 52 60 32 58 76 97 118 137 163 190 248 290 321 323 164 172 180 188 196 204 212;3.2:18 26 34 42 37 20 36 58 81 110 139 169 181 251 271 327 231 233 162 170 178 186 194 202 210;3.3:16 24 32 15 13 24 35 60 89 120 154 187 193 289 311 226 230 152 160 168 176 184 192 200 208;3.4:14 16 13 6 13 21 38 64 92 125 164 175 203 262 273 218 142 150 158 166 174 182 190 198 206;3.5:12 7 2 3 12 21 39 64 91 120 154 167 209 249 195 132 140 148 156 164 172 180 188 196 204;3.6:10 4 3 4 11 22 40 64 91 126 135 167 231 175 122 130 138 146 154 162 170 178 186 194 202;3.7:8 3 2 5 11 22 41 66 90 108 125 167 146 112 120 128 136 144 152 160 168 176 184 192 200;3.8:6 1 1 4 9 21 39 57 59 90 121 124 102 110 118 126 134 142 150 158 166 174 182 190 198;3.9:4 0 1 2 9 21 39 45 78 95 98 92 100 108 116 124 132 140 148 156 164 172 180 188 196;3.10:2 0 0 2 4 9 17 35 66 74 82 90 98 106 114 122 130 138 146 154 162 170 178 186 194;3.11:0 0 0 0 0 40 48 56 64 72 80 88 96 104 112 120 128 136 144 152 160 168 176 184 192;4.0:22 30 38 48 60 68 78 91 108 130 173 193 185 227 250 142 150 158 166 174 182 190 198 206 214;4.1:20 28 35 49 63 79 97 119 139 172 211 217 262 273 304 358 357 156 164 172 180 188 196 204 212;4.2:18 26 31 44 66 93 119 147 170 201 235 284 315 327 387 388 146 154 162 170 178 186 194 202 210;4.3:16 17 27 48 76 106 142 181 221 239 288 322 349 380 407 408 144 152 160 168 176 184 192 200 208;4.4:14 9 25 46 79 109 148 187 234 249 278 318 344 378 376 134 142 150 158 166 174 182 190 198 206;4.5:12 9 23 44 78 108 145 181 219 244 276 309 337 343 124 132 140 148 156 164 172 180 188 196 204;4.6:10 6 21 41 75 105 140 170 188 235 271 288 321 354 122 130 138 146 154 162 170 178 186 194 202;4.7:8 6 19 39 72 99 128 154 177 220 243 274 272 112 120 128 136 144 152 160 168 176 184 192 200;4.8:6 4 16 36 63 88 108 145 180 204 210 217 102 110 118 126 134 142 150 158 166 174 182 190 198;4.9:4 2 16 32 53 72 100 126 153 192 193 92 100 108 116 124 132 140 148 156 164 172 180 188 196;4.10:2 0 5 17 21 29 40 69 66 74 82 90 98 106 114 122 130 138 146 154 162 170 178 186 194;4.11:0 0 0 0 1 21 48 56 64 72 80 88 96 104 112 120 128 136 144 152 160 168 176 184 192;5.0:0 70 71 77 84 86 103 123 160 186 197 191 240 260 280 300 320 340 360 380 400 420 440 460 480;5.1:0 70 71 87 104 119 138 160 219 232 222 250 279 390 420 450 480 510 540 570 600 630 660 690 720;5.2:0 70 81 110 133 159 182 197 280 286 301 326 358 520 560 600 640 680 720 760 800 840 880 920 960;5.3:0 105 141 183 214 259 272 317 349 391 412 463 482 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;5.4:0 102 139 176 214 250 290 326 352 381 416 458 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;5.5:0 91 133 168 202 241 310 311 342 386 404 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;5.6:0 76 123 160 194 228 250 298 331 376 409 422 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;5.7:0 74 122 149 175 205 213 286 317 324 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;5.8:0 66 99 137 157 195 234 269 274 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;5.9:0 49 93 123 132 178 204 238 257 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;5.10:0 30 27 40 59 104 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;5.11:0 0 0 64 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;6.0:0 70 70 74 82 92 117 133 164 186 197 202 240 260 280 300 320 340 360 380 400 420 440 460 480;6.1:0 70 72 86 105 129 152 169 219 233 223 250 279 390 420 450 480 510 540 570 600 630 660 690 720;6.2:0 74 84 116 144 174 190 201 280 288 296 359 424 520 560 600 640 680 720 760 800 840 880 920 960;6.3:0 111 152 193 219 240 284 315 366 381 445 452 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;6.4:0 103 144 181 218 251 275 327 357 387 424 460 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;6.5:0 96 137 174 210 244 270 314 349 378 403 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;6.6:0 85 128 167 200 234 264 299 330 374 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;6.7:0 77 125 154 184 211 272 290 313 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;6.8:0 68 107 144 163 202 238 269 300 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;6.9:0 61 103 131 140 187 223 243 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;6.10:0 34 46 89 103 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;6.11:0 0 100 150 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;7.0:0 70 70 73 81 98 122 135 165 186 198 202 240 260 280 300 320 340 360 380 400 420 440 460 480;7.1:0 70 72 86 107 132 153 170 219 237 242 264 284 390 420 450 480 510 540 570 600 630 660 690 720;7.2:0 74 84 118 147 177 196 247 285 297 335 361 480 520 560 600 640 680 720 760 800 840 880 920 960;7.3:0 112 153 194 219 245 285 338 366 395 446 450 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;7.4:0 104 145 181 218 254 275 323 359 397 432 460 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;7.5:0 96 137 175 211 246 304 315 352 385 407 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;7.6:0 85 128 168 201 235 266 308 349 374 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;7.7:0 78 125 155 185 212 274 302 321 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;7.8:0 68 107 144 164 203 242 275 300 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;7.9:0 63 106 132 141 187 217 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;7.10:0 43 65 89 114 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;8.0:0 70 70 75 86 102 123 136 167 186 197 214 240 260 280 300 320 340 360 380 400 420 440 460 480;8.1:0 70 71 88 110 136 154 169 210 231 239 330 360 390 420 450 480 510 540 570 600 630 660 690 720;8.2:0 74 85 122 153 179 198 245 285 301 318 440 480 520 560 600 640 680 720 760 800 840 880 920 960;8.3:0 112 153 193 219 246 279 340 368 396 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;8.4:0 104 144 180 218 255 263 323 364 380 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;8.5:0 96 136 174 213 254 279 317 348 383 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;8.6:0 85 129 168 203 235 248 313 333 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;8.7:0 78 125 156 187 215 264 298 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;8.8:0 68 107 146 166 205 243 288 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;8.9:0 63 106 132 141 201 252 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;8.10:0 45 65 89 128 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;9.0:0 70 70 74 87 109 130 138 174 196 201 220 240 260 280 300 320 340 360 380 400 420 440 460 480;9.1:0 70 72 92 115 139 158 174 225 231 300 330 360 390 420 450 480 510 540 570 600 630 660 690 720;9.2:0 74 86 127 158 181 207 247 278 305 400 440 480 520 560 600 640 680 720 760 800 840 880 920 960;9.3:0 112 153 196 224 260 298 343 374 394 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;9.4:0 104 144 179 208 242 304 330 362 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;9.5:0 96 136 171 206 252 279 336 347 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;9.6:0 85 128 169 200 236 249 315 354 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;9.7:0 78 126 155 190 235 276 306 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;9.8:0 68 107 148 168 215 265 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;9.9:0 63 106 132 165 201 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;9.10:0 45 65 89 128 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;10.0:0 70 70 77 93 117 130 166 187 193 200 220 240 260 280 300 320 340 360 380 400 420 440 460 480;10.1:0 70 72 97 124 147 160 215 219 249 300 330 360 390 420 450 480 510 540 570 600 630 660 690 720;10.2:0 75 88 137 166 183 240 265 285 360 400 440 480 520 560 600 640 680 720 760 800 840 880 920 960;10.3:0 112 154 200 221 282 326 345 359 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;10.4:0 104 144 182 211 239 315 333 349 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;10.5:0 96 136 170 210 228 295 319 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;10.6:0 85 130 172 199 235 283 300 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;10.7:0 78 128 157 182 209 277 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;10.8:0 68 108 150 164 230 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;10.9:0 63 107 131 188 210 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;10.10:0 45 65 89 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;11.0:0 70 70 80 115 127 130 140 160 180 200 220 240 260 280 300 320 340 360 380 400 420 440 460 480;11.1:0 70 73 105 144 152 167 210 240 270 300 330 360 390 420 450 480 510 540 570 600 630 660 690 720;11.2:0 76 90 153 176 189 214 280 320 360 400 440 480 520 560 600 640 680 720 760 800 840 880 920 960;11.3:0 111 156 204 229 260 274 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;11.4:0 104 142 174 203 236 290 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;11.5:0 96 135 166 218 232 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;11.6:0 84 129 168 207 226 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;11.7:0 78 127 162 187 235 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;11.8:0 68 110 153 168 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;11.9:0 63 108 135 165 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;11.10:0 45 55 77 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;12.0:0 70 70 99 121 133 120 140 160 180 200 220 240 260 280 300 320 340 360 380 400 420 440 460 480;12.1:0 70 75 123 146 163 180 210 240 270 300 330 360 390 420 450 480 510 540 570 600 630 660 690 720;12.2:0 76 93 169 178 200 240 280 320 360 400 440 480 520 560 600 640 680 720 760 800 840 880 920 960;12.3:0 110 162 206 210 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;12.4:0 102 142 189 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;12.5:0 94 133 176 184 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;12.6:0 83 134 165 181 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;12.7:0 76 130 150 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;12.8:0 68 112 124 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;12.9:0 62 95 76 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;12.10:0 45 53 150 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;13.0:0 70 70 60 80 100 120 140 160 180 200 220 240 260 280 300 320 340 360 380 400 420 440 460 480;13.1:0 70 76 90 120 150 180 210 240 270 300 330 360 390 420 450 480 510 540 570 600 630 660 690 720;13.2:0 76 101 120 160 200 240 280 320 360 400 440 480 520 560 600 640 680 720 760 800 840 880 920 960;13.3:0 108 129 150 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;13.4:0 100 119 150 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;13.5:0 92 109 150 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;13.6:0 82 98 150 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;13.7:0 74 88 150 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;13.8:0 61 78 150 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;13.9:0 50 68 150 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;13.10:0 44 100 150 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200');
OT_BOOK[6]={"":0,aB:5,aBfB:10,aBfBkB:15,aBfBkBpB:24,aBfBkBpByB:20,aBfBkBpBuByB:23,aBfBkBpBuBxByB:8,aBfBkBpByT:20,aBfBkBpBuByT:4,aBfBkBpByG:20,aBfBkBpByY:20,aBfBkBpT:1,aBfBkBpO:17,aBfBkBpr:17,aBfBkT:15,aBfBkG:1,aBbBfBkG:2,aBbBcBfBkG:3,aBfBkY:1,aBbBfBkY:2,aBbBcBfBkY:3,aBfBkO:6,aBfBgBkO:20,aBfBkr:6,aBfBgBkr:20,aBfT:21,aBfTvB:1,aBbBfTvB:2,aBbBcBfTvB:3,aBbBcBdBfTvB:4,aBfTvG:18,aBfTvY:18,aBfG:20,aBfGuB:1,aBbBfGuB:2,aBbBcBfGuB:4,aBfY:20,aBfYuB:1,aBbBfYuB:2,aBbBcBfYuB:4,aBfO:7,aBfOhB:15,aBfOhBpB:20,aBfr:7,aBfrhB:15,aBfrhBpB:20,aT:23,aTxB:18,aTxG:17,aTrBxG:19,aTxY:17,aTrBxY:19,aTxO:18,aTxr:18,aG:12,aGmB:17,aGmBrB:7,aGhBmBrB:15,aGmT:24,aGmY:15,aGmYpB:14,aY:12,aYmB:17,aYmBrB:7,aYhBmBrB:15,aYmT:24,aYmG:15,aYmGpB:14,aO:10,aOkB:2,aOcBkB:3,aOcBdBkB:4,ar:10,arkB:2,arcBkB:3,arcBdBkB:4};
OT_LOSS[7]=lossTable('0.0:22 30 38 46 54 62 70 78 86 94 102 110 118 126 134 142 150 158 166 174 182 190 198 178 178;0.1:20 28 36 44 52 60 68 76 84 92 100 108 116 124 132 140 148 156 164 172 180 165 173 184 212;0.2:18 26 34 42 50 58 66 74 82 90 98 106 114 122 130 138 146 154 162 170 171 158 167 202 210;0.3:16 24 32 40 48 56 64 72 80 88 96 104 112 120 128 136 144 152 156 139 135 141 192 200 208;0.4:14 22 30 38 46 54 62 70 78 86 94 102 110 118 126 134 142 142 123 110 118 182 190 198 206;0.5:12 20 28 36 44 52 60 68 76 84 92 100 108 116 124 53 58 83 112 112 172 180 188 196 204;0.6:10 18 26 34 42 50 58 66 74 82 90 98 17 21 23 130 74 74 154 162 170 178 186 194 202;0.7:8 16 24 32 40 48 56 64 72 6 3 5 104 25 25 128 136 144 152 160 168 176 184 192 200;0.8:6 14 22 30 38 46 5 10 70 2 1 34 102 110 118 126 134 142 150 158 166 174 182 190 198;0.9:4 12 20 28 36 18 40 60 68 76 84 92 100 108 116 124 132 140 148 156 164 172 180 188 196;1.0:22 30 38 46 54 62 70 78 86 94 102 110 118 126 134 142 150 158 166 159 177 195 198 206 214;1.1:20 28 36 44 52 60 68 76 84 92 100 108 116 124 132 140 148 156 170 188 210 188 196 204 212;1.2:18 26 34 42 50 58 66 74 82 90 98 106 114 122 130 113 151 164 187 209 287 186 194 202 210;1.3:16 24 32 40 48 56 64 72 80 88 96 104 112 83 83 129 143 167 184 462 176 184 192 200 208;1.4:14 22 30 38 46 54 62 70 78 86 23 22 51 62 105 120 136 154 164 166 174 182 190 198 206;1.5:12 20 28 36 44 52 60 68 6 8 18 38 49 74 89 109 139 149 156 164 172 180 188 196 204;1.6:10 18 26 34 42 9 11 4 4 14 23 37 51 67 83 119 120 146 154 162 170 178 186 194 202;1.7:8 16 24 16 12 3 1 1 6 8 22 31 46 65 69 128 136 144 152 160 168 176 184 192 200;1.8:6 14 14 4 1 0 0 1 5 9 12 28 47 110 118 126 134 142 150 158 166 174 182 190 198;1.9:4 12 1 0 0 0 0 2 68 76 84 92 100 108 116 124 132 140 148 156 164 172 180 188 196;2.0:22 30 38 46 54 62 70 78 86 94 102 110 118 126 120 125 154 177 195 222 392 294 198 206 214;2.1:20 28 36 44 52 60 68 76 84 92 100 108 114 138 159 176 195 241 257 452 452 188 196 204 212;2.2:18 26 34 42 50 58 66 74 82 90 98 98 112 159 185 209 253 272 471 315 178 186 194 202 210;2.3:16 24 32 40 48 56 64 72 80 67 63 97 140 172 193 231 258 362 524 168 176 184 192 200 208;2.4:14 22 30 38 46 54 62 22 26 50 82 112 142 169 189 219 411 150 158 166 174 182 190 198 206;2.5:12 20 28 12 22 4 11 21 32 60 85 110 131 152 176 241 245 148 156 164 172 180 188 196 204;2.6:10 11 12 4 1 1 11 26 40 59 78 99 125 155 163 167 138 146 154 162 170 178 186 194 202;2.7:8 7 2 0 0 6 9 20 34 49 76 83 90 114 120 128 136 144 152 160 168 176 184 192 200;2.8:6 1 0 0 1 3 7 12 19 26 37 62 102 110 118 126 134 142 150 158 166 174 182 190 198;2.9:4 0 0 0 0 0 0 0 2 76 84 92 100 108 116 124 132 140 148 156 164 172 180 188 196;3.0:22 30 38 46 54 62 70 78 86 94 107 106 113 148 161 185 213 292 344 353 392 294 198 206 214;3.1:20 28 36 44 52 60 68 76 102 112 134 156 170 192 238 276 285 367 477 460 456 188 196 204 212;3.2:18 26 34 42 50 58 66 73 114 138 166 195 229 273 313 395 534 497 476 315 178 186 194 202 210;3.3:16 24 32 40 48 56 56 100 122 157 191 228 267 308 369 503 519 500 316 168 176 184 192 200 208;3.4:14 22 30 10 21 33 75 92 127 161 194 228 262 289 370 416 427 284 158 166 174 182 190 198 206;3.5:12 20 4 8 27 33 66 93 125 154 183 214 238 276 301 243 263 148 156 164 172 180 188 196 204;3.6:10 1 2 8 17 39 62 87 112 139 170 208 236 277 204 214 138 146 154 162 170 178 186 194 202;3.7:8 0 0 5 16 33 51 73 101 122 147 159 174 154 120 128 136 144 152 160 168 176 184 192 200;3.8:6 0 0 4 11 18 27 30 38 55 73 84 102 110 118 126 134 142 150 158 166 174 182 190 198;3.9:4 0 0 0 0 0 0 0 36 44 84 92 100 108 116 124 132 140 148 156 164 172 180 188 196;4.0:22 30 38 46 54 62 63 65 90 106 128 140 158 184 219 241 282 353 166 287 291 190 198 206 214;4.1:20 28 36 44 62 54 99 111 139 157 178 213 253 292 303 364 423 427 164 316 320 188 196 204 212;4.2:18 26 34 51 68 105 138 168 194 230 285 334 355 366 435 436 487 548 553 363 178 186 194 202 210;4.3:16 24 22 55 94 135 174 214 264 311 362 380 406 458 518 542 594 618 617 168 176 184 192 200 208;4.4:14 6 24 58 98 139 176 220 264 309 350 370 408 458 485 543 559 560 158 166 174 182 190 198 206;4.5:12 8 25 63 101 135 176 213 251 290 330 355 407 439 482 504 522 148 156 164 172 180 188 196 204;4.6:10 7 27 61 91 127 158 191 229 251 294 347 361 330 432 289 138 146 154 162 170 178 186 194 202;4.7:8 3 24 49 77 102 134 168 207 215 235 268 273 275 120 128 136 144 152 160 168 176 184 192 200;4.8:6 0 17 28 37 44 56 64 89 95 94 89 102 110 118 126 134 142 150 158 166 174 182 190 198;4.9:4 0 0 0 0 0 0 1 1 2 84 92 100 108 116 124 132 140 148 156 164 172 180 188 196;5.0:0 20 49 50 67 79 84 101 110 129 147 171 191 212 246 265 289 340 360 380 400 420 440 460 480;5.1:0 50 51 72 90 104 122 145 171 197 234 275 303 309 333 348 422 449 540 570 600 630 660 690 720;5.2:0 52 85 110 138 166 200 239 283 335 376 432 402 470 458 498 584 680 720 760 800 840 880 920 960;5.3:0 101 167 211 248 295 344 394 451 459 517 567 594 643 672 690 800 850 900 950 1000 1050 1100 1150 1200;5.4:0 92 157 202 243 294 342 394 436 466 504 532 626 615 650 750 800 850 900 950 1000 1050 1100 1150 1200;5.5:0 86 150 193 238 282 326 360 428 444 490 526 581 600 700 750 800 850 900 950 1000 1050 1100 1150 1200;5.6:0 83 135 176 216 254 295 340 374 421 453 481 530 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;5.7:0 71 106 143 179 221 269 286 314 333 331 448 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;5.8:0 36 52 65 75 91 103 131 147 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;5.9:0 0 0 0 0 1 6 7 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;6.0:0 44 50 50 67 70 79 98 114 132 150 171 191 212 246 265 289 340 360 380 400 420 440 460 480;6.1:0 50 51 65 82 100 122 147 173 200 235 276 303 289 314 376 432 510 540 570 600 630 660 690 720;6.2:0 51 77 106 136 167 203 244 287 335 376 432 399 439 493 522 640 680 720 760 800 840 880 920 960;6.3:0 94 164 212 256 304 354 401 448 475 521 567 609 671 697 750 800 850 900 950 1000 1050 1100 1150 1200;6.4:0 88 156 205 252 301 348 398 437 464 505 541 599 654 700 750 800 850 900 950 1000 1050 1100 1150 1200;6.5:0 85 150 198 244 289 333 373 429 452 496 531 590 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;6.6:0 82 139 183 225 265 306 351 403 450 453 505 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;6.7:0 72 116 164 203 239 287 291 297 340 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;6.8:0 51 75 98 117 148 127 140 238 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;6.9:0 0 0 0 3 9 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;7.0:0 47 50 50 55 66 80 103 117 136 153 171 194 212 248 288 298 340 360 380 400 420 440 460 480;7.1:0 50 51 60 77 99 127 151 178 203 235 272 303 332 359 374 432 510 540 570 600 630 660 690 720;7.2:0 50 75 102 133 169 207 247 290 333 371 436 421 486 508 515 640 680 720 760 800 840 880 920 960;7.3:0 94 162 211 256 306 358 405 453 478 533 578 649 692 697 750 800 850 900 950 1000 1050 1100 1150 1200;7.4:0 88 155 205 253 303 351 402 437 466 514 546 652 661 700 750 800 850 900 950 1000 1050 1100 1150 1200;7.5:0 85 149 198 245 292 336 376 429 458 488 575 598 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;7.6:0 83 140 184 227 267 310 351 403 463 490 512 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;7.7:0 74 119 167 204 241 288 291 330 348 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;7.8:0 55 80 107 120 153 125 221 238 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;7.9:0 0 1 3 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;8.0:0 50 50 52 56 70 88 106 119 141 163 178 202 229 253 300 320 340 360 380 400 420 440 460 480;8.1:0 50 51 59 79 104 131 155 184 212 241 276 305 341 420 450 480 510 540 570 600 630 660 690 720;8.2:0 51 73 101 136 173 211 253 295 333 364 413 457 489 560 600 640 680 720 760 800 840 880 920 960;8.3:0 95 158 210 258 312 363 413 454 507 564 613 651 663 700 750 800 850 900 950 1000 1050 1100 1150 1200;8.4:0 89 153 204 254 307 353 408 439 520 555 608 622 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;8.5:0 85 147 198 247 295 341 377 478 500 532 559 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;8.6:0 82 139 185 229 271 318 359 404 468 499 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;8.7:0 74 120 167 204 245 291 284 363 436 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;8.8:0 56 80 107 120 154 189 310 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;8.9:0 0 16 150 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;9.0:0 50 50 53 59 74 93 110 126 153 167 197 224 229 280 300 320 340 360 380 400 420 440 460 480;9.1:0 50 51 63 84 109 136 161 197 223 261 295 319 367 420 450 480 510 540 570 600 630 660 690 720;9.2:0 52 72 103 142 180 219 264 305 349 383 458 486 520 560 600 640 680 720 760 800 840 880 920 960;9.3:0 97 157 211 265 322 373 426 498 552 601 633 631 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;9.4:0 90 151 203 257 311 357 408 450 509 586 595 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;9.5:0 86 146 198 249 299 346 397 479 531 539 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;9.6:0 82 138 186 231 278 327 368 405 478 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;9.7:0 74 120 167 207 249 298 346 374 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;9.8:0 56 80 107 140 154 210 331 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;10.0:0 50 50 54 64 78 100 113 141 165 179 201 226 260 280 300 320 340 360 380 400 420 440 460 480;10.1:0 50 52 66 89 117 143 175 215 241 284 311 353 390 420 450 480 510 540 570 600 630 660 690 720;10.2:0 52 75 109 150 189 231 285 325 381 420 438 478 520 560 600 640 680 720 760 800 840 880 920 960;10.3:0 99 162 219 275 329 394 459 538 576 600 612 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;10.4:0 90 149 204 260 316 366 425 434 509 562 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;10.5:0 86 145 200 253 305 356 416 484 531 540 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;10.6:0 82 138 188 236 284 339 409 450 487 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;10.7:0 74 120 168 210 257 309 388 411 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;10.8:0 56 80 108 141 143 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;11.0:0 50 50 56 67 88 103 127 152 169 159 220 240 260 280 300 320 340 360 380 400 420 440 460 480;11.1:0 50 53 70 97 127 154 200 225 239 264 330 360 390 420 450 480 510 540 570 600 630 660 690 720;11.2:0 52 79 118 161 200 257 303 332 366 400 440 480 520 560 600 640 680 720 760 800 840 880 920 960;11.3:0 105 169 228 282 354 414 450 477 513 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;11.4:0 90 148 207 265 321 376 423 442 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;11.5:0 86 145 203 257 310 378 401 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;11.6:0 82 139 190 242 300 343 400 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;11.7:0 75 121 169 216 282 303 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;11.8:0 56 80 107 139 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;12.0:0 50 50 58 76 96 108 129 156 180 200 220 240 260 280 300 320 340 360 380 400 420 440 460 480;12.1:0 50 54 77 112 134 167 199 235 270 300 330 360 390 420 450 480 510 540 570 600 630 660 690 720;12.2:0 53 84 130 174 216 272 305 334 360 400 440 480 520 560 600 640 680 720 760 800 840 880 920 960;12.3:0 106 175 241 303 367 401 415 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;12.4:0 89 151 212 273 328 388 397 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;12.5:0 85 147 209 262 323 364 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;12.6:0 82 140 194 247 305 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;12.7:0 75 122 172 229 283 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;12.8:0 56 80 104 95 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;13.0:0 50 50 62 87 95 106 140 160 180 200 220 240 260 280 300 320 340 360 380 400 420 440 460 480;13.1:0 50 55 92 119 131 161 210 240 270 300 330 360 390 420 450 480 510 540 570 600 630 660 690 720;13.2:0 53 93 148 178 210 248 280 320 360 400 440 480 520 560 600 640 680 720 760 800 840 880 920 960;13.3:0 107 194 251 284 310 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;13.4:0 90 154 227 265 297 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;13.5:0 85 153 216 246 277 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;13.6:0 81 147 194 229 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;13.7:0 76 124 168 182 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;13.8:0 56 77 94 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;14.0:0 50 51 71 88 100 120 140 160 180 200 220 240 260 280 300 320 340 360 380 400 420 440 460 480;14.1:0 50 63 98 125 150 180 210 240 270 300 330 360 390 420 450 480 510 540 570 600 630 660 690 720;14.2:0 54 107 148 179 200 240 280 320 360 400 440 480 520 560 600 640 680 720 760 800 840 880 920 960;14.3:0 128 194 220 236 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;14.4:0 88 173 208 222 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;14.5:0 85 161 190 216 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;14.6:0 84 143 159 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;14.7:0 76 123 123 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;14.8:0 55 73 150 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;15.0:0 50 50 60 80 100 120 140 160 180 200 220 240 260 280 300 320 340 360 380 400 420 440 460 480;15.1:0 50 52 90 120 150 180 210 240 270 300 330 360 390 420 450 480 510 540 570 600 630 660 690 720;15.2:0 54 91 120 160 200 240 280 320 360 400 440 480 520 560 600 640 680 720 760 800 840 880 920 960;15.3:0 107 130 150 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;15.4:0 91 121 150 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;15.5:0 83 110 150 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;15.6:0 73 100 150 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;15.7:0 64 90 150 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;15.8:0 54 100 150 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200');
OT_BOOK[7]={"":6,gB:4,eBgB:20,eBgBuB:7,eBgBhBuB:9,eBgBhBjBuB:17,eBgBhGuB:11,eBgBhYuB:11,eBgBhOuB:9,eBgBhruB:1,eBgBuT:0,aBeBgBuT:1,aBbBeBgBuT:3,eBgBuG:9,eBgBjBuG:14,eBgBuY:9,eBgBjBuY:14,eBgBuO:5,eBgBur:5,eTgB:11,eTgBlB:0,aBeTgBlB:5,aBeTfBgBlB:10,eTgBlG:18,eTgBlY:18,eTgBlO:21,eTgBlr:21,eGgB:24,eGgByB:7,eGgBhByB:19,eGgByT:11,eYgB:24,eYgByB:7,eYgBhByB:19,eYgByT:11,eOgB:1,bBeOgB:0,aBbBeOgB:2,ergB:1,bBergB:0,aBbBergB:2,gT:18,gG:16,gGqB:18,gGqT:8,gGqG:13,gGnBqG:7,gGqY:11,gGqO:11,gGqr:11,gY:16,gYqB:18,gYqT:8,gYqG:11,gYqY:12,gYmBqY:13,gYqO:11,gYqr:15,gO:7,gOhB:16,gOhBqB:17,gOhBqBrB:0,gOhT:5,gOhG:8,gOhY:8,gOhO:13,gOhOnB:16,gOhr:1,gr:5,fBgr:16,fBgrqB:17,fTgr:7,fGgr:7,fYgr:7,fOgr:7,frgr:13,frgrnB:15};
OT_LOSS[8]=lossTable('0.0:22 30 38 46 54 62 70 78 86 94 102 110 118 126 134 142 150 158 166 174 182 190 198 206 25;0.1:20 28 36 44 52 60 68 76 84 92 100 108 116 124 132 140 148 156 164 172 180 188 196 204 23;0.2:18 26 34 42 50 58 66 74 82 90 98 106 114 122 130 138 146 154 162 170 178 186 16 16 210;0.3:16 24 32 40 48 56 64 72 80 88 96 104 112 120 128 136 144 152 160 168 12 12 192 200 208;0.4:14 22 30 38 46 54 62 70 78 86 94 102 110 118 126 134 3 3 3 166 174 182 190 198 206;0.5:12 20 28 36 43 35 60 68 76 84 0 0 1 116 124 132 140 148 156 164 172 180 188 196 204;0.6:10 18 26 13 19 34 46 35 74 82 90 98 106 114 122 130 138 146 154 162 170 178 186 194 202;0.7:8 16 24 29 40 48 56 64 72 80 88 96 104 112 120 128 136 144 152 160 168 176 184 192 200;1.0:22 30 38 46 54 62 70 78 86 94 102 110 118 126 134 142 150 158 166 174 182 190 26 27 28;1.1:20 28 36 44 52 60 68 76 84 92 100 108 116 124 132 140 148 156 164 172 23 24 26 27 212;1.2:18 26 34 42 50 58 66 74 82 90 98 106 114 122 130 138 146 22 16 17 22 25 194 202 210;1.3:16 24 32 40 48 56 64 72 80 88 96 104 112 8 9 4 10 11 14 19 23 116 192 200 208;1.4:14 22 30 38 46 54 62 70 78 33 7 2 3 3 4 6 7 8 19 166 174 182 190 198 206;1.5:12 19 27 36 44 9 0 0 1 1 1 2 2 2 98 132 140 148 156 164 172 180 188 196 204;1.6:10 12 9 0 0 0 0 0 16 82 90 98 106 114 122 130 138 146 154 162 170 178 186 194 202;1.7:8 9 11 3 9 3 4 22 72 80 88 96 104 112 120 128 136 144 152 160 168 176 184 192 200;2.0:22 30 38 46 54 62 70 78 86 94 102 110 118 126 134 142 150 158 27 28 29 29 198 206 214;2.1:20 28 36 44 52 60 68 76 84 92 100 108 116 124 132 84 24 25 27 28 28 188 196 204 212;2.2:18 26 34 42 50 58 66 74 82 90 98 106 106 14 17 21 24 26 29 34 178 186 194 202 210;2.3:16 24 32 40 48 56 64 72 13 5 8 10 12 15 19 22 27 32 160 168 176 184 192 200 208;2.4:14 22 22 17 8 2 3 3 3 4 6 8 9 11 13 15 26 150 158 166 174 182 190 198 206;2.5:12 2 1 1 1 2 2 2 2 3 4 4 5 8 124 132 140 148 156 164 172 180 188 196 204;2.6:10 0 0 0 0 0 0 0 0 0 17 20 57 92 122 130 138 146 154 162 170 178 186 194 202;2.7:8 0 0 0 1 8 54 64 72 80 88 96 104 112 120 128 136 144 152 160 168 176 184 192 200;3.0:22 30 38 46 54 62 70 78 86 94 102 110 60 28 29 29 29 30 30 35 182 190 198 206 214;3.1:20 28 36 44 52 60 68 76 84 23 24 26 27 28 29 29 30 31 33 172 180 188 196 204 212;3.2:18 26 34 42 50 55 12 14 18 21 24 26 27 29 33 39 43 154 162 170 178 186 194 202 210;3.3:16 20 11 6 5 7 11 14 18 22 24 32 42 47 85 136 144 152 160 168 176 184 192 200 208;3.4:14 10 5 4 5 6 8 11 12 14 17 21 26 33 126 134 142 150 158 166 174 182 190 198 206;3.5:12 6 3 2 3 4 5 5 6 7 8 9 108 116 124 132 140 148 156 164 172 180 188 196 204;3.6:10 0 0 0 0 0 0 0 1 3 90 98 106 114 122 130 138 146 154 162 170 178 186 194 202;3.7:8 0 0 0 0 7 42 64 72 80 88 96 104 112 120 128 136 144 152 160 168 176 184 192 200;4.0:22 30 38 46 54 62 70 40 29 29 30 30 30 30 30 31 150 158 166 174 182 190 198 206 214;4.1:20 28 30 27 26 26 28 29 29 29 30 30 30 31 32 36 148 156 164 172 180 188 196 204 212;4.2:18 28 25 23 24 26 27 29 30 31 34 38 47 48 110 138 146 154 162 170 178 186 194 202 210;4.3:16 14 17 20 23 28 36 46 60 80 104 115 176 148 128 136 144 152 160 168 176 184 192 200 208;4.4:14 11 13 15 17 20 24 29 37 41 73 97 110 118 126 134 142 150 158 166 174 182 190 198 206;4.5:12 6 7 8 9 11 12 13 14 51 92 100 108 116 124 132 140 148 156 164 172 180 188 196 204;4.6:10 0 0 1 2 2 1 5 40 82 90 98 106 114 122 130 138 146 154 162 170 178 186 194 202;4.7:8 0 0 0 0 23 56 64 72 80 88 96 104 112 120 128 136 144 152 160 168 176 184 192 200;5.0:0 30 30 30 30 30 30 30 30 30 30 30 237 260 280 300 320 340 360 380 400 420 440 460 480;5.1:0 30 30 30 30 30 30 30 30 31 31 31 338 390 420 450 480 510 540 570 600 630 660 690 720;5.2:0 30 30 30 30 31 32 35 40 49 59 440 480 520 560 600 640 680 720 760 800 840 880 920 960;5.3:0 47 53 66 89 122 163 216 264 398 484 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;5.4:0 34 36 42 51 63 79 149 270 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;5.5:0 21 21 22 24 27 124 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;5.6:0 8 8 7 5 176 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;5.7:0 0 0 0 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;6.0:0 30 30 30 30 30 30 30 30 30 30 30 240 260 280 300 320 340 360 380 400 420 440 460 480;6.1:0 30 30 30 30 30 30 30 30 31 31 31 338 390 420 450 480 510 540 570 600 630 660 690 720;6.2:0 30 30 30 31 31 33 36 41 49 59 440 480 520 560 600 640 680 720 760 800 840 880 920 960;6.3:0 85 93 130 180 213 213 274 300 405 484 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;6.4:0 70 73 91 124 152 178 189 266 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;6.5:0 60 59 60 107 121 218 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;6.6:0 37 38 62 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;6.7:0 0 0 0 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;7.0:0 30 30 30 30 30 30 30 30 30 30 30 240 260 280 300 320 340 360 380 400 420 440 460 480;7.1:0 30 30 30 30 30 30 30 30 31 31 31 338 390 420 450 480 510 540 570 600 630 660 690 720;7.2:0 30 30 30 31 31 33 36 42 49 60 440 480 520 560 600 640 680 720 760 800 840 880 920 960;7.3:0 138 147 204 225 225 225 277 299 409 484 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;7.4:0 121 126 179 195 177 186 205 266 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;7.5:0 96 98 151 192 127 218 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;7.6:0 49 50 82 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;7.7:0 0 0 0 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;8.0:0 30 30 30 30 30 30 30 30 30 30 30 240 260 280 300 320 340 360 380 400 420 440 460 480;8.1:0 30 30 30 30 30 30 30 30 31 31 32 342 390 420 450 480 510 540 570 600 630 660 690 720;8.2:0 30 30 30 31 31 33 37 43 52 58 440 480 520 560 600 640 680 720 760 800 840 880 920 960;8.3:0 148 157 203 219 214 229 283 316 414 484 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;8.4:0 131 137 211 205 185 192 226 266 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;8.5:0 100 102 169 199 127 284 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;8.6:0 49 50 82 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;8.7:0 0 0 0 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;9.0:0 30 30 30 30 30 30 30 30 30 30 30 240 260 280 300 320 340 360 380 400 420 440 460 480;9.1:0 30 30 30 30 30 30 30 31 31 32 32 360 390 420 450 480 510 540 570 600 630 660 690 720;9.2:0 30 30 30 31 32 34 38 45 54 46 440 480 520 560 600 640 680 720 760 800 840 880 920 960;9.3:0 143 149 178 193 210 245 296 356 414 484 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;9.4:0 132 139 211 208 182 187 276 272 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;9.5:0 100 102 165 201 171 284 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;9.6:0 49 50 82 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;9.7:0 0 0 0 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;10.0:0 30 30 30 30 30 30 30 30 30 30 31 240 260 280 300 320 340 360 380 400 420 440 460 480;10.1:0 30 30 30 30 30 30 30 31 32 32 31 360 390 420 450 480 510 540 570 600 630 660 690 720;10.2:0 30 30 30 31 32 36 43 53 46 47 440 480 520 560 600 640 680 720 760 800 840 880 920 960;10.3:0 140 146 182 200 213 185 278 327 467 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;10.4:0 132 139 212 212 181 192 323 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;10.5:0 100 102 168 196 219 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;10.6:0 49 50 82 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;10.7:0 0 0 0 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;11.0:0 30 30 30 30 30 30 30 30 30 30 220 240 260 280 300 320 340 360 380 400 420 440 460 480;11.1:0 30 30 30 30 30 30 31 31 32 61 330 360 390 420 450 480 510 540 570 600 630 660 690 720;11.2:0 30 30 30 31 33 38 50 64 197 400 440 480 520 560 600 640 680 720 760 800 840 880 920 960;11.3:0 142 150 192 209 233 265 398 402 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;11.4:0 132 139 210 207 183 272 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;11.5:0 100 102 170 202 239 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;11.6:0 49 50 82 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;11.7:0 0 0 0 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;12.0:0 30 30 30 30 30 30 30 30 35 200 220 240 260 280 300 320 340 360 380 400 420 440 460 480;12.1:0 30 30 30 30 30 30 31 31 270 300 330 360 390 420 450 480 510 540 570 600 630 660 690 720;12.2:0 30 30 30 32 35 43 56 320 360 400 440 480 520 560 600 640 680 720 760 800 840 880 920 960;12.3:0 150 160 213 246 265 312 352 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;12.4:0 132 139 208 213 191 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;12.5:0 100 102 167 207 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;12.6:0 49 50 82 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;12.7:0 0 0 0 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;13.0:0 30 30 30 30 30 30 140 160 180 200 220 240 260 280 300 320 340 360 380 400 420 440 460 480;13.1:0 30 30 30 30 31 30 210 240 270 300 330 360 390 420 450 480 510 540 570 600 630 660 690 720;13.2:0 30 30 31 36 45 167 280 320 360 400 440 480 520 560 600 640 680 720 760 800 840 880 920 960;13.3:0 163 172 226 269 269 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;13.4:0 132 138 201 230 256 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;13.5:0 100 102 162 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;13.6:0 49 50 82 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;13.7:0 0 0 0 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;14.0:0 30 30 30 30 30 120 140 160 180 200 220 240 260 280 300 320 340 360 380 400 420 440 460 480;14.1:0 30 30 30 31 31 180 210 240 270 300 330 360 390 420 450 480 510 540 570 600 630 660 690 720;14.2:0 30 30 32 43 62 240 280 320 360 400 440 480 520 560 600 640 680 720 760 800 840 880 920 960;14.3:0 167 173 212 238 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;14.4:0 133 137 186 213 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;14.5:0 100 102 155 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;14.6:0 49 50 82 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;14.7:0 0 0 0 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;15.0:0 30 30 30 30 100 120 140 160 180 200 220 240 260 280 300 320 340 360 380 400 420 440 460 480;15.1:0 30 30 30 32 150 180 210 240 270 300 330 360 390 420 450 480 510 540 570 600 630 660 690 720;15.2:0 30 30 33 57 200 240 280 320 360 400 440 480 520 560 600 640 680 720 760 800 840 880 920 960;15.3:0 160 162 183 225 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;15.4:0 133 135 165 199 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;15.5:0 100 101 128 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;15.6:0 49 50 82 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;15.7:0 0 0 0 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;16.0:0 30 30 30 55 100 120 140 160 180 200 220 240 260 280 300 320 340 360 380 400 420 440 460 480;16.1:0 30 30 31 68 150 180 210 240 270 300 330 360 390 420 450 480 510 540 570 600 630 660 690 720;16.2:0 30 30 36 81 200 240 280 320 360 400 440 480 520 560 600 640 680 720 760 800 840 880 920 960;16.3:0 134 134 135 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;16.4:0 116 116 125 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;16.5:0 100 100 104 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;16.6:0 49 50 82 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;16.7:0 0 0 0 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;17.0:0 30 30 30 80 100 120 140 160 180 200 220 240 260 280 300 320 340 360 380 400 420 440 460 480;17.1:0 30 30 30 115 150 180 210 240 270 300 330 360 390 420 450 480 510 540 570 600 630 660 690 720;17.2:0 30 30 34 140 200 240 280 320 360 400 440 480 520 560 600 640 680 720 760 800 840 880 920 960;17.3:0 85 85 79 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;17.4:0 72 72 65 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;17.5:0 61 61 63 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;17.6:0 49 49 84 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;17.7:0 0 0 0 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;18.0:0 30 30 37 80 100 120 140 160 180 200 220 240 260 280 300 320 340 360 380 400 420 440 460 480;18.1:0 30 30 30 120 150 180 210 240 270 300 330 360 390 420 450 480 510 540 570 600 630 660 690 720;18.2:0 30 30 30 160 200 240 280 320 360 400 440 480 520 560 600 640 680 720 760 800 840 880 920 960;18.3:0 30 30 30 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;18.4:0 20 20 75 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;18.5:0 10 10 99 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200;18.6:0 0 0 131 200 250 300 350 400 450 500 550 600 650 700 750 800 850 900 950 1000 1050 1100 1150 1200');
/*END*/
function otState(cells){
  var b=0,h=0;cells.forEach(function(c){if(c==='B')b++;else if(c)h++});
  return {mask:maskOf(cells),b:b,h:h};
}
/* opening book: the board turned or mirrored any way finds the same advice */
var TURN=[];
for(var tn=0;tn<8;tn++)(function(k){TURN.push(function(x){var r=x/5|0,c=x%5,t;if(k&1)c=4-c;if(k&2)r=4-r;if(k&4){t=r;r=c;c=t}return r*5+c})})(tn);
function bookKey(cells,f){
  var a=[];cells.forEach(function(c,i){if(c)a.push(String.fromCharCode(97+f(i))+c)});
  return a.sort().join('');
}
var BOOKC='BTGYO';
function book(cells,nc){
  var B=OT_BOOK[nc],rare=null,ok=B&&cells.every(function(c){if(c&&BOOKC.indexOf(c)<0){if(rare&&rare!==c)return false;rare=c}return true});
  if(!ok)return null;
  var cs=cells.map(function(c){return c&&BOOKC.indexOf(c)<0?'r':c});
  for(var k=0;k<8;k++){
    var a=B[bookKey(cs,TURN[k])];
    if(a!==undefined)for(var x=0;x<25;x++)if(TURN[k](x)===a)return x;
  }
  return null;
}
function otSearch(cells,nc,cap,seed,bonus){
  var B=otBoards(cells,nc,cap,rng(seed||12345)),n=B.list.length;
  if(!n)return null;
  var data=new Uint8Array(n*25);
  B.list.forEach(function(b,i){
    b.forEach(function(m,k){while(m){var z=m&-m;data[i*25+31-Math.clz32(z)]=B.ids[k];m^=z}});
  });
  var av=0,V=[10,20,35,55,90,76,104,150,500];
  B.ra.odds.forEach(function(p,c){av+=p*V[5+c]});B.ra.hide.forEach(function(k){V[k]=av});
  V=V.map(function(v){return v+(bonus||0)});
  return {s:new Trace(n,data,V,OT_LOSS[nc]||OT_LOSS[8],B.n/n),B:B};
}
/* order: colors in the order they were clicked, needed to tell when the game ended */
function otOver(order){
  var b=0,h=0;
  for(var i=0;i<order.length;i++){if(order[i]==='B'){if(b>=3){if(h>=5)return true}else b++}else h++}
  return false;
}
function solveTrace(cells,nc,order,ms,cap,bonus){
  var st=otState(cells),z=otSearch(cells,nc,cap||8000,0,bonus);
  if(!z)return {error:1};
  if(otOver(order||[]))return {over:1};

  if(st.mask===MX)return {over:1,all:1};
  var out=z.s.best(st,ms||900,z.B.exact),bk=z.B.exact&&z.B.n<=1?null:book(cells,nc);
  if(bk!==null)out.best=bk,out.ev=null;
  /* give the stand-in colors back their real odds */
  out.cells.forEach(function(c){
    var p=0;z.B.ra.hide.forEach(function(k){var n=OTC[k];p+=c.p[n]||0;delete c.p[n]});
    if(p)z.B.ra.odds.forEach(function(q,i){if(q*p>1e-9)c.p[OTC[5+i]]=q*p});
  });
  if(z.s.n===1||(z.B.exact&&z.B.ship===(0x1ffffff&~z.B.blue)))out=otKnown(z,st,out);
  out.blues=Math.min(3,st.b);out.hits=st.h;out.boards=z.B.n;out.exact=z.B.exact;
  /* sampled chances can round to 0 or 1; these two masks are always exact */
  out.can=otCan(cells,nc);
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
    v+=q*((c==='P'?VAL.P+BONUS:0)+ohV(k,n-1,p,g,d+(c==='D'),b+(c==='B'),t+(c==='T'),m-1));
  }
  return v;
}
function ohActs(k,n,p,f,d,b,t){
  var A=[],i,g;
  for(i=5;i>=0;i--)if(f[i]){g=f.slice();g[i]--;A.push({a:FL[i],ev:BONUS+FV[i]+ohV(k-1,n,p,g,d,b,t,0)});break}
  if(d)A.push({a:'D',ev:DP*(BONUS+VAL.P+ohV(k,n,p,f,d-1,b,t,0))+(1-DP)*(BONUS+DV+ohV(k-1,n,p,f,d-1,b,t,0))});
  if(b)A.push({a:'B',ev:BONUS+VAL.B+ohV(k-1,n,p,f,d,b-1,t,3)});
  if(t)A.push({a:'T',ev:BONUS+VAL.T+ohV(k-1,n,p,f,d,b,t-1,1)});
  if(n){
    var q=p/n,p2=n>1?p*(1-1/n)/(1-q):0,e=0;
    for(var c in OHD){
      i=FL.indexOf(c);var x;
      if(i>=0)x=BONUS+FV[i]+ohV(k-1,n-1,p2,f,d,b,t,0);
      else if(c==='P')x=BONUS+VAL.P+ohV(k,n-1,p2,f,d,b,t,0);
      else if(c==='D')x=DP*(BONUS+VAL.P+ohV(k,n-1,p2,f,d,b,t,0))+(1-DP)*(BONUS+DV+ohV(k-1,n-1,p2,f,d,b,t,0));
      else x=BONUS+VAL[c]+ohV(k-1,n-1,p2,f,d,b,t,c==='B'?3:1);
      e+=OHD[c]*x;
    }
    A.push({a:'U',ev:q*(CHEST+5*BONUS+ohV(k-1,n-1,0,f,d,b,t,0))+(1-q)*e});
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
  if(cnt.P){res.best='P';res.ev=(b?b.ev:0)+cnt.P*(VAL.P+BONUS)}
  else if(b){res.best=b.a;res.ev=b.ev}
  else return {over:1};
  return res;
}

function solve(q){
  var b=+q.bonus;b=b>0&&b<1e6?b:0;
  if(b!==BONUS){BONUS=b;ohMemo.clear()}
  if(q.game==='oc')return ocBonus(solveChest(q.cells));
  if(q.game==='oq')return solveQuest(q.cells,q.ms);
  if(q.game==='ot')return solveTrace(q.cells,q.colors,q.order,q.ms,q.cap,BONUS);
  return solveHarvest(q.cells);
}
root.SphereSolvers={solve:solve,VAL:VAL,_:{OQ:OQ,Trace:Trace,otBoards:otBoards,otCan:otCan,book:book,Search:Search,oqAll:oqAll,otSearch:otSearch,otState:otState,ocCells:ocCells,ocBelief:ocBelief,ohV:ohV,ohMemo:ohMemo,ocMemo:ocMemo}};
if(typeof module!=='undefined'&&module.exports)module.exports=root.SphereSolvers;
if(typeof WorkerGlobalScope!=='undefined'&&root instanceof WorkerGlobalScope)
  root.onmessage=function(e){var r;try{r=solve(e.data)}catch(x){r={error:2,msg:String(x)}}r.id=e.data.id;root.postMessage(r)};
})(typeof self!=='undefined'?self:globalThis);
