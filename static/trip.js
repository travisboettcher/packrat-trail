// The expedition: look for clues, fly where they point, and name the animal at the end.
import { cap, html, lower, many, useEffect, useState } from './ui.js';
import { POWER, animalPic, pic } from './creatures.js';
import { layLabels } from './labels.js';
import { Growth, HELP, moveName } from './lab.js';

const hours = (n) => many(n, 'hour');
const Scene = ({ place }) => html`<img class="px scene" src=${'scenes/' + place.id + '.svg'} alt=${'Pixel drawing of ' + place.art} />`;

const Brief = ({ trip, act, show }) => html`<div class="split brief"><${Scene} place=${trip.place} /><div>
  ${trip.grand && html`<div class="grand">Grand expedition</div>`}<h1>The Mystery of the ${trip.treasure}</h1>
  <p>Someone has taken the ${trip.treasure} from the Explorers' Station in ${trip.place.city}${trip.place.id === 'antarctica' ? '' : ', ' + trip.place.name}.</p>
  <p>Six animals were seen nearby. Follow the trail and work out who did it. When you find a new animal, it can come and live in your zoo.</p>
  <p>You have <b>${hours(trip.hours)} of daylight</b>. Looking around takes 1 hour. Flying takes 3. You can't do everything, so choose well.</p>
  ${trip.grand && html`<p>This one is a long trail, with 4 flights. At one stop, nobody will have noticed the thief. It pays twice the coins, and your partner gains 20 XP instead of 10.</p>`}
  <button class="go" onClick=${async () => { if (await act('expedition/start')) show('city'); }}>Start the expedition</button></div></div>`;

const Helper = ({ game, trip, act }) => {
  const pal = game.creatures.find((c) => c.id === game.partner);
  if (!pal) return null;
  const left = trip.helps_left;
  return html`<div class="card helper small"><img class="px" src=${pic(pal)} alt="" /><div><b>${pal.name}</b><${Growth} c=${pal} />${left ? cap(HELP[pal.power]) + (pal.stage > 1 ? ` It can help ${many(left, 'more time')}.` : ' Once each expedition.') : 'Resting until the next expedition.'}
    ${left > 0 && html`<br /><button class="alt" style="margin-top:6px;font-size:15px" onClick=${() => act('expedition/ability')}>Use ${moveName(game, pal, 0)}</button>`}</div></div>`;
};

const City = ({ game, trip, act, show }) => {
  const dark = trip.hours < 1 && !trip.free_looks && !trip.end;
  return html`<div class="split"><div class="wide">
    <div class="between"><h1>${cap(trip.place.city)}${trip.place.id === 'antarctica' ? '' : ', ' + trip.place.name}</h1><b>${hours(trip.hours)} of daylight left</b></div>
    <${Scene} place=${trip.place} />
    <div style="margin-top:14px;font-weight:700">${trip.end ? 'The thief is hiding here! Look around, then name them.' : 'Where do you want to look?'}</div>
    <div class="looks">${trip.looks.map((l, i) => html`<button key=${trip.stop + '-' + i} disabled=${l.seen || dark} onClick=${() => act('expedition/look', { look: i })}><b>${l.place}</b><br />
      <span class="small">${l.seen ? 'You looked here' : dark ? 'Too dark now' : 'Talk to the ' + l.who.toLowerCase() + (trip.free_looks ? ' (no time)' : ' (1 hour)')}</span></button>`)}</div></div>
    <div class="side"><div class="card notebook" tabindex="0" aria-label="Notebook"><h2>Notebook</h2><div aria-live="polite">${trip.notes.length ? trip.notes.map((n) => html`<div key=${n.stop + n.who} class="note"><b>${n.who}:</b> “${n.text}”</div>`) : 'Nothing yet. Pick a place to look.'}</div></div>
      <${Helper} ...${{ game, trip, act }} />
      ${!trip.end && html`<button class="go" onClick=${() => show('map')}>Open the map</button>`}
      <button class=${trip.end ? 'go' : 'alt'} onClick=${() => show('name')}>${trip.end ? 'Name the thief' : 'Check the suspects'}</button></div></div>`;
};

const Map = ({ trip, act, show }) => {
  const [place, setPlace] = useState(null);
  const [proof, setProof] = useState(null);
  const chosen = trip.pins.find((p) => p.id === place);
  const clue = trip.proofs.find((p) => p.id === proof);
  const pins = layLabels(trip.pins.map((p) => ({ ...p, label: p.id === trip.place.id ? 'You are here' : p.name })));
  const time = hours(trip.fast_flight ? 1 : 3);
  const fly = async () => {
    const now = await act('expedition/fly', { place, proof });
    if (now) show(now.expedition.miss ? 'miss' : 'city');
  };
  return html`<div class="split"><div class="wide"><div class="between"><h1>Where did the thief go?</h1><b>${hours(trip.hours)} left</b></div>
    <div class="mapbox"><div class="map"><img src="world.svg" width="1000" height="470" alt="World map with the equator shown as a dashed line" /><span class="equator">Equator</span>
      <svg class="rose" viewBox="0 0 60 60" role="img" aria-label="Compass rose: north is up"><path d="M30 14L35 30L30 46L25 30Z" fill="#17324A" /><path d="M14 30L30 25L46 30L30 35Z" fill="#5E8296" />${[['N', 30, 11], ['S', 30, 58], ['E', 54, 34], ['W', 6, 34]].map(([t, x, y]) => html`<text x=${x} y=${y} text-anchor="middle" font-size="12" font-weight="700" fill="#17324A">${t}</text>`)}</svg>
      <svg class="lines" viewBox="0 0 1000 470" aria-hidden="true">${pins.map((p) => html`<g key=${p.id}><line x1=${p.x * 10} y1=${p.y * 4.7} x2=${p.lx * 10} y2=${p.ly * 4.7} stroke="#17324A" stroke-width="2" /><circle cx=${p.x * 10} cy=${p.y * 4.7} r="5" fill=${place === p.id ? '#FFB81C' : '#D8372B'} stroke="#17324A" stroke-width="2" /></g>`)}</svg>
      ${pins.map((p) => { const here = p.id === trip.place.id; return html`<button key=${p.id} class="pin" style=${`left:${p.lx}%;top:${p.ly}%`} disabled=${here} aria-pressed=${place === p.id} onClick=${() => setPlace(p.id)}>${p.label}</button>`; })}</div></div></div>
    <div class="side"><div class="card"><b>1. Pick a place on the map.</b><br />${chosen ? 'You picked ' + chosen.name + '.' : 'Nothing picked yet.'}
      <div style="margin-top:12px"><b>2. Which clue proves it?</b></div>
      <div class="proofs">${trip.proofs.map((p) => html`<button key=${p.id} aria-pressed=${proof === p.id} onClick=${() => setProof(p.id)}>${p.short}</button>`)}
        <button key="hunch" aria-pressed=${proof === 'hunch'} onClick=${() => setProof('hunch')}>No clue, just a hunch</button></div>
      ${clue && !clue.help && html`<button class="alt" style="margin-top:10px" onClick=${() => act('expedition/help', { fact: clue.id })}>Look it up in the field notes</button>`}
      ${clue && clue.help && html`<div class="fieldnotes"><b>Field notes:</b> ${clue.help}</div>`}</div>
      <button class="go" disabled=${!chosen || !proof} onClick=${fly}>${chosen && proof ? `Fly to ${chosen.name} (${time})` : 'Pick a place and a clue'}</button>
      <button class="alt" onClick=${() => show('city')}>Keep looking here</button></div></div>`;
};

const Miss = ({ trip, show }) => html`<div class="card middle"><h1>Nobody in ${trip.miss.place} has seen the thief</h1><p>${trip.miss.why}</p>
  <p>You flew back to ${trip.place.city}. That trip used ${hours(trip.miss.hours)}.${trip.miss.hunch ? '' : ' This clue will come up again soon, in a new expedition.'}</p>
  <button class="go" onClick=${() => show('city')}>Look at my notebook</button></div>`;

const Suspects = ({ trip, act, show }) => html`<div style="max-width:1240px;margin:0 auto">
  <div class="between"><h1>Who took the ${trip.treasure}?</h1><button class="alt" onClick=${() => show('city')}>Back to ${trip.place.city}</button></div>
  <p>${trip.evidence.length ? 'What you know: ' + trip.evidence.join('; ') + '.' : 'You have no clues about the thief yet.'}${trip.end ? '' : ' You can name the thief once you catch up with them.'}</p>
  ${trip.message && html`<div class="say" role="status">${trip.message}</div>`}
  <div class="grid">${trip.suspects.map((s) => { const out = trip.crossed.includes(s.id); return html`<div key=${s.id} class=${'card who' + (out ? ' out' : '')}><img class="px" src=${animalPic(s.id)} alt="" /><div><b class="name">${s.name}</b><br />${s.kind}<br />Covered in: ${s.cover}<br />Eats: ${s.food}<br />Home: ${s.home}<br />Known for: ${s.known}
    <div class="row"><button class="alt" onClick=${() => act('expedition/cross', { animal: s.id })}>${out ? 'Put back' : 'Rule out'}</button>${trip.end && html`<button class="go" onClick=${() => act('expedition/accuse', { animal: s.id })}>It was you!</button>`}</div></div></div>`; })}</div></div>`;

const back = (f) => f.days === null ? 'You know this one for good.' : f.days < 1 ? 'It can come back any day.' : f.days === 1 ? 'It comes back tomorrow.' : 'It comes back in ' + (f.days < 14 ? many(f.days, 'day') : f.days < 60 ? many(Math.round(f.days / 7), 'week') : many(Math.round(f.days / 30), 'month')) + '.';
const SAID = { right: 'You used this on your own. ', helped: 'You looked it up, which is what explorers do. ', wrong: 'This one was tricky. ' };

const Won = ({ game, trip, act, go, show }) => {
  const w = trip.won;
  const kind = game.animals.find((a) => a.id === w.animal);
  const pal = w.grew && game.creatures.find((c) => c.id === w.grew.id);
  const next = async () => { if (await act('expedition/start')) { show('city'); scrollTo(0, 0); } };
  return html`<div class="split" style="max-width:1180px"><div class="card" style="flex:1 1 320px;text-align:center"><img class="px found" src=${animalPic(w.animal)} alt="" style="width:200px;margin:0 auto" />
    <h1 style="margin:8px 0">${w.is_new ? 'You found a new animal!' : 'You found the thief!'}</h1><p>It was ${w.name}, the ${lower(kind.kind)}. The ${trip.treasure} is safe.${w.is_new ? ' Now they need a home in your zoo.' : ' They promise to behave this time.'}</p>
    <p style="font-size:20px;font-weight:700;margin:0">+${w.coins} coins</p><p style="margin:0">${w.find || 30} for finding them, ${w.bonus} for daylight left</p></div>
    <div style="flex:2 1 480px;min-width:0"><h2>What you used on this trail</h2>
      ${w.facts.length ? w.facts.map((f) => html`<div class="card" style="margin-top:10px"><b>${f.fact}</b><div class="small">${SAID[f.result]}${back(f)}</div></div>`) : html`<div class="card" style="margin-top:10px">You followed hunches the whole way. Try pinning a clue next time!</div>`}
      ${pal && html`<div class=${'card helper' + (w.grew.evolved ? ' grown' : '')} style="margin-top:10px"><img class="px" src=${pic(pal)} alt="" /><div><b>${w.grew.evolved ? `${pal.name} evolved! It is now ${pal.stage > 3 ? 'Legendary' : 'stage ' + pal.stage}, and ${pal.stage > 3 ? 'can help you 4 times on every expedition' : 'learned ' + moveName(game, pal, pal.stage - 1)}.` : `${pal.name} gained ${w.grew.xp} XP.`}</b><br />${w.grew.base || 10} for the expedition${w.grew.knew ? `, ${w.grew.knew * 5} for ${many(w.grew.knew, 'clue')} you knew on your own` : ''}.<${Growth} c=${pal} /></div></div>`}
      ${!game.creatures.length && html`<div class="card" style="margin-top:10px">Hatch a creature and take it along. It gains experience on every expedition, and evolves.</div>`}
      <p style="margin-top:12px">${w.is_new && html`<b>New creature parts:</b> ${kind.short.toLowerCase()} head, body and tail. `}${w.powers.length > 0 && html`<b>New power:</b> ${w.powers.map((p) => POWER[p].name + ', from ' + POWER[p].from).join('; ')}. `}Your zoo can open for ${w.days} more days.</p>
      <div class="row"><button class="go" onClick=${next}>Next expedition</button><button class="alt" onClick=${() => go('zoo')}>Go to the zoo</button><button class="alt" onClick=${() => go('lab')}>Go to the creature lab</button></div></div></div>`;
};

export const Trip = (all) => {
  const { game, act } = all;
  const trip = game.expedition;
  const [screen, setScreen] = useState('city');
  const show = (s) => { setScreen(s); scrollTo(0, 0); };
  useEffect(() => { if (!trip && game.ready.ready) act('expedition/start'); }, [!trip]);
  if (!trip) return html`<div class="card middle"><h1>${game.ready.ready ? 'A new mystery is coming in…' : 'The next mystery needs a grown-up'}</h1><p>${game.ready.ready ? '' : 'Some facts need checking first. Your creatures and your zoo are still open.'}</p></div>`;
  const props = { ...all, trip, show };
  if (trip.won) return html`<${Won} ...${props} />`;
  if (!trip.started) return html`<${Brief} ...${props} />`;
  if (screen === 'miss' && trip.miss) return html`<${Miss} ...${props} />`;
  if (screen === 'map' && !trip.end) return html`<${Map} key=${trip.stop} ...${props} />`;
  if (screen === 'name') return html`<${Suspects} ...${props} />`;
  return html`<${City} ...${props} />`;
};
