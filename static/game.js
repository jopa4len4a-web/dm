(() => {
  const css = `
  #dmGame{position:fixed;inset:0;z-index:30;display:none;overflow:hidden;color:#edf5ff;font-family:Manrope,Arial,sans-serif;background:radial-gradient(ellipse at 50% 16%,#123b60 0%,#071a31 50%,#030b18 100%);overscroll-behavior:contain}
  #dmGame:before{content:"";position:absolute;inset:0;pointer-events:none;opacity:.18;background:url('/static/game-pattern.svg') center/360px 520px}
  #dmGame.open{display:block}.dm-wrap{position:relative;z-index:1;width:min(100%,760px);height:100%;margin:auto;padding:calc(9px + env(safe-area-inset-top)) 12px calc(10px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:8px}
  .dm-top{height:46px;flex:0 0 46px;display:grid;grid-template-columns:48px 1fr 48px;gap:10px;align-items:center;text-align:center}
  .dm-iconbtn{height:44px;border:1px solid #294968;border-radius:15px;background:linear-gradient(145deg,#0b2038,#061326);color:#eaf4ff;font-size:19px;box-shadow:0 7px 22px #0006}
  .dm-brand{font-size:11px;font-weight:900;letter-spacing:2.5px}.dm-phase{font-size:10px;color:#91abc6;margin-top:2px}
  .dm-seats{flex:0 0 auto;display:flex;justify-content:center;gap:8px;min-height:58px;align-items:center}
  .dm-seat{min-width:94px;max-width:145px;text-align:center;padding:7px 12px;border:1px solid #315d82;border-radius:16px;background:linear-gradient(145deg,#102c4b,#071a31);box-shadow:0 7px 22px #0006}
  .dm-seat.active{border-color:#48d4ff;box-shadow:0 0 0 2px #38c7ff26,0 0 20px #169ce966}.dm-seat b{display:block;font-size:11px}.dm-seat small{font-size:9px;color:#9db8d3}
  .dm-tablebox{position:relative;flex:1 1 auto;min-height:175px;border:1px solid #28608b;border-radius:27px;background:radial-gradient(ellipse at 50% 44%,#16476a 0%,#0b2a49 58%,#071a32 100%);box-shadow:0 0 0 1px #54bfff18,inset 0 0 65px #020d20aa,0 0 32px #168bd733,0 18px 45px #0008;padding:12px 8px;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden}
  .dm-tablebox:after{content:"";position:absolute;inset:8px;border:1px solid #7acaff18;border-radius:20px;pointer-events:none}
  .dm-board{position:relative;z-index:1;display:flex;align-items:center;justify-content:center;gap:8px;flex:1;min-height:0}
  .dm-deckzone{width:54px;flex:0 0 54px;display:flex;flex-direction:column;align-items:center;gap:5px;padding:5px 2px;border-radius:14px;transition:.15s}
  .dm-deckzone.drop{background:#37cfff22;box-shadow:0 0 0 1px #52d6ff,0 0 20px #37bfff55}
  .dm-backcard{width:45px;height:65px;border-radius:8px;border:2px solid #b8eaff;background:repeating-linear-gradient(135deg,#155a61 0 5px,#0e414f 5px 10px);box-shadow:0 6px 15px #0008,0 0 12px #36bfff44;display:grid;place-items:center;color:#dff8ff;font-size:8px;font-weight:900}
  .dm-trump{width:52px;flex:0 0 52px;display:flex;justify-content:center;align-items:center}.dm-trump .dm-card{transform:rotate(90deg);width:43px;height:61px}
  .dm-table{flex:1;min-width:0;min-height:112px;max-width:calc(100% - 116px);display:flex;justify-content:center;align-items:center;align-content:center;flex-wrap:wrap;gap:5px;padding:5px;border:1px dashed #8bcfff26;border-radius:17px;transition:.15s}
  .dm-table.drop{border-color:#54d9ff;background:#2bbcff16;box-shadow:inset 0 0 24px #1ca8e733}
  .dm-pair{position:relative;width:59px;height:82px;flex:0 0 59px}.dm-pair .dm-card{position:absolute;width:46px;height:66px}.dm-pair .dm-card.defense{left:12px;top:13px}
  .dm-card{width:53px;height:76px;flex:0 0 auto;border-radius:9px;border:1px solid #d3dce7;background:linear-gradient(145deg,#fffefa,#e7eaf0);color:#17283c;box-shadow:0 7px 16px #0008,0 0 0 1px #ffffff55;display:flex;flex-direction:column;justify-content:space-between;padding:5px 6px;font:700 15px Georgia;position:relative;user-select:none;-webkit-user-select:none}
  .dm-card:after{content:"";position:absolute;inset:3px;border:1px solid #d7e0e9;border-radius:6px;pointer-events:none}.dm-card.red{color:#c52d48}.dm-card small{font:700 9px Arial}.dm-card.back{background:repeating-linear-gradient(135deg,#155a61 0 5px,#0e414f 5px 10px);border:2px solid #b8eaff}
  .dm-pair .dm-card.target{outline:2px solid #55dcff;box-shadow:0 0 18px #35bfffaa}
  .dm-status{position:relative;z-index:1;align-self:center;max-width:96%;padding:7px 13px;border:1px solid #3875a3;border-radius:30px;background:#061a30e8;color:#dceeff;text-align:center;font-size:11px;box-shadow:0 0 18px #1596df33}
  .dm-handbar{display:flex;justify-content:space-between;align-items:center;padding:0 4px;flex:0 0 auto}.dm-label{font-size:9px;letter-spacing:2px;color:#91abc5;font-weight:900}.dm-count{font-size:10px;color:#7896b4}
  .dm-hand{display:flex;justify-content:center;align-items:flex-end;gap:0;min-height:clamp(91px,16vh,132px);padding:13px 7px 7px;overflow-x:auto;overflow-y:visible;flex:0 0 auto;scrollbar-width:none;touch-action:pan-x}
  .dm-hand::-webkit-scrollbar{display:none}.dm-hand .dm-card{width:clamp(43px,13vw,60px);height:clamp(65px,19vw,86px);flex:0 0 clamp(43px,13vw,60px);margin-left:clamp(-17px,-4vw,-9px);cursor:grab;touch-action:none;transition:transform .14s ease;box-shadow:0 10px 22px #0008}
  .dm-hand .dm-card:first-child{margin-left:0}.dm-hand .dm-card:nth-child(odd){transform:rotate(-3deg) translateY(2px)}.dm-hand .dm-card:nth-child(even){transform:rotate(2deg)}
  .dm-hand .dm-card.selected{transform:translateY(-12px) rotate(0);outline:2px solid #3ce6a0;z-index:4;box-shadow:0 0 20px #20df8a66}
  .dm-card.drag-source{opacity:.18}.dm-ghost{position:fixed;z-index:1000;pointer-events:none;transform:translate(-50%,-65%) rotate(-5deg) scale(1.08);filter:drop-shadow(0 15px 22px #000b)}
  .dm-hint{font-size:9px;color:#7f9cba;text-align:center;line-height:1.4;min-height:14px;flex:0 0 auto}
  .dm-actions{display:flex;justify-content:center;gap:7px;flex:0 0 auto}.dm-actions button{min-height:38px;padding:7px 12px;border-radius:13px;border:1px solid #315b80;background:linear-gradient(145deg,#102b49,#081a30);color:#dcecff;font-size:10px;font-weight:800}.dm-actions button:disabled{opacity:.28}.dm-actions .primary{background:linear-gradient(180deg,#eaf5ff,#b8d8f4);color:#071b31;border-color:#f2f8ff}
  #dmResumeGame{border-color:#315b80!important;background:#0b2540!important;color:#dcecff!important}
  @media(max-width:390px){.dm-wrap{padding-left:9px;padding-right:9px;gap:6px}.dm-seats{min-height:50px}.dm-seat{min-width:82px;padding:6px 8px}.dm-tablebox{border-radius:22px;padding:8px 5px}.dm-board{gap:4px}.dm-deckzone{width:45px;flex-basis:45px}.dm-backcard{width:40px;height:58px}.dm-trump{width:44px;flex-basis:44px}.dm-trump .dm-card{width:39px;height:56px}.dm-table{max-width:calc(100% - 96px);gap:2px;padding:3px}.dm-pair{width:51px;height:72px;flex-basis:51px}.dm-pair .dm-card{width:40px;height:58px;padding:4px}.dm-pair .dm-card.defense{left:10px;top:10px}.dm-actions{gap:5px}.dm-actions button{padding:7px 9px}}
  @media(max-height:660px){.dm-wrap{gap:5px;padding-top:5px}.dm-seats{min-height:44px}.dm-tablebox{min-height:0}.dm-hand{min-height:80px;padding-top:7px}.dm-hand .dm-card{height:62px}.dm-status{padding:5px 10px}}
  `;

  const extraCss = `
  /* Screenshot-matched end-of-game composition, adapted for free play. */
  #dmGame{background:radial-gradient(ellipse at 50% 40%,#0b2542 0%,#06172b 58%,#020a15 100%)}
  #dmGame:before{opacity:.12;background-size:300px 440px}
  .dm-wrap{max-width:690px;padding:calc(12px + env(safe-area-inset-top)) 15px calc(14px + env(safe-area-inset-bottom));gap:7px}
  .dm-top{height:48px;flex-basis:48px;grid-template-columns:48px 1fr 48px}
  .dm-iconbtn{width:48px;height:48px;border-radius:19px;font-size:24px;background:linear-gradient(145deg,#08182b,#020b18);border-color:#183653}
  .dm-brand{font-size:10px;letter-spacing:3px}.dm-phase{font-size:11px}
  .dm-seats{min-height:clamp(145px,23vh,220px);align-items:flex-start;gap:0;position:relative;padding-top:10px}
  .dm-seat{position:relative;min-width:100px;max-width:135px;height:114px;margin:20px -8px 0;padding:45px 8px 8px;border-radius:22px;background:linear-gradient(145deg,#0b1d32,#061326);border:1px solid #39739a;box-shadow:0 0 22px #28bfff30}
  .dm-seat:before{content:"♛";position:absolute;top:-29px;left:50%;transform:translateX(-50%);font-size:38px;color:#f5c83b;text-shadow:0 0 12px #ffcf37}
  .dm-seat:after{content:"";position:absolute;z-index:-1;left:-34px;right:-34px;bottom:-24px;height:75px;border-radius:50%;background:repeating-linear-gradient(135deg,#135d5b 0 7px,#0c454a 7px 14px);border:2px solid #9bdcff;transform:perspective(90px) rotateX(14deg);box-shadow:0 8px 18px #0008}
  .dm-seat b{font-size:16px}.dm-seat small{font-size:11px}.dm-seat.active{border-color:#4ce2ff}
  .dm-tablebox{flex:1 1 auto;min-height:260px;max-height:46vh;margin-top:0;border-radius:29px;border-color:#3284bd;background:linear-gradient(145deg,#061a30ee,#031020f5);box-shadow:0 0 0 1px #53c7ff22,0 0 26px #168bd755,inset 0 0 40px #020a18;padding:12px 9px}
  .dm-tablebox:after{inset:6px;border-radius:23px;border-color:#53c7ff20}
  .dm-board{gap:8px}
  .dm-deckzone{width:50px;flex-basis:50px}.dm-backcard{width:49px;height:75px;border-radius:9px;background:repeating-linear-gradient(45deg,#17685f 0 6px,#104b4b 6px 12px);border:3px solid #d5efff}
  .dm-table{border:0;background:transparent;max-width:calc(100% - 105px)}
  .dm-status{font-size:13px;padding:11px 17px;border-radius:22px;background:#06172a;border-color:#1e5b84}
  .dm-gesturebar{flex-basis:34px}.dm-gesture{font-size:9px;border-radius:16px}
  .dm-handbar{display:none}
  .dm-hand{min-height:clamp(120px,21vh,178px);padding:18px 4px 4px;overflow:visible;justify-content:center}
  .dm-hand .dm-card{width:clamp(50px,14vw,76px);height:clamp(88px,22vw,124px);flex-basis:clamp(50px,14vw,76px);margin-left:clamp(-23px,-5vw,-12px);border-radius:12px;padding:7px 8px;font-size:20px;box-shadow:0 10px 25px #000a}
  .dm-hand .dm-card small{font-size:12px}
  .dm-hand .dm-card:nth-child(odd){transform:rotate(-7deg) translateY(8px)}
  .dm-hand .dm-card:nth-child(even){transform:rotate(6deg) translateY(0)}
  .dm-hint{font-size:10px;min-height:12px}
  .dm-result{position:absolute;z-index:8;left:12%;right:12%;top:50%;transform:translateY(-50%);padding:22px 18px 18px;border:1px solid #3186c2;border-radius:28px;background:linear-gradient(155deg,#061a30f7,#020d1cf7);box-shadow:0 0 0 1px #51c9ff22,0 0 30px #159eea55,0 18px 45px #000b;text-align:center}
  .dm-result h2{margin:0 0 12px;font-size:clamp(23px,5vw,34px);font-weight:900;color:#eff8ff}
  .dm-result .dm-result-mark{width:108px;height:108px;margin:0 auto 13px;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle,#ffe878 0%,#e8a91e 70%,#8d5c08 100%);border:5px solid #f8d75a;box-shadow:0 0 0 7px #f5ca3020,0 0 30px #eab52c88;color:#392400;font-size:44px;font-weight:900}
  .dm-result p{margin:8px 0;color:#9db7d5;font-size:14px;line-height:1.45}
  .dm-result .dm-free-note{margin-top:14px;padding-top:13px;border-top:1px solid #18324b;color:#f3ce55;font-weight:800}
  .dm-result button{margin-top:14px;width:100%;height:58px;border:1px solid #e6f3ff;border-radius:18px;background:linear-gradient(180deg,#f5f9ff,#b8d8f4);color:#071a2e;font-size:19px;font-weight:900;box-shadow:0 8px 22px #0008}
  .dm-result-banner{position:absolute;z-index:7;left:10%;right:10%;bottom:clamp(130px,23vh,190px);padding:12px 16px;border:1px solid #25638d;border-radius:28px;background:#06182beF;text-align:center;color:#e9f5ff;font-weight:800;font-size:13px;box-shadow:0 0 20px #159de633}
  @media(max-width:390px){.dm-wrap{padding-left:9px;padding-right:9px;gap:5px}.dm-seats{min-height:clamp(128px,21vh,170px)}.dm-seat{min-width:86px;height:100px;padding-top:39px}.dm-tablebox{min-height:220px;border-radius:24px}.dm-result{left:8%;right:8%;padding:18px 14px}.dm-result .dm-result-mark{width:90px;height:90px;font-size:38px}.dm-hand{min-height:116px}.dm-hand .dm-card{height:clamp(80px,23vw,100px)}}
  @media(max-height:700px){.dm-seats{min-height:120px}.dm-tablebox{min-height:180px}.dm-hand{min-height:105px}.dm-result{padding:14px}.dm-result .dm-result-mark{width:76px;height:76px;font-size:32px}}
  `;
  const style=document.createElement('style');style.textContent=css+extraCss+"\n  .dm-actions{display:none!important}\n  .dm-gesturebar{position:relative;z-index:2;display:flex;gap:8px;flex:0 0 37px}\n  .dm-gesture{flex:1;border:1px dashed #75bfff55;border-radius:12px;display:grid;place-items:center;color:#9ec9ee;font:800 9px Manrope;letter-spacing:1.5px;background:linear-gradient(180deg,#0b2948aa,#071a30aa);user-select:none;-webkit-user-select:none;touch-action:pan-y}\n  .dm-gesture:active{background:#1c5d8b}\n  .dm-status{cursor:pointer;touch-action:manipulation}\n  .dm-status:active{border-color:#5cd7ff;box-shadow:0 0 20px #159ce8}\n  .dm-transfer-zone{border-color:#42c8ff88;color:#8ee0ff}\n";style.textContent+="\\n  .dm-status{display:block!important;position:absolute;z-index:3;top:10px;left:50%;transform:translateX(-50%);width:max-content;max-width:90%;font-size:10px;padding:6px 10px;pointer-events:none}\\n  .dm-seat.waiting{opacity:.72;border-style:dashed}\\n  .dm-wait-cards{display:flex;justify-content:center;margin-top:9px}\\n  .dm-wait-cards i{display:block;width:15px;height:23px;margin-left:-6px;border:1px solid #9bdcff;border-radius:4px;background:repeating-linear-gradient(135deg,#17685f 0 3px,#104b4b 3px 6px);box-shadow:0 2px 5px #0008}\\n  .dm-wait-cards i:first-child{margin-left:0}\\n";document.head.appendChild(style);
  const root=document.createElement('div');root.id='dmGame';
  root.innerHTML=`<div class="dm-wrap">
    <header class="dm-top"><button class="dm-iconbtn" id="dmBack" aria-label="Назад">←</button><div><div class="dm-brand">DURAKMASTER</div><div class="dm-phase" id="dmPhase">Подключение к столу</div></div><button class="dm-iconbtn" id="dmChat" aria-label="Информация">•••</button></header>
    <div class="dm-seats" id="dmOpponents"></div>
    <section class="dm-tablebox"><div class="dm-board"><div class="dm-deckzone" id="dmDeckZone"><div class="dm-backcard" id="dmDeck">КОЛОДА</div><span class="dm-count" id="dmDeckCount">—</span></div><div class="dm-trump" id="dmTrump"></div><div class="dm-table" id="dmTable" aria-label="Игровой стол"></div></div><div class="dm-status" id="dmStatus" role="button" aria-label="Завершить ход">Подключаемся…</div><div class="dm-gesturebar"><div class="dm-gesture dm-transfer-zone" id="dmTransferZone">ПЕРЕВОД</div><div class="dm-gesture dm-pass-zone" id="dmPassZone">ПАС / ЗАВЕРШИТЬ</div></div></section>
    <div class="dm-handbar"><span class="dm-label">ВАШИ КАРТЫ</span><span class="dm-count" id="dmHandCount">—</span></div>
    <div class="dm-hand" id="dmHand"></div>
    <div class="dm-hint" id="dmHint">Перетащите карту на стол, чтобы сделать ход.</div>
    <div class="dm-result" id="dmResult" hidden>
      <h2 id="dmResultTitle">Партия завершена</h2>
      <div class="dm-result-mark" id="dmResultMark">★</div>
      <p id="dmResultText">Раунд завершён.</p>
      <p class="dm-free-note">Игра бесплатная · без ставок и комиссий</p>
      <button type="button" id="dmResultBack">К столам</button>
    </div>
    <div class="dm-result-banner" id="dmResultBanner" hidden>Партия завершена</div>
    
  </div>`;

  /* Release layout: table, cards and opponents only. All controls are gestures. */
  const releaseStyle=document.createElement('style');
  releaseStyle.textContent=`
    .dm-top,.dm-handbar,.dm-hint,.dm-status,.dm-gesturebar,.dm-deckzone .dm-count{display:none!important}
    .dm-wrap{width:100%;max-width:760px;height:100%;padding:calc(8px + env(safe-area-inset-top)) 10px calc(8px + env(safe-area-inset-bottom));gap:0;justify-content:space-between}
    .dm-seats{flex:0 0 clamp(116px,20vh,178px);min-height:0;align-items:flex-start;justify-content:center;padding-top:28px;gap:clamp(0px,2vw,12px);overflow:visible}
    .dm-seat{min-width:clamp(76px,22vw,116px);max-width:140px;height:88px;margin:12px -5px 0;padding:33px 6px 6px;border-radius:18px}
    .dm-seat:before{top:-25px;font-size:32px}
    .dm-seat:after{left:-22px;right:-22px;bottom:-17px;height:55px}
    .dm-seat b{font-size:12px}.dm-seat small{font-size:9px}
    .dm-tablebox{flex:1 1 auto;min-height:0;max-height:none;margin:0 0 4px;padding:10px 6px;border-radius:26px;overflow:visible;display:flex}
    .dm-tablebox:after{inset:7px;border-radius:20px}
    .dm-board{width:100%;height:100%;gap:5px;justify-content:center}
    .dm-deckzone{width:clamp(42px,12vw,58px);flex-basis:clamp(42px,12vw,58px)}
    .dm-backcard{width:clamp(40px,12vw,54px);height:clamp(60px,18vw,82px);font-size:0}
    .dm-trump{width:clamp(38px,11vw,52px);flex-basis:clamp(38px,11vw,52px)}
    .dm-trump .dm-card{width:clamp(36px,10vw,48px);height:clamp(54px,16vw,72px)}
    .dm-table{max-width:calc(100% - 92px);min-height:130px;gap:3px;padding:2px;border:0}
    .dm-pair{width:clamp(43px,13vw,60px);height:clamp(64px,19vw,84px);flex-basis:clamp(43px,13vw,60px)}
    .dm-pair .dm-card{width:clamp(40px,12vw,54px);height:clamp(58px,17vw,76px);padding:4px;font-size:14px}
    .dm-pair .dm-card.defense{left:10px;top:10px}
    .dm-pair .dm-card.drop-target{outline:3px solid #49e0ff;box-shadow:0 0 24px #25c9ffcc;transform:translateY(-3px)}
    .dm-seat.drop-target{outline:3px solid #4fe3ff;box-shadow:0 0 28px #26caffcc;transform:translateY(-3px)}
    .dm-hand{flex:0 0 clamp(112px,22vh,176px);min-height:0;width:100%;padding:18px 4px 5px;overflow:visible;justify-content:center;align-items:flex-end;touch-action:pan-y}
    .dm-hand .dm-card{width:clamp(45px,13.5vw,72px);height:clamp(76px,20vw,112px);flex-basis:clamp(45px,13.5vw,72px);margin-left:clamp(-22px,-4.5vw,-10px);padding:6px;font-size:18px;border-radius:10px;touch-action:none}
    .dm-hand .dm-card small{font-size:11px}
    .dm-hand .dm-card:nth-child(odd){transform:rotate(-6deg) translateY(5px)}
    .dm-hand .dm-card:nth-child(even){transform:rotate(5deg)}
    .dm-hand .dm-card.selected{transform:translateY(-12px) rotate(0)}
    .dm-result{position:fixed;left:8%;right:8%;top:50%;transform:translateY(-50%);z-index:80}
    .dm-result-banner{display:none!important}
    #toast{z-index:2000!important}
    @media(max-height:620px){.dm-seats{flex-basis:104px}.dm-hand{flex-basis:100px}.dm-hand .dm-card{height:72px}}
  `;
  document.head.appendChild(releaseStyle);
  document.body.appendChild(root);
  const resume=document.createElement('button');resume.id='dmResumeGame';resume.className='secondary';resume.textContent='Вернуться к текущей партии';resume.style.cssText='display:none;margin:0 0 14px;width:100%';resume.onclick=()=>window.openGame(sessionStorage.getItem('dm_current_lobby'));
  const home=document.getElementById('home');if(home)home.insertBefore(resume,home.querySelector('.section'));
  const $=id=>document.getElementById(id);
  let lobbyId=null,snapshot=null,selected=null,target=null,timer=null,busy=false,drag=null,lastDragAt=0;
  const red=c=>c&&(c.suit==='♥'||c.suit==='♦');
  const card=c=>c?`<div class="dm-card ${red(c)?'red':''}" data-card="${c.id}"><div>${c.rank}<br><small>${c.suit}</small></div><div style="align-self:flex-end">${c.suit}</div></div>`:'';
  const me=s=>s.players.find(p=>p.is_you);
  const defender=s=>s.defender===me(s)?.id;
  const nextDefenderId=s=>{
    const own=s.players.findIndex(p=>p.is_you);
    if(own<0)return null;
    for(let step=1;step<s.players.length;step++){
      const p=s.players[(own+step)%s.players.length];
      if(p.id!==s.attacker&&p.cards>0)return p.id;
    }
    return null;
  };
  const canTransfer=(s,id)=>{
    if(!s||s.rules!=='transfer'||s.players.length<3||!defender(s)||!s.table.length||s.table.some(p=>p.defense))return false;
    const c=s.hand.find(x=>x.id===id),next=s.players.find(p=>p.id===nextDefenderId(s));
    return !!(c&&next&&c.rank===s.table[0].attack.rank&&next.cards>=s.table.length+1);
  };
  function render(s){
    snapshot=s;
    $('dmPhase').textContent=s.status==='finished'?'Партия завершена':(defender(s)?'Ваша защита':'Ваш ход');
    const finished=s.status==='finished';
    $('dmResult').hidden=!finished;
    $('dmResultBanner').hidden=!finished;
    if(finished){
      const won=s.winner===me(s)?.id;
      $('dmResultTitle').textContent=won?'Вы победили':'Партия завершена';
      $('dmResultMark').textContent=won?'1':'★';
      $('dmResultText').textContent=won?'Соперник остался последним. Отличная партия!':'Партия завершена. Можно вернуться к списку столов.';
      $('dmResultBanner').textContent=won?'Соперник выбыл — вы победили':'Партия завершена';
    }
    $('dmDeckCount').textContent=s.deck_count+' карт';
    $('dmDeck').textContent=s.deck_count?'КОЛОДА':'ПУСТО';
    $('dmOpponents').innerHTML=s.players.filter(p=>!p.is_you).map((p,i)=>'<div class="dm-seat '+(s.turn===p.id?'active':'')+'" data-player-id="'+p.id+'"><b>'+String(p.name||('Соперник '+(i+1))).replace(/[&<>"]/g,'')+'</b><small>'+p.cards+' карт'+(s.passed.includes(p.id)?' · пас':'')+'</small></div>').join('');
    $('dmTrump').innerHTML=s.trump?card(s.trump):'';
    $('dmTable').innerHTML=s.table.map(pair=>'<div class="dm-pair">'+card(pair.attack).replace('dm-card','dm-card '+(target===pair.attack.id?'target':''))+(pair.defense?card(pair.defense).replace('dm-card','dm-card defense'):'')+'</div>').join('');
    $('dmHand').innerHTML=s.hand.map(c=>card(c).replace('dm-card','dm-card '+(selected===c.id?'selected':''))).join('');
    $('dmHandCount').textContent=s.hand.length+' карт';
    $('dmStatus').textContent=s.status==='finished'?(s.winner===me(s)?.id?'Вы выиграли':s.loser===me(s)?.id?'Партия завершена — вы проиграли':'Партия завершена'):(s.message||'Ваш ход');
    const playing=s.status==='playing';
    $('dmTransferZone').style.display=playing&&defender(s)&&s.rules==='transfer'?'grid':'none';
    $('dmPassZone').textContent=defender(s)?'ЗАВЕРШИТЬ РАУНД':'ПАС';
    $('dmPassZone').style.opacity=playing&&s.table.length?'1':'.25';
    $('dmPassZone').style.pointerEvents=playing&&s.table.length?'auto':'none';
    $('dmTransferZone').style.opacity=playing&&defender(s)&&s.table.length?'1':'.25';
    $('dmHint').textContent=defender(s)?'Перетащите карту на карту атаки. На колоду — взять. Нижняя зона — завершить раунд.':'Перетащите карту на стол. Нижняя зона — пас.';

  }
  function renderWaiting(info){
    const lobby=info?.lobby||{};
    const seated=info?.players||[];
    const max=Math.max(2,Number(lobby.max_players)||2);
    const slots=Math.max(1,max);
    $('dmOpponents').innerHTML=Array.from({length:slots},(_,i)=>{
      const p=seated[i];
      const name=p?(p.first_name||p.username||'Игрок'):'Ожидаем игрока';
      const count=p?'<small>Подключён</small>':'<small>Место свободно</small>';
      return '<div class="dm-seat '+(p?'active':'waiting')+'"><b>'+String(name).replace(/[&<>"]/g,'')+'</b>'+count+'<div class="dm-wait-cards"><i></i><i></i><i></i><i></i><i></i></div></div>';
    }).join('');
    $('dmTable').innerHTML='';
    $('dmHand').innerHTML='';
    $('dmTrump').innerHTML='';
    $('dmStatus').textContent='Ожидаем игроков · '+seated.length+'/'+max;
    $('dmDeck').textContent='КОЛОДА';
    $('dmDeckCount').textContent='';
    $('dmResult').hidden=true;
    $('dmResultBanner').hidden=true;
  }
  async function refresh(){
    if(!lobbyId||busy||drag)return;
    try{render(await api('/game/'+encodeURIComponent(lobbyId)+'/state'))}
    catch(e){
      if(String(e.message).includes('Ожидаем игроков')){
        try{renderWaiting(await api('/lobbies/'+encodeURIComponent(lobbyId)))}catch(_){$('dmStatus').textContent='Ожидаем соперников'}
      }else $('dmStatus').textContent=e.message;
    }
  }
  async function action(data){if(busy)return;busy=true;try{render(await api('/game/'+encodeURIComponent(lobbyId)+'/action','POST',data));selected=null;target=null;render(snapshot)}catch(e){toast(e.message)}finally{busy=false}}
  function playCard(id,zone){
    if(!snapshot||snapshot.status!=='playing')return;
    const d=defender(snapshot);
    const hit=zone?.closest('#dmTable .dm-card[data-card]');
    if(d){
      const seat=zone?.closest('.dm-seat[data-player-id]');
      if(seat&&canTransfer(snapshot,id)&&String(seat.dataset.playerId)===String(nextDefenderId(snapshot))){
        action({action:'transfer',card:id});return;
      }
      if(hit){
        const pair=snapshot.table.find(x=>x.attack.id===hit.dataset.card);
        if(pair&&!pair.defense){action({action:'defend',card:id,target:pair.attack.id});return}
      }
      return;
    }
    if(zone?.closest('#dmTable')){action({action:'attack',card:id});return}
  }
  $('dmDeckZone').addEventListener('click',()=>{if(snapshot&&snapshot.status==='playing'&&defender(snapshot)&&snapshot.turn===me(snapshot)?.id)action({action:'take'})});
  $('dmTable').addEventListener('click',e=>{
    const el=e.target.closest('.dm-card[data-card]');if(!el||!snapshot)return;
    const pair=snapshot.table.find(x=>x.attack.id===el.dataset.card);
    if(pair&&!pair.defense){target=pair.attack.id;render(snapshot)}
  });
  $('dmHand').addEventListener('click',e=>{const el=e.target.closest('.dm-card[data-card]');if(!el||Date.now()<lastDragAt)return;selected=selected===el.dataset.card?null:el.dataset.card;render(snapshot)});
  $('dmHand').addEventListener('pointerdown',e=>{
    const el=e.target.closest('.dm-card[data-card]');if(!el||!snapshot||busy||snapshot.status!=='playing'||snapshot.turn!==me(snapshot)?.id)return;
    const item=snapshot.hand.find(c=>c.id===el.dataset.card);if(!item)return;
    drag={id:item.id,el,pointerId:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
    try{el.setPointerCapture(e.pointerId)}catch(_){}
  });
  root.addEventListener('pointermove',e=>{
    if(!drag||drag.pointerId!==e.pointerId)return;
    if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7)return;
    drag.moved=true;drag.el.classList.add('drag-source');
    if(!drag.ghost){drag.ghost=drag.el.cloneNode(true);drag.ghost.classList.remove('drag-source','selected');drag.ghost.classList.add('dm-ghost');document.body.appendChild(drag.ghost)}
    drag.ghost.style.left=e.clientX+'px';drag.ghost.style.top=e.clientY+'px';
    const over=document.elementFromPoint(e.clientX,e.clientY);
    $('dmTable').classList.toggle('drop',!!over?.closest('#dmTable'));
    $('dmDeckZone').classList.toggle('drop',!!over?.closest('#dmDeckZone'));
    root.querySelectorAll('.drop-target').forEach(el=>el.classList.remove('drop-target'));
    const hit=over?.closest('#dmTable .dm-card[data-card]');
    if(hit&&defender(snapshot)){const pair=snapshot.table.find(x=>x.attack.id===hit.dataset.card);if(pair&&!pair.defense)hit.classList.add('drop-target')}
    const seat=over?.closest('.dm-seat[data-player-id]');
    if(seat&&canTransfer(snapshot,drag.id)&&String(seat.dataset.playerId)===String(nextDefenderId(snapshot)))seat.classList.add('drop-target')
    e.preventDefault();
  },{passive:false});
  function clearDrag(){if(!drag)return;if(drag.ghost)drag.ghost.remove();drag.el.classList.remove('drag-source');drag=null;$('dmTable').classList.remove('drop');$('dmDeckZone').classList.remove('drop')}
  root.addEventListener('pointerup',e=>{
    if(!drag||drag.pointerId!==e.pointerId)return;
    const d=drag,over=document.elementFromPoint(e.clientX,e.clientY),moved=d.moved;
    clearDrag();if(!moved)return;lastDragAt=Date.now()+300;
    if(over?.closest('#dmDeckZone')&&defender(snapshot)){action({action:'take'});return}
    playCard(d.id,over);
  });
  root.addEventListener('pointercancel',clearDrag);

  let lastFieldTap=0;
  $('dmTable').addEventListener('pointerup',e=>{
    if(e.target.closest('.dm-card[data-card]'))return;
    if(!snapshot||snapshot.status!=='playing')return;
    const now=Date.now();
    if(now-lastFieldTap<360){
      lastFieldTap=0;
      if(!defender(snapshot)&&snapshot.table.length&&snapshot.turn===me(snapshot)?.id)action({action:'pass'});
    }else lastFieldTap=now;
  });
  $('dmBack').onclick=()=>{root.classList.remove('open');if(timer)clearInterval(timer);timer=null};
  $('dmResultBack').onclick=()=>{root.classList.remove('open');if(timer)clearInterval(timer);timer=null;};
  window.openGame=async id=>{
    lobbyId=id||window.dmCurrentLobbyId||sessionStorage.getItem('dm_current_lobby');
    if(!lobbyId)return toast('Сначала создайте или выберите стол');
    sessionStorage.setItem('dm_current_lobby',lobbyId);resume.style.display='block';selected=null;target=null;root.classList.add('open');$('dmStatus').textContent='Подключаемся к столу…';
    await refresh();if(timer)clearInterval(timer);timer=setInterval(refresh,1300);
  };
})();