let allBreeds = [];
let compareList = [];
let myChart = null;

// Global DOM refs
const breedGrid = document.getElementById('breedGrid');
const searchInput = document.getElementById('searchInput');
const loadingIndicator = document.getElementById('loadingIndicator');
const breedCountBadge = document.getElementById('breedCountBadge');
const treatCounter = document.getElementById('treatCounter');

const FALLBACK_IMAGE_URL = 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80';

// Setup "Buy a Bone" counter from LocalStorage
let treatsTotal = localStorage.getItem('totalTreats') ? parseInt(localStorage.getItem('totalTreats')) : 0;
treatCounter.innerText = treatsTotal.toLocaleString();

document.getElementById('buyBoneBtn').addEventListener('click', () => {
  // Fire Canvas Confetti
  const duration = 2000;
  const end = Date.now() + duration;

  (function frame() {
    // Small basic confetti explosion, custom bone shapes require explicit SVG paths in canvas-confetti, which is complex. Using emoji is easier.
    confetti({
      particleCount: 5,
      angle: 60,
      spread: 55,
      origin: { x: 0 },
      colors: ['#ffffff', '#f1c40f', '#e67e22']
    });
    confetti({
      particleCount: 5,
      angle: 120,
      spread: 55,
      origin: { x: 1 },
      colors: ['#ffffff', '#f1c40f', '#e67e22']
    });

    if (Date.now() < end) requestAnimationFrame(frame);
  }());

  treatsTotal += 1;
  localStorage.setItem('totalTreats', treatsTotal);
  treatCounter.innerText = treatsTotal.toLocaleString();
});

// Theme switch
function toggleTheme() {
  const html = document.documentElement;
  const currentTheme = html.getAttribute('data-theme');
  html.setAttribute('data-theme', currentTheme === 'dark' ? 'light' : 'dark');
}

// Observer for animations
const observerOptions = { root: null, rootMargin: '0px', threshold: 0.1 };
const cardObserver = new IntersectionObserver((entries, observer) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    }
  });
}, observerOptions);

function openApp(appId) {
  document.getElementById(appId).classList.add('active');
  const ind = document.getElementById(`dock-indicator-${appId.replace('App', '')}`);
  if (ind) ind.classList.remove('d-none');

  if (appId === 'dogLibraryApp' && allBreeds.length === 0) loadDatabase();
}

function closeApp(appId) {
  document.getElementById(appId).classList.remove('active');
  const ind = document.getElementById(`dock-indicator-${appId.replace('App', '')}`);
  if (ind) ind.classList.add('d-none');
}

async function loadDatabase() {
  loadingIndicator.classList.remove('d-none');
  breedGrid.innerHTML = '';

  try {
    // We attempt an aggressive dynamic setup prioritizing Dog CEO list mapping
    const response = await fetch('https://dog.ceo/api/breeds/list/all');
    const data = await response.json();
    const names = Object.keys(data.message).slice(0, 100);

    const groups = ['Sporting', 'Hound', 'Working', 'Terrier', 'Toy', 'Non-Sporting', 'Herding'];
    const tempTokens = ['Friendly', 'Loyal', 'Playful', 'Brave', 'Intelligent', 'Stubborn', 'Affectionate', 'Protective', 'Alert'];

    const promises = names.map(async (name, i) => {
      let imageUrl = FALLBACK_IMAGE_URL;
      try {
        const imgRes = await fetch(`https://dog.ceo/api/breed/${name}/images/random`);
        if (imgRes.ok) imageUrl = (await imgRes.json()).message;
      } catch (e) { }

      const randArr = (arr, num) => [...arr].sort(() => 0.5 - Math.random()).slice(0, num);

      // Mock weight and height for comparison
      const weightRange = [Math.floor(Math.random() * 20 + 5), Math.floor(Math.random() * 80 + 25)]; // lb
      const heightRange = [Math.floor(Math.random() * 10 + 5), Math.floor(Math.random() * 20 + 15)]; // inches

      // Mock metrics for comparison
      const intelligence = Math.floor(Math.random() * 60) + 40; // 40-100
      const shedding = Math.floor(Math.random() * 80) + 20; // 20-100
      const energy = Math.floor(Math.random() * 70) + 30; // 30-100
      const guarding = Math.floor(Math.random() * 100); // 0-100

      return {
        id: i,
        name: name.charAt(0).toUpperCase() + name.slice(1),
        image: imageUrl,
        group: groups[i % groups.length],
        life_span: `${10 + (i % 4)} - ${13 + (i % 3)} years`,
        temperament: randArr(tempTokens, 3),
        weight: `${Math.min(...weightRange)} - ${Math.max(...weightRange)} lbs`,
        height: `${Math.min(...heightRange)} - ${Math.max(...heightRange)} in`,
        metrics: { intelligence, shedding, energy, guarding }
      };
    });

    allBreeds = await Promise.all(promises);
    loadingIndicator.classList.add('d-none');

    setupFilters();
    renderGrid(allBreeds);

  } catch (error) {
    loadingIndicator.innerHTML = `<span class="text-danger">Failed to connect to Dog APIs.</span>`;
  }
}

function setupFilters() {
  const groupsRaw = allBreeds.map(b => b.group);
  const uniqueGroups = [...new Set(groupsRaw)].sort();

  const filterList = document.getElementById('groupFilterList');
  filterList.innerHTML = `<li class="nav-item"><a class="filter-link active d-block" onclick="applyFilter('All', this)">All Breeds</a></li>`;
  uniqueGroups.forEach(g => { filterList.innerHTML += `<li class="nav-item"><a class="filter-link d-block" onclick="applyFilter('${g}', this)">${g}</a></li>`; });
}

function applyFilter(group, element) {
  document.querySelectorAll('.filter-link').forEach(el => el.classList.remove('active'));
  element.classList.add('active');
  let subset = group === 'All' ? allBreeds : allBreeds.filter(b => b.group === group);
  const query = searchInput.value.toLowerCase();
  if (query) subset = subset.filter(b => b.name.toLowerCase().includes(query));
  renderGrid(subset);
}

searchInput.addEventListener('keyup', (e) => applySearchCore(e.target.value));
function applySearchCore(query) {
  const activeFilt = document.querySelector('.filter-link.active')?.innerText || 'All Breeds';
  let subset = activeFilt === 'All Breeds' ? allBreeds : allBreeds.filter(b => b.group === activeFilt);
  if (query) subset = subset.filter(b => b.name.toLowerCase().includes(query.toLowerCase()));
  renderGrid(subset);
}

function renderGrid(dataset) {
  breedGrid.innerHTML = '';
  breedCountBadge.textContent = dataset.length;

  if (dataset.length === 0) {
    breedGrid.innerHTML = '<div class="col-12 py-5 text-center text-apple-muted">No breeds matched your criteria.</div>';
    return;
  }

  dataset.forEach(dog => {
    const col = document.createElement('div');
    col.className = 'col anim-card';
    const isAdded = compareList.find(d => d.id === dog.id);

    col.innerHTML = `
      <div class="modern-dog-card h-100 d-flex flex-column" onclick="openDogDetails(${dog.id})">
        <button class="btn-compare-add ${isAdded ? 'added' : ''}" onclick="event.stopPropagation(); toggleCompare(${dog.id}, this)">
            <i class="fa-solid ${isAdded ? 'fa-check' : 'fa-plus'}"></i>
        </button>
        <img src="${dog.image}" onerror="this.src='${FALLBACK_IMAGE_URL}'" alt="${dog.name}">
        <div class="p-3 flex-grow-1">
          <h6 class="mb-1 text-apple-text fw-bold">${dog.name}</h6>
          <small class="text-apple-muted d-block fw-light text-uppercase" style="font-size: 0.7rem;">${dog.group}</small>
        </div>
      </div>
    `;

    const cardEl = col.querySelector('.modern-dog-card');
    cardEl.addEventListener('mousemove', (e) => {
      const rect = cardEl.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const rotateX = ((y - rect.height / 2) / (rect.height / 2)) * -10;
      const rotateY = ((x - rect.width / 2) / (rect.width / 2)) * 10;
      cardEl.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(1.02)`;
      cardEl.style.transition = 'none';
      cardEl.style.zIndex = '10';
    });
    cardEl.addEventListener('mouseleave', () => {
      cardEl.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale(1)';
      cardEl.style.transition = 'transform var(--snappy), box-shadow var(--snappy), border-color var(--snappy)';
      cardEl.style.zIndex = '1';
    });

    breedGrid.appendChild(col);
    cardObserver.observe(col);
  });
}

// -------------------------------------------------------------
// Compare Engine
// -------------------------------------------------------------
function toggleCompare(id, btnElement) {
  const existingIdx = compareList.findIndex(d => d.id === id);
  if (existingIdx >= 0) {
    compareList.splice(existingIdx, 1);
    btnElement.classList.remove('added');
    btnElement.innerHTML = '<i class="fa-solid fa-plus"></i>';
  } else {
    if (compareList.length >= 2) {
      alert("Maximum of 2 dogs can be compared.");
      return;
    }
    const dog = allBreeds.find(d => d.id === id);
    compareList.push(dog);
    btnElement.classList.add('added');
    btnElement.innerHTML = '<i class="fa-solid fa-check"></i>';
  }
  updateCompareTray();
}

function updateCompareTray() {
  const tray = document.getElementById('compareTray');
  const count = document.getElementById('compareCount');
  const slotsWrap = document.getElementById('compareSlotsContainer');
  const compareBtn = document.getElementById('btnCompareAction');

  count.innerText = compareList.length;
  slotsWrap.innerHTML = '';

  for (let i = 0; i < 2; i++) {
    const dog = compareList[i];
    if (dog) {
      slotsWrap.innerHTML += `<div class="compare-tray-slot"><img src="${dog.image}" onerror="this.src='${FALLBACK_IMAGE_URL}'"></div>`;
    } else {
      slotsWrap.innerHTML += `<div class="compare-tray-slot"><i class="fa-solid fa-dog text-apple-muted opacity-50"></i></div>`;
    }
  }

  if (compareList.length > 0) {
    tray.style.display = 'block';
    // wait a tick for display:block to apply before transforming
    setTimeout(() => tray.classList.add('active'), 10);
    compareBtn.disabled = compareList.length < 2; // need at least 2 to compare
  } else {
    tray.classList.remove('active');
    setTimeout(() => { if (compareList.length === 0) tray.style.display = 'none'; }, 400);
  }
}

function clearCompareTray() {
  compareList = [];
  updateCompareTray();
  document.querySelectorAll('.btn-compare-add').forEach(btn => {
    btn.classList.remove('added');
    btn.innerHTML = '<i class="fa-solid fa-plus"></i>';
  });
}

function openComparisonOverlay() {
  if (compareList.length < 2) return;
  const overlay = document.getElementById('comparisonOverlay');
  overlay.classList.remove('d-none', 'slide-down-exit');
  // force reflow
  void overlay.offsetWidth;
  overlay.classList.add('active', 'zoom-in-entrance');

  const container = document.getElementById('compareDogsContent');
  const d1 = compareList[0];
  const d2 = compareList[1];

  container.innerHTML = `
    <div class="row position-relative g-4 align-items-stretch">
      <div class="position-absolute top-50 start-50 translate-middle z-3 bg-apple-panel rounded-circle shadow-lg d-flex align-items-center justify-content-center border apple-border fw-bold" style="width: 60px; height: 60px; font-size: 1.2rem; color: #ff9f0a;">VS</div>
      
      <div class="col-6">
        <div class="apple-card p-4 h-100 d-flex flex-column align-items-center text-center">
          <img src="${d1.image}" onerror="this.src='${FALLBACK_IMAGE_URL}'" class="rounded-3 shadow-sm mb-4 object-fit-cover w-100" style="height: 250px;">
          <h3 class="fw-bold text-apple-text tracking-tight mb-2">${d1.name}</h3>
          <span class="glass-badge px-3 py-1 rounded-pill mb-4 text-uppercase fw-medium" style="font-size: 0.75rem;">${d1.group}</span>
          
          <div class="w-100 text-start bg-apple-surface p-3 rounded-3 mt-auto">
            <div class="d-flex justify-content-between mb-2 pb-2 border-bottom apple-border">
              <span class="text-apple-muted small">Traits</span>
              <span class="text-apple-text small fw-medium text-end" style="max-width:60%">${d1.temperament.join(', ')}</span>
            </div>
            <div class="d-flex justify-content-between mb-2 pb-2 border-bottom apple-border">
              <span class="text-apple-muted small">Weight</span>
              <span class="text-apple-text small fw-medium">${d1.weight}</span>
            </div>
            <div class="d-flex justify-content-between">
              <span class="text-apple-muted small">Lifespan</span>
              <span class="text-apple-text small fw-medium">${d1.life_span}</span>
            </div>
          </div>
        </div>
      </div>
      
      <div class="col-6">
        <div class="apple-card p-4 h-100 d-flex flex-column align-items-center text-center">
          <img src="${d2.image}" onerror="this.src='${FALLBACK_IMAGE_URL}'" class="rounded-3 shadow-sm mb-4 object-fit-cover w-100" style="height: 250px;">
          <h3 class="fw-bold text-apple-text tracking-tight mb-2">${d2.name}</h3>
          <span class="glass-badge px-3 py-1 rounded-pill mb-4 text-uppercase fw-medium" style="font-size: 0.75rem;">${d2.group}</span>
          
          <div class="w-100 text-start bg-apple-surface p-3 rounded-3 mt-auto">
            <div class="d-flex justify-content-between mb-2 pb-2 border-bottom apple-border">
              <span class="text-apple-muted small">Traits</span>
              <span class="text-apple-text small fw-medium text-end" style="max-width:60%">${d2.temperament.join(', ')}</span>
            </div>
            <div class="d-flex justify-content-between mb-2 pb-2 border-bottom apple-border">
              <span class="text-apple-muted small">Weight</span>
              <span class="text-apple-text small fw-medium">${d2.weight}</span>
            </div>
            <div class="d-flex justify-content-between">
              <span class="text-apple-muted small">Lifespan</span>
              <span class="text-apple-text small fw-medium">${d2.life_span}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
    
    <div class="text-center mt-4 pb-3">
      <button class="btn btn-danger rounded-pill px-5 py-3 fw-bold shadow-lg" onclick="finishComparison()" style="box-shadow: 0 0 20px rgba(220,53,69,0.5) !important;">Finish Comparison</button>
    </div>
  `;
}

function finishComparison() {
  clearCompareTray();
  const overlay = document.getElementById('comparisonOverlay');
  overlay.classList.remove('zoom-in-entrance');
  void overlay.offsetWidth;
  overlay.classList.add('slide-down-exit');

  setTimeout(() => {
    overlay.classList.add('d-none');
    overlay.classList.remove('active', 'slide-down-exit');
  }, 400);
}

function closeComparisonOverlay() {
  const overlay = document.getElementById('comparisonOverlay');
  overlay.classList.remove('zoom-in-entrance');
  void overlay.offsetWidth;
  overlay.classList.add('slide-down-exit');
  setTimeout(() => {
    overlay.classList.add('d-none');
    overlay.classList.remove('active', 'slide-down-exit');
  }, 400);
}

// -------------------------------------------------------------
// The Details Pop-up (The Modal)
// -------------------------------------------------------------
function openDogDetails(id) {
  const dog = allBreeds.find(d => d.id === id);
  if (!dog) return;

  const content = document.getElementById('futuristicModalContent');
  const energyPerc = dog.metrics ? dog.metrics.energy : 50;
  const intelPerc = dog.metrics ? dog.metrics.intelligence : 50;

  content.innerHTML = `
    <!-- Top Section -->
    <div class="row g-4 align-items-center mb-5">
      <div class="col-md-5">
        <img src="${dog.image}" onerror="this.src='${FALLBACK_IMAGE_URL}'" class="img-fluid rounded-4 shadow-lg w-100 object-fit-cover" style="height: 300px; border: 1px solid rgba(255,255,255,0.2);">
      </div>
      <div class="col-md-7">
        <h1 class="display-4 fw-bold mb-2 text-white" style="text-shadow: 0 0 20px rgba(255,255,255,0.3);">${dog.name}</h1>
        <h4 class="text-uppercase tracking-tight text-white-50 mb-4">${dog.group}</h4>
        
        <div class="mb-4">
          <div class="d-flex justify-content-between text-white-50 mb-1">
            <span>Energy Level</span>
            <span>${energyPerc}%</span>
          </div>
          <div class="progress rounded-pill mb-3" style="height: 10px; background: rgba(255,255,255,0.1); box-shadow: inset 0 0 5px rgba(0,0,0,0.5);">
            <div class="progress-bar bg-success progress-bar-striped progress-bar-animated" role="progressbar" style="width: ${energyPerc}%; box-shadow: 0 0 10px #28a745;"></div>
          </div>
          
          <div class="d-flex justify-content-between text-white-50 mb-1">
            <span>Intelligence</span>
            <span>${intelPerc}%</span>
          </div>
          <div class="progress rounded-pill" style="height: 10px; background: rgba(255,255,255,0.1); box-shadow: inset 0 0 5px rgba(0,0,0,0.5);">
            <div class="progress-bar bg-info progress-bar-striped progress-bar-animated" role="progressbar" style="width: ${intelPerc}%; box-shadow: 0 0 10px #17a2b8;"></div>
          </div>
        </div>

        <button class="btn btn-primary rounded-pill px-4 py-2 mt-2 fw-medium shadow-sm position-relative" onclick="giveTreatAnimation()" style="box-shadow: 0 0 15px rgba(0,123,255,0.5) !important;">
          <i class="fa-solid fa-bone text-warning me-2"></i> Give Treat
          <div id="treatAnimationContainer" class="position-absolute w-100 h-100 top-0 start-0 pointer-events-none d-flex justify-content-center align-items-center" style="z-index: 50;"></div>
        </button>
      </div>
    </div>

    <!-- Mid Section: Data Tiles -->
    <h4 class="fw-bold mb-4 text-white">Quick Stats</h4>
    <div class="row g-3 mb-5">
      <div class="col-4">
        <div class="data-tile">
          <i class="fa-solid fa-weight-scale text-success fs-3 mb-2"></i>
          <div class="text-white-50 small text-uppercase">Weight</div>
          <div class="fw-bold fs-6 text-white m-0 text-truncate">${dog.weight}</div>
        </div>
      </div>
      <div class="col-4">
        <div class="data-tile">
          <i class="fa-solid fa-ruler-vertical text-info fs-3 mb-2"></i>
          <div class="text-white-50 small text-uppercase">Height</div>
          <div class="fw-bold fs-6 text-white m-0 text-truncate">${dog.height}</div>
        </div>
      </div>
      <div class="col-4">
        <div class="data-tile">
          <i class="fa-solid fa-clock text-warning fs-3 mb-2"></i>
          <div class="text-white-50 small text-uppercase">Lifespan</div>
          <div class="fw-bold fs-6 text-white m-0 text-truncate">${dog.life_span}</div>
        </div>
      </div>
    </div>

    <!-- Bottom Section: Traits -->
    <h4 class="fw-bold mb-3 text-white">Known Traits</h4>
    <div class="d-flex flex-wrap mb-4 pb-4 border-bottom border-secondary">
      ${dog.temperament.map(t => `<span class="glowing-badge">${t.trim()}</span>`).join('')}
    </div>

    <!-- Additional Info -->
    <div class="row g-4 text-white-50">
      <div class="col-md-6">
        <h5 class="text-white fw-bold">History</h5>
        <p>The ${dog.name} has a rich lineage tracing back to its roots in the ${dog.group} group. Originally bred for utility, companionship, or guarding, it has evolved into the magnificent breed we recognize today.</p>
      </div>
      <div class="col-md-6">
        <h5 class="text-white fw-bold">Care</h5>
        <p>${dog.metrics && dog.metrics.shedding > 50 ? "Requires frequent brushing to manage shedding." : "Low maintenance coat, occasional brushing is sufficient."}</p>
      </div>
    </div>
  `;

  const modal = document.getElementById('dogModal');
  const scrollContainer = modal.querySelector('.futuristic-scroll-container');
  if (scrollContainer) scrollContainer.scrollTop = 0;

  const bar = document.getElementById('scrollProgressBar');
  if (bar) bar.style.width = '0%';

  modal.style.display = 'block';
  modal.classList.remove('zoom-in-entrance');
  void modal.offsetWidth;
  modal.classList.add('zoom-in-entrance');
}

function updateScrollProgress(el) {
  const scrollMax = el.scrollHeight - el.clientHeight;
  const scrollPerc = (el.scrollTop / scrollMax) * 100;
  const bar = document.getElementById('scrollProgressBar');
  if (bar) bar.style.width = scrollPerc + '%';
}

document.getElementById('closeModal').addEventListener('click', () => {
  const modal = document.getElementById('dogModal');
  modal.classList.remove('zoom-in-entrance');
  void modal.offsetWidth;
  modal.classList.add('slide-down-exit');
  setTimeout(() => {
    modal.style.display = 'none';
    modal.classList.remove('slide-down-exit');
  }, 400);
});

const crunchAudio = new Audio('https://cdn.pixabay.com/download/audio/2022/03/15/audio_73147f2022.mp3?filename=eating-potato-chips-sound-effect-103639.mp3');

function giveTreatAnimation() {
  crunchAudio.currentTime = 0;
  crunchAudio.volume = 0.5;
  crunchAudio.play().catch(e => console.log('Audio error:', e));

  treatsTotal += 1;
  localStorage.setItem('totalTreats', treatsTotal);
  if (document.getElementById('treatCounter')) {
    const ctr = document.getElementById('treatCounter');
    ctr.innerText = treatsTotal.toLocaleString();
    ctr.parentElement.classList.add('pulse-glow-btn');
    setTimeout(() => ctr.parentElement.classList.remove('pulse-glow-btn'), 1000);
  }

  const container = document.getElementById('treatAnimationContainer') || document.body;
  const effect = document.createElement('div');
  effect.innerHTML = '<span class="fw-bold display-4 px-3 py-2 text-warning glow-emoji" style="text-shadow: 0 0 15px gold;">🦴</span>';
  effect.className = 'position-fixed pointer-events-none d-flex justify-content-center align-items-center';

  effect.style.transition = 'all 1s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
  effect.style.opacity = '1';
  effect.style.top = '50%';
  effect.style.left = '50%';
  effect.style.transform = 'translate(-50%, 50px) scale(0.8)';
  effect.style.zIndex = '9999';

  document.body.appendChild(effect);

  requestAnimationFrame(() => {
    effect.style.transform = 'translate(-50%, -150px) scale(1.5)';
    effect.style.opacity = '0';
  });

  setTimeout(() => {
    if (effect.parentNode) effect.remove();
  }, 1000);
}

// -------------------------------------------------------------
// Cmd+K Spotlight Search
// -------------------------------------------------------------
function toggleSpotlight() {
  const el = document.getElementById('spotlightOverlay');
  if (el.classList.contains('active')) {
    el.classList.remove('active');
    setTimeout(() => el.classList.add('d-none'), 300);
  } else {
    el.classList.remove('d-none');
    setTimeout(() => el.classList.add('active'), 10);
    document.getElementById('spotlightInput').focus();
    document.getElementById('spotlightInput').value = '';
    renderSpotlightHits();
  }
}

document.addEventListener('keydown', (e) => {
  // Cmd+K or Ctrl+K
  if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
    e.preventDefault();
    toggleSpotlight();
  }
  // Escape
  if (e.key === 'Escape') {
    const s = document.getElementById('spotlightOverlay');
    s.classList.remove('active');
    setTimeout(() => s.classList.add('d-none'), 300);

    // Allow users to close the pop-up by pressing the Esc key.
    const dmg = document.getElementById('dogModal');
    if (dmg && dmg.style.display === 'block') {
      document.getElementById('closeModal').click();
    }

    closeComparisonOverlay();
  }
});

document.getElementById('spotlightInput').addEventListener('input', (e) => {
  renderSpotlightHits(e.target.value);
});

function renderSpotlightHits(query = '') {
  const resultsWrap = document.getElementById('spotlightResults');
  resultsWrap.innerHTML = '';

  let hits = allBreeds;
  if (query) {
    hits = hits.filter(b => b.name.toLowerCase().includes(query.toLowerCase()) || b.group.toLowerCase().includes(query.toLowerCase()));
  }

  hits.slice(0, 5).forEach((val, i) => {
    resultsWrap.innerHTML += `
            <div class="spotlight-result-item ${i === 0 && query ? 'selected' : ''}" onclick="openDogDetails(${val.id}); toggleSpotlight();">
                <i class="fa-solid fa-arrow-right fs-6 text-apple-muted ps-1"></i>
                <div class="fw-medium">${val.name}</div>
                <div class="ms-auto text-apple-muted fw-light text-uppercase" style="font-size: 0.7rem;">${val.group}</div>
            </div>
        `;
  });
}
