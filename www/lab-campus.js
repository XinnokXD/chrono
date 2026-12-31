/* Vector scene. Rendered with the local clock and active theme. */
(function (root) {
  const seq = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
  const fir = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M-1 1v-42h2V1" fill="#516276"/>
    <path d="M0-55Q18-2 0-5Q-18-2 0-55" fill="${c}"/>
    <path d="M0-55Q19-1 0-5Z" fill="#102f62" opacity=".19"/></g>`;
  const crowns = ['#4377b8', '#487fbc', '#2e649e', '#307397', '#286480', '#224970'];
  function treeline(y, k, scale) {
    return seq(28, (i) => {
      const x = i * 16 - 7,
        r = (6 + ((i * 37) % 13)) * scale;
      const cy = y - 0.0014 * (x - 186) ** 2 + Math.sin(i * 5) * 5;
      return `<path fill="${crowns[k + (i % 2)]}" d="M${x - r} ${cy}a${r} ${r} 0 0 1 ${2 * r} 0v80h-${2 * r}Z"/>`;
    });
  }
  function academy(x, y, n, s) {
    return `<g transform="translate(${x} ${y}) scale(${s})">
    <rect x="0" y="0" width="${n * 16 + 5}" height="82" fill="#fff3d4"/>
    <path d="M-5 1 7 -15h${n * 16 - 6}l9 16" fill="#405690"/>
    <path d="M7-14h${n * 16 - 6}" stroke="#8192cc" stroke-width="2"/>
    <path d="M-2 1h${16 * n + 10}v4H-2" fill="#d79d7e"/>
    ${seq(
      n,
      (
        i,
      ) => `<path transform="translate(${i * 16 + 6} 0)" fill="var(--window)" d="M0 23V12a4 4 0 0 1 8 0v11zM0 52V36a4 4 0 0 1 8 0v16z"/>
    <path d="M${i * 16 + 10} 9v14m0 10v19" stroke="#fff3cd" stroke-width=".8"/>`,
    )}
    <path d="M-2 26h${n * 16 + 10}" stroke="#dfb597" stroke-width="3"/></g>`;
  }
  const litTown = () => `<g class="city-view">
<path d="M110 130h310v80H110" fill="#183460"/>
${seq(15, (i) => {
  const x = 152 + i * 19,
    h = 24 + ((i * 57) % 73);
  return `<g transform="translate(${x} ${146 - h})">
<rect width="18" height="${h}" fill="${['#334f8c', '#284771', '#533e78', '#182e61'][i % 4]}"/>
<path d="M1 0h16M15 1v${h}" fill="none" stroke="var(--city-glow)" opacity=".65"/>
${seq(Math.floor(h / 9), (k) => `<path d="M3 ${5 + k * 9}h3m3 0h3" stroke="${(k + i) % 3 ? '#ffcd8c' : '#899ffd'}" stroke-width="3" opacity="${(i + k * 7) % 4 ? 0.95 : 0.32}"/>`)}</g>`;
})}
<g fill="#162654" stroke="#90d6ff" stroke-width="1.3">
<path d="M300 148l5-108h4l4 108z"/><path d="M298 81h17l-2-21h-13zM307 40V19"/>
<path d="M290 79h33l-5 6h-23ZM294 58h25l-4 7h-17z" fill="var(--city-glow)"/>
</g>
<circle cx="307" cy="18" r="2" fill="#ff858d"/>
<path d="M142 145H420V210H142" fill="#0d214d"/>
${seq(50, (i) => `<path class="reflection" d="M${211 + ((i * 71) % 213)} ${149 + ((i * 19) % 61)}h${3 + ((i * 7) % 23)}" stroke="${['#5f96e8', '#ffc79c', '#9a8afa', '#56e7f0'][i % 4]}" stroke-width="${1 + (i % 2)}" stroke-linecap="round" opacity="${0.24 + (i % 5) * 0.12}"/>`)}
<path d="M160 162q139 1 191-55 28 32 79 35M160 166q139 1 191-55 28 32 79 35" stroke="#ffcfac" stroke-width="1.4" fill="none"/>
<path d="M348 178v-75h6v75M192 162h231v6H192" fill="#192747"/>
<path d="M192 162h231M348 162v-58h6v58" stroke="var(--city-glow)" fill="none" stroke-width="2"/>
${seq(25, (i) => `<circle cx="${196 + i * 10}" cy="159" r="1.1" fill="#fff5bc"/>`)}
</g>`;
  const books = (x, y, n) =>
    `<g transform="translate(${x} ${y})">${seq(n, (i) => {
      const h = 14 + ((i * 13 + y) % 12);
      return `<g transform="translate(${i * 6} ${-h})"><rect width="5.5" height="${h}" rx="1" fill="${['#ee956f', '#6893c7', '#e8b865', '#538f91', '#bb6486', '#8876be'][(i + y) % 6]}"/><path d="M1 4h3m-3 ${h - 7}h3" stroke="#ffe2ac" opacity=".86"/></g>`;
    })}</g>`;
  // A single page reflected about the binding keeps all five rules equidistant from the spine.
  const page = (side, paper) => `<g class="book-page" transform="scale(${side} 1)">
    <path fill="#593957" d="M0 2Q22-8 49-5L65 34Q30 30 0 38Z"/>
    <path fill="#dca776" d="M0 0Q21-10 47-7L63 30Q28 26 0 34Z"/>
    <path fill="${paper}" d="M0 0Q21-10 47-7L62 28Q28 24 0 32Z"/>
    <g class="book-rules" stroke="#ad7953" stroke-width="1.45" fill="none" stroke-linecap="round" opacity=".6">
      ${seq(5, (i) => `<path d="M8 ${4 + i * 5.4}q${16 + i} -6 ${34 + i * 2.2} -5"/>`)}
    </g>
  </g>`;
  const study = (kind) => `<g class="room-view">
${
  kind === 'library'
    ? `<path fill="#483149" fill-rule="evenodd" d="M-20 -50H424V215H-20z M280 159V72a48 48 0 0 1 96 0v87z"/>
<path fill="none" stroke="#ce8765" stroke-width="5" d="M278 157V72a50 50 0 0 1 100 0v85"/>
<path stroke="#703e4c" stroke-width="4" d="M328 22v139M280 74h96m-96 38h96"/>
${seq(5, (i) => `<g transform="translate(0 ${i * 32})">${books(198, 30, 12)}${books(386, 30, 6)}<path d="M190 31h81m112 0h41" stroke="#ad6851" stroke-width="4"/></g>`)}
<path d="M328 -6v38" stroke="#4b3343" stroke-width="2"/><circle cx="328" cy="45" r="36" fill="#ffd976" opacity=".16"/>
<circle cx="328" cy="48" r="9" fill="#fff0ab"/><path d="M306 47l15-16h14l15 16" fill="#c97143"/><path d="M306 47h44" stroke="#ffdda1" stroke-width="3"/>`
    : `<path fill="none" stroke="#694557" stroke-width="6" d="M253 0v135h169M248 67h175M359 0v137"/>
<path fill="#ffd68b" opacity=".26" d="M304 88l-52 106h151L337 82"/>
<path d="M391 158l12-57-51-52-28 17" stroke="#34405b" stroke-width="7" stroke-linejoin="round" fill="none"/>
<circle cx="402" cy="101" r="6" fill="#ef9670"/><circle cx="352" cy="49" r="6" fill="#ef9670"/>
<g transform="translate(322 68) rotate(-23)"><circle cy="18" r="13" fill="#ffefa6"/><path d="M-27 18Q-19-8-9-6h18Q19-8 27 18" fill="#f38452"/><path d="M-26 17h52" stroke="#ffda87" stroke-width="4"/></g>`
}
<path d="M100 146h320v64H100" fill="#a86552"/><path d="M100 149h320v43H100" fill="#d2926c"/>
<path d="M130 167h291m-245 23h245" stroke="#965551" opacity=".5"/>
<g class="open-book" transform="translate(322 160)">
  ${page(-1, '#fff4d6')}${page(1, '#ffe5b0')}
  <path d="M0 0v32" stroke="#d69d67" stroke-width="1" opacity=".65"/>
</g>
<path d="M379 128h29l-4 30h-21Z" fill="#477ca0"/><ellipse cx="393" cy="128" rx="15" ry="4" fill="#ffdeb4"/>
<ellipse cx="393" cy="129" rx="12" ry="2.6" fill="#633737"/><path d="M407 133q19-2 12 10-4 5-14 3" fill="none" stroke="#90bac7" stroke-width="4"/>
<path class="steam" d="M391 120q7-6 0-13t1-13m7 23q6-6 0-11" fill="none" stroke="#fff6df" stroke-width="2" stroke-linecap="round"/>
<path d="M250 148q-32-23-22-34 15 1 23 25-10-45 5-46 14 10 1 41 10-20 26-17-4 17-29 31" fill="#248277"/>
<path d="M234 139h35l-5 23h-24z" fill="#ed8669"/><path d="M231 139h40" stroke="#ffc591" stroke-width="5"/>
</g>`;
  const rainfall = () =>
    `<g class="showers" stroke-linecap="round" stroke="#f0ffff" stroke-width="1.35">${seq(3, (j) => `<g style="animation-delay:-${j * 0.44}s">${seq(26, (i) => `<path d="M${184 + ((i * 157 + j * 57) % 284)} ${-72 + ((i * 37 + j * 93) % 294)}l-3 10" opacity="${0.23 + (i % 4) * 0.14}"/>`)}</g>`)}</g>`;

  const hills = `<path d="M101 158L224 91 276 124 365 81 420 104V210H100Z" fill="#768ec0" opacity=".72"/>
    <path d="M117 159Q223 129 287 135T421 113V210H120" fill="#3a6385"/>`;
  function cherry(x, y, s) {
    return `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M-7 2Q8-63-17-109L0-88L24-126L7-81L6-47L26-67L8-34L6 2Z" fill="#674158"/>
    <path d="M0-60l-32-28m36 9 34-29" stroke="#7e4d5d" stroke-width="4"/>
    ${seq(32, (i) => `<circle cx="${Math.cos(i * 9) * ((i % 5) * 7 + 13)}" cy="${-104 + Math.sin(i * 4) * 24}" r="${12 + (i % 11)}" fill="${['#db7298', '#f18fb0', '#ffacc2', '#ffc5d3', '#ffdee2'][i % 5]}"/>`)}
    ${seq(29, (i) => `<ellipse cx="${Math.sin(i * 7) * 44}" cy="${-105 + Math.cos(i * 9) * 30}" rx="3" ry="2" fill="#fff1e9" opacity=".8"/>`)}</g>`;
  }

  const cafeInterior = () => `<g class="cafe-view">
      <g fill="#573843"><path d="M238 0h9v140h-9zM343 0h7v146h-7zM190 122h230v24H190z"/></g>
      ${seq(10, (i) => `<path transform="translate(${187 + i * 24} 0)" fill="${i % 2 ? '#b34f43' : '#ffe0aa'}" d="M0 0H24V32a12 12 0 1 1-24 0Z"/>`)}
      <path d="M295 0v75m95-75v62" stroke="#493348" stroke-width="2"/>
      ${[295, 390].map((x, i) => `<g transform="translate(${x} ${72 - i * 14})"><circle cy="9" r="29" fill="#ffd389" opacity=".23"/><circle cy="11" r="8" fill="#fff1ad"/><path d="M-21 10Q-16-4 0-5Q16-4 21 10Z" fill="#395359"/><path d="M-20 10h40" stroke="#eaa954" stroke-width="3"/></g>`).join('')}
      <path fill="#925037" d="M148 138h273v72H148"/><path fill="#c97f52" d="M142 139h279v58H142"/>
      <path d="M199 155h222m-192 23h192" stroke="#a65c43" stroke-width="2"/>
      <ellipse cx="348" cy="173" rx="53" ry="10" fill="#704040" opacity=".55"/>
      <ellipse cx="348" cy="169" rx="45" ry="9" fill="#fff1d7"/>
      <path d="M376 135q28-2 13 17-5 5-17 5" stroke="#db956a" stroke-width="7" fill="none"/>
      <path d="M314 130Q314 172 348 169Q381 172 381 130" fill="#ffe2b0"/>
      <ellipse cx="347" cy="130" rx="34" ry="10" fill="#fff2d6"/><ellipse cx="347" cy="130" rx="30" ry="7" fill="#975235"/>
      <path d="M347 135q-28-11 0-6 26-5 0 6" fill="#ffdda0"/>
      <path class="steam" d="M340 116q8-7 0-14t0-14M354 114q8-6 0-13" fill="none" stroke="#fff2d6" stroke-width="2" stroke-linecap="round"/>
      <g transform="translate(293 182) rotate(-13)"><path d="M-28 5Q-27-20 1-17Q26-19 29 5L14 1Q0-6-15 2Z" fill="#e4913e" stroke="#914b27" stroke-width="2"/><path d="M-12-14l4 11M0-16v12M12-14L8-3" stroke="#ffcc77" stroke-width="4"/></g>
    </g>`;

  const rainroomWindowFrame = () => `<g class="rain-view">
      <path d="M227 0h8v155h-8zM317 0h7v155h-7zM405 0h8v155h-8zM178 62h242v5H178Z" fill="#3c415f"/>
      <path d="M256 0h18l-53 148h-18M365 0h11l-53 148h-11" fill="#fff" opacity=".13"/>
      <g class="rain-glass-dots">${seq(20, (i) => `<circle cx="${239 + ((i * 53) % 166)}" cy="${10 + ((i * 61) % 129)}" r="${0.9 + (i % 3) * 0.7}" fill="#c3e4fa" opacity=".64"/>`)}</g>
    </g>`;

  const landscapes = {
    blossom: () => `<g class="spring-view">${hills}
      ${academy(254, 124, 10, 0.84)}
      <path d="M221 169h200v42H190Z" fill="#5b9d88"/>
      <path d="M293 211l47-43h9l44 43" fill="#f7c9af"/>
      ${cherry(304, 166, 0.54)}${cherry(367, 173, 0.61)}
      ${cherry(263, 196, 1.04)}${cherry(406, 197, 1.14)}
      <path d="M193 188q58 1 123 23H170m251-32-58 32h60" fill="#417366"/>
      ${seq(24, (i) => `<ellipse cx="${254 + i * 7}" cy="${180 + ((i * 17) % 31)}" rx="3" ry="1.2" fill="#ffd1d6"/>`)}
    </g>`,
    observatory: () => `<g class="observatory-view">
      <g stroke="#fff9d7" opacity=".78"><path d="M244 66l22-31 27 13 19-19" stroke-width=".75" fill="none"/>
      <path d="M262 35h8m-4-4v8M309 29h6m-3-3v6M290 48h6m-3-3v6"/></g>
      ${hills}<path fill="#32476b" d="M171 176L284 128 421 157v53H170"/>
      <g transform="translate(334 128)">
      <path d="M-50 0a50 50 0 0 1 100 0" fill="#9cb5dc"/>
      <path d="M-28 0q0-43 28-50 49 6 50 50" fill="#5a74a9"/>
      <path d="M-7-50Q27-40 27 0H5Q7-34-15-48" fill="#1e305f"/>
      <g transform="translate(12 -22) rotate(-42)"><rect x="-13" y="-9" width="71" height="18" rx="3" fill="#283966"/><path d="M-8-8h60v7H-8" fill="#8ca7cf"/><rect x="48" y="-12" width="9" height="24" rx="2" fill="#f0b372"/><ellipse cx="57" rx="3" ry="10" fill="#78dbff"/></g>
      <path d="M-48 0h96v45h-96" fill="#ead3bb"/><path d="M-7 0h55v45H-7" fill="#b67b78"/>
      <rect x="-54" y="-3" width="108" height="8" rx="2" fill="#25355c"/>
      ${seq(6, (i) => `<rect x="${-42 + i * 15}" y="14" width="8" height="14" rx="3" fill="${i % 3 ? '#ffd58c' : '#39518b'}"/>`)}
      <path d="M-53 39H52" stroke="#323864" stroke-width="8"/></g>
      <path d="M130 211q198-83 295-24v26" fill="#20355b"/>
      ${fir(270, 188, 1.3, '#152b49')}${fir(397, 199, 1.6, '#183355')}${fir(379, 202, 0.85, '#235077')}
    </g>`,
    coast: () => `<g class="coast-view">
      <path d="M130 103H421V210H130Z" fill="#389daf"/>
      <path d="M154 110Q250 96 313 114T420 108V210H154" fill="#267eaa"/>
      ${seq(29, (i) => `<path class="reflection" d="M${211 + ((i * 43) % 206)} ${108 + ((i * 13) % 89)}h${6 + (i % 19)}" stroke="${i % 4 ? '#8cdedb' : '#fce6b7'}" stroke-width="1.6" opacity=".74"/>`)}
      <path d="M224 119h88l37 16-16 14-109 11" fill="#44677d"/>
      ${academy(241, 107, 5, 0.68)}
      <path d="M288 132l5-70h21l6 70" fill="#fff1cd"/><path d="M292 77h23l1 13h-25m-1 16h27l1 13h-29" fill="#df674b"/>
      <path d="M292 63V47h22v16" fill="#ffd88f" stroke="#244169" stroke-width="3"/>
      <path d="M285 47l18-14 18 14zM285 62h36v6h-36" fill="#243e61"/>
      <path d="M303 36v-9" stroke="#344965" stroke-width="2"/>
      <g class="sailboat"><path d="M374 137v-32l-18 31Z" fill="#fff6d3"/><path d="M377 118l11 18h-11" fill="#f9b569"/><path d="M351 139h40l-6 6h-26" fill="#263858"/></g>
      <path d="M150 202Q271 157 350 184T421 170V210H150" fill="#ffe1a4"/>
      <path d="M225 177q84-22 137-1t69-17" stroke="#c7f5ef" stroke-width="4" fill="none"/>
      <path d="M197 213q53-52 124-2M348 213q49-44 76-43v44" fill="#36776c"/>
      ${seq(9, (i) => `<circle cx="${361 + i * 8}" cy="${212 - i * 3}" r="${6 + (i % 7)}" fill="${i % 2 ? '#245663' : '#3b9280'}"/>`)}
    </g>`,
    cafe: () => `<g class="cafe-view">${hills}</g>${cafeInterior()}`,
    rainroom: () => `<g class="rain-view">${hills}
      ${seq(11, (i) => `<rect x="${204 + i * 21}" y="${121 - ((i * 7) % 33)}" width="20" height="55" fill="${i % 2 ? '#637394' : '#435b7a'}"/><path d="M${211 + i * 21} ${130 - ((i * 7) % 33)}v4m6-4v4" stroke="#ffcf88" stroke-width="3"/>`)}
    </g>${rainroomWindowFrame()}`,
  };
  const readingNook = () => `<g class="reading-nook">
    <path d="M160 146H420V210H160" fill="#ae755e"/><path d="M210 151h210v43H210" fill="#d8966e"/>
    <path d="M275 0v67" stroke="#4b3854" stroke-width="2"/>
    <circle cx="275" cy="78" r="43" fill="#ffcc80" opacity=".2"/>
    <circle cx="275" cy="83" r="9" fill="#ffebad"/><path d="M251 82l12-17h24l12 17" fill="#dc674a"/>
    <g transform="translate(354 136)"><ellipse cx="11" cy="7" rx="38" ry="19" fill="#ce7344"/>
      <path d="M-31-4l2-23 14 11q6-2 12 0l14-11L13-3Q12 16-9 16T-31-4" fill="#ffb971"/>
      <path d="M-24-2q4 5 8 0m9 0q4 5 8 0" fill="none" stroke="#663c40" stroke-width="2"/>
      <path d="M-15 4h7l-3 3" fill="#8e4d47"/>
      <path d="M44 5q6 23-38 15" fill="none" stroke="#f29a54" stroke-width="10" stroke-linecap="round"/></g>
    <g class="open-book" transform="translate(312 166) scale(.91)">${page(-1, '#fff4d6')}${page(1, '#ffe5b0')}</g>
  </g>`;

  const bgLandscape = (kind) => {
    if (kind === 'cafe') return `<g class="cafe-view">${hills}</g>`;
    if (kind === 'rainroom') {
      return `<g class="rain-view">${hills}
      ${seq(11, (i) => `<rect x="${204 + i * 21}" y="${121 - ((i * 7) % 33)}" width="20" height="55" fill="${i % 2 ? '#637394' : '#435b7a'}"/><path d="M${211 + i * 21} ${130 - ((i * 7) % 33)}v4m6-4v4" stroke="#ffcf88" stroke-width="3"/>`)}
    </g>`;
    }
    if (Object.hasOwn(landscapes, kind)) return landscapes[kind]();
    if (kind === 'city') return litTown();
    return `<g class="grounds">
      <path fill="#87b5e2" d="M-4 177 93 122 161 149 244 107 288 128 345 101 404 121 421 114V211H0Z"/>
      <path fill="#659dd5" d="M0 190Q120 88 217 147Q264 122 302 133Q392 86 428 121v99H0"/>
      ${seq(21, (i) => `<rect x="${128 + i * 15}" y="${152 - ((i * 23) % 36)}" width="${10 + ((i * 5) % 16)}" height="65" fill="${i % 2 ? '#6895c9' : '#a0c0df'}"/>`)}
      ${treeline(177, 0, 1.15)}
      ${fir(385, 164, 1.27, '#277d89')}${fir(403, 163, 1.7, '#25617c')}${fir(259, 171, 1.08, '#228a8a')}
      ${academy(188, 177, 9, 0.7)}
      ${academy(332, 146, 6, 1.07)}
      ${academy(238, 158, 6, 1.04)}
      <path class="long-shadow" d="M331 183L135 200l69 10 130-17z" fill="#142551" opacity=".37"/>
      <g class="tower" transform="translate(323 0)">
        <path d="M0 14v31" stroke="#294079" stroke-width="2"/>
        <path d="M1 15c10-6 16 5 25 0l-4 6 4 5c-10 5-16-5-25 0" fill="#ff7956"/>
        <circle cy="13" r="2" fill="#ffbf5f"/>
        <path d="M-20 65 0 30 20 65" fill="url(#roof)"/>
        <path d="m-12 59 12-28 9 28" fill="none" stroke="#9eb9ff" opacity=".55"/>
        <path fill="url(#stone)" d="M-17 62h34v33h-34z"/>
        <path fill="#395884" d="M-12 84V73a3 3 0 0 1 6 0v11zm10 0V73a3 3 0 0 1 6 0v11zm10 0V73a3 3 0 0 1 6 0v11z"/>
        <path d="M-20 64h40m-39 23h38" stroke="#29457d" stroke-width="3"/>
        <path d="M-24 96l6-8h36l6 8" fill="url(#roof)"/>
        <path fill="url(#stone)" d="M-21 95h42v102h-42z"/>
        <path d="M-25 96h50m-48 36h46" stroke="#995d4d" stroke-width="3"/>
        <path d="M-18 99v30m27-30v30m9-30v30M-18 135v56m27-56v56" stroke="#fff7db" stroke-width="2" opacity=".8"/>
        <path fill="#744d4a" d="M-23 134h46v3h-46z"/>
        <g transform="translate(-4 114)">
          <circle r="14.2" fill="#264073"/><circle r="12.4" fill="#fff8d4"/>
          ${seq(12, (i) => `<path transform="rotate(${i * 30})" stroke="#815337" stroke-width="1" d="M0-11v${i % 3 ? 1 : 2}"/>`)}
          <g fill="none" stroke="#1b3466" stroke-linecap="round">
            <path class="hour-hand" d="M0 1v-7" stroke-width="2"/><path class="minute-hand" d="M0 1v-10" stroke-width="1.2"/>
          </g><circle r="1.3" fill="#e15f46"/>
        </g>
        ${seq(3, (i) => `<path d="M${-15 + i * 9} 175V146a2.8 3.2 0 0 1 5.6 0v29z" fill="var(--window)"/>`)}
        <path d="M13 169V146a2 3 0 0 1 4 0v23z" fill="#584a67"/>
        <path d="M-24 169h48v24h-48z" fill="url(#stone)"/>
        <path d="M-29 171 -5 155 26 171" fill="#334f85"/><path d="M-22 170 -5 159 11 170" fill="#ffe6bc"/>
        <path d="M-14 195v-12a8 8 0 0 1 16 0v12" fill="#324573"/>
      </g>
      ${fir(288, 201, 1.47, '#177c83')}${fir(279, 203, 1.03, '#319889')}${fir(367, 206, 1.4, '#24727f')}
      ${treeline(215, 2, 1.15)}
      <path d="M0 192Q153 157 328 210l-15 8H0" fill="#73b8b5"/>
      <path d="M180 215Q354 187 420 193v26H180" fill="#317b8b"/>
      ${seq(14, (i) => `<circle cx="${343 + i * 7}" cy="${211 - i * 3 + Math.cos(i * 2) * 6}" r="${9 + ((i * 3) % 8)}" fill="${['#275381', '#276987', '#357f90'][i % 3]}"/>`)}
    </g>`;
  };

  const fgInterior = (kind) => {
    if (kind === 'rainroom') return `${rainroomWindowFrame()}${readingNook()}`;
    if (kind === 'cafe') return cafeInterior();
    if (kind === 'library' || kind === 'desk') return study(kind);
    return '';
  };

  const veilDef = `<linearGradient id="veil">
        <stop stop-color="var(--veil)" offset="0"/><stop stop-color="var(--veil)" offset=".28" stop-opacity=".96"/>
        <stop stop-color="var(--veil)" offset=".54" stop-opacity=".94"/><stop stop-color="var(--veil)" offset=".74" stop-opacity="0"/>
      </linearGradient>`;

  const baseSceneDefs = `<defs>
      <linearGradient id="sky" x2="0" y2="1">
        <stop stop-color="var(--sky1)"/><stop offset=".68" stop-color="var(--sky2)"/><stop offset="1" stop-color="var(--sky3)"/>
      </linearGradient>
      ${veilDef}
      <linearGradient id="roof"><stop stop-color="#457bbe"/><stop offset=".51" stop-color="#324f91"/><stop offset=".52" stop-color="#263f80"/><stop offset="1" stop-color="#152d63"/></linearGradient>
      <linearGradient id="stone"><stop stop-color="#fff6d7"/><stop offset=".61" stop-color="#f6d7aa"/><stop offset=".62" stop-color="#d89979"/><stop offset="1" stop-color="#cb886b"/></linearGradient>
      <path id="sky-cloud" d="M0 0h124q-4-7-19-7c-6-14-16-16-27-13-12-30-55-19-53 7Q7-12 0 0"/>
    </defs>`;

  const skyAndBack = (kind) => `<path fill="var(--sky1)" d="M0 -600h420V1H0Z"/>
    <path fill="url(#sky)" d="M0 0h420v210H0z"/>
    <g class="sun"><circle cx="379" cy="61" r="37" fill="#fff4aa" opacity=".19"/><circle cx="379" cy="61" r="26" fill="#fff4b3"/></g>
    <g class="moon" fill="#fff4c2"><path d="M385 32a22 22 0 1 0 22 28 24 24 0 0 1-22-28"/>
    ${seq(27, (i) => `<circle cx="${164 + ((i * 73) % 250)}" cy="${6 + ((i * 17) % 97)}" r="${i % 4 === 1 ? 1.3 : 0.7}"/>`)}</g>
    <g class="clouds" fill="var(--cloud)">
      <use href="#sky-cloud" transform="translate(349 100) scale(.9)"/>
      <use href="#sky-cloud" transform="translate(202 82) scale(.77)"/>
      <use href="#sky-cloud" transform="translate(240 34) scale(.32)" opacity=".76"/>
      <path d="M198 89h54m120 17h48M230 39h32" stroke="var(--cloud)" stroke-linecap="round" stroke-width="2"/>
    </g>
    <g class="birds" fill="none" stroke="var(--birds)" stroke-width="1.5" stroke-linecap="round">
      <path d="M266 58q5-1 8 3 1-5 8-6m-2-10q3-1 6 2 2-4 5-4m-46 15q3-2 5 1 1-3 5-4"/>
    </g>
    ${bgLandscape(kind)}
    <g class="blossoms">
    <path d="M412 210Q403 163 380 147M402 175L411 115M244 211Q253 186 247 158M249 188L268 174" stroke="#733452" stroke-width="5" fill="none" />
    ${seq(46, (i) => `<circle cx="${(i < 24 ? 404 : 246) + Math.cos(i * 7) * ((i % 5) * 5 + 7)}" cy="${(i < 24 ? 137 : 170) + Math.sin(i * 5) * ((i % 3) * 6 + 10)}" r="${6 + (i % 9)}" fill="${['#de7094', '#fa91b5', '#ffb6cb', '#ffd3df'][i % 4]}"/>`)}
    </g>
    <g class="petals">${seq(14, (i) => `<ellipse cx="${252 + ((i * 47) % 184)}" cy="0" rx="3.2" ry="1.8" fill="${i % 2 ? '#fa9cb4' : '#fff0fa'}" style="animation-delay:-${i * 1.37}s"/>`)}</g>`;

  // Single-SVG full scene (used by static Android widget PNG snapshots & fallback)
  root.campus = (
    kind = 'campus',
    rain = false,
  ) => `<svg data-scene="${kind}" viewBox="0 0 420 210" class="campus" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
    ${baseSceneDefs}
    ${skyAndBack(kind)}
    ${rain ? rainfall() : ''}
    ${fgInterior(kind)}
    <path fill="url(#veil)" d="M0 -600h420v810H0z"/>
  </svg>`;

  // 2-layer scene split (bg behind rain, fg in front of rain for pixel-perfect occlusion)
  root.campusLayers = (kind = 'campus') => ({
    bg: `<svg data-scene="${kind}" data-layer="bg" viewBox="0 0 420 210" class="campus is-bg" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
    ${baseSceneDefs}
    ${skyAndBack(kind)}
  </svg>`,
    fg: `<svg data-scene="${kind}" data-layer="fg" viewBox="0 0 420 210" class="campus is-fg" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
    <defs>${veilDef}</defs>
    ${fgInterior(kind)}
    <path fill="url(#veil)" d="M0 -600h420v810H0z"/>
  </svg>`,
  });
})(globalThis);
