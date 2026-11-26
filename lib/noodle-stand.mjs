export const NOODLE_BUILD_ID='noodle-20261116a';

export const AREA={kitchen:'kitchen',counter:'counter'};
export const BOWL_KIND={glass:'glass',ceramic:'ceramic'};
export const SOUP={spicy:'spicy',clear:'clear'};
export const DRINK={orange:'orange',water:'water',cola:'cola'};
export const CUP_SLOT={rack:'rack',nozzle:'nozzle',tray:'tray',served:'served'};
export const KITCHEN_FOCUS={all:'all',noodles:'noodles',drinks:'drinks'};

export const CUSTOMERS=Object.freeze([
  {id:'cust-1',name:'小周',look:{skin:'#f3d1b3',hair:'#2a2018',hairStyle:'bun',clothes:'#c4452d',accessory:'glasses'},order:{bowl:'glass',soup:'clear',egg:false,chili:false,onion:true,drink:'water'}},
  {id:'cust-2',name:'阿强',look:{skin:'#c68642',hair:'#1a120e',hairStyle:'spike',clothes:'#2a5a9a',accessory:'cap'},order:{bowl:'ceramic',soup:'spicy',egg:true,chili:true,onion:false,drink:'cola'}},
  {id:'cust-3',name:'林阿姨',look:{skin:'#e0b089',hair:'#4a2c14',hairStyle:'wave',clothes:'#3d7a4a',accessory:'earrings'},order:{bowl:'glass',soup:'spicy',egg:false,chili:true,onion:true,drink:'orange'}},
  {id:'cust-4',name:'老金',look:{skin:'#8d5524',hair:'#cfc6b8',hairStyle:'bald',clothes:'#6b4423',accessory:'mustache'},order:{bowl:'ceramic',soup:'clear',egg:true,chili:false,onion:true,drink:'water'}},
  {id:'cust-5',name:'苗苗',look:{skin:'#fbe0c8',hair:'#7a3e16',hairStyle:'tails',clothes:'#e86aa0',accessory:'clip'},order:{bowl:'glass',soup:'clear',egg:true,chili:false,onion:false,drink:'orange'}},
  {id:'cust-6',name:'陈哥',look:{skin:'#c4a574',hair:'#111111',hairStyle:'buzz',clothes:'#1c1c1c',accessory:'earring'},order:{bowl:'ceramic',soup:'spicy',egg:false,chili:true,onion:true,drink:'cola'}},
  {id:'cust-7',name:'小满',look:{skin:'#f0c8a0',hair:'#3b2a18',hairStyle:'bowl',clothes:'#e6c31a',accessory:'backpack'},order:{bowl:'glass',soup:'spicy',egg:false,chili:false,onion:false,drink:'orange'}},
  {id:'cust-8',name:'周医生',look:{skin:'#e4b890',hair:'#2c1b12',hairStyle:'lowbun',clothes:'#f4f4f0',accessory:'stethoscope'},order:{bowl:'ceramic',soup:'clear',egg:false,chili:true,onion:false,drink:'water'}},
  {id:'cust-9',name:'大熊',look:{skin:'#c68642',hair:'#2b1a10',hairStyle:'messy',clothes:'#e25b12',accessory:'band'},order:{bowl:'glass',soup:'clear',egg:true,chili:true,onion:true,drink:'cola'}},
  {id:'cust-10',name:'林峰',look:{skin:'#5c3a21',hair:'#0d0d0d',hairStyle:'fade',clothes:'#6b3fa0',accessory:'scarf'},order:{bowl:'ceramic',soup:'spicy',egg:false,chili:false,onion:true,drink:'orange'}}
]);

export const HINT={
  intro:'先点一只空碗，它会自动放到接面机出口下面，再点机器接面，再点一次切断。然后按订单点一下辣椒汤、清汤、辣椒粉或葱花，就会加进当前这碗。半块蛋要拖进碗里。厨房旁边有饮料机，点一只空杯子，它会自动放到出液口下面，再点顾客要的橙汁、水或可乐接一杯；接满后拖到成品托盘，再点这只满杯选中它。面和饮料都对了，才能在柜台一次交出去。',
  playing:'按现在这位顾客的订单做面和饮料。点一只空碗，它会放到接面机出口下面；点一只空杯子，它会放到出液口下面。面和选中的饮料要一起交。',
  needBowl:'还没有碗在接面机出口下面。点一只空碗，它会自动放过去。',
  needSelect:'先点一只还没用过的空碗，它会自动放到接面机出口下面。',
  placed:'碗已经放到接面机出口下面，点机器开始接面。',
  streaming:'面条正在落入碗里，再点一次机器把它切断。',
  cut:'面条已经切断，留在碗里。点一下辣椒汤、清汤、辣椒粉或葱花就能加进这碗。半块蛋要拖进去。',
  alreadyCut:'这碗面已经切断了。',
  busy:'正在切断，等这一下再操作。',
  needLadle:'先拿起汤勺，再到锅里舀汤，然后倒进当前这碗。',
  scooped:'勺子里已经有汤，把它倒进当前这碗。',
  mixedSoup:'一碗里不能把辣椒汤和清汤混在一起。',
  alreadySoup:'这碗里已经有这种汤了。',
  noBowlPour:'还没有碗可以加进去，先点一只空碗放到接面机出口下面。',
  needSpoon:'先拿起小勺，再到辣椒粉或葱花处舀取，然后撒进碗里。',
  seasoned:'已经加过这份配料了。',
  noEgg:'半块蛋已经用完了。',
  hasEgg:'这碗里已经有半块蛋了。',
  eggAdded:'半块蛋已经放到碗里。',
  needCut:'还没有把面条切断，不能交面。',
  needCounter:'要先切换到柜台，再把面交给现在这位顾客。',
  wrong:'这份面和现在这位顾客的订单不一样，碗还在你这里，配料也没有被收走。',
  served:'顾客收下了这碗面和这杯饮料。',
  win:'十位顾客都取到了要的面和饮料。',
  rework:'当前这碗已清空，没用掉的半蛋也放回去了。已交给顾客的面不会退回。',
  noRework:'现在没有正在做的碗可以返工。',
  busyBowl:'先把当前这碗做完或返工，再换新碗。',
  soldBowl:'这只碗已经交给顾客了。',
  holding:'先把手里的东西放下或用完。',
  emptyScoop:'勺子是空的，先到锅里或配料处舀取。',
  noPotMix:'每个锅只盛一种汤，不能把两种汤混在同一个锅里。',
  needCup:'先点一只空杯子，它会自动放到出液口下面，再点橙汁、水或可乐。',
  cupPlaced:'杯子已经放好，点橙汁、水或可乐接一杯。',
  pouring:'正在接饮料，等这一杯接满。',
  cupFull:'这杯已经满了，先把它端到旁边的成品托盘，再放下新的空杯。',
  alreadyDrink:'这杯已经接满了，不能换饮料或再接一次。',
  mixDrink:'一杯里不能把不同饮料混在一起。',
  nozzleBusy:'出液口下面已经有杯子了，先把这杯接满并端到成品托盘。',
  cupSnap:'杯子没有放到出液口。放错位置会回到原处，杯子还在。你也可以直接点一只空杯子，让它自动放到出液口下面。',
  trayPlaced:'这杯饮料已经放到成品托盘。',
  needTray:'接满的杯子要端到成品托盘。',
  emptyToTray:'空杯子要先放到出液口接下饮料，再端到成品托盘。',
  needSelectDrink:'还没有选中要交付的饮料。先把杯子接满，再点这只满杯来选中它，不要让我自动挑。',
  needFullDrink:'要交的这杯还没有接满。',
  wrongDrink:'这杯饮料和现在这位顾客要的不一样，面和杯子都还在你这里。可以点「倒掉重接」把未售出的杯子倒空再用。',
  soldCup:'这只杯子已经交给顾客了，不能再用。',
  dumped:'这杯已经倒掉，空杯子回到原处，可以再点它放到出液口重接。',
  needDumpCup:'先点一只还没交给顾客的满杯，再点「倒掉重接」。',
  selectedCup:'已经选中这杯饮料，去柜台和面对的面一起交出去。'
};


export function drinkText(kind){
  if(kind===DRINK.orange)return '橙汁';
  if(kind===DRINK.cola)return '可乐';
  if(kind===DRINK.water)return '水';
  return '';
}

export function orderText(order){
  if(!order)return '';
  const bowl=order.bowl==='glass'?'玻璃碗':'普通碗';
  const soup=order.soup==='spicy'?'辣椒汤':'清汤';
  const egg=order.egg?'要半块蛋':'不要半块蛋';
  const chili=order.chili?'要辣椒粉':'不要辣椒粉';
  const onion=order.onion?'要葱花':'不要葱花';
  const drink=order.drink?`要${drinkText(order.drink)}`:'';
  return drink?`${bowl}，${soup}，${egg}，${chili}，${onion}，${drink}`:`${bowl}，${soup}，${egg}，${chili}，${onion}`;
}

export function lookKey(look){
  return [look.skin,look.hair,look.hairStyle,look.clothes,look.accessory].join('|');
}

function emptyBowl(id,kind){
  return {id,kind,used:false,sold:false,placed:false,noodles:'none',soup:null,egg:false,eggId:null,chili:false,onion:false};
}

function freshBowls(){
  const list=[];
  for(let i=1;i<=5;i++)list.push(emptyBowl('bowl-glass-'+i,'glass'));
  for(let i=1;i<=5;i++)list.push(emptyBowl('bowl-ceramic-'+i,'ceramic'));
  return list;
}

function freshEggs(){
  return [1,2,3,4].map(i=>({id:'egg-'+i,used:false,sold:false}));
}

function emptyCup(id,index){
  return {id,index,slot:CUP_SLOT.rack,drink:null,filling:false,fill:0,sold:false};
}

function freshCups(){
  return Array.from({length:10},(_,i)=>emptyCup('cup-'+(i+1),i));
}

function emptyState(){
  return {
    status:'intro',
    area:AREA.kitchen,
    kitchenFocus:KITCHEN_FOCUS.all,
    servedCount:0,
    customerIndex:0,
    selectedBowlId:null,
    currentBowlId:null,
    held:null,
    machine:{streaming:false,cutting:false},
    dispenser:{pouring:false,kind:null},
    bowls:freshBowls(),
    eggs:freshEggs(),
    cups:freshCups(),
    selectedCupId:null,
    hint:HINT.intro,
    finished:false,
    lastAction:null
  };
}

function clone(state){
  return {
    ...state,
    machine:{...state.machine},
    dispenser:{...(state.dispenser||{pouring:false,kind:null})},
    held:state.held?{...state.held}:null,
    bowls:state.bowls.map(item=>({...item})),
    eggs:state.eggs.map(item=>({...item})),
    cups:(state.cups||[]).map(item=>({...item}))
  };
}

export function bowlById(state,id){
  return state.bowls.find(item=>item.id===id)||null;
}

export function eggById(state,id){
  return state.eggs.find(item=>item.id===id)||null;
}

export function cupById(state,id){
  return (state.cups||[]).find(item=>item.id===id)||null;
}

export function nozzleCup(state){
  return (state.cups||[]).find(item=>item.slot===CUP_SLOT.nozzle)||null;
}

export function cupsIn(state,slot){
  return (state.cups||[]).filter(item=>item.slot===slot);
}

export function currentCustomer(state){
  return CUSTOMERS[state.customerIndex]||null;
}

export function currentBowl(state){
  return bowlById(state,state.currentBowlId);
}

export function availableEgg(state){
  return state.eggs.find(item=>!item.used&&!item.sold)||null;
}

export function unusedBowls(state,kind){
  return state.bowls.filter(item=>item.kind===kind&&!item.used&&!item.sold);
}

export function eggsLeft(state){
  return state.eggs.filter(item=>!item.used&&!item.sold).length;
}

export function matchesOrder(bowl,order){
  return !!(bowl&&order
    &&bowl.kind===order.bowl
    &&bowl.noodles==='cut'
    &&bowl.soup===order.soup
    &&!!bowl.egg===!!order.egg
    &&!!bowl.chili===!!order.chili
    &&!!bowl.onion===!!order.onion
    &&!bowl.sold);
}

export function matchesDrink(cup,order){
  return !!(cup&&order&&!cup.sold&&!cup.filling&&cup.drink===order.drink&&(cup.fill||0)>=1);
}

export function serveDrinkText(state){
  const customer=currentCustomer(state);
  if(!customer||!customer.order||!customer.order.drink)return '先开始做面';
  const need='必点饮料：'+drinkText(customer.order.drink);
  const cup=cupById(state,state.selectedCupId);
  if(!cup||cup.sold)return need+'。还没有选中要交付的杯子，点一只接满的杯子来选中它。';
  const same=cup.drink===customer.order.drink?'，对得上订单':'，和订单不一样，可倒掉重接';
  return need+'。已选中：'+drinkText(cup.drink)+same+'。';
}

function result(state,patch){
  const next={...state,...patch};
  return {ok:true,state:next,hint:next.hint,action:next.lastAction};
}

function fail(state,hint,action='noop'){
  const next={...state,hint,lastAction:action};
  return {ok:false,reason:action,state:next,hint};
}

function isEmptyHeld(held){
  if(!held)return true;
  if(held.type==='ladle')return !held.soup;
  if(held.type==='spoon')return !held.seasoning;
  return false;
}

function releaseIfEmpty(state){
  if(isEmptyHeld(state.held))return {...state,held:null};
  return state;
}

export function createNoodleGame(){
  let s=emptyState();

  function snap(){
    const customer=currentCustomer(s);
    const bowl=currentBowl(s);
    return {
      ...clone(s),
      customer,
      currentBowl:bowl?{...bowl}:null,
      order:customer?{...customer.order}:null,
      orderText:customer?orderText(customer.order):'',
      eggsLeft:eggsLeft(s),
      glassLeft:unusedBowls(s,'glass').length,
      ceramicLeft:unusedBowls(s,'ceramic').length,
      cupsLeft:cupsIn(s,CUP_SLOT.rack).length,
      cupsReady:cupsIn(s,CUP_SLOT.tray).filter(item=>!item.sold&&item.drink&&item.fill>=1).length,
      cupsSold:(s.cups||[]).filter(item=>item.sold||item.slot===CUP_SLOT.served).length,
      nozzleCup:(()=>{const cup=nozzleCup(s);return cup?{...cup}:null;})(),
      selectedCupId:s.selectedCupId||null,
      selectedCup:(()=>{const cup=cupById(s,s.selectedCupId);return cup&&!cup.sold?{...cup}:null;})(),
      serveDrinkText:serveDrinkText(s),
      kitchenFocus:s.kitchenFocus||KITCHEN_FOCUS.all,
      servedCount:s.servedCount
    };
  }

  function start(){
    if(s.status==='playing')return result(s,{lastAction:'already-started',hint:s.hint});
    s={...emptyState(),status:'playing',hint:HINT.playing,lastAction:'start'};
    return result(s,{});
  }

  function restart(){
    s=emptyState();
    s={...s,status:'playing',hint:HINT.playing,lastAction:'restart'};
    return result(s,{});
  }

  function goTo(area){
    if(area!==AREA.kitchen&&area!==AREA.counter)return fail(s,HINT.playing,'bad-area');
    s={...s,area,hint:area===AREA.counter?'把做好的面和已选中的饮料一起交给现在这位顾客。没选杯子或面、饮料不对都不会收下。':HINT.playing,lastAction:'goto-'+area};
    return result(s,{});
  }

  function selectBowl(id){
    const bowl=bowlById(s,id);
    if(!bowl)return fail(s,HINT.needSelect,'no-bowl');
    if(bowl.sold)return fail(s,HINT.soldBowl,'sold-bowl');
    if(s.currentBowlId&&s.currentBowlId!==id){
      const cur=currentBowl(s);
      if(cur&&!cur.sold&&(cur.placed||cur.noodles!=='none'||cur.soup||cur.egg||cur.chili||cur.onion)){
        return fail(s,HINT.busyBowl,'busy-bowl');
      }
    }
    if(bowl.used&&s.currentBowlId!==id)return fail(s,HINT.busyBowl,'busy-bowl');
    s={...s,selectedBowlId:id,hint:bowl.kind==='glass'?'已选玻璃碗。点一下空碗会自动放到接面机出口下面，也可以拖过去。':'已选普通碗。点一下空碗会自动放到接面机出口下面，也可以拖过去。',lastAction:'select-bowl'};
    return result(s,{});
  }

  function placeBowl(id){
    const targetId=id||s.selectedBowlId;
    const bowl=bowlById(s,targetId);
    if(!bowl)return fail(s,HINT.needSelect,'need-select');
    if(bowl.sold)return fail(s,HINT.soldBowl,'sold-bowl');
    if(s.currentBowlId&&s.currentBowlId!==bowl.id){
      const cur=currentBowl(s);
      if(cur&&!cur.sold)return fail(s,HINT.busyBowl,'busy-bowl');
    }
    if(s.area!==AREA.kitchen)return fail(s,'先回到厨房，再点空碗放到接面机出口下面。','need-kitchen');
    const bowls=s.bowls.map(item=>item.id===bowl.id?{...item,used:true,placed:true}:item);
    s={...s,bowls,selectedBowlId:bowl.id,currentBowlId:bowl.id,hint:HINT.placed,lastAction:'place-bowl'};
    return result(s,{});
  }

  function clickPlaceBowl(id){
    const bowl=bowlById(s,id);
    if(!bowl)return fail(s,HINT.needSelect,'no-bowl');
    if(s.area===AREA.counter&&s.currentBowlId&&(s.currentBowlId===id||id==='current'))return serveCustomer();
    if(s.area!==AREA.kitchen)return fail(s,'先回到厨房，再点空碗放到接面机出口下面。','need-kitchen');
    if(bowl.sold)return fail(s,HINT.soldBowl,'sold-bowl');
    if(s.currentBowlId===bowl.id&&bowl.placed){
      s={...s,selectedBowlId:bowl.id,hint:HINT.placed,lastAction:'bowl-ready'};
      return result(s,{});
    }
    return placeBowl(bowl.id);
  }

  function clickMachine(){
    if(s.area!==AREA.kitchen)return fail(s,'接面机在厨房里。','need-kitchen');
    const bowl=currentBowl(s);
    if(!bowl||!bowl.placed)return fail(s,HINT.needBowl,'need-bowl');
    if(s.machine.cutting)return fail(s,HINT.busy,'machine-busy');
    if(bowl.noodles==='cut')return fail(s,HINT.alreadyCut,'already-cut');
    if(bowl.noodles==='none'){
      const bowls=s.bowls.map(item=>item.id===bowl.id?{...item,noodles:'streaming'}:item);
      s={...s,bowls,machine:{streaming:true,cutting:false},hint:HINT.streaming,lastAction:'start-stream'};
      return result(s,{});
    }
    if(bowl.noodles==='streaming'){
      const bowls=s.bowls.map(item=>item.id===bowl.id?{...item,noodles:'cut'}:item);
      s={...s,bowls,machine:{streaming:false,cutting:true},hint:HINT.cut,lastAction:'cut'};
      return result(s,{});
    }
    return fail(s,HINT.playing,'noop');
  }

  function finishCut(){
    if(!s.machine.cutting)return result(s,{lastAction:'cut-idle'});
    s={...s,machine:{streaming:false,cutting:false},lastAction:'cut-done'};
    return result(s,{});
  }

  function pickLadle(){
    if(s.held&&s.held.type==='ladle'){
      s={...s,held:null,hint:'汤勺已经放下。',lastAction:'put-ladle'};
      return result(s,{});
    }
    if(s.held&&!isEmptyHeld(s.held))return fail(s,HINT.holding,'holding');
    s={...releaseIfEmpty(s),held:{type:'ladle',soup:null},hint:HINT.needLadle,lastAction:'pick-ladle'};
    return result(s,{});
  }

  function scoopPot(kind){
    if(kind!=='spicy'&&kind!=='clear')return fail(s,HINT.needLadle,'bad-pot');
    if(!s.held||s.held.type!=='ladle')return fail(s,HINT.needLadle,'need-ladle');
    s={...s,held:{type:'ladle',soup:kind},hint:HINT.scooped,lastAction:'scoop-'+kind};
    return result(s,{});
  }

  function addSoup(kind){
    if(kind!=='spicy'&&kind!=='clear')return fail(s,HINT.noBowlPour,'bad-pot');
    const bowl=currentBowl(s);
    if(!bowl||!bowl.placed||bowl.sold)return fail(s,HINT.noBowlPour,'no-bowl');
    if(bowl.soup&&bowl.soup!==kind)return fail(s,HINT.mixedSoup,'mixed-soup');
    if(bowl.soup===kind)return fail(s,HINT.alreadySoup,'already-soup');
    const bowls=s.bowls.map(item=>item.id===bowl.id?{...item,soup:kind}:item);
    const name=kind==='spicy'?'辣椒汤':'清汤';
    s={...s,bowls,hint:name+'已经加进碗里。',lastAction:'add-soup-'+kind};
    return result(s,{});
  }

  function pourSoup(){
    if(s.held&&s.held.type==='ladle'&&s.held.soup){
      const out=addSoup(s.held.soup);
      if(out.ok)s={...s,held:{type:'ladle',soup:null}};
      return out;
    }
    return fail(s,HINT.noBowlPour,'empty-ladle');
  }

  function addSeasoning(kind){
    if(kind!=='chili'&&kind!=='onion')return fail(s,HINT.seasoned,'bad-seasoning');
    const bowl=currentBowl(s);
    if(!bowl||!bowl.placed||bowl.sold)return fail(s,HINT.noBowlPour,'no-bowl');
    if(bowl[kind])return fail(s,HINT.seasoned,'already-seasoned');
    const bowls=s.bowls.map(item=>item.id===bowl.id?{...item,[kind]:true}:item);
    const name=kind==='chili'?'辣椒粉':'葱花';
    s={...s,bowls,hint:name+'已经加进碗里。',lastAction:'add-'+kind};
    return result(s,{});
  }

  function pickSpoon(){
    if(s.held&&s.held.type==='spoon'){
      s={...s,held:null,hint:'小勺已经放下。',lastAction:'put-spoon'};
      return result(s,{});
    }
    if(s.held&&!isEmptyHeld(s.held))return fail(s,HINT.holding,'holding');
    s={...releaseIfEmpty(s),held:{type:'spoon',seasoning:null},hint:HINT.needSpoon,lastAction:'pick-spoon'};
    return result(s,{});
  }

  function scoopSeasoning(kind){
    if(kind!=='chili'&&kind!=='onion')return fail(s,HINT.needSpoon,'bad-seasoning');
    if(s.held&&!isEmptyHeld(s.held)&&s.held.type!=='spoon')return fail(s,HINT.holding,'holding');
    s={...releaseIfEmpty(s),held:{type:'spoon',seasoning:kind},hint:'勺子里有配料，把它撒进当前这碗。',lastAction:'scoop-'+kind};
    return result(s,{});
  }

  function sprinkle(){
    const bowl=currentBowl(s);
    if(!s.held||s.held.type!=='spoon'||!s.held.seasoning)return fail(s,HINT.emptyScoop,'empty-spoon');
    if(!bowl||!bowl.placed)return fail(s,HINT.noBowlPour,'no-bowl');
    const key=s.held.seasoning;
    if(bowl[key]){
      s={...s,hint:HINT.seasoned,lastAction:'already-seasoned'};
      return fail(s,HINT.seasoned,'already-seasoned');
    }
    const bowls=s.bowls.map(item=>item.id===bowl.id?{...item,[key]:true}:item);
    s={...s,bowls,held:{type:'spoon',seasoning:null},hint:key==='chili'?'辣椒粉已经撒进碗里。':'葱花已经撒进碗里。',lastAction:'sprinkle-'+key};
    return result(s,{});
  }

  function pickEgg(id){
    const egg=id?eggById(s,id):availableEgg(s);
    if(!egg||egg.used||egg.sold)return fail(s,HINT.noEgg,'no-egg');
    if(s.held&&s.held.type==='egg'&&s.held.id===egg.id){
      s={...s,held:null,hint:'半块蛋已经放回盘子。',lastAction:'put-egg'};
      return result(s,{});
    }
    if(s.held&&!isEmptyHeld(s.held)&&s.held.type!=='egg')return fail(s,HINT.holding,'holding');
    s={...releaseIfEmpty(s),held:{type:'egg',id:egg.id},hint:'把半块蛋放到当前这碗里。',lastAction:'pick-egg'};
    return result(s,{});
  }

  function addEgg(eggId){
    const bowl=currentBowl(s);
    const heldEgg=s.held&&s.held.type==='egg'?eggById(s,s.held.id):null;
    const egg=eggId?eggById(s,eggId):heldEgg||availableEgg(s);
    if(!bowl||!bowl.placed)return fail(s,HINT.noBowlPour,'no-bowl');
    if(bowl.egg)return fail(s,HINT.hasEgg,'has-egg');
    if(!egg||egg.used||egg.sold)return fail(s,HINT.noEgg,'no-egg');
    const eggs=s.eggs.map(item=>item.id===egg.id?{...item,used:true}:item);
    const bowls=s.bowls.map(item=>item.id===bowl.id?{...item,egg:true,eggId:egg.id}:item);
    const held=s.held&&s.held.type==='egg'&&s.held.id===egg.id?null:s.held;
    s={...s,eggs,bowls,held,hint:HINT.eggAdded,lastAction:'add-egg'};
    return result(s,{});
  }

  function serveCustomer(){
    const bowl=currentBowl(s);
    const customer=currentCustomer(s);
    if(s.status==='won'||s.finished)return fail(s,HINT.win,'already-won');
    if(s.area!==AREA.counter)return fail(s,HINT.needCounter,'need-counter');
    if(!bowl)return fail(s,HINT.needBowl,'need-bowl');
    if(bowl.noodles!=='cut')return fail(s,HINT.needCut,'need-cut');
    if(!customer)return fail(s,HINT.win,'no-customer');
    if(bowl.sold)return fail(s,HINT.soldBowl,'sold-bowl');
    const cup=cupById(s,s.selectedCupId);
    if(!matchesOrder(bowl,customer.order))return fail(s,HINT.wrong,'wrong-order');
    if(!cup||cup.sold)return fail(s,HINT.needSelectDrink,'need-select-drink');
    if(cup.filling||(s.dispenser&&s.dispenser.pouring&&nozzleCup(s)&&nozzleCup(s).id===cup.id)||(cup.fill||0)<1){
      return fail(s,HINT.needFullDrink,'need-full-drink');
    }
    if(!matchesDrink(cup,customer.order))return fail(s,HINT.wrongDrink,'wrong-drink');
    const bowls=s.bowls.map(item=>item.id===bowl.id?{...item,sold:true,placed:false,used:true}:item);
    const eggs=s.eggs.map(item=>item.id===bowl.eggId?{...item,used:true,sold:true}:item);
    const cups=s.cups.map(item=>item.id===cup.id?{...item,sold:true,slot:CUP_SLOT.served,filling:false,fill:1}:item);
    const servedCount=s.servedCount+1;
    const won=servedCount>=CUSTOMERS.length;
    s={
      ...s,
      bowls,
      eggs,
      cups,
      servedCount,
      customerIndex:won?s.customerIndex:s.customerIndex+1,
      selectedBowlId:null,
      currentBowlId:null,
      selectedCupId:null,
      held:null,
      machine:{streaming:false,cutting:false},
      status:won?'won':'playing',
      finished:won,
      hint:won?HINT.win:HINT.served,
      lastAction:won?'win':'serve'
    };
    return result(s,{});
  }

  function setKitchenFocus(focus){
    const next=focus===KITCHEN_FOCUS.drinks||focus===KITCHEN_FOCUS.noodles?focus:KITCHEN_FOCUS.all;
    s={...s,kitchenFocus:next,lastAction:'focus-'+next,hint:next===KITCHEN_FOCUS.drinks?'现在看饮料台。点一只空杯子，它会自动放到出液口下面，再点顾客要的饮料。':next===KITCHEN_FOCUS.noodles?HINT.playing:'厨房里面台和饮料机都在。'};
    return result(s,{});
  }

  function pickCup(id){
    const cup=cupById(s,id);
    if(!cup)return fail(s,HINT.needCup,'no-cup');
    if(cup.sold||cup.slot===CUP_SLOT.served)return fail(s,HINT.soldCup,'sold-cup');
    if(s.area!==AREA.kitchen)return fail(s,'饮料机在厨房里。','need-kitchen');
    if(cup.filling||s.dispenser.pouring)return fail(s,HINT.pouring,'pouring');
    if(cup.slot===CUP_SLOT.tray)return fail(s,HINT.trayPlaced,'on-tray');
    if(s.held&&s.held.type!=='cup'&&!isEmptyHeld(s.held))return fail(s,HINT.holding,'holding');
    s={...releaseIfEmpty(s),held:{type:'cup',id:cup.id},hint:cup.drink?HINT.needTray:HINT.needCup,lastAction:'pick-cup'};
    return result(s,{});
  }

  function selectCup(id){
    const cup=cupById(s,id);
    if(!cup)return fail(s,HINT.needSelectDrink,'no-cup');
    if(cup.sold||cup.slot===CUP_SLOT.served)return fail(s,HINT.soldCup,'sold-cup');
    if(cup.filling||((s.dispenser&&s.dispenser.pouring)&&nozzleCup(s)&&nozzleCup(s).id===cup.id))return fail(s,HINT.pouring,'pouring');
    if(!cup.drink||(cup.fill||0)<1)return fail(s,HINT.needFullDrink,'need-full-drink');
    s={...s,selectedCupId:cup.id,held:s.held&&s.held.type==='cup'?null:s.held,hint:'已选中这杯'+drinkText(cup.drink)+'，去柜台和面对的面一起交出去。也可以先把它放到成品托盘。',lastAction:'select-cup'};
    return result(s,{});
  }

  function dumpDrink(id){
    const targetId=id||s.selectedCupId;
    let cup=cupById(s,targetId);
    if(!cup){
      const nozzle=nozzleCup(s);
      if(nozzle&&!nozzle.sold&&(nozzle.drink||nozzle.filling||(nozzle.fill||0)>0))cup=nozzle;
    }
    if(!cup)return fail(s,HINT.needDumpCup,'need-dump-cup');
    if(cup.sold||cup.slot===CUP_SLOT.served)return fail(s,HINT.soldCup,'sold-cup');
    const cups=s.cups.map(item=>item.id===cup.id?emptyCup(item.id,item.index):item);
    const pouringThis=!!(s.dispenser&&s.dispenser.pouring&&nozzleCup(s)&&nozzleCup(s).id===cup.id);
    const dispenser=pouringThis||cup.slot===CUP_SLOT.nozzle?{pouring:false,kind:null}:s.dispenser;
    const held=s.held&&s.held.type==='cup'&&s.held.id===cup.id?null:s.held;
    const selectedCupId=s.selectedCupId===cup.id?null:s.selectedCupId;
    s={...s,cups,dispenser,held,selectedCupId,hint:HINT.dumped,lastAction:'dump-drink'};
    return result(s,{});
  }

  function clickPlaceCup(id){
    const cup=cupById(s,id);
    if(!cup)return fail(s,HINT.needCup,'no-cup');
    if(cup.sold||cup.slot===CUP_SLOT.served)return fail(s,HINT.soldCup,'sold-cup');
    if(cup.drink&&(cup.fill||0)>=1&&!cup.filling)return selectCup(id);
    if(s.area!==AREA.kitchen)return fail(s,'饮料机在厨房里。','need-kitchen');
    if(cup.filling||s.dispenser.pouring)return fail(s,HINT.pouring,'pouring');
    if(cup.slot===CUP_SLOT.tray)return fail(s,HINT.trayPlaced,'on-tray');
    if(cup.drink){
      s={...s,held:null,hint:HINT.needTray,lastAction:'cup-click-full'};
      return fail(s,HINT.needTray,'need-tray');
    }
    if(cup.slot===CUP_SLOT.nozzle){
      s={...s,held:null,hint:HINT.cupPlaced,lastAction:'cup-ready'};
      return result(s,{});
    }
    const occ=nozzleCup(s);
    if(occ&&occ.id!==cup.id){
      s={...s,held:null,hint:HINT.nozzleBusy,lastAction:'nozzle-busy'};
      return fail(s,HINT.nozzleBusy,'nozzle-busy');
    }
    const cups=s.cups.map(item=>item.id===cup.id?{...item,slot:CUP_SLOT.nozzle}:item);
    s={...s,cups,held:null,hint:HINT.cupPlaced,lastAction:'place-cup'};
    return result(s,{});
  }

  function dropCup(slot){
    if(!s.held||s.held.type!=='cup')return fail(s,HINT.needCup,'no-held-cup');
    const cup=cupById(s,s.held.id);
    if(!cup)return fail(s,HINT.needCup,'no-cup');
    if(cup.filling||s.dispenser.pouring)return fail(s,HINT.pouring,'pouring');
    if(slot===CUP_SLOT.nozzle){
      if(cup.drink){
        s={...s,held:null,hint:HINT.needTray,lastAction:'cup-snap'};
        return fail(s,HINT.needTray,'need-tray');
      }
      const occ=nozzleCup(s);
      if(occ&&occ.id!==cup.id){
        s={...s,held:null,hint:HINT.nozzleBusy,lastAction:'cup-snap'};
        return fail(s,HINT.nozzleBusy,'nozzle-busy');
      }
      const cups=s.cups.map(item=>item.id===cup.id?{...item,slot:CUP_SLOT.nozzle}:item);
      s={...s,cups,held:null,hint:HINT.cupPlaced,lastAction:'place-cup'};
      return result(s,{});
    }
    if(slot===CUP_SLOT.tray){
      if(!cup.drink){
        s={...s,held:null,hint:HINT.emptyToTray,lastAction:'cup-snap'};
        return fail(s,HINT.emptyToTray,'empty-to-tray');
      }
      const cups=s.cups.map(item=>item.id===cup.id?{...item,slot:CUP_SLOT.tray,filling:false,fill:1}:item);
      s={...s,cups,held:null,hint:HINT.trayPlaced,lastAction:'tray-cup'};
      return result(s,{});
    }
    s={...s,held:null,hint:HINT.cupSnap,lastAction:'cup-snap'};
    return fail(s,HINT.cupSnap,'cup-snap');
  }

  function clickDrink(kind){
    if(kind!==DRINK.orange&&kind!==DRINK.water&&kind!==DRINK.cola)return fail(s,HINT.needCup,'bad-drink');
    if(s.area!==AREA.kitchen)return fail(s,'饮料机在厨房里。','need-kitchen');
    const cup=nozzleCup(s);
    if(!cup)return fail(s,HINT.needCup,'need-cup');
    if(cup.filling||s.dispenser.pouring)return fail(s,HINT.pouring,'pouring');
    if(cup.drink&&cup.drink!==kind)return fail(s,HINT.mixDrink,'mix-drink');
    if(cup.drink&&cup.fill>=1)return fail(s,HINT.alreadyDrink,'already-drink');
    const cups=s.cups.map(item=>item.id===cup.id?{...item,filling:true,fill:0,drink:kind}:item);
    s={...s,cups,dispenser:{pouring:true,kind},hint:HINT.pouring,lastAction:'start-pour-'+kind};
    return result(s,{});
  }

  function tickPour(dt){
    const cup=nozzleCup(s);
    if(!cup||!cup.filling)return result(s,{lastAction:s.lastAction||'pour-idle'});
    const next=Math.min(1,(cup.fill||0)+(dt||0.016)/1.05);
    const cups=s.cups.map(item=>item.id===cup.id?{...item,fill:next}:item);
    s={...s,cups};
    if(next>=1)return finishPour();
    return result(s,{lastAction:'pouring'});
  }

  function finishPour(){
    const cup=nozzleCup(s);
    if(!cup||(!cup.filling&&!(s.dispenser&&s.dispenser.pouring)))return result(s,{lastAction:'pour-idle'});
    const kind=cup.drink||s.dispenser.kind;
    const cups=s.cups.map(item=>item.id===cup.id?{...item,filling:false,fill:1,drink:kind}:item);
    s={...s,cups,dispenser:{pouring:false,kind:null},hint:HINT.cupFull,lastAction:'finish-pour'};
    return result(s,{});
  }

  function rework(){
    const bowl=currentBowl(s);
    if(!bowl||bowl.sold)return fail(s,HINT.noRework,'no-rework');
    const eggs=bowl.eggId
      ?s.eggs.map(item=>item.id===bowl.eggId&&!item.sold?{...item,used:false}:item)
      :s.eggs;
    const bowls=s.bowls.map(item=>item.id===bowl.id?emptyBowl(item.id,item.kind):item);
    const held=s.held&&s.held.type==='egg'?null:s.held;
    s={...s,eggs,bowls,held,selectedBowlId:null,currentBowlId:null,machine:{streaming:false,cutting:false},hint:HINT.rework,lastAction:'rework'};
    return result(s,{});
  }

  function handleHit(hit,phase='up'){
    if(!hit)return fail(s,s.hint||HINT.playing,'miss');
    const type=hit.type;
    const id=hit.id;
    if(type==='go')return goTo(id);
    if(type==='focus')return setKitchenFocus(id);
    if(type==='rework')return rework();
    if(type==='dump'||type==='dump-drink')return dumpDrink(id);
    if(type==='restart')return restart();
    if(type==='bowl'){
      if(phase==='up'&&s.held&&s.held.type==='ladle'&&s.held.soup)return pourSoup();
      if(phase==='up'&&s.held&&s.held.type==='spoon'&&s.held.seasoning)return sprinkle();
      if(phase==='up'&&s.held&&s.held.type==='egg')return addEgg(s.held.id);
      if(phase==='up'&&s.area===AREA.counter&&s.currentBowlId)return serveCustomer();
      if(phase==='down')return {ok:true,state:s,hint:s.hint,action:'pointer-down'};
      return clickPlaceBowl(id);
    }
    if(type==='pad')return placeBowl(id);
    if(type==='machine')return clickMachine();
    if(type==='ladle')return pickLadle();
    if(type==='pot')return addSoup(id);
    if(type==='spoon')return pickSpoon();
    if(type==='chili'||type==='onion')return addSeasoning(type);
    if(type==='egg'){
      if(phase==='down')return pickEgg(id);
      if(phase==='up'&&s.currentBowlId)return addEgg(id);
      return pickEgg(id);
    }
    if(type==='cup'){
      if(phase==='down')return {ok:true,state:s,hint:s.hint,action:'pointer-down'};
      return clickPlaceCup(id);
    }
    if(type==='nozzle'||type==='dispense'){
      if(s.held&&s.held.type==='cup')return dropCup(CUP_SLOT.nozzle);
      return fail(s,HINT.needCup,'need-cup');
    }
    if(type==='drink-tray'){
      if(s.held&&s.held.type==='cup')return dropCup(CUP_SLOT.tray);
      return fail(s,HINT.needTray,'need-tray');
    }
    if(type==='drink')return clickDrink(id);
    if(type==='customer'||type==='serve')return serveCustomer();
    return fail(s,s.hint||HINT.playing,'miss');
  }

  return {
    start,restart,goTo,setKitchenFocus,selectBowl,placeBowl,clickMachine,finishCut,
    pickLadle,scoopPot,pourSoup,pickSpoon,scoopSeasoning,sprinkle,
    addSoup,addSeasoning,pickEgg,addEgg,pickCup,dropCup,clickPlaceBowl,clickPlaceCup,selectCup,dumpDrink,clickDrink,tickPour,finishPour,
    serveCustomer,rework,handleHit,snapshot:snap,
    get state(){return snap();}
  };
}

export function createNoodlePointer(game){
  let dragging=null;
  function down(hit){
    if(hit&&(hit.type==='egg'||hit.type==='bowl'||hit.type==='cup')){
      dragging={type:hit.type,id:hit.id,moved:false};
      if(hit.type==='egg')return {...game.pickEgg(hit.id),dragging};
      return {ok:true,dragging,state:game.snapshot(),hint:game.snapshot().hint,lastAction:'pointer-down'};
    }
    dragging=null;
    return {ok:true,dragging:null,state:game.snapshot(),hint:game.snapshot().hint,lastAction:'pointer-down'};
  }
  function move(){
    if(dragging&&!dragging.moved){
      dragging={...dragging,moved:true};
      if(dragging.type==='cup')game.pickCup(dragging.id);
      if(dragging.type==='bowl')game.selectBowl(dragging.id);
    }
    return {ok:true,dragging};
  }
  function up(hit){
    const from=dragging;
    dragging=null;
    const isClick=!from||!from.moved;
    if(from&&from.type==='egg'&&hit&&(hit.type==='bowl'||hit.type==='pad'||hit.type==='current-bowl')){
      return game.addEgg(from.id);
    }
    if(from&&from.type==='cup'){
      if(!isClick&&hit&&(hit.type==='nozzle'||hit.type==='dispense'))return game.dropCup(CUP_SLOT.nozzle);
      if(!isClick&&hit&&hit.type==='drink-tray')return game.dropCup(CUP_SLOT.tray);
      if(isClick||!hit||hit.type==='cup')return game.clickPlaceCup(from.id);
      return game.dropCup(null);
    }
    if(from&&from.type==='bowl'){
      if(hit&&(hit.type==='customer'||hit.type==='serve'))return game.serveCustomer();
      if(!isClick&&hit&&hit.type==='pad')return game.placeBowl(from.id);
      if(isClick||!hit||hit.type==='bowl'||hit.type==='pad')return game.clickPlaceBowl(from.id);
      return game.selectBowl(from.id);
    }
    if(!hit)return {ok:true,cancelled:true,state:game.snapshot(),hint:game.snapshot().hint};
    return game.handleHit(hit,'up');
  }
  function cancel(){dragging=null;return {ok:true,cancelled:true};}
  return {down,move,up,cancel,current:()=>dragging};
}

export const LAYOUT=Object.freeze({
  kitchen:{
    machine:{x:0,y:0.55,z:-0.55,w:0.7,h:1.1,d:0.55},
    pad:{x:0,y:0.12,z:0.28,w:0.55,h:0.06,d:0.55},
    glassBowls:[-1.7,-1.45,-1.2,-0.95,-0.7].map((x,i)=>({id:'bowl-glass-'+(i+1),x,y:0.16,z:0.72})),
    ceramicBowls:[0.7,0.95,1.2,1.45,1.7].map((x,i)=>({id:'bowl-ceramic-'+(i+1),x,y:0.16,z:0.72})),
    eggs:[-0.55,-0.38,-0.21,-0.04].map((x,i)=>({id:'egg-'+(i+1),x,y:0.16,z:0.02})),
    eggPlate:{x:-0.3,y:0.1,z:0.02,w:0.72,d:0.28},
    spicyPot:{x:0.82,y:0.16,z:-0.12},
    clearPot:{x:1.22,y:0.16,z:-0.12},
    chili:{x:1.42,y:0.16,z:0.28},
    onion:{x:1.68,y:0.16,z:0.28},
    ladle:{x:0.52,y:0.2,z:0.02},
    spoon:{x:1.08,y:0.2,z:0.32},
    drinkMachine:{x:-2.55,y:0.62,z:-0.42,w:0.72,h:1.2,d:0.48},
    nozzle:{x:-2.55,y:0.38,z:0.08},
    dispense:{x:-2.55,y:0.12,z:0.2,w:0.3,d:0.3},
    drinkTray:{x:-3.2,y:0.1,z:0.12,w:0.7,d:0.46},
    drinkButtons:[
      {id:'orange',x:-2.78,y:0.72,z:-0.16},
      {id:'water',x:-2.55,y:0.72,z:-0.16},
      {id:'cola',x:-2.32,y:0.72,z:-0.16}
    ],
    cups:Array.from({length:10},(_,i)=>({
      id:'cup-'+(i+1),
      x:-3.25+(i%5)*0.2,
      y:0.16,
      z:0.62+(i<5?0:0.22)
    }))
  },
  counter:{
    customer:{x:0,y:0.55,z:-0.7},
    serve:{x:0,y:0.14,z:0.25,w:0.7,d:0.5},
    serveCup:{x:0.32,y:0.24,z:0.22},
    ticket:{x:0.85,y:0.7,z:-0.35}
  }
});

export function noodleTargets(area=AREA.kitchen){
  if(area===AREA.counter){
    const c=LAYOUT.counter;
    return [
      {x:c.customer.x-0.4,y:0,z:c.customer.z-0.2},
      {x:c.customer.x+0.4,y:c.customer.y+0.7,z:c.customer.z+0.2},
      {x:c.serve.x-c.serve.w/2,y:0,z:c.serve.z-c.serve.d/2},
      {x:c.serve.x+c.serve.w/2,y:0.4,z:c.serve.z+c.serve.d/2},
      {x:c.ticket.x,y:c.ticket.y,z:c.ticket.z},
      {x:-1.2,y:0,z:0.6},{x:1.2,y:1.2,z:-0.9}
    ];
  }
  const k=LAYOUT.kitchen;
  const pts=[
    {x:k.machine.x-k.machine.w/2,y:0,z:k.machine.z-k.machine.d/2},
    {x:k.machine.x+k.machine.w/2,y:k.machine.y+k.machine.h/2,z:k.machine.z+k.machine.d/2},
    {x:k.pad.x-k.pad.w/2,y:0,z:k.pad.z-k.pad.d/2},
    {x:k.pad.x+k.pad.w/2,y:0.5,z:k.pad.z+k.pad.d/2},
    {x:k.spicyPot.x-0.25,y:0,z:k.spicyPot.z-0.25},
    {x:k.clearPot.x+0.25,y:0.5,z:k.clearPot.z+0.25},
    {x:k.chili.x,y:0.4,z:k.chili.z},
    {x:k.onion.x+0.2,y:0.4,z:k.onion.z},
    {x:k.ladle.x,y:0.3,z:k.ladle.z},
    {x:k.spoon.x,y:0.3,z:k.spoon.z},
    {x:k.eggPlate.x-k.eggPlate.w/2,y:0,z:k.eggPlate.z-0.2},
    {x:k.eggPlate.x+k.eggPlate.w/2,y:0.3,z:k.eggPlate.z+0.2},
    {x:k.drinkMachine.x-k.drinkMachine.w/2,y:0,z:k.drinkMachine.z-k.drinkMachine.d/2},
    {x:k.drinkMachine.x+k.drinkMachine.w/2,y:k.drinkMachine.y+k.drinkMachine.h/2,z:k.drinkMachine.z+k.drinkMachine.d/2},
    {x:k.dispense.x-0.2,y:0,z:k.dispense.z-0.2},
    {x:k.drinkTray.x-k.drinkTray.w/2,y:0,z:k.drinkTray.z-k.drinkTray.d/2},
    {x:k.drinkTray.x+k.drinkTray.w/2,y:0.4,z:k.drinkTray.z+k.drinkTray.d/2}
  ];
  for(const b of k.glassBowls)pts.push({x:b.x,y:b.y+0.2,z:b.z});
  for(const b of k.ceramicBowls)pts.push({x:b.x,y:b.y+0.2,z:b.z});
  for(const c of k.cups)pts.push({x:c.x,y:c.y+0.2,z:c.z});
  pts.push({x:-3.5,y:0,z:0.95},{x:1.95,y:1.35,z:-0.95});
  return pts;
}

export function noodleFocusTargets(focus=KITCHEN_FOCUS.all){
  if(focus===KITCHEN_FOCUS.drinks){
    const k=LAYOUT.kitchen;
    return [
      {x:k.drinkMachine.x-0.5,y:0,z:k.drinkMachine.z-0.3},
      {x:k.drinkMachine.x+0.5,y:1.3,z:k.drinkMachine.z+0.3},
      {x:k.drinkTray.x-0.4,y:0,z:k.drinkTray.z-0.3},
      {x:k.dispense.x+0.3,y:0.5,z:k.dispense.z+0.3},
      ...k.cups.map(c=>({x:c.x,y:c.y+0.2,z:c.z}))
    ];
  }
  if(focus===KITCHEN_FOCUS.noodles){
    const k=LAYOUT.kitchen;
    return [
      {x:k.machine.x-0.5,y:0,z:k.machine.z-0.4},
      {x:k.machine.x+0.5,y:1.2,z:k.machine.z+0.3},
      {x:k.pad.x-0.4,y:0,z:k.pad.z-0.3},
      {x:k.pad.x+0.4,y:0.5,z:k.pad.z+0.3},
      {x:k.spicyPot.x-0.2,y:0,z:k.spicyPot.z-0.2},
      {x:k.clearPot.x+0.25,y:0.5,z:k.clearPot.z+0.2},
      {x:k.chili.x,y:0.4,z:k.chili.z},
      {x:k.onion.x+0.2,y:0.4,z:k.onion.z},
      ...k.glassBowls.map(b=>({x:b.x,y:b.y+0.2,z:b.z})),
      ...k.ceramicBowls.map(b=>({x:b.x,y:b.y+0.2,z:b.z})),
      {x:k.eggPlate.x-0.4,y:0,z:k.eggPlate.z-0.2},
      {x:-1.9,y:0,z:0.95},{x:1.95,y:1.3,z:-0.95},
      {x:k.drinkMachine.x+0.2,y:0.4,z:k.drinkMachine.z}
    ];
  }
  return noodleTargets(AREA.kitchen);
}
