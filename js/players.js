// js/players.js

let players = [];

function mapGradeToCategory(grade) {
  if (!grade) return 'B';
  return grade.toString().toUpperCase() === 'A' ? 'A' : 'B';
}

function categoryBasePrice(category) {
  return category === 'A' ? 100 : 50;
}

window.onload = () => {
  players = JSON.parse(localStorage.getItem('playersData')) || [];

  if (players.length === 0) {
    fetch('data/players.json')
      .then(res => res.json())
      .then(data => {
        // Map incoming data to two categories A/B and set base prices accordingly
        players = data.map(p => {
          const category = mapGradeToCategory(p.grade);
          return { ...p, category, baseprice: categoryBasePrice(category) };
        });
        localStorage.setItem('playersData', JSON.stringify(players));
        setupTabs(players);
        // show first available category
        const firstCat = players[0] && players[0].category ? players[0].category : 'A';
        renderPool(players.filter(p => p.category === firstCat));
      })
      .catch(err => console.error("Error loading players.json:", err));
  } else {
    // ensure cached players are normalized to categories
    players = players.map(p => {
      const category = mapGradeToCategory(p.grade || p.category);
      return { ...p, category, baseprice: categoryBasePrice(category) };
    });
    setupTabs(players);
    const firstCat = players[0] && players[0].category ? players[0].category : 'A';
    renderPool(players.filter(p => p.category === firstCat));
  }
};

function setupTabs(players) {
  const tabs = document.getElementById('poolTabs');
  // We only want two categories: A and B. Show only those present in the data.
  const categories = ['A', 'B'].filter(cat => players.some(p => p.category === cat));

  tabs.innerHTML = '';

  categories.forEach((cat, i) => {
    const btn = document.createElement('button');
    btn.textContent = cat;
    btn.className = `pool-tab-btn ${i === 0 ? 'active' : ''}`;
    btn.onclick = () => {
      document.querySelectorAll('#poolTabs .pool-tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderPool(players.filter(p => p.category === cat));
    };
    tabs.appendChild(btn);
  });
}


function renderPool(groupedPlayers) {
  const container = document.getElementById('poolContainer');
  container.innerHTML = '';

  const list = document.createElement('ul');
  list.className = 'pool-list';

  groupedPlayers.forEach(player => {
    const li = document.createElement('li');
    li.innerHTML = `
      <span><strong>${(player.name || '').toUpperCase()}</strong> (${(player.role || '').toUpperCase()})</span>
      <span>₹${player.baseprice} | ID: ${String(player.category).toUpperCase()}${player.id}</span>
    `;
    list.appendChild(li);
  });

  container.appendChild(list);
}
