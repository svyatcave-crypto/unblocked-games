// The games that come with the site, and the first level of each new game.
(function () {
  // Builds a level from steps of [piece, x, y, width, height].
  function level(w, h, theme, hint, steps, magic) {
    const g = Array(w * h).fill('.');
    for (const [ch, x, y, sw = 1, sh = 1] of steps)
      for (let j = y; j < y + sh; j++) for (let i = x; i < x + sw; i++) if (i >= 0 && j >= 0 && i < w && j < h) g[j * w + i] = ch;
    return { w, h, theme, hint, cells: g.join(''), magic: magic || [] };
  }
  const rules = o => ({ goal: 'flag', hearts: 3, time: 0, speed: 1, gravity: 1, shoot: false, doubleJump: false, music: 'happy', ...o });
  const game = (id, title, about, o, levels) => ({ id, title, about, author: 'Unblocked Games', starter: true, hero: 'block', color: '#ff5d3c', art: {}, ...o, rules: rules(o.rules), levels });
  const box = (w, h) => [['#', 0, 0, w, 1], ['#', 0, h - 1, w, 1], ['#', 0, 0, 1, h], ['#', w - 1, 0, 1, h]];

  const canyon = game('coin-canyon', 'Coin Canyon', 'Three levels of running, stomping and bouncing. Grab every coin on the way.',
    { mode: 'jump', hero: 'cat', color: '#ff8a3c' }, [
      level(64, 14, 'meadow', 'Arrow keys to move, space to jump. Land on bad guys to beat them.', [
        ['#', 0, 12, 64, 2], ['P', 2, 11], ['T', 5, 11], ['q', 7, 11], ['o', 8, 11, 3], ['=', 12, 9, 3], ['o', 12, 8, 3],
        ['.', 18, 12, 2, 2], ['o', 18, 9, 2], ['#', 23, 10, 4, 2], ['o', 24, 9, 2], ['e', 30, 11], ['q', 33, 11],
        ['.', 35, 12, 3, 2], ['o', 35, 8, 3], ['w', 40, 11], ['^', 44, 11, 2], ['b', 49, 12], ['-', 51, 7, 5], ['g', 53, 6], ['e', 56, 11], ['T', 60, 11], ['F', 62, 11]]),
      level(72, 14, 'desert', 'Ride the orange platforms. Find the key for the door.', [
        ['#', 0, 12, 72, 2], ['P', 2, 11], ['o', 6, 11, 2], ['.', 10, 12, 8, 2], ['m', 13, 11], ['o', 13, 8, 3], ['e', 22, 11], ['=', 24, 9, 4], ['o', 24, 8, 4],
        ['.', 31, 12, 3, 2], ['w', 35, 11], ['#', 39, 9, 3, 3], ['C', 43, 9, 5], ['.', 42, 12, 7, 2], ['~', 42, 13, 7], ['o', 43, 7, 5], ['#', 49, 9, 3, 3], ['k', 50, 8],
        ['f', 56, 9], ['h', 57, 11], ['#', 62, 0, 1, 10], ['d', 62, 10, 1, 2], ['g', 65, 11, 2], ['F', 69, 11]]),
      level(80, 14, 'snow', 'Ice is slippery. The wings let you jump twice.', [
        ['#', 0, 12, 80, 2], ['P', 2, 11], ['i', 6, 12, 10], ['o', 8, 11, 5], ['^', 17, 11], ['j', 21, 11], ['.', 24, 12, 6, 2], ['o', 26, 7, 2], ['c', 38, 11],
        ['w', 33, 11], ['#', 43, 9, 4, 3], ['#', 47, 6, 4, 6], ['o', 48, 5, 2], ['f', 54, 8], ['.', 51, 12, 5, 2], ['-', 52, 9, 3], ['b', 59, 12], ['i', 62, 5, 6], ['g', 64, 4, 2],
        ['s', 71, 11], ['^', 66, 11, 2], ['T', 75, 11], ['F', 78, 11]]),
    ]);

  const dash = game('midnight-dash', 'Midnight Dash', 'You can\'t stop running. Jump at just the right time.',
    { mode: 'dash', hero: 'robot', color: '#4fd6e0', rules: { hearts: 0, music: 'action' } }, [
      level(100, 14, 'night', 'Press space or tap to jump.', [
        ['#', 0, 12, 100, 2], ['P', 1, 11], ['^', 13, 11], ['o', 13, 9], ['^', 21, 11, 2], ['o', 21, 9, 2], ['#', 30, 11, 5, 1], ['#', 38, 10, 5, 2], ['^', 35, 11, 3], ['o', 39, 8, 3],
        ['.', 47, 12, 2, 2], ['w', 53, 11], ['^', 58, 11, 2], ['-', 66, 10, 6], ['^', 68, 11, 4], ['o', 67, 9, 4], ['.', 76, 12, 3, 2], ['^', 85, 11], ['g', 85, 8], ['F', 95, 11]]),
      level(100, 14, 'cave', 'Faster floor, more lava. Watch the gaps.', [
        ['#', 0, 12, 100, 2], ['P', 1, 11], ['~', 11, 12, 3], ['o', 11, 9, 3], ['#', 20, 11, 4], ['~', 24, 12, 4], ['#', 28, 11, 4], ['^', 38, 11, 2], ['e', 44, 11],
        ['w', 48, 11], ['-', 54, 10, 4], ['-', 60, 8, 4], ['~', 55, 12, 11], ['o', 61, 6, 2], ['-', 66, 10, 4], ['^', 76, 11], ['.', 83, 12, 3, 2], ['g', 84, 9], ['F', 95, 11]]),
    ]);

  const flap = [];
  [[12, 5], [19, 7], [26, 4], [33, 6], [41, 8], [48, 5], [55, 3], [63, 6], [71, 7], [78, 4], [86, 6]].forEach(([x, y], i) => {
    flap.push(['#', x, 0, 2, y - 1], ['#', x, y + 3, 2, 14], [i % 3 ? 'o' : 'g', x, y, i % 3 ? 2 : 1]);
  });
  const wings = game('bat-wings', 'Bat Wings', 'Flap, flap, flap. Do not touch the walls.',
    { mode: 'fly', hero: 'ghost', color: '#c9b6ff', rules: { hearts: 0, music: 'spooky' } },
    [level(100, 14, 'cave', 'Press space or tap to flap.', [['~', 0, 13, 100], ['P', 2, 5], ...flap, ['w', 37, 7], ['w', 59, 5], ['F', 95, 5, 1, 3]])]);

  const vault = game('gem-vault', 'The Gem Vault', 'Find the keys, open the doors and get out with the treasure.',
    { mode: 'maze', hero: 'ninja', color: '#e8433f', rules: { music: 'spooky' } }, [
      level(25, 14, 'cave', 'Arrow keys to walk. A key opens one door.', [
        ...box(25, 14), ['P', 2, 2], ['#', 6, 1, 1, 8], ['#', 6, 11, 1, 2], ['#', 7, 8, 6, 1], ['#', 12, 1, 1, 5], ['#', 17, 3, 1, 10], ['d', 17, 6, 1, 1], ['#', 12, 9, 1, 2],
        ['o', 2, 7, 3], ['o', 9, 3, 2, 2], ['k', 9, 11], ['e', 14, 4], ['f', 14, 8], ['^', 3, 9, 1, 2], ['~', 19, 9, 3, 2], ['g', 20, 11], ['g', 22, 2], ['#', 20, 4, 4, 1], ['F', 22, 6], ['h', 15, 12]]),
      level(50, 28, 'candy', 'A bigger vault. Portals can take you to secret rooms.', [
        ...box(50, 28), ['P', 2, 2], ['#', 10, 0, 1, 10], ['#', 0, 14, 12, 1], ['#', 16, 6, 1, 14], ['#', 10, 10, 3, 1], ['#', 16, 6, 14, 1], ['#', 24, 12, 1, 15], ['#', 30, 6, 1, 12],
        ['#', 36, 0, 1, 28], ['d', 36, 10], ['#', 5, 20, 7, 1], ['o', 4, 6, 4, 2], ['o', 18, 3, 6], ['o', 19, 10, 3, 3], ['k', 20, 24], ['c', 27, 22], ['e', 14, 22], ['f', 33, 8], ['f', 27, 10], ['e', 5, 11],
        ['t', 3, 25], ['t', 47, 25], ['#', 42, 21, 8, 1], ['#', 42, 21, 1, 7], ['g', 44, 23, 2, 3], ['s', 40, 5], ['~', 38, 14, 5, 2], ['w', 38, 11], ['h', 33, 25], ['F', 46, 3]]),
    ]);

  const snack = game('snack-thief', 'Snack Thief', 'The guards are fast and you are hungry. Grab every last snack.',
    { mode: 'maze', hero: 'cat', color: '#8fdc4b', rules: { goal: 'coins', speed: 1.1, music: 'action' } }, [
      level(25, 14, 'candy', 'Get every coin. Stars let you bump the guards.', [
        ...box(25, 14), ['#', 4, 3, 4, 2], ['#', 10, 3, 5, 1], ['#', 17, 3, 4, 2], ['#', 4, 9, 4, 2], ['#', 10, 10, 5, 1], ['#', 17, 9, 4, 2], ['#', 11, 6, 3, 2],
        ['o', 2, 1, 4], ['o', 19, 1, 4], ['o', 2, 12, 4], ['o', 19, 12, 4], ['o', 4, 6, 4], ['o', 17, 6, 4], ['g', 12, 2], ['g', 12, 11], ['z', 9, 6], ['P', 12, 8], ['c', 2, 6], ['c', 22, 7], ['e', 15, 12]]),
    ]);

  const slime = game('monster-king', 'Monster King', 'Beat the little ones, then face the big one. You have a blaster.',
    { mode: 'jump', hero: 'king', color: '#2b6fe8', rules: { goal: 'enemies', hearts: 5, shoot: true, doubleJump: true, music: 'action' } }, [
      level(40, 14, 'desert', 'Press X to shoot. Beat every bad guy.', [
        ['#', 0, 12, 40, 2], ['P', 2, 11], ['e', 12, 11], ['e', 18, 11], ['-', 14, 8, 5], ['o', 15, 7, 3], ['f', 24, 7], ['#', 26, 10, 3, 2], ['c', 34, 11], ['h', 27, 9], ['T', 6, 11], ['f', 32, 6]]),
      level(30, 14, 'night', 'The Monster King! Jump on it or shoot it 5 times.', [
        ['#', 0, 12, 30, 2], ['P', 2, 11], ['-', 5, 9, 4], ['-', 20, 9, 4], ['h', 21, 8], ['B', 18, 11], ['#', 0, 0, 1, 12], ['#', 29, 0, 1, 12]]),
    ]);

  window.UG.STARTERS = [canyon, slime, dash, vault, wings, snack];

  window.UG.TEMPLATES = {
    jump: () => level(60, 14, 'meadow', '', [['#', 0, 12, 60, 2], ['P', 2, 11], ['o', 8, 11, 3], ['=', 14, 9, 3], ['e', 20, 11], ['F', 27, 11]]),
    maze: () => level(25, 14, 'candy', '', [...box(25, 14), ['P', 2, 2], ['#', 8, 1, 1, 8], ['o', 4, 8, 3], ['e', 14, 6], ['F', 21, 11]]),
    dash: () => level(60, 14, 'night', '', [['#', 0, 12, 60, 2], ['P', 1, 11], ['^', 14, 11], ['^', 22, 11, 2], ['o', 22, 9, 2], ['F', 34, 11]]),
    fly: () => level(60, 14, 'cave', '', [['~', 0, 13, 60], ['P', 2, 5], ['#', 13, 0, 2, 4], ['#', 13, 8, 2, 6], ['o', 13, 5, 2], ['#', 22, 0, 2, 5], ['#', 22, 9, 2, 5], ['F', 31, 5, 1, 3]]),
    empty(mode, w, h, theme) {
      return level(w, h, theme, '', mode === 'maze' ? [...box(w, h), ['P', 2, 2]] : mode === 'fly' ? [['~', 0, h - 1, w], ['P', 2, 5]] : [['#', 0, h - 2, w, 2], ['P', 2, h - 3]]);
    },
  };
  window.UG.defaultRules = rules;
})();
