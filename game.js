const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const restartBtn = document.getElementById('restart');

const TILE = 28;
const TOP_PAD = 60;

const MAP = [
  '####################',
  '#........##........#',
  '#.####.#.##.#.####.#',
  '#o####.#.##.#.####o#',
  '#..................#',
  '#.####.######.####.#',
  '#......##  ##......#',
  '######.##  ##.######',
  '     #.######.#     ',
  '######.# GG #.######',
  '      .#    #.      ',
  '######.# ## #.######',
  '     #.######.#     ',
  '######.######.######',
  '#........P.........#',
  '#.####.######.####.#',
  '#o..##....##....##o#',
  '###.##.##.##.##.##.#',
  '#......##....##....#',
  '####################'
];

const COLS = MAP[0].length;
const ROWS = MAP.length;
canvas.width = COLS * TILE;
canvas.height = ROWS * TILE + TOP_PAD;

let walls = new Set();
let pellets = new Set();
let powerPellets = new Set();
let ghosts = [];
let pacman;
let score = 0;
let lives = 3;
let frightenedTimer = 0;
let gameOver = false;
let win = false;

const dirs = {
  ArrowUp: {x:0,y:-1}, KeyW: {x:0,y:-1},
  ArrowDown: {x:0,y:1}, KeyS: {x:0,y:1},
  ArrowLeft: {x:-1,y:0}, KeyA: {x:-1,y:0},
  ArrowRight: {x:1,y:0}, KeyD: {x:1,y:0}
};

function key(x,y){ return `${x},${y}`; }
function isWall(x,y){ return walls.has(key(x,y)); }
function canMove(x,y){ return y>=0 && y<ROWS && x>=0 && x<COLS && !isWall(x,y); }
function center(n){ return n*TILE + TILE/2; }

function resetWorld(){
  walls.clear(); pellets.clear(); powerPellets.clear(); ghosts = [];
  for(let y=0;y<ROWS;y++){
    for(let x=0;x<COLS;x++){
      const c = MAP[y][x] ?? ' ';
      if(c === '#') walls.add(key(x,y));
      if(c === '.') pellets.add(key(x,y));
      if(c === 'o') powerPellets.add(key(x,y));
      if(c === 'P') {
        pacman = {x, y, dir:{x:0,y:0}, nextDir:{x:0,y:0}, mouth:0};
      }
      if(c === 'G') ghosts.push({x, y, dir: randomDir(), spawn:{x,y}, color: randGhostColor(), dead:false});
    }
  }
}

function randGhostColor(){
  return ['#ff4b5c','#3bd4ff','#ff9f43','#ff66ff'][Math.floor(Math.random()*4)];
}
function randomDir(){
  return [{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}][Math.floor(Math.random()*4)];
}

function resetPositions(){
  for(let y=0;y<ROWS;y++){
    for(let x=0;x<COLS;x++) if(MAP[y][x] === 'P') { pacman.x=x; pacman.y=y; }
  }
  pacman.dir = {x:0,y:0};
  pacman.nextDir = {x:0,y:0};
  ghosts.forEach(g=>{ g.x=g.spawn.x; g.y=g.spawn.y; g.dead=false; g.dir=randomDir(); });
  frightenedTimer = 0;
}

function updatePacman(){
  if(canMove(pacman.x + pacman.nextDir.x, pacman.y + pacman.nextDir.y)) {
    pacman.dir = pacman.nextDir;
  }
  const nx = pacman.x + pacman.dir.x;
  const ny = pacman.y + pacman.dir.y;
  if(canMove(nx, ny)){ pacman.x = nx; pacman.y = ny; }

  const k = key(pacman.x, pacman.y);
  if(pellets.delete(k)) score += 10;
  if(powerPellets.delete(k)) {
    score += 50;
    frightenedTimer = 220;
    ghosts.forEach(g=>g.dead=false);
  }

  if(pellets.size === 0 && powerPellets.size === 0){
    win = true; gameOver = true;
  }
}

function updateGhost(g){
  const options = [
    {x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}
  ].filter(d => canMove(g.x + d.x, g.y + d.y));

  if(options.length === 0) return;

  // avoid reverse unless stuck
  const reverse = {x:-g.dir.x, y:-g.dir.y};
  let usable = options.filter(d => !(d.x === reverse.x && d.y === reverse.y));
  if(usable.length === 0) usable = options;

  // in frightened mode, move more randomly
  if(frightenedTimer > 0) {
    g.dir = usable[Math.floor(Math.random()*usable.length)];
  } else {
    // tiny chase heuristic (choose move that reduces distance)
    usable.sort((a,b) => {
      const da = Math.hypot((g.x+a.x)-pacman.x, (g.y+a.y)-pacman.y);
      const db = Math.hypot((g.x+b.x)-pacman.x, (g.y+b.y)-pacman.y);
      return da - db;
    });
    g.dir = Math.random() < 0.75 ? usable[0] : usable[Math.floor(Math.random()*usable.length)];
  }

  g.x += g.dir.x;
  g.y += g.dir.y;
}

function handleCollisions(){
  ghosts.forEach(g => {
    if(g.x === pacman.x && g.y === pacman.y){
      if(frightenedTimer > 0 && !g.dead){
        g.dead = true;
        score += 200;
        g.x = g.spawn.x; g.y = g.spawn.y; g.dir = randomDir();
      } else if(!g.dead) {
        lives -= 1;
        if(lives <= 0){ gameOver = true; win = false; }
        else resetPositions();
      }
    }
  });
}

function draw(){
  ctx.clearRect(0,0,canvas.width,canvas.height);

  // hud
  ctx.fillStyle = '#0f1530';
  ctx.fillRect(0,0,canvas.width,TOP_PAD);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px system-ui';
  ctx.fillText(`Score: ${score}`, 14, 36);
  ctx.fillText(`Lives: ${lives}`, canvas.width - 110, 36);

  ctx.save();
  ctx.translate(0, TOP_PAD);

  for(let y=0;y<ROWS;y++){
    for(let x=0;x<COLS;x++){
      if(isWall(x,y)){
        ctx.fillStyle = '#1f4fff';
        ctx.fillRect(x*TILE, y*TILE, TILE, TILE);
      }
    }
  }

  pellets.forEach(k=>{
    const [x,y] = k.split(',').map(Number);
    ctx.fillStyle = '#ffd86b';
    ctx.beginPath(); ctx.arc(center(x), center(y), 3, 0, Math.PI*2); ctx.fill();
  });

  powerPellets.forEach(k=>{
    const [x,y] = k.split(',').map(Number);
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(center(x), center(y), 7, 0, Math.PI*2); ctx.fill();
  });

  // pacman
  const cx = center(pacman.x), cy = center(pacman.y);
  const open = 0.18 + Math.abs(Math.sin(pacman.mouth))*0.22;
  let angle = 0;
  if(pacman.dir.x === 1) angle = 0;
  if(pacman.dir.x === -1) angle = Math.PI;
  if(pacman.dir.y === -1) angle = -Math.PI/2;
  if(pacman.dir.y === 1) angle = Math.PI/2;

  ctx.fillStyle = '#ffd800';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, TILE*0.45, angle + open, angle + Math.PI*2 - open);
  ctx.closePath();
  ctx.fill();

  ghosts.forEach(g=>{
    const gx = g.x*TILE, gy = g.y*TILE;
    ctx.fillStyle = frightenedTimer > 0 ? '#355bff' : g.color;
    ctx.beginPath();
    ctx.roundRect(gx+2, gy+3, TILE-4, TILE-4, 8);
    ctx.fill();

    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(gx+10, gy+13, 4, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(gx+18, gy+13, 4, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.arc(gx+10, gy+13, 2, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(gx+18, gy+13, 2, 0, Math.PI*2); ctx.fill();
  });

  if(gameOver){
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(win ? 'YOU WIN' : 'GAME OVER', canvas.width/2, canvas.height/2 - 10);
    ctx.font = '20px system-ui';
    ctx.fillText('Press Restart', canvas.width/2, canvas.height/2 + 30);
    ctx.textAlign = 'start';
  }

  ctx.restore();

  scoreEl.textContent = `Score: ${score}`;
  livesEl.textContent = `Lives: ${lives}`;
}

function tick(){
  if(!gameOver){
    pacman.mouth += 0.35;
    updatePacman();
    ghosts.forEach(updateGhost);
    handleCollisions();
    if(frightenedTimer > 0) frightenedTimer--;
  }
  draw();
  requestAnimationFrame(tick);
}

window.addEventListener('keydown', (e)=>{
  const d = dirs[e.code];
  if(!d) return;
  e.preventDefault();
  pacman.nextDir = d;
});

restartBtn.addEventListener('click', ()=>{
  score = 0; lives = 3; gameOver = false; win = false;
  resetWorld();
});

resetWorld();
tick();
