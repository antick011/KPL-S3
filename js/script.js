// KPL Auction Portal: script.js
let playersData = [];
let currentPlayer = null;
let currentBid = 0;
let bidHistory = [];
let lastBidTeam = null;
let soldPlayers = [];
let sliderIntervalId = null;
let sliderRunning = false;
let nextIndex = 0; // index in playersData whose turn is next (follows JSON order)
let sliderStopTimeoutId = null;

function mapGradeToCategory(grade) {
  if (!grade) return 'B';
  return grade.toString().toUpperCase() === 'A' ? 'A' : 'B';
}

function categoryBasePrice(category) {
  return category === 'A' ? 100 : 50;
}

window.onload = async () => {
  try {
    const res = await fetch('data/players.json');
    const allPlayers = await res.json();

    // Load sold and unsold player data from localStorage
    soldPlayers = JSON.parse(localStorage.getItem('soldPlayers') || '[]');
    const soldIds = soldPlayers.map(p => p.id);
    const unsoldPlayers = JSON.parse(localStorage.getItem('unsoldPlayers') || '[]');
    // Build a map of unsold entries by id so we can apply halved baseprice when loading
    const unsoldMap = {};
    unsoldPlayers.forEach(u => { if (u && u.id) unsoldMap[u.id] = u; });

    // Include all players except sold ones.
    // Place players that are marked UNSOLD at the end of the array so they are selected only after others.
    const activePlayers = allPlayers.filter(p => !soldIds.includes(p.id));
    const notUnsold = activePlayers.filter(p => !unsoldMap[p.id]);
    const onlyUnsold = activePlayers.filter(p => unsoldMap[p.id]);

    const ordered = [...notUnsold, ...onlyUnsold];

    playersData = ordered.map(p => {
      const category = mapGradeToCategory(p.grade || p.category);
      const baseFromUnsold = unsoldMap[p.id] && Number(unsoldMap[p.id].baseprice);
      const baseprice = typeof baseFromUnsold === 'number' && !isNaN(baseFromUnsold) ? baseFromUnsold : categoryBasePrice(category);
      const original_baseprice = unsoldMap[p.id] ? (unsoldMap[p.id].original_baseprice || categoryBasePrice(category)) : undefined;
      return { ...p, category, baseprice, ...(original_baseprice ? { original_baseprice } : {}) };
    });

    localStorage.setItem('playersData', JSON.stringify(playersData)); // update local cache
  } catch (err) {
    console.error("Failed to load player data:", err);
  }
};

function searchPlayer() {
  // Search has been replaced by the slider UI. This function is kept for compatibility but disabled.
  alert('Search is disabled — use the slider to select players.');
}

function displayPlayerInCard(player) {
  if (!player) return;
  const imgElement = document.getElementById('playerImg');
  imgElement.onerror = () => { imgElement.src = 'assets/players/default.png'; };
  imgElement.src = `assets/players/${player.image}`;

  document.getElementById('playerName').textContent = (player.name || '').toUpperCase();
  document.getElementById('playerID').textContent = `${(player.category || '').toUpperCase()}${player.id}`;
  document.getElementById('playerRole').textContent = (player.role || '').toUpperCase();
  document.getElementById('playerFrom').textContent = (player.address || '-').toUpperCase();
  document.getElementById('playerPhone').textContent = (player.phone || '-').toString().toUpperCase();
  document.getElementById('playerBase').textContent = `₹${player.baseprice}`;

  document.getElementById('lastBidTeam').textContent = "-";
  document.getElementById('lastBidAmount').textContent = "-";
  document.getElementById('bidHistory').innerHTML = "";
}

function startSlider() {
  if (!playersData || playersData.length === 0) {
    alert('Player pool is empty.');
    return;
  }
  if (sliderRunning) return;
  sliderRunning = true;
  document.getElementById('startSliderBtn').disabled = true;
  // Stop is automatic after fixed duration (3s)

  // During sliding, show random players rapidly to give a 'roulette' feel
  sliderIntervalId = setInterval(() => {
    const rand = Math.floor(Math.random() * playersData.length);
    const preview = playersData[rand];
    // show preview only (do not change currentPlayer until stopped)
    displayPlayerInCard(preview);
  }, 80);

  // Auto-stop the slider after 3 seconds
  if (sliderStopTimeoutId) clearTimeout(sliderStopTimeoutId);
  sliderStopTimeoutId = setTimeout(() => {
    stopSlider();
  }, 3000);
}

function stopSlider() {
  if (!sliderRunning) return;
  sliderRunning = false;
  clearInterval(sliderIntervalId);
  if (sliderStopTimeoutId) {
    clearTimeout(sliderStopTimeoutId);
    sliderStopTimeoutId = null;
  }
  document.getElementById('startSliderBtn').disabled = false;

  // Final selection is completely random (no order)
  if (!playersData || playersData.length === 0) {
    alert('Player pool is empty.');
    return;
  }

  const rand = Math.floor(Math.random() * playersData.length);
  const player = playersData[rand];

  // set as current player (so bidding/unsold/sold applies)
  currentPlayer = player;
  currentBid = player.baseprice || player.base_price || 0;
  bidHistory = [];
  lastBidTeam = null;

  displayPlayerInCard(player);
}


function getNextBidAmount() {
  // New bidding increments:
  // - current bid < 500 : +20
  // - 500 <= current bid < 1000 : +50
  // - current bid >= 1000 : +100
  if (currentBid < 100) return currentBid + 10;
  if (currentBid < 500) return currentBid + 20;
  if (currentBid < 1000) return currentBid + 50;
  return currentBid + 100;
}

// Action history helpers for undo
function getActionHistory() {
  return JSON.parse(localStorage.getItem('actionHistory') || '[]');
}

function pushAction(action) {
  const history = getActionHistory();
  history.push(action);
  localStorage.setItem('actionHistory', JSON.stringify(history));
}

function setActionHistory(history) {
  localStorage.setItem('actionHistory', JSON.stringify(history));
}

function undoLastAction() {
  const history = getActionHistory();
  if (!history || history.length === 0) {
    alert('No actions to undo.');
    return;
  }

  const action = history.pop();
  setActionHistory(history);

  if (action.type === 'bid') {
    // restore previous UI bid state
    bidHistory = action.prevBidHistory || [];
    currentBid = action.prevCurrentBid || 0;
    lastBidTeam = action.prevLastBidTeam || null;
    // update DOM
    document.getElementById('lastBidTeam').textContent = lastBidTeam || '-';
    document.getElementById('lastBidAmount').textContent = currentBid || '-';
    const bidList = document.getElementById('bidHistory');
    bidList.innerHTML = '';
    (bidHistory || []).forEach(entry => {
      const li = document.createElement('li');
      li.innerHTML = `<span>${entry.team.toUpperCase()}</span><span>₹${entry.bid}</span>`;
      bidList.appendChild(li);
    });
    alert('Last bid undone.');
    return;
  }

  if (action.type === 'sold') {
    // restore soldPlayers and teamsData
    localStorage.setItem('soldPlayers', JSON.stringify(action.prevSoldPlayers || []));
    localStorage.setItem('teamsData', JSON.stringify(action.prevTeamsData || {}));
    alert('Last sale undone. Reloading to apply changes...');
    setTimeout(() => location.reload(), 300);
    return;
  }

  if (action.type === 'unsold') {
    // restore unsoldPlayers and playersData
    localStorage.setItem('unsoldPlayers', JSON.stringify(action.prevUnsoldPlayers || []));
    localStorage.setItem('playersData', JSON.stringify(action.prevPlayersData || []));
    alert('Last unsold action undone. Reloading to apply changes...');
    setTimeout(() => location.reload(), 300);
    return;
  }

  alert('Unknown action type — nothing undone.');
}

function placeBid(team) {
  if (!currentPlayer) {
    alert("Search a player first.");
    return;
  }
  // Determine candidate bid amount (first bid = base price; subsequent bids = incremented)
  const isFirstBid = (bidHistory.length === 0 && lastBidTeam === null);
  const candidateBid = isFirstBid ? currentBid : getNextBidAmount();

  // record action snapshot for undo (UI-only)
  pushAction({
    type: 'bid',
    prevCurrentBid: currentBid,
    prevLastBidTeam: lastBidTeam,
    prevBidHistory: Array.isArray(bidHistory) ? JSON.parse(JSON.stringify(bidHistory)) : []
  });

  // Load team data and enforce minimum-balance rule
  let teamData = JSON.parse(localStorage.getItem('teamsData') || "{}");
  if (!teamData[team]) {
    teamData[team] = { purse: 2000, players: [] };
  }

  const teamInfo = teamData[team];
  const playersBought = (teamInfo.players || []).length;
  // Prevent bidding if team already has 11 players
  if (playersBought >= 11) {
    alert(`${team} already has 11 players and cannot bid.`);
    return;
  }
  const remainingSlotsAfterBuy = Math.max(0, 11 - (playersBought + 1));
  const minRemainingBalance = remainingSlotsAfterBuy * 50; // reserve for remaining players

  if (teamInfo.purse < candidateBid) {
    alert(`${team} does not have enough purse to place this bid (needs ₹${candidateBid}).`);
    return;
  }

  if ((teamInfo.purse - candidateBid) < minRemainingBalance) {
    alert(`${team} must keep at least ₹${minRemainingBalance} for remaining players. Cannot bid ₹${candidateBid}.`);
    return;
  }

  // Accept the bid
  currentBid = candidateBid;
  lastBidTeam = team;

  document.getElementById('lastBidTeam').textContent = team;
  document.getElementById('lastBidAmount').textContent = currentBid;

  bidHistory.unshift({ team, bid: currentBid });
bidHistory = bidHistory.slice(0, 5); // Keep only the last 5 bids

const bidList = document.getElementById('bidHistory');
bidList.innerHTML = "";
bidHistory.forEach(entry => {
  const li = document.createElement('li');
    li.innerHTML = `<span>${entry.team.toUpperCase()}</span><span>₹${entry.bid}</span>`;
  bidList.appendChild(li);
});

}

function markPlayerAsSold() {
  if (!currentPlayer || !lastBidTeam) {
    alert("Cannot mark as sold without an active bid.");
    return;
  }

  // capture snapshots for undo
  const prevSoldPlayers = JSON.parse(localStorage.getItem('soldPlayers') || "[]");
  const prevTeamsData = JSON.parse(localStorage.getItem('teamsData') || "{}");

  const soldPlayer = {
    ...currentPlayer,
    sold_to: lastBidTeam,
    sold_price: currentBid
  };

  // Save to localStorage
  let soldList = JSON.parse(localStorage.getItem('soldPlayers') || "[]");
  soldList.push(soldPlayer);
  localStorage.setItem('soldPlayers', JSON.stringify(soldList));

  // push undo action containing previous sold/teams state
  pushAction({ type: 'sold', prevSoldPlayers: prevSoldPlayers, prevTeamsData: prevTeamsData });

  // Update team data
  let teamData = JSON.parse(localStorage.getItem('teamsData') || "{}");
  if (!teamData[lastBidTeam]) {
    teamData[lastBidTeam] = { purse: 2000, players: [] };
  }

  teamData[lastBidTeam].purse -= currentBid;
  teamData[lastBidTeam].players.push({
    name: soldPlayer.name,
    role: soldPlayer.role,
    price: soldPlayer.sold_price
  });
  localStorage.setItem('teamsData', JSON.stringify(teamData));

  // NOTE: do not remove the player from the pool. Keep them visible but record the sale.
  // Update soldPlayers and teams as above; do not modify playersData entries.
  showSoldModal(`${soldPlayer.name} sold to ${lastBidTeam} for ₹${currentBid}`, 'sold');
}

function showSoldModal(message, type) {
  const modal = document.getElementById('soldModal');
  const messageBox = document.getElementById('soldMessage');
  
  if (!modal || !messageBox) {
    console.error("Modal elements not found.");
    return;
  }

  messageBox.textContent = message;
  // style color by type
  if (type === 'unsold') {
    messageBox.style.color = '#dc2626'; // red
  } else if (type === 'sold') {
    messageBox.style.color = '#16a34a'; // green
  } else {
    messageBox.style.color = '#111827';
  }
  modal.style.display = 'flex'; // Show popup

  // Automatically hide after 2 seconds and then reload
  setTimeout(() => {
    modal.style.display = 'none';
    setTimeout(() => location.reload(), 300); // Slight delay before reload
  }, 2000);
}

function markPlayerAsUnsold() {
  if (!currentPlayer) {
    alert('No player selected to mark unsold.');
    return;
  }
  // Save snapshots for undo
  const prevUnsoldPlayers = JSON.parse(localStorage.getItem('unsoldPlayers') || '[]');
  const prevPlayersData = JSON.parse(localStorage.getItem('playersData') || '[]');

  // Save to unsold list in localStorage
  let unsoldList = JSON.parse(localStorage.getItem('unsoldPlayers') || '[]');
  // When a player is marked unsold, their base price becomes HALF (rounded down).
  const origBase = Number(currentPlayer.baseprice || currentPlayer.base_price || 0);
  const newBase = Math.floor(origBase / 2);
  const unsoldEntry = { ...currentPlayer, original_baseprice: origBase, baseprice: newBase, unsold_at: Date.now() };
  unsoldList.push(unsoldEntry);
  localStorage.setItem('unsoldPlayers', JSON.stringify(unsoldList));

  // push undo snapshot
  pushAction({ type: 'unsold', prevUnsoldPlayers: prevUnsoldPlayers, prevPlayersData: prevPlayersData });

  // Update the player in the active pool: set original_baseprice (if not set) and reduce baseprice
  // Find the player in playersData, update its baseprice and move it to the end
  const idx = playersData.findIndex(p => p.id === currentPlayer.id);
  if (idx !== -1) {
    const updated = {
      ...playersData[idx],
      original_baseprice: playersData[idx].original_baseprice || origBase,
      baseprice: newBase
    };
    // remove from current position
    playersData.splice(idx, 1);
    // append to the end so unsold players are selected only after all others
    playersData.push(updated);
    // adjust nextIndex if needed: if we removed an element before nextIndex, decrement nextIndex
    if (idx < nextIndex) {
      nextIndex = Math.max(0, nextIndex - 1);
    }
  } else {
    // if not found (shouldn't happen), just push the updated entry
    playersData.push({ ...currentPlayer, original_baseprice: origBase, baseprice: newBase });
  }
  localStorage.setItem('playersData', JSON.stringify(playersData));

  // Update currentPlayer and currentBid so UI reflects the new base immediately
  currentPlayer.baseprice = newBase;
  currentBid = newBase;

  showSoldModal(`${currentPlayer.name} marked UNSOLD — new base price: ₹${newBase}`, 'unsold');
}
