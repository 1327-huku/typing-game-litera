
// Default Sentences
const defaultSentences = [
  { text: "サンライズ・オーバードライブ起動", romaji: "sanraizu oobadoraibu kidou" },
  { text: "高速タイピングで敵ノードを撃破せよ", romaji: "kousoku taipingu de teki noodo o gekiha seyo" },
  { text: "限界を超えた先に見える景色", romaji: "genkai o koeta saki ni mieru keshiki" },
  { text: "キーボードの神様が降臨する", romaji: "kiiboodo no kamisama ga kourin suru" },
  { text: "リズムに乗って華麗にコンボを繋げ", romaji: "rizumu ni notte karei ni konbo o tsunage" }
];

// Load from LocalStorage or default custom
let customSentences = JSON.parse(localStorage.getItem('sunrise_custom_v7')) || [
  { text: "飯がまずくなるだぁ!!!", romaji: "meshi ga mazuku naru daaa!!!" },
  { text: "また寝落ちしてやがる草", romaji: "mata neochi shite yagaru kusa" }
];

let selectedMode = 'mixed';
let gameActive = false;
let score = 0;
let combo = 0;
let maxCombo = 0;
let timeLeft = 60.0;
let timerInterval = null;
let totalKeyCount = 0;
let errorKeyCount = 0;
let keyStats = {};
let currentSentence = null;
let currentRomajiTarget = "";
let currentRomajiTyped = "";

// Select Mode
function selectMode(mode) {
  selectedMode = mode;
  document.querySelectorAll('.mode-card').forEach(card => card.classList.remove('selected'));
  document.getElementById(`card-${mode}`).classList.add('selected');
}

// Modal Logic
function openCustomModal() {
  renderCustomList();
  document.getElementById('customModal').classList.add('open');
}
function closeCustomModal() {
  document.getElementById('customModal').classList.remove('open');
}

function addCustomSentence() {
  const text = document.getElementById('inputCustomText').value.trim();
  const romaji = document.getElementById('inputCustomRomaji').value.trim().toLowerCase();
  
  if (!text || !romaji) {
    alert('「表示テキスト」と「よみがなローマ字」の両方を入力してください！');
    return;
  }
  
  customSentences.push({ text, romaji });
  localStorage.setItem('sunrise_custom_v7', JSON.stringify(customSentences));
  document.getElementById('inputCustomText').value = '';
  document.getElementById('inputCustomRomaji').value = '';
  renderCustomList();
}

function deleteCustomSentence(index) {
  customSentences.splice(index, 1);
  localStorage.setItem('sunrise_custom_v7', JSON.stringify(customSentences));
  renderCustomList();
}

function renderCustomList() {
  const container = document.getElementById('customListContainer');
  if (customSentences.length === 0) {
    container.innerHTML = '<div style="color:var(--text-sub); font-size:12px; text-align:center; padding:15px;">登録されている例文はありません</div>';
    return;
  }
  container.innerHTML = customSentences.map((item, idx) => `
    <div class="custom-item-row">
      <div class="custom-item-info">
        <b>${item.text}</b>
        <small>入力: ${item.romaji}</small>
      </div>
      <button class="btn-delete-item" onclick="deleteCustomSentence(${idx})">削除</button>
    </div>
  `).join('');
}

// Game Logic
function startGame() {
  document.getElementById('screen-title').classList.remove('active');
  document.getElementById('screen-result').classList.remove('active');
  document.getElementById('screen-game').classList.add('active');
  
  score = 0; combo = 0; maxCombo = 0; timeLeft = 60.0;
  totalKeyCount = 0; errorKeyCount = 0; keyStats = {};
  updateStatsUI();
  
  const guideSetting = document.getElementById('guideToggle').value;
  const vk = document.getElementById('virtualKeyboard');
  if (guideSetting === 'on') {
    vk.style.display = 'flex';
  } else {
    vk.style.display = 'none';
  }
  
  gameActive = true;
  nextSentence();
  
  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    timeLeft -= 0.1;
    if (timeLeft <= 0) {
      timeLeft = 0;
      endGame();
    }
    document.getElementById('ui-time').textContent = timeLeft.toFixed(1) + 's';
    
    let elapsedMin = (60.0 - timeLeft) / 60;
    let wpm = elapsedMin > 0 ? Math.round((totalKeyCount / 5) / elapsedMin) : 0;
    document.getElementById('ui-wpm').textContent = wpm;
  }, 100);
  
  initCanvas();
}

function getActivePool() {
  if (selectedMode === 'custom' && customSentences.length > 0) return customSentences;
  if (selectedMode === 'mixed') return [...defaultSentences, ...customSentences];
  return defaultSentences;
}

function nextSentence() {
  const pool = getActivePool();
  const item = pool[Math.floor(Math.random() * pool.length)];
  currentSentence = item.text;
  currentRomajiTarget = item.romaji.toLowerCase();
  currentRomajiTyped = "";
  renderSentenceUI();
}

function renderSentenceUI() {
  document.getElementById('sentenceDisplay').textContent = currentSentence;
  let remaining = currentRomajiTarget.slice(currentRomajiTyped.length);
  let rHtml = `<span class="typed-romaji">${currentRomajiTyped}</span>${remaining}`;
  document.getElementById('romajiDisplay').innerHTML = rHtml;
}

// Input Handling
window.addEventListener('keydown', (e) => {
  if (!gameActive) return;
  // Prevent default scrolling for spacebar
  if (e.key === " ") e.preventDefault(); 
  handleInput(e.key.toLowerCase());
});

document.querySelectorAll('.k-key').forEach(btn => {
  // Touch / Click on virtual keyboard
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!gameActive) return;
    const key = btn.getAttribute('data-key');
    handleInput(key);
    btn.classList.add('active');
    setTimeout(() => btn.classList.remove('active'), 100);
  });
});

function highlightVirtualKey(char) {
  const el = document.querySelector(`.k-key[data-key="${char}"]`);
  if (el) {
    el.classList.add('active');
    setTimeout(() => el.classList.remove('active'), 100);
  }
}

function handleInput(key) {
  highlightVirtualKey(key);
  // Filter valid keys
  const validPattern = /^[a-z0-9\-\/\!\?\.\,\s]$/;
  if (validPattern.test(key) && key.length === 1) {
    totalKeyCount++;
    checkTyping(key);
  }
}

function checkTyping(char) {
  let expected = currentRomajiTarget[currentRomajiTyped.length];
  
  // Allow exact character match
  if (char === expected) {
    currentRomajiTyped += char;
    score += (combo >= 30 ? 200 : 100);
    combo++;
    if (combo > maxCombo) maxCombo = combo;
    updateStatsUI();
    
    if (currentRomajiTyped === currentRomajiTarget) {
      score += 500;
      nextSentence();
    } else {
      renderSentenceUI();
    }
  } else {
    // Miss
    errorKeyCount++;
    keyStats[expected] = (keyStats[expected] || 0) + 1;
    combo = 0;
    updateStatsUI();
    // Visual feedback for error
    let remaining = currentRomajiTarget.slice(currentRomajiTyped.length);
    let rHtml = `<span class="typed-romaji">${currentRomajiTyped}</span><span class="error-romaji">${remaining[0]}</span>${remaining.slice(1)}`;
    document.getElementById('romajiDisplay').innerHTML = rHtml;
    
    // Shake effect
    const box = document.querySelector('.typing-content-box');
    box.style.transform = 'translateX(-10px)';
    setTimeout(() => box.style.transform = 'translateX(10px)', 50);
    setTimeout(() => box.style.transform = 'translateX(0)', 100);
  }
}

function updateStatsUI() {
  document.getElementById('ui-score').textContent = String(score).padStart(6, '0');
  document.getElementById('ui-combo').textContent = combo;
  const feverBadge = document.getElementById('feverBadge');
  if (combo >= 30) {
    feverBadge.classList.add('active');
  } else {
    feverBadge.classList.remove('active');
  }
}

function endGame() {
  gameActive = false;
  clearInterval(timerInterval);
  document.getElementById('screen-game').classList.remove('active');
  document.getElementById('screen-result').classList.add('active');
  
  document.getElementById('resScore').textContent = score;
  document.getElementById('resCombo').textContent = maxCombo;
  
  let accuracy = totalKeyCount > 0 ? Math.max(0, Math.round(((totalKeyCount - errorKeyCount) / totalKeyCount) * 100)) : 0;
  document.getElementById('resAccuracy').textContent = accuracy + '%';
  
  let finalWpm = Math.round((totalKeyCount / 5) / 1.0);
  document.getElementById('resWpm').textContent = finalWpm;
  
  let rank = "S+";
  if (score < 2000) rank = "C";
  else if (score < 5000) rank = "B";
  else if (score < 10000) rank = "A";
  else if (score < 18000) rank = "S";
  document.getElementById('resRank').textContent = rank;
  
  renderWeakKeys();
}

function renderWeakKeys() {
  const sorted = Object.entries(keyStats).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const container = document.getElementById('weakKeysList');
  if (sorted.length === 0) {
    container.innerHTML = '<span class="weak-tag" style="background:#F0FDF4; border-color:#86EFAC; color:#15803D;">パーフェクト！ミスなし✨</span>';
    return;
  }
  container.innerHTML = sorted.map(([k, count]) => {
    let disp = k === " " ? "SPACE" : k.toUpperCase();
    return `<span class="weak-tag">「${disp}」キー (${count}回)</span>`;
  }).join('');
}

function returnToTitle() {
  document.getElementById('screen-result').classList.remove('active');
  document.getElementById('screen-title').classList.add('active');
}

// Background Canvas Animation
function initCanvas() {
  const canvas = document.getElementById('bgCanvas');
  const ctx = canvas.getContext('2d');
  
  const resizeCanvas = () => {
    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight;
  };
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();
  
  let particles = [];
  for (let i = 0; i < 40; i++) {
    particles.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      speed: 1 + Math.random() * 3,
      size: 1 + Math.random() * 2
    });
  }
  
  function animate() {
    if (!gameActive) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#38BDF8';
    
    particles.forEach(p => {
      p.x -= p.speed * (combo >= 30 ? 2 : 1); // Speed up in fever
      if (p.x < 0) p.x = canvas.width;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    });
    
    requestAnimationFrame(animate);
  }
  animate();
}
