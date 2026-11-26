import {BROADCAST_LINE, ESCAPE_BUILD_ID, HINT, LINE, PHASE, SHOP, STALLS} from "./escape-earth.mjs";
import {NET_STATUS, netStatusText} from "./escape-earth-net.mjs";

export function bindEscapeUi(root,game,{onStart,onAccept,onRefuse,onBuy,onRestart}={}){
  const els={};
  for(const id of ["hint","phase-text","net-text","coins-text","bag-text","subtitle","choice","accept","refuse","start","again","intro","result","shop-panel","shop-list","joystick"]){
    els[id.replace("-", "_")] = root.querySelector("#"+id);
  }
  let net={status:NET_STATUS.solo,text:netStatusText(NET_STATUS.solo),online:0,peers:[]};

  function apply(){
    const snap=game.snapshot();
    const hint=root.querySelector("#hint");
    if(hint)hint.textContent=snap.hint||HINT.city;
    const phase=root.querySelector("#phase-text");
    if(phase)phase.textContent=label(snap.phase);
    const netEl=root.querySelector("#net-text");
    if(netEl)netEl.textContent=net.text||netStatusText(net.status,net.online,net.peers.length);
    const coins=root.querySelector("#coins-text");
    if(coins)coins.textContent=`游戏币 ${snap.coins}（仅本关虚拟演示）`;
    const bag=root.querySelector("#bag-text");
    if(bag)bag.textContent=snap.bag.length?("背包："+snap.bag.map(i=>i.name).join("、")):"背包是空的";
    const sub=root.querySelector("#subtitle");
    if(sub){
      const text=snap.phase===PHASE.invite?BROADCAST_LINE:(snap.caption||"");
      sub.hidden=!text;
      sub.textContent=text;
    }
    const choice=root.querySelector("#choice");
    if(choice){
      choice.hidden=!snap.canChoose;
      root.querySelector("#accept")?.toggleAttribute("disabled",!snap.canChoose);
      root.querySelector("#refuse")?.toggleAttribute("disabled",!snap.canChoose);
    }
    const shop=root.querySelector("#shop-panel");
    if(shop)shop.hidden=snap.phase!==PHASE.moon;
    renderShop(snap);
    const intro=root.querySelector("#intro");
    const result=root.querySelector("#result");
    if(intro)intro.hidden=snap.status!=="intro"&&snap.phase!==PHASE.intro;
    if(result)result.hidden=snap.phase!==PHASE.dead;
    const overlayOpen=(!intro||!intro.hidden)||(!result||!result.hidden);
    root.classList.toggle("escape-overlay-open",overlayOpen);
    document.body.classList.toggle("escape-overlay-open",overlayOpen);
    document.body.classList.toggle("escape-choosing",!!snap.canChoose);
    root.dataset.phase=snap.phase;
    root.dataset.build=ESCAPE_BUILD_ID;
    return snap;
  }

  function label(phase){
    return ({
      [PHASE.city]:"出发城市",
      [PHASE.night]:"入夜",
      [PHASE.track]:"轨道伸展",
      [PHASE.train]:"列车到站",
      [PHASE.invite]:"上车邀请",
      [PHASE.board]:"登车",
      [PHASE.voyage]:"前往月球",
      [PHASE.moon]:"月球小吃街",
      [PHASE.refuse]:"等待离开",
      [PHASE.quake]:"地震",
      [PHASE.lava]:"岩浆海浪",
      [PHASE.dead]:"未能离开"
    })[phase]||"逃离地球";
  }

  function setNet(info){net=info||net;apply();}

  const shopList=root.querySelector("#shop-list");
  function renderShop(snap){
    if(!shopList)return;
    const items=(snap&&snap.stalls||STALLS).concat(snap&&snap.shop||SHOP);
    if(!shopList.children.length){
      for(const item of items){
        const btn=document.createElement("button");
        btn.type="button";
        btn.className="shop-item";
        btn.dataset.item=item.id;
        btn.addEventListener("click",()=>{onBuy?.(item.id);apply();});
        shopList.append(btn);
      }
    }
    for(const btn of shopList.querySelectorAll(".shop-item")){
      const item=items.find(it=>it.id===btn.dataset.item);
      if(!item)continue;
      const left=item.left;
      const sold=left===0;
      const poor=snap&&snap.coins<item.price;
      btn.disabled=!!(sold||poor||(snap&&snap.phase!==PHASE.moon));
      btn.textContent=left==null
        ?`${item.name} · ${item.price} 游戏币`
        :`${item.name} · ${item.price} 游戏币（剩余 ${left}）`;
    }
  }

  root.querySelector("#start")?.addEventListener("click",()=>{onStart?.();apply();});
  root.querySelector("#again")?.addEventListener("click",()=>{onRestart?.();apply();});
  root.querySelector("#accept")?.addEventListener("click",()=>{onAccept?.();apply();});
  root.querySelector("#refuse")?.addEventListener("click",()=>{onRefuse?.();apply();});

  apply();
  return {apply,setNet,label};
}
