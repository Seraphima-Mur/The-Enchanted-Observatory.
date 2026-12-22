/* Canvas 2D: a gently twinkling star field. The cursor adds a subtle glow. */
(() => {
  const canvas = document.querySelector('#sky');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let stars=[], width=0,height=0, mouse=null, frame;
  function resize(){
    width=innerWidth;height=innerHeight;
    const dpr=Math.min(devicePixelRatio||1,2);
    canvas.width=width*dpr;canvas.height=height*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);
    let seed=35;const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
    stars=Array.from({length:Math.max(25,Math.min(65,Math.floor(width*height/22000)))},()=>({x:random()*width,y:random()*height,r:3+random()*13,a:.18+random()*.34,phase:random()*6.28}));
    if(reduced.matches)draw(0);
  }
  function draw(time){
    ctx.clearRect(0,0,width,height);
    for(const star of stars){
      const glow=mouse?Math.max(0,1-Math.hypot(mouse.x-star.x,mouse.y-star.y)/180)*.26:0;
      const r=star.r, x=star.x, y=star.y;
      ctx.globalAlpha=Math.min(.85,star.a+glow+(reduced.matches?0:Math.sin(time/1800+star.phase)*.11));
      ctx.fillStyle='#ffe69a';
      ctx.beginPath();ctx.moveTo(x,y-r*1.3);ctx.quadraticCurveTo(x+r*.13,y-r*.12,x+r,y);ctx.quadraticCurveTo(x+r*.12,y+r*.12,x,y+r*1.3);ctx.quadraticCurveTo(x-r*.13,y+r*.12,x-r,y);ctx.quadraticCurveTo(x-r*.12,y-r*.12,x,y-r*1.3);ctx.fill();
    }
    ctx.globalAlpha=1;
  }
  function run(time){draw(time);if(!reduced.matches)frame=requestAnimationFrame(run)}
  function restart(){cancelAnimationFrame(frame);if(!reduced.matches)frame=requestAnimationFrame(run);else draw(0)}
  addEventListener('resize',resize);addEventListener('pointermove',e=>{mouse={x:e.clientX,y:e.clientY}});addEventListener('pointerleave',()=>mouse=null);reduced.addEventListener('change',restart);
  resize();restart();
})();
