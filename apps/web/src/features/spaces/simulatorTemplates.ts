/** Deterministic simulator starters (Phase 3 floor): self-contained code
 *  using host CSS variables only — no network, no storage. */
import type { SimulatorCode } from './SimulatorFrame';

export const SIMULATOR_TEMPLATES: Array<{ id: string; title: string; code: SimulatorCode }> = [
  {
    id: 'counter',
    title: 'Counter Lab',
    code: {
      html: '<div class="wrap"><h1 id="n">0</h1><p>Predict: what does +3 do twice? The invariant: state lives in one variable.</p><div class="row"><button id="dec">−1</button><button id="inc">+1</button><button id="triple">+3</button></div></div>',
      css: 'body{margin:0;font-family:system-ui;background:var(--bg);color:var(--ink)} .wrap{padding:20px} h1{font-size:44px;margin:4px 0} .row{display:flex;gap:8px} button{min-height:44px;padding:8px 14px;border-radius:10px;border:1px solid var(--line-2);background:var(--surface);color:var(--ink);cursor:pointer}',
      js: 'var n=0;function render(){document.getElementById("n").textContent=n;}document.getElementById("inc").onclick=function(){n+=1;render();};document.getElementById("dec").onclick=function(){n-=1;render();};document.getElementById("triple").onclick=function(){n+=3;render();};',
      version: 1,
    },
  },
  {
    id: 'loss-curve',
    title: 'Loss Curve Lab',
    code: {
      html: '<div class="wrap"><p>Drag the learning rate, press Train, and predict: too high oscillates, too low crawls.</p><label>Learning rate <span id="lr">0.30</span><input id="rate" type="range" min="5" max="90" value="30"></label><div class="row"><button id="train">Train 40 epochs</button></div><svg id="chart" viewBox="0 0 100 60" style="width:100%;height:180px"></svg><p id="out"></p></div>',
      css: 'body{margin:0;font-family:system-ui;background:var(--bg);color:var(--ink)} .wrap{padding:20px} input[type=range]{width:100%;min-height:44px} button{min-height:44px;padding:8px 14px;border-radius:10px;border:1px solid var(--line-2);background:var(--surface);color:var(--ink);cursor:pointer} .row{display:flex;gap:8px;margin:8px 0} polyline{stroke:var(--accent-strong);stroke-width:1.6;fill:none}',
      js: 'var rate=document.getElementById("rate"),lr=document.getElementById("lr"),chart=document.getElementById("chart"),out=document.getElementById("out");rate.oninput=function(){lr.textContent=(rate.value/100).toFixed(2);};document.getElementById("train").onclick=function(){var loss=2.4,r=rate.value/100,pts=[],s="";for(var i=0;i<40;i++){pts.push(loss);loss=Math.max(0.02,loss*(1-r*0.55));}pts.forEach(function(v,i){s+=(i/39*100)+","+(58-(v/2.6)*54)+" ";});chart.innerHTML="<polyline points=\\""+s+"\\"/>";out.textContent="Final loss "+loss.toFixed(3)+" after 40 epochs at lr "+r.toFixed(2);};',
      version: 1,
    },
  },
  {
    id: 'sort-bars',
    title: 'Sorting Bars Lab',
    code: {
      html: '<div class="wrap"><p>Press Step and predict the next swap. Invariant: after each pass the largest unsorted bar is parked at the right.</p><div id="bars" class="bars"></div><div class="row"><button id="step">Step</button><button id="reset">Reset</button></div><p id="out"></p></div>',
      css: 'body{margin:0;font-family:system-ui;background:var(--bg);color:var(--ink)} .wrap{padding:20px} .bars{display:flex;align-items:flex-end;gap:6px;height:150px} .bar{flex:1;background:var(--surface-2);border:1px solid var(--line-2);border-bottom:none;border-radius:6px 6px 0 0;color:var(--ink);text-align:center;font-size:12px} .bar.hot{background:var(--accent-strong);color:#fff} .row{display:flex;gap:8px;margin-top:10px} button{min-height:44px;padding:8px 14px;border-radius:10px;border:1px solid var(--line-2);background:var(--surface);color:var(--ink);cursor:pointer}',
      js: 'var arr=[42,11,63,7,25,51,18,34],i=0,end=arr.length-1,swaps=0;function render(hot){var bars=document.getElementById("bars");bars.innerHTML="";var max=63;arr.forEach(function(v,j){var d=document.createElement("div");d.className="bar"+(hot&&hot.indexOf(j)>=0?" hot":"");d.style.height=Math.max(14,v/max*140)+"px";d.textContent=v;bars.appendChild(d);});}function step(){if(i>=end){document.getElementById("out").textContent="Sorted in "+swaps+" swaps: "+arr.join(", ");return;}var hot=[i,i+1];if(arr[i]>arr[i+1]){var t=arr[i];arr[i]=arr[i+1];arr[i+1]=t;swaps++;}render(hot);i++;if(i>=end){end--;i=0;}}document.getElementById("step").onclick=step;document.getElementById("reset").onclick=function(){arr=[42,11,63,7,25,51,18,34];i=0;end=arr.length-1;swaps=0;render(null);document.getElementById("out").textContent="";};render(null);',
      version: 1,
    },
  },
];
