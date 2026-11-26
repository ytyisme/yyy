import { AREA, HINT, NOODLE_BUILD_ID, drinkText, orderText } from './noodle-stand.mjs';

export function heldLabel(held){
  if(!held)return '手里是空的';
  if(held.type==='ladle')return held.soup==='spicy'?'手里是盛着辣椒汤的汤勺':held.soup==='clear'?'手里是盛着清汤的汤勺':'手里是空汤勺';
  if(held.type==='spoon')return held.seasoning==='chili'?'手里是一勺辣椒粉':held.seasoning==='onion'?'手里是一勺葱花':'手里是空小勺';
  if(held.type==='egg')return '手里是半块蛋';
  if(held.type==='bowl')return '手里拿着碗';
  return '手里是空的';
}

export function bowlSummary(bowl){
  if(!bowl)return '还没有正在做的面';
  const kind=bowl.kind==='glass'?'玻璃碗':'普通碗';
  const noodle=bowl.noodles==='streaming'?'正在接面':bowl.noodles==='cut'?'面已切断':'还没有面条';
  const soup=bowl.soup==='spicy'?'辣椒汤':bowl.soup==='clear'?'清汤':'还没倒汤';
  const egg=bowl.egg?'有半块蛋':'没有半块蛋';
  const chili=bowl.chili?'有辣椒粉':'没有辣椒粉';
  const onion=bowl.onion?'有葱花':'没有葱花';
  return `${kind}：${noodle}，${soup}，${egg}，${chili}，${onion}`;
}

export function bindNoodleUi(root,game,{onHint}={}){
  const hintEl=root.querySelector('#hint');
  const orderEl=root.querySelector('#order-text');
  const heldEl=root.querySelector('#held-text');
  const bowlEl=root.querySelector('#bowl-text');
  const progressEl=root.querySelector('#progress-text');
  const areaEl=root.querySelector('#area-text');
  const stockEl=root.querySelector('#stock-text');
  const startBtn=root.querySelector('#start');
  const replayBtn=root.querySelector('#again');
  const intro=root.querySelector('#intro');
  const result=root.querySelector('#result');
  const resultTitle=root.querySelector('#result-title');
  const resultBody=root.querySelector('#result-body');

  function apply(){
    const snap=game.snapshot();
    if(hintEl)hintEl.textContent=snap.hint||HINT.playing;
    if(orderEl)orderEl.textContent=snap.orderText?`现在：${snap.customer.name}要${snap.orderText}`:'先开始做面';
    const serveDrinkEl=root.querySelector('#serve-drink-text');
    if(serveDrinkEl)serveDrinkEl.textContent=snap.serveDrinkText||'';
    if(heldEl)heldEl.textContent=heldLabel(snap.held);
    if(bowlEl)bowlEl.textContent=bowlSummary(snap.currentBowl);
    if(progressEl)progressEl.textContent=`已交给 ${snap.servedCount} / 10 位顾客`;
    if(areaEl)areaEl.textContent=snap.area===AREA.counter?'现在在柜台':'现在在厨房';
    if(stockEl)stockEl.textContent=`还剩玻璃碗 ${snap.glassLeft}，普通碗 ${snap.ceramicLeft}，半块蛋 ${snap.eggsLeft}，空杯 ${snap.cupsLeft}，已做好的饮料 ${snap.cupsReady}，已交付杯子 ${snap.cupsSold||0}`;
    root.dataset.selectedCup=snap.selectedCupId||'';
    const drinkEl=root.querySelector('#drink-text');
    if(drinkEl){
      const cup=snap.nozzleCup;
      const selected=snap.selectedCup;
      const pick=selected?`已选中要交付的${drinkText(selected.drink)}。`:'还没有选中要交付的杯子。';
      drinkEl.textContent=cup
        ?(cup.filling?'正在接饮料，等这一杯接满。':cup.drink?`这杯${drinkText(cup.drink)}已经满了。可点它选中，或先拖到成品托盘。${pick}`:'杯子已经放好，点橙汁、水或可乐接一杯。')
        :`饮料机：点一只空杯子，它会自动放到出液口下面，再点顾客要的饮料。${pick}`;
    }
    root.dataset.area=snap.area;
    root.dataset.status=snap.status;
    root.dataset.build=NOODLE_BUILD_ID;
    const overlayOpen=snap.status==='intro'||snap.status==='won';
    root.classList.toggle('noodle-overlay-open',overlayOpen);
    document.body.classList.toggle('noodle-overlay-open',overlayOpen);
    if(intro)intro.hidden=snap.status!=='intro';
    if(result)result.hidden=snap.status!=='won';
    if(resultTitle)resultTitle.textContent='十份面和饮料都交出去了';
    if(resultBody)resultBody.textContent=HINT.win;
    if(typeof onHint==='function')onHint(snap);
    return snap;
  }

  function run(fn){
    const out=fn();
    apply();
    return out;
  }

  if(startBtn)startBtn.addEventListener('click',()=>run(()=>game.start()));
  if(replayBtn)replayBtn.addEventListener('click',()=>run(()=>game.restart()));
  root.querySelectorAll('[data-noodle-action]').forEach(btn=>{
    btn.addEventListener('click',()=>{
      const action=btn.getAttribute('data-noodle-action');
      if(action==='kitchen')run(()=>game.goTo(AREA.kitchen));
      else if(action==='counter')run(()=>game.goTo(AREA.counter));
      else if(action==='focus-noodles')run(()=>game.setKitchenFocus('noodles'));
      else if(action==='focus-drinks')run(()=>game.setKitchenFocus('drinks'));
      else if(action==='focus-all')run(()=>game.setKitchenFocus('all'));
      else if(action==='rework')run(()=>game.rework());
      else if(action==='dump-drink')run(()=>game.dumpDrink());
      else if(action==='restart')run(()=>game.restart());
      else if(action==='cut')run(()=>game.clickMachine());
    });
  });

  apply();
  return {apply,run,heldLabel,bowlSummary};
}
