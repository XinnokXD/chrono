(function (root) {
  // Base, paper, main text, secondary text, accent, solid button, sky, horizon and illustrated foreground.
  const presets = {
    amber: [
      'Amber Coffee',
      false,
      '#fff8ef',
      '#fffdf8',
      '#3b231c',
      '#755448',
      '#974107',
      '#a1440a',
      '#efae61',
      '#ffe3ac',
      '#ffebce',
    ],
    matcha: [
      'Matcha Latte',
      false,
      '#f5f8ed',
      '#fffff7',
      '#1e3823',
      '#50674f',
      '#356534',
      '#416c39',
      '#92caa3',
      '#fff0b8',
      '#e8f3d2',
    ],
    arctic: [
      'Arctic Ice',
      false,
      '#f0f8fc',
      '#fcfeff',
      '#142f46',
      '#435f70',
      '#155f80',
      '#18658d',
      '#83c8e6',
      '#daf7ff',
      '#d9effa',
    ],
    lavender: [
      'Lavender Mist',
      false,
      '#f8f5fe',
      '#fefcff',
      '#322949',
      '#635675',
      '#67439a',
      '#7750aa',
      '#b6a6ed',
      '#ffdbe9',
      '#eee3ff',
    ],
    light: [
      'Campus',
      false,
      '#f5f8fd',
      '#ffffff',
      '#17274a',
      '#526482',
      '#2c57c5',
      '#335be3',
      '#86caff',
      '#dcf5ff',
      '#e0f1ff',
    ],
    dark: [
      'Midnight Campus',
      true,
      '#101726',
      '#1c263b',
      '#f3f6ff',
      '#b5c2d9',
      '#a3c2ff',
      '#385dde',
      '#334d88',
      '#869fea',
      '#203667',
    ],
    cyan: [
      'Cyber Cyan',
      true,
      '#071116',
      '#0e202a',
      '#edfaff',
      '#aec9d5',
      '#4adcf0',
      '#007487',
      '#155a82',
      '#4ee7f1',
      '#103952',
    ],
    emerald: [
      'Matrix Emerald',
      true,
      '#071611',
      '#10271f',
      '#edfff5',
      '#afd1c3',
      '#52e8ac',
      '#04744e',
      '#177675',
      '#73edba',
      '#104938',
    ],
    violet: [
      'Synthwave Violet',
      true,
      '#110e1b',
      '#20192f',
      '#fcf5ff',
      '#c7b9d8',
      '#d19aff',
      '#8744d4',
      '#6a3cb0',
      '#ef9ad2',
      '#37205c',
    ],
    black: [
      'AMOLED',
      true,
      '#000000',
      '#0b0c10',
      '#ffffff',
      '#b7bdcb',
      '#77dcf9',
      '#12638c',
      '#163041',
      '#49788f',
      '#070e14',
    ],
    sakura: [
      'Sakura Bloom',
      false,
      '#fff6f9',
      '#ffffff',
      '#491d36',
      '#815970',
      '#aa3369',
      '#bc376d',
      '#f9b0c9',
      '#ffe6dd',
      '#ffecf2',
    ],
    sunset: [
      'Sunset Orange',
      false,
      '#fff7ef',
      '#fffcfa',
      '#492139',
      '#7f534d',
      '#a73e15',
      '#b6441a',
      '#ff9569',
      '#ffdf97',
      '#ffe9cd',
    ],
    ocean: [
      'Ocean Breeze',
      false,
      '#edf9fb',
      '#ffffff',
      '#0b384d',
      '#456776',
      '#026783',
      '#00728d',
      '#5ac6db',
      '#bff8ed',
      '#d8f6f5',
    ],
  };
  const keys = ['bg', 'paper', 'ink', 'muted', 'accent', 'button', 'sky1', 'sky2', 'veil'];
  const mix = (a, b, p) =>
    '#' +
    [1, 3, 5]
      .map((i) =>
        Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - p) + parseInt(b.slice(i, i + 2), 16) * p)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('');
  // Complementary surfaces. Each theme preserves its hue at either brightness.
  const complements = {
    amber: [
      '#1c110d',
      '#322019',
      '#fff3e5',
      '#d8b9a9',
      '#ffba78',
      '#a84712',
      '#a45739',
      '#ffb35a',
      '#49241c',
    ],
    matcha: [
      '#111c15',
      '#1c3023',
      '#eff8e3',
      '#b5cdb7',
      '#b7dd89',
      '#416838',
      '#396853',
      '#acc877',
      '#233f30',
    ],
    arctic: [
      '#091b28',
      '#132c40',
      '#ebf7ff',
      '#aecbdc',
      '#85d7fa',
      '#216590',
      '#366b9e',
      '#a2e3f6',
      '#183c55',
    ],
    lavender: [
      '#1b1729',
      '#2b243e',
      '#f6f0ff',
      '#c6bade',
      '#d8b9ff',
      '#7751a7',
      '#715b9f',
      '#dda1ea',
      '#39295a',
    ],
    light: [
      '#0c1c2f',
      '#142b45',
      '#f4faff',
      '#b0c8e1',
      '#87cfff',
      '#215fd0',
      '#18477d',
      '#56a2ed',
      '#163968',
    ],
    dark: ['#eef1f9', '#fafaff', '#1d294b', '#536181', '#4656a5', '#4257ac', '#9bace6', '#e2eaff', '#e1e6fa'],
    cyan: ['#edfbff', '#ffffff', '#062f43', '#456577', '#006580', '#00677e', '#58daf5', '#b7ffff', '#d3f7ff'],
    emerald: [
      '#ecfaf2',
      '#fcfffd',
      '#12382d',
      '#426658',
      '#06634a',
      '#00644a',
      '#61d9ac',
      '#ceffe7',
      '#d7f9e5',
    ],
    violet: [
      '#f6f2ff',
      '#fffaff',
      '#322050',
      '#66567f',
      '#7134b4',
      '#7441b6',
      '#b78af5',
      '#ffd4f4',
      '#f0e3ff',
    ],
    black: [
      '#f5f5f5',
      '#ffffff',
      '#121212',
      '#545454',
      '#252525',
      '#151515',
      '#acb5bc',
      '#fafafa',
      '#ebedef',
    ],
    sakura: [
      '#1e101d',
      '#321c2b',
      '#fff2f8',
      '#e0bacd',
      '#ffa2c7',
      '#a73269',
      '#813661',
      '#fe93aa',
      '#4c1c3a',
    ],
    sunset: [
      '#21120e',
      '#342019',
      '#fff6ee',
      '#e5bdab',
      '#ffb077',
      '#ad4314',
      '#93412f',
      '#f5a34a',
      '#512635',
    ],
    ocean: [
      '#041b29',
      '#0a2a3b',
      '#eaffff',
      '#aeced9',
      '#6fe1e8',
      '#006d86',
      '#065586',
      '#49c2cc',
      '#103954',
    ],
  };
  function palette(id, date, mode = 'original', systemDark = false, rain = false) {
    const [name, originalDark, ...base] = presets[id];
    const dark = mode === 'original' ? originalDark : mode === 'system' ? systemDark : mode === 'dark';
    const colors = dark === originalDark ? base : complements[id];
    const v = Object.fromEntries(keys.map((key, i) => [key, colors[i]]));
    const h = date.getHours() + date.getMinutes() / 60;
    const stage = h < 6 || h >= 19 ? 'night' : h < 10 ? 'dawn' : h < 16 ? 'day' : 'dusk';
    const night = stage === 'night';
    const shaded = dark || night;
    const tint = (p) => mix(v.paper, v.accent, p);
    Object.assign(v, {
      soft: tint(0.08),
      tint: tint(dark ? 0.19 : 0.105),
      tray: tint(0.09),
      border: mix(v.paper, v.muted, 0.22),
      track: tint(0.26),
      dim: mix(v.paper, v.muted, 0.86),
      skyink: shaded ? '#ffffff' : v.ink,
      skyaccent: shaded ? '#f0f5ff' : v.accent,
      flag: shaded ? '#8df7de' : v.button,
      'status-bg': shaded ? '#090d2966' : '#ffffffcf',
      night: night ? 1 : 0,
      window: night || stage === 'dusk' ? '#ffe59c' : '#386598',
      birds: shaded ? '#b6caf4' : '#47608c',
      cloud: shaded ? '#ffffff40' : '#fffdf1',
    });
    if (stage === 'dawn') {
      v.sky2 = mix(v.sky2, '#ffdfad', 0.29);
      v.sky1 = mix(v.sky1, '#a6dafa', 0.14);
    }
    if (stage === 'dusk') {
      v.sky1 = mix(v.sky1, '#fa795d', 0.46);
      v.sky2 = mix(v.sky2, '#ffe194', 0.6);
      v.veil = mix(v.veil, dark ? '#532844' : '#ffdfcc', 0.45);
    }
    if (night) {
      v.sky1 = mix(v.sky1, '#090d2a', 0.8);
      v.sky2 = mix(v.sky2, '#283267', 0.67);
      v.veil = mix(v.veil, '#101b40', dark ? 0.45 : 0.83);
    }
    if (rain) {
      v.sky1 = mix(v.sky1, night ? '#122038' : '#566d8d', 0.68);
      v.sky2 = mix(v.sky2, night ? '#475d80' : '#bed0da', 0.68);
      v.cloud = shaded ? '#dbe3ef59' : '#f5fcffab';
    }
    if (id === 'black') {
      v.sky1 = mix(v.sky1, v.bg, 0.52);
      v.sky2 = mix(v.sky2, v.paper, 0.5);
    }
    v.sky3 = mix(v.sky1, v.sky2, 0.65);
    return { v, stage, dark, name, h };
  }
  function paint(el, id, date, mode, systemDark, rain = false) {
    const p = palette(id, date, mode, systemDark, rain);
    el.dataset.rain = rain ? 'on' : 'off';
    el.dataset.theme = p.dark ? 'dark' : 'light';
    el.dataset.palette = id;
    el.dataset.sky = p.stage;
    for (const [k, v] of Object.entries(p.v)) el.style.setProperty('--' + k, v);
    return p;
  }
  function hands(el, date) {
    const arts = el.querySelectorAll('.campus');
    if (!arts.length) return;
    const theme = el.dataset.palette || document.documentElement.dataset.palette;
    arts.forEach((art) => {
      if (art.dataset.campus !== theme) art.dataset.campus = theme;
    });
    const angle = (sel, deg) => el.querySelector(sel)?.setAttribute('transform', `rotate(${deg})`);
    angle('.hour-hand', date.getHours() * 30 + date.getMinutes() / 2);
    angle('.minute-hand', date.getMinutes() * 6 + date.getSeconds() / 10);
    const f = (date.getHours() + date.getMinutes() / 60 - 6) / 13;
    el.querySelector('.sun')?.setAttribute(
      'transform',
      `translate(${Math.cos(f * Math.PI) * 13} ${32 - Math.sin(f * Math.PI) * 57})`,
    );
  }
  root.Themes = { paint, hands, palette, presets };
})(globalThis);
