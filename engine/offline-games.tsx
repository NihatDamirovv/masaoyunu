import {useEffect, useState} from 'react';
import { NavalBoard } from './source/components/naval-board';
import { CoastRace } from './source/components/coast-race';
import { fleetRemaining, navalSize, placeShip, takeShot, navalView, sunkShips, type Shot } from './source/lib/games/naval';
import type { Difficulty } from './source/lib/games/bots';
import { bank } from './source/lib/quiz-bank';
import { dealRoles, resolveVampireRound, vampireOutcome, vampireTarget, type VampireRoom } from './source/lib/vampire-game';

export function Pass({name, onContinue, player}: {name:string; onContinue:()=>void; player:number}) {
  return <section className="mobile-privacy" data-player={player}>
    <h2>Növbə {name} tərəfindədir</h2>
    <p>Telefonu {name} tərəfinə ötür.</p>
    <button className="button button-primary" onClick={onContinue}>Hazıram</button>
  </section>;
}

export function LocalNaval() {
  const [fleets, setFleets] = useState<number[][][]>([[], []]);
  const [shots, setShots] = useState<Shot[][]>([[], []]);
  const [turn, setTurn] = useState(0);
  const [stage,setStage] = useState<'setup'|'playing'|'finished'>('setup');
  const [hidden,setHidden] = useState(true);
  const [fired,setFired] = useState(false);
  const enemy = 1-turn;
  const view = navalView({size:navalSize,own:fleets[turn],enemy:fleets[enemy],shots:shots[turn],botShots:shots[enemy],
    difficulty:'easy',phase:stage,score:0,outcome:stage==='finished'?'won':'playing'});
  function move(input: Parameters<typeof placeShip>[1]) {
    if (hidden || fired || stage==='finished') return;
    if (stage==='setup') {
      const fleet = placeShip(fleets[turn],input);
      if (!fleet) return;
      setFleets(fleets.map((old,i)=>i===turn ? fleet : old));
      if (fleetRemaining(fleet).length) return;
      if (turn===1) setStage('playing');
      setHidden(true);
      setTurn(enemy);
      return;
    }
    const next = takeShot(fleets[enemy],shots[turn],input.index);
    if (!next) return;
    setShots(shots.map((old,i)=>i===turn?next:old));
    if (sunkShips(fleets[enemy],next).length===fleets[enemy].length) setStage('finished');
    else setFired(true);
  }
  function reset() {
    setFleets([[],[]]); setShots([[],[]]); setTurn(0); setStage('setup'); setHidden(true); setFired(false);
  }
  return hidden ? <Pass player={turn} name={'Player '+(turn+1)} onContinue={()=>setHidden(false)}/> :
    <div className="mobile-board-space">
      <NavalBoard key={turn} state={view} move={move} locked={false} canFire={!fired} online starts={turn===0}/>
      {fired && stage==='playing' && <button className="button button-primary" onClick={()=>{
        setHidden(true);setTurn(enemy);setFired(false);
      }}>Növbəni ötür</button>}
      {stage==='finished' && <section className="mobile-round"><h2>Player {turn+1} qalib gəldi!</h2><button className="button button-primary" onClick={reset}>Yeni oyun</button></section>}
    </div>;
}

export function LocalRace({difficulty}:{difficulty:Difficulty}) {
  const [times,setTimes] = useState<number[]>([]);
  const [ready,setReady] = useState(false);
  const turn = times.length;
  if (turn===2) return <section className="mobile-round">
    <h2>{Math.abs(times[0]-times[1]) < .005 ? 'Heç-heçə!' : 'Player '+(times[0]<times[1]?1:2)+' qalib gəldi!'}</h2>
    {times.map((time,index)=><p key={index}>Player {index+1} · {time.toFixed(2).replace('.',',')} san</p>)}
    <button className="button button-primary" onClick={()=>{setReady(false);setTimes([]);}}>Yenidən yarış</button>
  </section>;
  return ready ? <CoastRace key={turn} difficulty={difficulty} onComplete={seconds=>{
    setReady(false);setTimes(old=>old.length===turn?[...old,seconds]:old);
  }}/> : <Pass player={turn} name={'Player '+(turn+1)} onContinue={()=>setReady(true)}/>;
}

function shuffle<T>(values: T[]) {
  const result = [...values];
  for (let i=result.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
}

export function OfflineQuiz({count,bot,difficulty,category}: {count:number;bot:boolean;difficulty:Difficulty;category:string}) {
  function questions() {
    const available = bank.filter(question=>category==='all'||question.category===category);
    return [...shuffle(available),...shuffle(bank.filter(question=>!available.includes(question)))]
      .slice(0,8).map(question=>({...question,options:shuffle(question.options.map((text,index)=>({text,index})))}));
  }
  const [deck,setDeck] = useState(questions);
  const [round,setRound] = useState(0);
  const [turn,setTurn] = useState(0);
  const [seconds,setSeconds] = useState(20);
  const [deadline,setDeadline] = useState(0);
  const [phase,setPhase] = useState<'pass'|'question'|'reveal'|'finished'>('pass');
  const [answers,setAnswers] = useState<number[]>([]);
  const [scores,setScores] = useState(()=>Array<number>(count).fill(0));
  const question=deck[round];
  const correct=question.options.findIndex(option=>option.index===question.correct);
  const name=(index:number)=>bot&&index===1?'Bot':'Player '+(index+1);
  function start() {
    setSeconds(20);setDeadline(Date.now()+20000);setPhase('question');
  }
  function pick(choice:number) {
    if (phase!=='question') return;
    const selected=[...answers,choice];
    if (bot) {
      const chance={easy:.38,medium:.63,hard:.87}[difficulty];
      const others=question.options.map((_,i)=>i).filter(i=>i!==correct);
      selected.push(Math.random()<chance?correct:shuffle(others)[0]);
    }
    setAnswers(selected);
    if (selected.length<count) {
      setTurn(turn+1);setPhase('pass');
      return;
    }
    setScores(scores.map((score,i)=>score+(selected[i]===correct?100:0)));
    setPhase('reveal');
  }
  useEffect(()=>{
    if (phase!=='question') return;
    const tick=()=>{
      const left=Math.max(0,Math.ceil((deadline-Date.now())/1000));
      setSeconds(left);
      if (!left) pick(-1);
    };
    const timer=setInterval(tick,150);
    return ()=>clearInterval(timer);
  },[phase,deadline]);
  function next() {
    if (round===deck.length-1) {setPhase('finished');return;}
    setRound(round+1);setTurn(0);setAnswers([]);setPhase('pass');
  }
  if (phase==='pass') return <Pass player={turn} name={name(turn)} onContinue={start}/>;
  return <section className="mobile-round quiz-page" data-player={phase==='question'?turn:undefined}>
    <div className="mobile-score">{scores.map((score,i)=><strong key={i}>{name(i)} · {score} xal</strong>)}</div>
    {phase==='finished' ? <>
      <h2>{scores.filter(score=>score===Math.max(...scores)).length>1?'Heç-heçə!':name(scores.indexOf(Math.max(...scores)))+' qalib gəldi!'}</h2>
      <button className="button button-primary" onClick={()=>{
        setDeck(questions());setRound(0);setTurn(0);setAnswers([]);setScores(scores.map(()=>0));setPhase('pass');
      }}>Yeni oyun</button>
    </> : <>
      <p>Sual {round+1} / {deck.length}{phase==='question'?' · '+seconds+' san':''}</p>
      <h2>{question.prompt}</h2>
      <div className="mobile-options">{question.options.map(({text},i)=><button key={i}
        className={'button button-light '+(phase==='reveal'&&i===correct?'correct':'')}
        onClick={()=>pick(i)} disabled={phase==='reveal'}>{text}</button>)}</div>
      {phase==='reveal'&&<><ul className="mobile-results">{answers.map((answer,i)=><li key={i}>
        {name(i)} · {answer===-1?'Vaxt bitdi':question.options[answer].text}</li>)}</ul>
        <button className="button button-primary mobile-next" onClick={next}>{round+1===deck.length?'Nəticə':'Növbəti sual'}</button></>}
    </>}
  </section>;
}

const roleName = {vampire:'Vampir',villager:'Kəndli',doctor:'Həkim',detective:'Detektiv'};
function newRoom(count:number,bot:boolean):VampireRoom {
  const roles=dealRoles(count);
  return {code:'',tenant:null,listed:false,touched:0,host:'0',phase:'night',version:0,deadline:0,round:1,winner:null,report:null,messages:[],
    players:roles.map((role,i)=>({role,id:String(i),guest:'',token:'',socket:null,alive:true,left:false,
      name:bot&&i>0?'Bot '+i:'Player '+(i+1)}))};
}
export function OfflineVampire({count,bot,difficulty}:{count:number;bot:boolean;difficulty:Difficulty}) {
  const [room,setRoom]=useState(()=>newRoom(count,bot));
  const [turn,setTurn]=useState(0);
  const [hidden,setHidden]=useState(true);
  const viewer=room.players[turn];
  const targets=room.players.filter(person=>vampireTarget(room.phase,viewer,person));
  const reportName=room.players.find(person=>person.id===room.report?.eliminated)?.name;
  const privatePhase=room.phase==='night'||room.phase==='vote';
  function advance(target?:string) {
    const next:VampireRoom={...room,players:room.players.map(person=>({...person}))};
    if (target) next.players[turn].target=target;
    const remaining=next.players.findIndex((person,i)=>i>turn&&person.alive);
    if (!bot && remaining>=0) {
      setRoom(next);setTurn(remaining);setHidden(true);return;
    }
    if (bot) {
      for (const person of next.players.slice(1)) {
        const options=next.players.filter(candidate=>vampireTarget(next.phase,person,candidate));
        const chance={easy:.2,medium:.55,hard:.9}[difficulty];
        const strategic=next.phase==='vote'&&Math.random()<chance?
          options.filter(candidate=>person.role==='vampire'?candidate.role!=='vampire':
            person.investigation?.target===candidate.id&&person.investigation.vampire):[];
        person.target=shuffle(strategic.length?strategic:options)[0]?.id;
      }
    }
    resolveVampireRound(next);
    next.winner=vampireOutcome(next);
    if (next.winner) next.phase='finished';
    else if (room.phase==='night') next.phase='discussion';
    else {next.phase='night';next.round++;}
    setRoom(next);setTurn(bot?0:next.players.findIndex(person=>person.alive));setHidden(true);
  }
  if (privatePhase&&hidden&&viewer.alive) return <Pass player={turn} name={viewer.name} onContinue={()=>setHidden(false)}/>;
  return <section className="mobile-round vampire-page" data-player={privatePhase?turn:undefined}>
    <h2>{room.phase==='finished'?(room.winner==='village'?'Kəndlilər qalib gəldi!':'Vampirlər qalib gəldi!'):
      'Raund '+room.round+' · '+({night:'Gecə',discussion:'Müzakirə',vote:'Səsvermə'}[room.phase]??'')}</h2>
    {!privatePhase&&room.report&&<p>{reportName?reportName+' oyundan çıxdı.':'Bu mərhələdə heç kim oyundan çıxmadı.'}</p>}
    {room.phase==='finished' ? <>
      <ul>{room.players.map(person=><li key={person.id}>{person.name} · {roleName[person.role!]}</li>)}</ul>
      <button className="button button-primary" onClick={()=>{setRoom(newRoom(count,bot));setTurn(0);setHidden(true);}}>Yeni oyun</button>
    </> : room.phase==='discussion'?<>
      <p>Sağ qalan oyunçular vampirin kim olduğunu müzakirə edə bilər.</p>
      <ul>{room.players.filter(person=>person.alive).map(person=><li key={person.id}>{person.name}</li>)}</ul>
      <button className="button button-primary" onClick={()=>{setRoom({...room,phase:'vote'});setHidden(true);}}>Səsverməyə keç</button>
    </>:<>
      {viewer.alive&&<p>{viewer.name} · {roleName[viewer.role!]}</p>}
      {viewer.alive&&viewer.investigation&&<p>{room.players.find(person=>person.id===viewer.investigation!.target)?.name} · {viewer.investigation.vampire?'Vampirdir':'Vampir deyil'}</p>}
      <div className="mobile-options">{targets.map(person=><button className="button button-light" key={person.id} onClick={()=>advance(person.id)}>{person.name}</button>)}</div>
      <button className="button button-primary mobile-next" onClick={()=>advance()}>{targets.length?'Keç':'Davam et'}</button>
    </>}
  </section>;
}
