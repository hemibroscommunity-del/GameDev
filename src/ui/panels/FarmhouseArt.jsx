// v2.3.7471. Shared miniature joinery on the workbench and the floor.
// The window and lantern light belong to the room, the six shadows to the pieces.
import React from 'react';

function Stool() {
  return <>
    <path d="M29 38l-7 26h7l6-26m16 0l7 26h-7l-6-26M37 35v20h6V35" fill="#ad532d"/>
    <path d="M31 51h18l2 4H29Z" fill="#cb7841"/>
    <path d="M16 31v8c1 12 47 12 48 0v-8" fill="#b65f2e"/>
    <ellipse cx="40" cy="31" rx="24" ry="9" fill="#f3b454"/>
    <path d="M22 31q6-6 21-5m-9 5h16" stroke="#ffdf88"/>
  </>;
}

function Table() {
  return <>
    <path d="M14 36l2 29h8l2-27h28l2 27h8l2-29Z" fill="#a9552b"/>
    <path d="M19 42l1 18m39-19v18" stroke="#eeaa54"/>
    <path d="M5 32v8l4 4h62l4-4v-8" fill="#bd6936"/>
    <path d="M4 35l11-17h50l11 17Z" fill="#f1b657"/>
    <path d="M15 24h49M11 30h57" stroke="#bb6f33" strokeWidth="1.5"/>
    <ellipse cx="41" cy="26" rx="13" ry="4" fill="#fff1bf"/>
    <path d="M30 23q10 8 22 0l-5 6H35Z" fill="#43778e"/>
    <circle cx="35" cy="22" r="4" fill="#df493b"/><circle cx="42" cy="19" r="4" fill="#e98736"/>
    <circle cx="47" cy="22" r="4" fill="#bbd364"/>
  </>;
}
function Fern() {
  return <>
    <path d="M21 39l4 23q16 6 30 0l4-23" fill="#cb6539"/>
    <path d="M30 43l2 17m8-16v17m10-18l-1 16" stroke="#f5ac52" strokeWidth="4"/>
    <rect x="17" y="34" width="46" height="10" rx="4" fill="#f6a956"/>
    <g stroke="#224433" strokeWidth="2">
      {[0,-57,57,-93,93,-25,25].map((r,i)=><path key={r} transform={'rotate('+r+' 40 35)'} d="M40 35C23 22 40 3 48 5c-2 9 4 18-8 30Z" fill={['#328555','#49a855','#7db341','#52a861','#519a3d','#aacf48','#8cbc42'][i]}/>)}
      <path d="M39 44Q21 42 19 28q14 0 20 16Zm1 0q17 1 23-19-16 0-23 19Z" fill="#b7d657"/>
    </g>
  </>;
}
function Bed() {
  return <>
    <path d="M16 32V10q24-14 48 0v24" fill="#a4502e"/>
    <path d="M16 14Q40 -1 64 14" stroke="#f0ac55" strokeWidth="4" fill="none"/>
    <path d="M16 19h48l7 34v9H9v-9Z" fill="#fbdfa3"/>
    <path d="M24 16q13-4 31 0l3 10H21Z" fill="#fff3cf"/>
    <path d="M15 27q24 3 50 0l7 27H8Z" fill="#2a8894"/>
    <path d="M14 31q26 4 52 0M10 48h60M40 31l8 9-8 9-8-9Z" stroke="#94d8bf" fill="none"/>
    <path d="M15 51h50v10H15Z" fill="#c37136"/>
    {[9,63].map(x=><rect key={x} x={x} y="45" width="8" height="21" rx="2" fill="#f4b75e"/>)}
  </>;
}
function Shelf() {
  return <>
    <rect x="13" y="8" width="54" height="57" rx="3" fill="#b46230"/>
    <path d="M11 9l4-5h50l4 5v4H11Z" fill="#f4b957"/>
    {[16,39].map((y,j)=><g key={y} transform={'translate(19 '+y+')'}>
      <rect width="42" height="19" fill="#4e2931"/>
      {['#bd4341','#ef9a40','#268077','#e4c469','#587ab4','#b84735'].map((fill,i)=>
        <g key={i} transform={'translate('+(i*7)+' '+((i+j)%3*2)+')'}>
          <rect y="1" width="6" height={18-(i+j)%3*2} fill={fill} strokeWidth="1"/>
          <path d="M1 5h4" stroke="#ffdb91" strokeWidth="1.4"/>
        </g>)}
      <path d="M-2 21h46" stroke="#eda04d"/>
    </g>)}
  </>;
}
function Clock() {
  return <>
    <path d="M24 64V30L20 20Q20 2 40 2t20 18l-4 10v34Z" fill="#974128"/>
    <path d="M27 35h26v25H27Z" fill="#4c2e38"/>
    <path d="M21 63h38v4H21Z" fill="#f0a93f"/>
    <g className="farm-tick">
      <path d="M40 35v17" stroke="#fde297"/>
      <circle cx="40" cy="52" r="6" fill="#ffd04b"/>
    </g>
    <circle cx="40" cy="20" r="15" fill="#f7be4f"/>
    <circle cx="40" cy="20" r="11" fill="#fff1bf"/>
    <path d="M35 16l5 5 7-8" fill="none"/>
  </>;
}
const drawings = { stool: Stool, table: Table, bed: Bed, fern: Fern, shelf: Shelf, clock: Clock };
export function Piece({ id }) {
  const Shape = Object.hasOwn(drawings, id) && drawings[id];
  return Shape ? <svg aria-hidden="true" viewBox="0 0 80 74" stroke="#45232a" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
    <ellipse cx="40" cy="64" rx="30" ry="6" fill="#301622" opacity=".42" stroke="none"/>
    <Shape/>
  </svg> : null;
}

export function Cottage() {
  return <svg viewBox="0 0 400 240" aria-hidden="true">
    <defs>
      <linearGradient id="hut-sky" x2="0" y2="1">
        <stop stopColor="#6079bd"/><stop stopColor="#fab284" offset=".65"/><stop stopColor="#fff097" offset="1"/>
      </linearGradient>
      <radialGradient id="hut-sun">
        <stop stopColor="#ffcd78" stopOpacity=".74"/><stop stopColor="#ffb761" stopOpacity="0" offset="1"/>
      </radialGradient>
      <radialGradient id="hut-corners" r=".71">
        <stop stopColor="#482335" stopOpacity="0" offset=".55"/><stop stopColor="#291723" stopOpacity=".72" offset="1"/>
      </radialGradient>
    </defs>
    <rect width="400" height="240" fill="#904929"/>
    {Array.from({length:6}, (_,i)=><g key={i} transform={'translate(0 '+ i*15 +')'}>
      <path d="M0 0H400M0 14H400" stroke="#653126" strokeWidth="2"/>
      <path d="M0 2H400M74 7h18m197 2h17" stroke="#c06936" strokeWidth="1.5"/>
    </g>)}
    <path d="M0 86H400v154H0Z" fill="#bf7242"/>
    <g stroke="#84432d" strokeWidth="1.7" opacity=".76">
      {Array.from({length:11},(_,i)=><path key={i} d={'M'+(i*40)+' 87l'+(i-5)*13+' 154'}/>)}
      <path d="M-4 147h33m42 49h51m24-79h48m56 42h46m49-35h36m-54 96h54"/>
    </g>
    <path d="M0 85H400" stroke="#49232a" strokeWidth="12"/>
    <path d="M0 82H400" stroke="#b67443" strokeWidth="3"/>
    {[12,126,262,376].map(x=><g key={x}>
      <rect x={x} y="0" width="13" height="89" fill="#603021" stroke="#492429" strokeWidth="2"/>
      <path d={'M'+(x+3)+' 0v84'} stroke="#ad5f2b" strokeWidth="3"/>
    </g>)}
    <path d="M87 231L108 116H292L313 231Z" fill="#953538" stroke="#682536" strokeWidth="3"/>
    <path d="M97 224l18-101h170l18 101ZM200 137l58 37-58 37-58-37Z" fill="none" stroke="#f1ad5c" strokeWidth="3"/>
    <path d="M200 146l33 28-33 28-33-28Z" fill="#bb593c" stroke="#ffcd77"/>
    <g fill="#f1ae5e">{[123,146,169,192,215,238,261,284].map(x=><path key={x} d={'M'+x+' 217l4-5 4 5-4 4Z'}/>)}</g>
    <ellipse cx="199" cy="93" rx="196" ry="132" fill="url(#hut-sun)"/>
    <rect x="152" y="10" width="96" height="60" rx="4" fill="url(#hut-sky)" stroke="#44222c" strokeWidth="8"/>
    <circle cx="216" cy="39" r="11" fill="#fff2bb"/>
    <path d="M153 43q23-18 48 3t46-4v24h-94Z" fill="#6a7790"/>
    <path d="M153 59l21-7 14 9 30-12 29 4v14h-94Z" fill="#355b64"/>
    {[161,175,232,240].map(x=><path key={x} d={'M'+x+' 40l-7 15h3l-5 9h18l-5-9h3Z'} fill="#203f4c"/>)}
    <path d="M200 9v61M152 37h96M147 70h106" stroke="#562a23" strokeWidth="6"/>
    <path d="M147 68h106M198 9v57" stroke="#e69142" strokeWidth="2"/>
    <path d="M0 2H400M18 46L58 3M380 45L340 3" stroke="#52272b" strokeWidth="14"/>
    {[69,331].map(x=><g key={x} transform={'translate('+x+' 36)'}>
      <circle r="59" fill="url(#hut-sun)"/>
      <path d="M0-34v27" stroke="#45232a" strokeWidth="3"/>
      <path d="M-10-7L0-15L10-7l-2 23H-8Z" fill="#ffd867" stroke="#713623" strokeWidth="3"/>
      <rect x="-4" y="-4" width="8" height="16" rx="4" fill="#fffcd3"/>
    </g>)}
    <rect width="400" height="240" fill="url(#hut-corners)"/>
  </svg>;
}
