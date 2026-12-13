(() => {
  'use strict';

  const css = [
    '#dmGame{position:fixed;inset:0;z-index:999;display:none;overflow:hidden;color:#f1f7ff;font-family:Manrope,system-ui,Arial,sans-serif;background:radial-gradient(ellipse at 50% 42%,#102d4b 0%,#071a30 49%,#020a15 100%);overscroll-behavior:contain;touch-action:pan-y}',
    '#dmGame.open{display:block}',
    '#dmGame:before{content:"";position:absolute;inset:-5%;pointer-events:none;opacity:.14;background-image:radial-gradient(ellipse at 15% 20%,transparent 0 22px,#1d4e76 23px 24px,transparent 25px),radial-gradient(ellipse at 80% 70%,transparent 0 28px,#1d4e76 29px 30px,transparent 31px);background-size:190px 230px,260px 300px;transform:rotate(-9deg)}',
    '#dmGame:after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,#02091444,transparent 18% 82%,#02091444),linear-gradient(0deg,#02091466,transparent 20% 80%,#02091466)}',
    '.dm-scene{position:relative;z-index:1;width:min(100%,760px);height:100%;margin:auto;display:flex;flex-direction:column;justify-content:space-between;padding:calc(12px + env(safe-area-inset-top)) 12px calc(10px + env(safe-area-inset-bottom));gap:8px}',
    '.dm-opponents{flex:0 0 clamp(132px,22vh,190px);display:flex;align-items:flex-start;justify-content:center;gap:clamp(2px,2vw,15px);padding:32px 4px 0;position:relative;overflow:visible}',
    '.dm-opponent{position:relative;isolation:isolate;flex:0 1 132px;min-width:72px;max-width:136px;height:102px;margin:15px 0 0;padding:38px 7px 7px;text-align:center;border:1px solid #32648a;border-radius:22px;background:linear-gradient(155deg,#0b2038f5,#061326f7);box-shadow:0 8px 22px #0008,0 0 22px #178edb30;transition:border-color .25s,box-shadow .25s,transform .25s}',
    '.dm-opponent:before{content:"";position:absolute;z-index:-1;left:-22px;right:-22px;bottom:-22px;height:64px;border-radius:50%;background:repeating-linear-gradient(45deg,#17675f 0 7px,#104b4c 7px 14px);border:2px solid #b9e7f7;box-shadow:0 7px 16px #0009;transform:perspective(100px) rotateX(13deg)}',
    '.dm-opponent.active{border-color:#5de1ff;box-shadow:0 0 0 2px #4ed9ff2b,0 0 28px #20baff8c,0 8px 22px #0009;transform:translateY(3px)}',
    '.dm-opponent.active:after{content:"";position:absolute;inset:-5px;border:1px solid #51dfff;border-radius:25px;animation:dmPulse 1.8s ease-in-out infinite;pointer-events:none}',
    '.dm-opponent-name{display:block;position:relative;z-index:2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:clamp(10px,2.8vw,14px);font-weight:850;letter-spacing:.2px}',
    '.dm-opponent-count{display:block;margin-top:3px;color:#9bb8d4;font-size:10px;position:relative;z-index:2}',
    '.dm-avatar{position:absolute;z-index:3;left:50%;top:-29px;transform:translateX(-50%);width:53px;height:53px;border-radius:17px;display:grid;place-items:center;border:2px solid #4a92b9;background:linear-gradient(145deg,#132e4d,#061326);color:#eaf7ff;font-weight:900;font-size:21px;box-shadow:0 0 20px #19aaff45}',
    '.dm-crown{position:absolute;z-index:4;left:50%;top:-53px;transform:translateX(-50%);font-size:26px;color:#f4ce54;text-shadow:0 0 14px #f2c84c;display:none}',
    '.dm-opponent.active .dm-crown{display:block}',
    '.dm-mini-fan{position:absolute;z-index:-2;left:50%;top:-17px;transform:translateX(-50%);width:116px;height:75px;pointer-events:none}',
    '.dm-mini-fan i{position:absolute;left:50%;bottom:0;width:32px;height:49px;margin-left:-16px;border:2px solid #c8e9f8;border-radius:7px;background:repeating-linear-gradient(45deg,#17685f 0 5px,#104b4b 5px 10px);box-shadow:0 5px 12px #0008;transform-origin:50% 100%}',
    '.dm-mini-fan i:nth-child(1){transform:translateX(-31px) rotate(-25deg)}.dm-mini-fan i:nth-child(2){transform:translateX(-16px) rotate(-13deg)}.dm-mini-fan i:nth-child(3){transform:rotate(0)}.dm-mini-fan i:nth-child(4){transform:translateX(16px) rotate(13deg)}.dm-mini-fan i:nth-child(5){transform:translateX(31px) rotate(25deg)}',
    '.dm-opponent.waiting{opacity:.64;border-style:dashed}.dm-opponent.waiting .dm-avatar{color:#86a7c2}',
    '.dm-table-frame{position:relative;flex:1 1 auto;min-height:190px;display:flex;align-items:stretch;border:1.5px solid #2c80b8;border-radius:30px;background:radial-gradient(ellipse at 50% 48%,#092440 0%,#06192d 65%,#041120 100%);box-shadow:0 0 0 1px #5acbff22,0 0 28px #139de45c,inset 0 0 52px #020b18,0 18px 45px #0008;padding:12px 8px;overflow:visible}',
    '.dm-table-frame:before{content:"";position:absolute;inset:8px;border:1px solid #7bcfff20;border-radius:23px;pointer-events:none}',
    '.dm-table-frame:after{content:"";position:absolute;inset:0;border-radius:30px;pointer-events:none;box-shadow:inset 0 0 28px #2c9bd01a}',
    '.dm-board{position:relative;z-index:1;width:100%;display:grid;grid-template-columns:clamp(48px,13vw,68px) clamp(38px,10vw,54px) minmax(0,1fr);align-items:center;gap:5px;min-height:0}',
    '.dm-deck-area{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-width:0}',
    '.dm-deck-stack{position:relative;width:clamp(42px,12vw,58px);height:clamp(62px,18vw,84px);border-radius:9px;border:2px solid #d4efff;background:repeating-linear-gradient(45deg,#17685f 0 6px,#104b4b 6px 12px);box-shadow:0 5px 0 #7396ac,0 9px 0 #35566d,0 12px 18px #000a,0 0 15px #39c5ff40;transition:transform .2s,filter .2s;touch-action:manipulation}',
    '.dm-deck-stack:before,.dm-deck-stack:after{content:"";position:absolute;inset:3px;border:1px solid #a4d7df77;border-radius:5px;pointer-events:none}',
    '.dm-deck-stack:after{inset:8px;background:repeating-linear-gradient(45deg,#ffffff0c 0 4px,transparent 4px 8px)}',
    '.dm-deck-stack.drop{transform:translateY(-5px) scale(1.07);filter:drop-shadow(0 0 13px #48d9ff)}',
    '.dm-deck-count{font-size:10px;color:#9bbbd5;font-weight:800;letter-spacing:.5px}',
    '.dm-trump-area{display:flex;align-items:center;justify-content:center;min-width:0}',
    '.dm-trump-area .dm-card{width:clamp(38px,10vw,48px);height:clamp(57px,16vw,72px);transform:rotate(90deg) scale(.92);transform-origin:center;box-shadow:0 5px 14px #000a}',
    '.dm-table-cards{position:relative;min-width:0;min-height:140px;height:100%;display:flex;align-items:center;justify-content:center;align-content:center;flex-wrap:wrap;gap:clamp(2px,1vw,8px);padding:7px 3px;border-radius:20px;transition:background .2s,box-shadow .2s}',
    '.dm-table-cards.drop{background:#2abfff12;box-shadow:inset 0 0 24px #1ca8e733,0 0 0 1px #55d9ff66}',
    '.dm-pair{position:relative;width:clamp(47px,13vw,70px);height:clamp(70px,19vw,96px);flex:0 0 clamp(47px,13vw,70px);animation:dmDealIn .36s cubic-bezier(.2,.8,.2,1) both}',
    '.dm-card{position:relative;display:block;width:clamp(47px,13vw,70px);height:clamp(70px,19vw,96px);flex:0 0 auto;border:1px solid #e6edf5;border-radius:10px;background:linear-gradient(145deg,#fff 0%,#f5f6f9 58%,#dfe5ed 100%);color:#13243b;box-shadow:0 8px 18px #0009,0 0 0 1px #ffffff55;user-select:none;-webkit-user-select:none;touch-action:none;overflow:hidden;transform-origin:50% 80%;will-change:transform;transition:transform .22s cubic-bezier(.2,.8,.2,1),box-shadow .22s,filter .22s}',
    '.dm-card:before{content:"";position:absolute;inset:4px;border:1px solid #cbd5e0;border-radius:6px;pointer-events:none}',
    '.dm-card:after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(118deg,#ffffffa8 0%,#ffffff20 18%,transparent 42%,transparent 72%,#8094ac22 100%);opacity:.72}',
    '.dm-card-corner{font-size:15px;line-height:.95;text-shadow:0 1px #fff}',
    '.dm-card-corner small{font-size:11px}',
    '.dm-card-center{width:62%;height:64%;display:grid;place-items:center;border-radius:50%;background:radial-gradient(circle,#e9eef566 0%,#e9eef500 72%);font-size:clamp(29px,8vw,44px);text-shadow:0 2px 1px #fff8}',
    '.dm-card.back{background:linear-gradient(145deg,#176e68,#0c454d 52%,#092e3e);box-shadow:0 7px 14px #000a,0 0 13px #43d4d055,inset 0 0 0 3px #e5faff}',
    '.dm-card.back:after{inset:8px;border:1px solid #b5e6df77;border-radius:5px;background:repeating-linear-gradient(45deg,#ffffff0b 0 3px,transparent 3px 7px)}',
    '.dm-opponent{backdrop-filter:blur(10px);background:linear-gradient(155deg,#102c49f5,#061326fa);box-shadow:0 12px 26px #0008,0 0 22px #178edb30,inset 0 1px #ffffff18}',
    '.dm-opponent:before{bottom:-27px;height:72px;filter:drop-shadow(0 5px 8px #0008)}',
    '.dm-avatar{border:2px solid #75d9ff;background:radial-gradient(circle at 35% 25%,#275477,#07172b 72%);box-shadow:0 0 0 4px #0a2844,0 0 24px #1ebaff66,inset 0 1px #ffffff44}',
    '.dm-mini-fan i{border-width:2px;background:linear-gradient(145deg,#1a786f,#0d4b50);box-shadow:0 6px 12px #0009,inset 0 0 0 2px #ffffff12}',
    '.dm-table-frame{background:radial-gradient(ellipse at 50% 44%,#0b2b49 0%,#061a30 57%,#03101f 100%);box-shadow:0 0 0 1px #6bdcff30,0 0 34px #139de46b,inset 0 0 62px #020b18,0 20px 48px #0009}',
    '.dm-table-frame:before{border-color:#8bdcff2c;box-shadow:inset 0 0 28px #1b91c522}',
    '.dm-table-cards{background:radial-gradient(ellipse at center,#0d315022,transparent 70%)}',
    '.dm-local-hand:before{height:64px;background:radial-gradient(ellipse,#168bd944,transparent 70%);filter:blur(20px)}',
    '.dm-hand-cards .dm-card{box-shadow:0 12px 22px #000b,0 2px 0 #ffffffb8,inset 0 1px #fff}',
    '.dm-hand-cards .dm-card.selected{z-index:30;box-shadow:0 0 0 2px #5bf0bc,0 0 30px #27dba499,0 22px 35px #000c;filter:brightness(1.09)}',
    '.dm-card.drop-target{outline:2px solid #67edff;outline-offset:2px;box-shadow:0 0 0 5px #41cfff22,0 0 30px #25c9ff}',
    '.dm-opponent-count{color:#b4cee5;text-shadow:0 1px 4px #000}',
    '.dm-turn-glow{font-size:10px;letter-spacing:2.5px;color:#9ce7ff;text-shadow:0 0 8px #37bfff,0 0 18px #37bfff}',
    '.dm-deck-stack{background:linear-gradient(145deg,#1b796e,#0b454c 58%,#082d3b);box-shadow:0 5px 0 #83b5c6,0 9px 0 #35566d,0 13px 20px #000b,0 0 20px #39c5ff55,inset 0 0 0 2px #f1fdff}',
    '.dm-deck-stack:after{inset:8px;border:1px solid #c1f3e077;background:repeating-linear-gradient(45deg,#ffffff12 0 3px,transparent 3px 7px)}',
    '.dm-result{backdrop-filter:blur(16px);background:linear-gradient(155deg,#08213bf5,#020d1cf8);border-color:#4aa8df;box-shadow:0 0 0 1px #51c9ff30,0 0 38px #159eea77,0 22px 55px #000d}',
    '.dm-empty{color:#91b6d5;text-shadow:0 0 12px #2ca9e633}',
    '.dm-card.red{color:#c52243}',
    '.dm-card-corner{position:absolute;left:6px;top:5px;display:flex;flex-direction:column;align-items:center;font:800 13px/1 Georgia,serif;z-index:1}',
    '.dm-card-corner small{font:700 10px/1 Georgia,serif;margin-top:2px}',
    '.dm-card-center{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font:700 clamp(25px,7vw,39px)/1 Georgia,serif;opacity:.95}',
    '.dm-card-corner.bottom{left:auto;top:auto;right:6px;bottom:5px;transform:rotate(180deg)}',
    '.dm-card.back{border:2px solid #d9f1ff;background:repeating-linear-gradient(45deg,#17685f 0 6px,#104b4b 6px 12px);box-shadow:0 6px 13px #0009,0 0 10px #36bfff35}',
    '.dm-card.back:before{inset:5px;border:1px solid #a9e0df88}',
    '.dm-card.selected{z-index:15;transform:translateY(-24px) rotate(0deg) scale(1.08)!important;box-shadow:0 0 0 2px #47e0ad,0 0 25px #27dba47a,0 18px 30px #000a;filter:brightness(1.06)}',
    '.dm-card.dragging{opacity:.18!important;transform:scale(.96)!important}',
    '.dm-card.drop-target{outline:3px solid #58e4ff;box-shadow:0 0 0 4px #41cfff22,0 0 25px #25c9ffcc}',
    '.dm-pair .dm-card{position:absolute;left:0;top:0;width:clamp(44px,12vw,63px);height:clamp(66px,18vw,86px)}',
    '.dm-pair .dm-card.defense{left:13px;top:13px;z-index:2;transform:rotate(7deg)}',
    '.dm-floating{position:fixed!important;z-index:2000!important;pointer-events:none!important;margin:0!important;transform-origin:top left!important;transition:transform .42s cubic-bezier(.18,.75,.25,1),opacity .42s!important;box-shadow:0 16px 32px #000b!important}',
    '.dm-local-hand{flex:0 0 clamp(120px,23vh,185px);min-height:0;position:relative;display:flex;align-items:flex-end;justify-content:center;padding:24px 3px 7px;overflow:visible;perspective:900px}',
    '.dm-local-hand:before{content:"";position:absolute;left:10%;right:10%;bottom:1px;height:50px;border-radius:50%;background:#07192e;filter:blur(18px);opacity:.75}',
    '.dm-hand-cards{position:relative;z-index:2;width:100%;height:100%;display:flex;align-items:flex-end;justify-content:center;overflow:visible}',
    '.dm-hand-cards .dm-card{width:clamp(48px,13.7vw,75px);height:clamp(82px,21vw,116px);flex-basis:clamp(48px,13.7vw,75px);margin-left:clamp(-23px,-4.7vw,-11px);border-radius:11px;padding:0}',
    '.dm-hand-cards .dm-card:first-child{margin-left:0}',
    '.dm-hand-cards .dm-card:nth-child(odd){transform:rotate(-7deg) translateY(7px)}',
    '.dm-hand-cards .dm-card:nth-child(even){transform:rotate(6deg) translateY(1px)}',
    '.dm-hand-cards .dm-card.selected{transform:translateY(-25px) rotate(0) scale(1.08)!important}',
    '.dm-turn-glow{position:absolute;left:50%;top:7px;transform:translateX(-50%);font-size:9px;letter-spacing:2px;font-weight:900;color:#80cfff;text-shadow:0 0 12px #37bfff;white-space:nowrap;opacity:0;transition:opacity .2s}',
    '.dm-local-hand.my-turn .dm-turn-glow{opacity:1}',
    '.dm-state-line{position:absolute;left:50%;top:2px;transform:translateX(-50%);font-size:10px;color:#a5bfd9;white-space:nowrap;max-width:95%;overflow:hidden;text-overflow:ellipsis;text-align:center}',
    '.dm-result{position:absolute;z-index:50;left:7%;right:7%;top:50%;transform:translateY(-50%);padding:24px 18px 20px;border:1px solid #3288c2;border-radius:29px;background:linear-gradient(155deg,#061a30f8,#020d1cf8);box-shadow:0 0 0 1px #51c9ff24,0 0 32px #159eea66,0 18px 45px #000c;text-align:center;animation:dmModalIn .42s cubic-bezier(.2,.8,.2,1) both}',
    '.dm-result[hidden]{display:none}',
    '.dm-result h2{margin:0 0 14px;font-size:clamp(23px,6vw,34px);font-weight:900;color:#eff8ff}',
    '.dm-result-mark{width:102px;height:102px;margin:0 auto 13px;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle,#ffe878 0%,#e8a91e 70%,#8d5c08 100%);border:5px solid #f8d75a;box-shadow:0 0 0 7px #f5ca3020,0 0 30px #eab52c88;color:#392400;font-size:42px;font-weight:900}',
    '.dm-result p{margin:8px 0;color:#9db7d5;font-size:13px;line-height:1.45}',
    '.dm-result .dm-free-note{margin-top:14px;padding-top:13px;border-top:1px solid #18324b;color:#70d1ff;font-weight:800}',
    '.dm-empty{color:#86a8c8;font-size:12px;text-align:center;padding:12px}',
    '@keyframes dmPulse{0%,100%{opacity:.35;transform:scale(1)}50%{opacity:1;transform:scale(1.025)}}',
    '@keyframes dmDealIn{from{opacity:0;transform:translateY(-15px) scale(.88)}to{opacity:1;transform:translateY(0) scale(1)}}',
    '@keyframes dmModalIn{from{opacity:0;filter:blur(5px);scale:.94}to{opacity:1;filter:blur(0);scale:1}}',
    '@media(max-width:390px){.dm-scene{padding-left:8px;padding-right:8px;gap:5px}.dm-opponents{flex-basis:clamp(122px,20vh,155px);gap:0;padding-left:0;padding-right:0}.dm-opponent{min-width:0;flex:1 1 20%;height:94px;padding:35px 3px 6px}.dm-opponent-name{font-size:9px}.dm-table-frame{border-radius:24px;padding:8px 5px}.dm-table-frame:before{inset:6px;border-radius:19px}.dm-board{grid-template-columns:43px 35px minmax(0,1fr);gap:2px}.dm-table-cards{min-height:120px;gap:1px}.dm-pair{width:44px;height:65px;flex-basis:44px}.dm-pair .dm-card{width:41px;height:60px}.dm-pair .dm-card.defense{left:9px;top:10px}.dm-local-hand{flex-basis:clamp(110px,21vh,145px)}.dm-hand-cards .dm-card{height:clamp(76px,22vw,92px)}}',
    '@media(max-height:650px){.dm-scene{gap:4px;padding-top:calc(5px + env(safe-area-inset-top));padding-bottom:calc(5px + env(safe-area-inset-bottom))}.dm-opponents{flex-basis:105px;padding-top:24px}.dm-opponent{height:82px;margin-top:12px;padding-top:30px}.dm-avatar{width:44px;height:44px;top:-25px}.dm-mini-fan{top:-13px}.dm-table-frame{min-height:130px}.dm-local-hand{flex-basis:96px;padding-top:18px}.dm-hand-cards .dm-card{height:70px}.dm-result{padding:15px}.dm-result-mark{width:76px;height:76px;font-size:32px}}',
    '@media(prefers-reduced-motion:reduce){#dmGame *,#dmGame *:before,#dmGame *:after{animation-duration:.01ms!important;transition-duration:.01ms!important}}'
  ].join('\n');

  const style=document.createElement('style');
  style.textContent=css;
  document.head.appendChild(style);

  const root=document.createElement('div');
  root.id='dmGame';
  root.innerHTML=[
    '<main class="dm-scene">',
      '<section class="dm-opponents" id="dmOpponents" aria-label="Соперники"></section>',
      '<section class="dm-table-frame" id="dmTableFrame">',
        '<div class="dm-board">',
          '<div class="dm-deck-area"><div class="dm-deck-stack" id="dmDeck" aria-label="Колода"></div><span class="dm-deck-count" id="dmDeckCount"></span></div>',
          '<div class="dm-trump-area" id="dmTrump"></div>',
          '<div class="dm-table-cards" id="dmTable" aria-label="Игровое поле"></div>',
        '</div>',
      '</section>',
      '<section class="dm-local-hand" id="dmLocalHand">',
        '<div class="dm-turn-glow" id="dmTurnGlow">ВАШ ХОД</div>',
        '<div class="dm-state-line" id="dmStateLine"></div>',
        '<div class="dm-hand-cards" id="dmHand"></div>',
      '</section>',
      '<section class="dm-result" id="dmResult" hidden>',
        '<h2 id="dmResultTitle">Партия завершена</h2>',
        '<div class="dm-result-mark" id="dmResultMark">★</div>',
        '<p id="dmResultText">Партия завершена.</p>',
        '<p class="dm-free-note">Бесплатная партия · без ставок и платежей</p>',
      '</section>',
    '</main>'
  ].join('');
  document.body.appendChild(root);

  const $=id=>document.getElementById(id);
  const safe=s=>String(s==null?'':s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const isRed=c=>c&&(c.suit==='♥'||c.suit==='♦');
  const cardHTML=(c,extra)=>'<div class="dm-card '+(isRed(c)?'red ':'')+(extra||'')+'" data-card="'+safe(c.id)+'" aria-label="'+safe(c.rank+' '+c.suit)+'"><span class="dm-card-corner">'+safe(c.rank)+'<small>'+safe(c.suit)+'</small></span><span class="dm-card-center">'+safe(c.suit)+'</span><span class="dm-card-corner bottom">'+safe(c.rank)+'<small>'+safe(c.suit)+'</small></span></div>';
  const backs=n=>'<div class="dm-mini-fan">'+Array.from({length:Math.max(2,Math.min(5,n||3))},()=>'<i></i>').join('')+'</div>';
  let lobbyId=null,snapshot=null,selected=null,timer=null,busy=false,drag=null,lastDragAt=0,lastTap=0,closed=false;
  const me=s=>s.players.find(p=>p.is_you);
  const isDefender=s=>!!(s&&s.defender===me(s)?.id);
  const nextDefenderId=s=>{
    const index=s.players.findIndex(p=>p.is_you);
    if(index<0)return null;
    for(let step=1;step<s.players.length;step++){
      const p=s.players[(index+step)%s.players.length];
      if(p.cards>0)return p.id;
    }
    return null;
  };
  const canTransfer=(s,id)=>{
    if(!s||s.status!=='playing'||s.rules!=='transfer'||s.players.length<3||!isDefender(s)||!s.table.length||s.table.some(p=>p.defense))return false;
    const selectedCard=s.hand.find(c=>c.id===id);
    const next=s.players.find(p=>String(p.id)===String(nextDefenderId(s)));
    return !!(selectedCard&&next&&selectedCard.rank===s.table[0].attack.rank&&next.cards>=s.table.length+1);
  };
  const cardZones=s=>{
    const zones=new Map();
    if(!s)return zones;
    (s.hand||[]).forEach(c=>zones.set(c.id,'hand'));
    (s.table||[]).forEach(p=>{zones.set(p.attack.id,'table');if(p.defense)zones.set(p.defense.id,'table')});
    if(s.trump&&!zones.has(s.trump.id))zones.set(s.trump.id,'trump');
    return zones;
  };
  const captureVisuals=()=>{
    const map=new Map();
    root.querySelectorAll('.dm-card[data-card]').forEach(node=>{
      const id=node.dataset.card;
      if(!id||map.has(id))return;
      const r=node.getBoundingClientRect();
      if(r.width&&r.height)map.set(id,{node:node.cloneNode(true),rect:r});
    });
    return map;
  };
  const cloneTo=document.body;
  const animateFlight=(source,destination,fade,delay)=>{
    if(!source||!destination)return;
    const a=source.rect||source,b=destination.rect||destination;
    const node=(source.node||source).cloneNode(true);
    node.classList.remove('selected','dragging','drop-target');
    node.classList.add('dm-floating');
    node.style.left=a.left+'px';node.style.top=a.top+'px';
    node.style.width=a.width+'px';node.style.height=a.height+'px';
    node.style.opacity='1';
    node.style.transform='none';
    node.style.transformOrigin='top left';
    cloneTo.appendChild(node);
    const dx=b.left-a.left,dy=b.top-a.top,sx=b.width/a.width,sy=b.height/a.height;
    const fly=()=>requestAnimationFrame(()=>{
      node.style.transform='translate3d('+dx+'px,'+dy+'px,0) scale('+sx+','+sy+')';
      if(fade)node.style.opacity='0';
    });
    if(delay)setTimeout(fly,delay);else fly();
    setTimeout(()=>node.remove(),480+(delay||0));
  };
  const animateStateChange=(oldState,newState,oldVisuals,oldDeckRect)=>{
    if(!oldState||!newState)return;
    const before=cardZones(oldState),after=cardZones(newState);
    const nextVisuals=captureVisuals();
    const deckRect=$('dmDeck').getBoundingClientRect();
    for(const [id,newZone] of after){
      const oldZone=before.get(id);
      const from=oldVisuals.get(id);
      const to=nextVisuals.get(id);
      if(!to)continue;
      if(oldZone==='hand'&&newZone==='table'&&from)animateFlight(from,to,false);
      else if((oldZone==='table'||oldZone==='trump')&&newZone==='hand'&&from)animateFlight(from,to,false);
      else if(!oldZone&&newZone==='hand'){
        const cardSource=from||{node:to.node,rect:oldDeckRect||deckRect};
        animateFlight(cardSource,to,false);
      }
    }
    for(const [id,oldZone] of before){
      if(oldZone==='table'&&!after.has(id)){
        const from=oldVisuals.get(id);
        if(from)animateFlight(from,{rect:deckRect,node:$('dmDeck')},true);
      }
    }
  };
  const renderOpponents=s=>{
    $('dmOpponents').innerHTML=s.players.filter(p=>!p.is_you).map((p,i)=>{
      const active=s.turn===p.id;
      const name=p.name||('Соперник '+(i+1));
      const initial=Array.from(String(name).trim())[0]||'И';
      return '<article class="dm-opponent '+(active?'active':'')+'" data-player-id="'+safe(p.id)+'">'+
        backs(p.cards)+
        '<span class="dm-crown">♛</span>'+
        '<span class="dm-avatar">'+safe(initial.toUpperCase())+'</span>'+
        '<b class="dm-opponent-name">'+safe(name)+'</b>'+
        '<small class="dm-opponent-count">'+safe(p.cards)+' карт'+(s.passed.includes(p.id)?' · пас':'')+'</small>'+
      '</article>';
    }).join('');
  };
  const renderTable=s=>{
    $('dmDeckCount').textContent=s.deck_count?String(s.deck_count)+' карт':'';
    $('dmDeck').classList.toggle('empty',!s.deck_count);
    $('dmDeck').style.opacity=s.deck_count?'1':'.3';
    $('dmTrump').innerHTML=s.trump?cardHTML(s.trump,'dm-trump-card'):'';
    $('dmTable').innerHTML=s.table.length?s.table.map(pair=>
      '<div class="dm-pair">'+cardHTML(pair.attack,'attack-card')+(pair.defense?cardHTML(pair.defense,'defense'):'')+'</div>'
    ).join(''):'<div class="dm-empty"> </div>';
  };
  const renderHand=s=>{
    $('dmLocalHand').classList.toggle('my-turn',s.turn===me(s)?.id);
    const n=s.hand.length;
    const spread=Math.min(8,5+n*.35);
    $('dmHand').innerHTML=s.hand.map((card,index)=>{
      const t=n<2?0:(index-(n-1)/2)/((n-1)/2);
      const angle=t*spread;
      const lift=Math.abs(t)*Math.min(10,4+n*.45);
      return cardHTML(card,selected===card.id?'selected':'') .replace('data-card="'+safe(card.id)+'"','data-card="'+safe(card.id)+'" style="transform:rotate('+angle.toFixed(2)+'deg) translateY('+lift.toFixed(1)+'px);z-index:'+index+'"');
    }).join('');
    $('dmHand').style.setProperty('--cards',n);
  };
  const renderResult=s=>{
    const finished=s.status==='finished';
    $('dmResult').hidden=!finished;
    if(!finished)return;
    const won=s.winner===me(s)?.id;
    $('dmResultTitle').textContent=won?'Вы победили':'Партия завершена';
    $('dmResultMark').textContent=won?'1':'★';
    $('dmResultText').textContent=won?'Соперник остался последним. Отличная партия!':'Партия завершена. Спасибо за игру.';
  };
  function render(s,animate){
    const oldState=snapshot;
    const oldVisuals=animate?captureVisuals():null;
    const oldDeckRect=animate?$('dmDeck').getBoundingClientRect():null;
    snapshot=s;
    renderOpponents(s);
    renderTable(s);
    renderHand(s);
    $('dmStateLine').textContent=s.status==='finished'?'Партия завершена':(s.message||'');
    renderResult(s);
    if(animate&&oldState)animateStateChange(oldState,s,oldVisuals,oldDeckRect);
    else if(!oldState)animateInitialDeal(s);
  }
  function animateInitialDeal(s){
    const visuals=captureVisuals();
    const deckRect=$('dmDeck').getBoundingClientRect();
    (s.hand||[]).forEach((card,index)=>{
      const to=visuals.get(card.id);
      if(to)animateFlight({node:to.node,rect:deckRect},to,false,index*42);
    });
  }
  function renderWaiting(info){
    const lobby=info?.lobby||{};
    const seated=info?.players||[];
    const max=Math.max(2,Number(lobby.max_players)||2);
    $('dmOpponents').innerHTML=Array.from({length:max},(_,i)=>{
      const p=seated[i];
      const name=p?(p.first_name||p.username||'Игрок'):'Ожидаем игрока';
      const initial=Array.from(String(name).trim())[0]||'И';
      return '<article class="dm-opponent waiting">'+backs(3)+'<span class="dm-avatar">'+safe(initial.toUpperCase())+'</span><b class="dm-opponent-name">'+safe(name)+'</b><small class="dm-opponent-count">'+(p?'Подключён':'Место свободно')+'</small></article>';
    }).join('');
    $('dmTable').innerHTML='<div class="dm-empty">Ожидаем игроков · '+seated.length+'/'+max+'</div>';
    $('dmHand').innerHTML='';
    $('dmTrump').innerHTML='';
    $('dmDeckCount').textContent='';
    $('dmResult').hidden=true;
    snapshot=null;
  }
  async function refresh(){
    if(!lobbyId||busy||drag||closed)return;
    try{
      const next=await window.api('/game/'+encodeURIComponent(lobbyId)+'/state');
      if(!snapshot||next.updated!==snapshot.updated)render(next,!!snapshot);
    }catch(e){
      if(String(e.message).includes('Ожидаем игроков')){
        try{renderWaiting(await window.api('/lobbies/'+encodeURIComponent(lobbyId)))}catch(_){}
      }else if(String(e.message).includes('не участник')){$('dmStateLine').textContent='Нет доступа к этому столу';}
      else $('dmStateLine').textContent=e.message;
    }
  }
  async function sendAction(data){
    if(busy||!lobbyId||!snapshot||snapshot.status!=='playing')return;
    busy=true;
    try{
      const next=await window.api('/game/'+encodeURIComponent(lobbyId)+'/action','POST',data);
      selected=null;
      render(next,true);
    }catch(e){
      $('dmStateLine').textContent=e.message;
      if(typeof window.toast==='function')window.toast(e.message);
    }finally{busy=false;}
  }
  const targetFromPoint=(x,y)=>document.elementFromPoint(x,y);
  const clearDrag=()=>{
    if(!drag)return;
    if(drag.ghost)drag.ghost.remove();
    if(drag.el)drag.el.classList.remove('dragging','selected');
    root.querySelectorAll('.drop').forEach(el=>el.classList.remove('drop'));
    root.querySelectorAll('.drop-target').forEach(el=>el.classList.remove('drop-target'));
    drag=null;
  };
  const markDropTarget=(over,id)=>{
    root.querySelectorAll('.drop-target').forEach(el=>el.classList.remove('drop-target'));
    if(!snapshot)return;
    if(isDefender(snapshot)){
      const pairCard=over?.closest('#dmTable .attack-card[data-card]');
      if(pairCard){
        const pair=snapshot.table.find(p=>p.attack.id===pairCard.dataset.card);
        if(pair&&!pair.defense)pairCard.classList.add('drop-target');
      }
      const seat=over?.closest('.dm-opponent[data-player-id]');
      if(seat&&canTransfer(snapshot,id)&&String(seat.dataset.playerId)===String(nextDefenderId(snapshot)))seat.classList.add('drop-target');
    }
  };
  const performDrop=(id,over)=>{
    if(!snapshot||snapshot.status!=='playing')return;
    if(over?.closest('#dmDeck')&&isDefender(snapshot)){sendAction({action:'take'});return;}
    if(isDefender(snapshot)){
      const pairCard=over?.closest('#dmTable .attack-card[data-card]');
      if(pairCard){
        const pair=snapshot.table.find(p=>p.attack.id===pairCard.dataset.card);
        if(pair&&!pair.defense){sendAction({action:'defend',card:id,target:pair.attack.id});return;}
      }
      const seat=over?.closest('.dm-opponent[data-player-id]');
      if(seat&&canTransfer(snapshot,id)&&String(seat.dataset.playerId)===String(nextDefenderId(snapshot))){
        sendAction({action:'transfer',card:id});return;
      }
      return;
    }
    if(over?.closest('#dmTableFrame'))sendAction({action:'attack',card:id});
  };
  $('dmHand').addEventListener('pointerdown',e=>{
    const el=e.target.closest('.dm-card[data-card]');
    if(!el||!snapshot||snapshot.status!=='playing'||busy||snapshot.turn!==me(snapshot)?.id)return;
    const item=snapshot.hand.find(c=>c.id===el.dataset.card);
    if(!item)return;
    drag={id:item.id,el,pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,originRect:el.getBoundingClientRect(),moved:false,ghost:null};
    el.classList.add('selected');
    try{el.setPointerCapture(e.pointerId)}catch(_){}
  });
  root.addEventListener('pointermove',e=>{
    if(!drag||drag.pointerId!==e.pointerId)return;
    const distance=Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY);
    if(!drag.moved&&distance<6)return;
    if(!drag.moved){
      drag.moved=true;
      drag.el.classList.add('dragging');
      const rect=drag.el.getBoundingClientRect();
      drag.ghost=drag.el.cloneNode(true);
      drag.ghost.classList.remove('selected','dragging');
      drag.ghost.classList.add('dm-floating');
      drag.ghost.style.left=rect.left+'px';drag.ghost.style.top=rect.top+'px';
      drag.ghost.style.width=rect.width+'px';drag.ghost.style.height=rect.height+'px';
      drag.ghost.style.transition='none';
      document.body.appendChild(drag.ghost);
    }
    if(drag.ghost){
      const r=drag.originRect;
      const dx=e.clientX-r.left-r.width/2;
      const dy=e.clientY-r.top-r.height*.72;
      drag.ghost.style.transform='translate3d('+dx+'px,'+dy+'px,0) rotate(-4deg) scale(1.08)';
    }
    const over=targetFromPoint(e.clientX,e.clientY);
    $('dmTable').classList.toggle('drop',!!over?.closest('#dmTableFrame'));
    $('dmDeck').classList.toggle('drop',!!over?.closest('#dmDeck'));
    markDropTarget(over,drag.id);
    e.preventDefault();
  },{passive:false});
  root.addEventListener('pointerup',e=>{
    if(!drag||drag.pointerId!==e.pointerId)return;
    const d=drag;
    const over=targetFromPoint(e.clientX,e.clientY);
    clearDrag();
    if(d.moved){lastDragAt=Date.now()+350;performDrop(d.id,over);return;}
    selected=selected===d.id?null:d.id;
    $('dmHand').querySelectorAll('.dm-card[data-card]').forEach(el=>el.classList.toggle('selected',el.dataset.card===selected));
  });
  root.addEventListener('pointercancel',clearDrag);
  $('dmDeck').addEventListener('click',()=>{
    if(Date.now()<lastDragAt||!snapshot||snapshot.status!=='playing'||!isDefender(snapshot))return;
    sendAction({action:'take'});
  });
  $('dmTable').addEventListener('pointerup',e=>{
    if(e.target.closest('.dm-card'))return;
    if(!snapshot||snapshot.status!=='playing'||isDefender(snapshot)||snapshot.turn!==me(snapshot)?.id)return;
    const now=Date.now();
    if(now-lastTap<380){lastTap=0;sendAction({action:'pass'});}else lastTap=now;
  });
  const closeGame=()=>{
    closed=true;
    if(timer)clearInterval(timer);
    timer=null;
    root.classList.remove('open');
    try{const back=window.Telegram?.WebApp?.BackButton;if(back){back.offClick(closeGame);back.hide()}}catch(_){}
  };
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&root.classList.contains('open'))closeGame()});
  window.closeGameOverlay=closeGame;
  window.openGame=async id=>{
    lobbyId=id||window.dmCurrentLobbyId||sessionStorage.getItem('dm_current_lobby');
    if(!lobbyId)return typeof window.toast==='function'?window.toast('Сначала выберите стол'):null;
    sessionStorage.setItem('dm_current_lobby',lobbyId);
    closed=false;
    snapshot=null;selected=null;
    root.classList.add('open');
    $('dmStateLine').textContent='Подключаемся к столу…';
    if(timer)clearInterval(timer);
    try{
      await refresh();
      timer=setInterval(refresh,1000);
      const back=window.Telegram?.WebApp?.BackButton;
      if(back){back.offClick(closeGame);back.show();back.onClick(closeGame)}
    }catch(e){$('dmStateLine').textContent=e.message}
  };
})();