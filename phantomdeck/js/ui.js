// 8. MODALE I RENDEROWANIE WIDOKÓW INTERFEJSU
    // =========================================================================
    function openRulesModal() {
      const modal = document.getElementById("rules-modal");
      if (modal) modal.classList.remove("hidden");
    }

    function closeRulesModal() {
      const modal = document.getElementById("rules-modal");
      if (modal) modal.classList.add("hidden");
    }

    function openDeckModal(purgeMode = false) {
      const modal = document.getElementById("deck-modal");
      const title = document.getElementById("deck-modal-title");
      const body = document.getElementById("deck-modal-body");
      if (!modal || !title || !body) return;

      title.textContent = purgeMode
        ? "🔥 Rytuał Wygnania — Wybierz kartę do trwałego usunięcia"
        : `🃏 Twoja Talia (${gameState.deck.length} / ${gameState.deckCapacity})`;

      if (gameState.deck.length === 0) {
        body.innerHTML = `<div class="col-span-full text-center text-xs text-purple-300/70 py-6">Talia jest obecnie pusta.</div>`;
      } else {
        body.innerHTML = gameState.deck.map((card, idx) => {
          const m = SUIT_META[card.suit];
          const fx = calculateCardEffects(card, 1);
          return `
            <div class="rounded-xl ${m.bgCard} border ${m.borderCard} p-3 flex flex-col justify-between space-y-2">
              <div class="flex items-center justify-between font-bold text-sm">
                <span>${card.rank}<span class="${m.colorText} ml-0.5">${m.symbol}</span></span>
                <span class="text-xs text-sky-300">${formatEnergyVal(fx.energyCost)}⚡</span>
              </div>
              <div class="text-[11px] text-purple-100/80 leading-snug">
                ${fx.summaryDetailed}
              </div>
              ${purgeMode ? `
                <button onclick="purgeCardAtIndex(${idx})" class="btn-tactile w-full py-1.5 rounded-lg bg-rose-700 hover:bg-rose-600 text-[11px] font-bold text-white">
                  Wygnaj kartę
                </button>
              ` : ""}
            </div>
          `;
        }).join("");
      }

      modal.classList.remove("hidden");
    }

    function closeDeckModal() {
      const modal = document.getElementById("deck-modal");
      if (modal) modal.classList.add("hidden");
    }

    function renderTopHud() {
      if (gameState.screen === "TITLE") return "";

      return `
        <header class="arcane-panel rounded-2xl px-4 py-3 mb-4 flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <button onclick="returnToTitle()" class="font-arcane text-sm md:text-base font-bold text-purple-200 hover:text-white">
              ♠ PHANTOM DECK
            </button>
            <span class="hidden sm:inline-block text-xs px-2.5 py-0.5 rounded-lg bg-purple-950/80 border border-purple-500/30 text-purple-300 font-bold">
              Krąg ${gameState.currentFloorIndex + 1} / ${TOTAL_FLOORS}
            </span>
            <span class="text-xs px-2.5 py-0.5 rounded-lg bg-rose-950/70 border border-rose-500/30 text-rose-200 font-bold">
              ⚔️ ${DIFFICULTY_LEVELS[gameState.difficulty].name}
            </span>
            ${gameState.activeCurses.length > 0 ? `
              <span title="${gameState.activeCurses.join(", ")}" class="text-xs px-2.5 py-0.5 rounded-lg bg-violet-950/70 border border-violet-400/30 text-violet-200 font-bold">
                ☠️ Klątwy: ${gameState.activeCurses.length}
              </span>
            ` : ""}
          </div>

          <div class="flex flex-wrap items-center gap-2 text-xs font-bold">
            <div id="hud-hp-text" class="px-3 py-1.5 rounded-xl bg-rose-950/75 border border-rose-500/40 text-rose-200">
              ❤️ ${gameState.hp} / ${gameState.maxHp}
            </div>
            <div class="px-3 py-1.5 rounded-xl bg-amber-950/75 border border-amber-400/40 text-amber-200">
              🪙 ${gameState.gold}
            </div>
            <div class="px-3 py-1.5 rounded-xl bg-purple-950/75 border border-purple-400/40 text-purple-200">
              🔮 ${gameState.scanPoints}
            </div>
            ${gameState.cloneTokens > 0 ? `
              <button onclick="gameState.cloneModeActive = !gameState.cloneModeActive; render();" class="px-3 py-1.5 rounded-xl border ${gameState.cloneModeActive ? "bg-fuchsia-900/90 border-fuchsia-300 text-white" : "bg-[#171029] border-purple-500/30 text-purple-300"}">
                🧬 ×${gameState.cloneTokens} (${gameState.cloneModeActive ? "AKTYWNY" : "WYŁ."})
              </button>
            ` : ""}
            <button onclick="openDeckModal(false)" class="btn-tactile px-3 py-1.5 rounded-xl bg-[#18102b] hover:bg-[#23173e] border border-purple-500/35 text-purple-100">
              🃏 Talia (${gameState.deck.length}/${gameState.deckCapacity})
            </button>
            <button onclick="openRulesModal()" class="btn-tactile px-3 py-1.5 rounded-xl bg-[#18102b] hover:bg-[#23173e] border border-purple-500/35 text-purple-100">
              📖 Zasady
            </button>
            <button onclick="gameState.soundEnabled = !gameState.soundEnabled; render();" class="btn-tactile px-2.5 py-1.5 rounded-xl bg-[#18102b] border border-purple-500/35 text-purple-200">
              ${gameState.soundEnabled ? "🔊" : "🔇"}
            </button>
          </div>
        </header>
      `;
    }

    function renderTitleScreen() {
      return `
        <div class="arcane-panel rounded-3xl p-7 md:p-12 max-w-3xl mx-auto mt-4 md:mt-10 text-center space-y-6 border border-purple-500/40">
          <div class="w-20 h-20 mx-auto rounded-2xl bg-gradient-to-br from-purple-900/80 to-indigo-950 border border-purple-400/45 flex items-center justify-center text-4xl text-purple-300 shadow-[0_0_30px_rgba(168,85,247,0.35)]">
            ♠
          </div>

          <div class="space-y-2">
            <h1 class="font-arcane text-3xl md:text-5xl font-bold tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-purple-200 via-fuchsia-200 to-amber-200">
              PHANTOM DECK
            </h1>
            <p class="font-serif-lore italic text-lg md:text-xl text-purple-200/85 max-w-xl mx-auto">
              Zeskanuj 20 fizycznych lub losowych kart, połącz widmowe mnożniki Pików i zejdź przez 15 Kręgów Otchłani. Mroczni Kupcy czekają w kręgach 4, 9 i 14.
            </p>
          </div>

          <div class="arcane-panel rounded-2xl p-4 text-left border border-purple-500/30">
            <label for="player-name" class="block font-arcane text-sm font-bold text-amber-200 mb-2">Imię gracza</label>
            <input
              id="player-name"
              type="text"
              maxlength="32"
              autocomplete="nickname"
              value="${escapeHtml(gameState.playerName)}"
              oninput="updatePlayerName(this.value)"
              placeholder="Wpisz swoje imię"
              class="w-full bg-[#0c0817] border border-purple-500/45 rounded-xl px-4 py-3 text-sm text-purple-100 placeholder:text-purple-300/45 focus:outline-none focus:border-amber-300"
            >
            <p id="player-name-error" class="text-xs text-rose-300 mt-2 ${gameState.playerName.trim() ? "hidden" : ""}">Wpisz imię, aby rozpocząć i zapisać wynik w rankingu.</p>
          </div>

          <div class="space-y-2 text-left">
            <div class="font-arcane text-sm font-bold text-amber-200">Wybierz poziom trudności</div>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              ${Object.entries(DIFFICULTY_LEVELS).map(([id, difficulty]) => {
                const isSelected = gameState.difficulty === id;
                return `
                  <button
                    type="button"
                    onclick="gameState.difficulty = '${id}'; render();"
                    aria-pressed="${isSelected}"
                    class="rounded-xl border p-3 text-left transition ${isSelected
                      ? "bg-amber-950/70 border-amber-300 text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.16)]"
                      : "bg-[#120b24] border-purple-500/30 text-purple-200 hover:border-purple-300/60"}"
                  >
                    <span class="block font-arcane text-sm font-bold">${difficulty.name}</span>
                    <span class="block mt-1 text-[11px] leading-snug opacity-80">${difficulty.effect}</span>
                    ${isSelected ? `<span class="block mt-2 text-[9px] font-bold tracking-widest text-amber-300">WYBRANO</span>` : ""}
                  </button>
                `;
              }).join("")}
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button id="start-expedition-button" onclick="startNewExpedition()" ${gameState.playerName.trim() ? "" : "disabled"} class="btn-tactile px-7 py-4 rounded-2xl bg-gradient-to-r from-purple-700 via-fuchsia-700 to-indigo-700 hover:from-purple-600 hover:to-indigo-600 disabled:opacity-40 disabled:cursor-not-allowed border border-purple-300/40 font-arcane text-sm md:text-base font-bold text-white shadow-xl">
              ⚔️ Rozpocznij Wyprawę
            </button>
            <button onclick="openRulesModal()" class="btn-tactile px-5 py-4 rounded-2xl bg-[#160f28] hover:bg-[#21163b] border border-purple-500/35 font-arcane text-xs md:text-sm font-bold text-purple-200">
              📖 Księga Rytuałów
            </button>
          </div>

          <section class="space-y-2 text-left" aria-labelledby="leaderboard-title">
            <div class="flex items-center justify-between gap-3">
              <h2 id="leaderboard-title" class="font-arcane text-sm font-bold text-amber-200">🏆 Ranking graczy</h2>
              <button onclick="refreshLeaderboard()" class="text-xs font-bold text-purple-200 hover:text-white underline underline-offset-2">Odśwież</button>
            </div>
            <div class="rounded-2xl bg-[#0d0818] border border-purple-500/25 p-3">
              ${leaderboardState.loading ? `<p class="text-xs text-purple-200/75">Ładowanie rankingu...</p>` : ""}
              ${leaderboardState.error ? `<p class="text-xs text-rose-300">${escapeHtml(leaderboardState.error)}</p>` : ""}
              ${!leaderboardState.loading && !leaderboardState.error && leaderboardState.players.length === 0
                ? `<p class="text-xs text-purple-200/75">Brak zapisanych wyników. Zagraj, aby pojawić się w rankingu.</p>`
                : ""}
              ${!leaderboardState.loading && !leaderboardState.error && leaderboardState.players.length > 0
                ? `<ol class="space-y-2">
                    ${leaderboardState.players.slice(0, 5).map((player, index) => {
                      const bestRun = player.bestRun || {};
                      return `
                        <li class="flex items-center justify-between gap-3 rounded-xl bg-purple-950/35 px-3 py-2 text-xs">
                          <div class="min-w-0">
                            <span class="font-bold text-purple-100">${index + 1}. ${escapeHtml(player.name)}</span>
                            <span class="block mt-0.5 text-[10px] text-purple-200/70">
                              ${escapeHtml(bestRun.difficulty || "—")} · wyprawy: ${escapeHtml(player.gamesPlayed)}
                            </span>
                          </div>
                          <div class="shrink-0 text-right">
                            <span class="font-bold text-amber-200">Krąg ${escapeHtml(bestRun.floorReached)} / ${TOTAL_FLOORS}</span>
                            <span class="block mt-0.5 text-[10px] text-purple-200/70">
                              Pokonani: ${escapeHtml(bestRun.enemiesDefeated)} · Obr.: ${escapeHtml(bestRun.damageDealt)} · Karty: ${escapeHtml(bestRun.cardsScanned)}
                            </span>
                          </div>
                        </li>
                      `;
                    }).join("")}
                  </ol>`
                : ""}
            </div>
          </section>
        </div>
      `;
    }

    function renderScannerSection(isInitialScan) {
      const target = isInitialScan ? STARTING_DECK_TARGET : gameState.deckCapacity;
      const progressPct = Math.min(100, Math.round((gameState.deck.length / target) * 100));
      const roi = getScanRoiNorm();

      return `
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <!-- Lewa kolumna: Kamera i skanowanie -->
          <div class="lg:col-span-7 arcane-panel rounded-2xl p-4 md:p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-purple-500/20 pb-3">
              <div>
                <h2 class="font-arcane text-base md:text-lg font-bold text-purple-200">
                  ${isInitialScan ? `🔮 Budowanie Talii Startowej (${gameState.deck.length} / ${STARTING_DECK_TARGET})` : `🔮 Ołtarz Skanowania (${gameState.deck.length} / ${gameState.deckCapacity})`}
                </h2>
                <p class="text-xs text-purple-300/75 mt-0.5">
                  ${isInitialScan
                    ? `Pozostało darmowych skanów startowych: ${gameState.freeInitialScans}`
                    : (gameState.cloneModeActive && gameState.cloneTokens > 0
                        ? "Tryb Klonowania aktywny — skanowanie duplikatu zużyje 2🔮."
                        : "Każda nowa unikalna karta kosztuje 1🔮.")}
                </p>
              </div>

              <div class="flex items-center gap-1.5">
                <button onclick="gameState.autoScanEnabled = !gameState.autoScanEnabled; render();" class="px-2.5 py-1.5 rounded-xl border text-xs font-bold ${gameState.autoScanEnabled ? "bg-emerald-950/80 border-emerald-400/50 text-emerald-200" : "bg-[#171029] border-purple-500/30 text-purple-300/70"}">
                  ${gameState.autoScanEnabled ? "⚡ Auto-Skan" : "✋ Ręczny"}
                </button>
                <button onclick="gameState.roiSizeMode = gameState.roiSizeMode === 'small' ? 'medium' : 'small'; render();" class="px-2.5 py-1.5 rounded-xl bg-[#171029] border border-purple-500/30 text-xs font-bold text-purple-200">
                  🎯 Kadr: ${gameState.roiSizeMode === "small" ? "Mały" : "Średni"}
                </button>
                <button onclick="switchCameraFacing()" class="px-2.5 py-1.5 rounded-xl bg-[#171029] border border-purple-500/30 text-xs font-bold text-purple-200">
                  🔄
                </button>
              </div>
            </div>

            <!-- Pasek postępu talii -->
            <div class="w-full h-2.5 rounded-full bg-[#0b0714] border border-purple-500/25 overflow-hidden">
              <div class="h-full bg-gradient-to-r from-purple-500 via-fuchsia-400 to-amber-300 transition-all duration-300" style="width: ${progressPct}%"></div>
            </div>

            <!-- Podgląd kamery z małą centralną ramką -->
            <div class="relative w-full aspect-video max-h-[340px] rounded-2xl bg-black border border-purple-500/35 overflow-hidden flex items-center justify-center">
              <video id="camera-video" autoplay playsinline muted class="w-full h-full object-cover ${gameState.cameraActive ? "" : "hidden"}"></video>

              ${gameState.cameraActive ? `
                <div class="pointer-events-none absolute inset-0 bg-black/55">
                  <div
                    class="absolute border-2 border-amber-300/90 rounded-xl shadow-[0_0_0_9999px_rgba(5,4,8,0.52)]"
                    style="left: ${roi.x * 100}%; top: ${roi.y * 100}%; width: ${roi.w * 100}%; height: ${roi.h * 100}%;"
                  >
                    <div class="absolute top-1.5 left-1.5 w-8 h-12 rounded border border-dashed border-purple-300/80 bg-purple-500/15"></div>
                  </div>
                </div>
                ${gameState.cvDebugCornerDataUrl ? `
                  <div class="pointer-events-none absolute top-2.5 right-2.5 z-10 bg-black/80 border border-purple-400/40 rounded-lg p-1 text-center">
                    <img src="${gameState.cvDebugCornerDataUrl}" alt="ROI" class="w-10 h-14 object-contain rounded bg-white/95" />
                    <div class="text-[9px] text-purple-200/80 font-bold mt-0.5">ROI</div>
                  </div>
                ` : ""}
                <div class="absolute bottom-2.5 left-3 right-3 z-10 flex flex-col gap-1.5 bg-black/75 backdrop-blur-sm px-3 py-2 rounded-xl border border-purple-500/30">
                  <div class="flex items-center justify-between text-xs font-bold">
                    <span id="cv-status-label" class="text-purple-100">${gameState.cvStatusText}</span>
                    <span id="cv-detected-badge" class="font-arcane text-amber-300">${gameState.cvDetectedLabel || "—"}</span>
                  </div>
                  <div class="w-full h-1.5 rounded-full bg-purple-950 overflow-hidden">
                    <div id="cv-lock-bar" class="h-full bg-amber-400 transition-all duration-75" style="width: ${Math.round(gameState.cvLockProgress * 100)}%"></div>
                  </div>
                </div>
              ` : `
                <div class="p-6 text-center space-y-3">
                  <div class="text-3xl">📷</div>
                  <p class="text-xs md:text-sm text-purple-200/80">${gameState.cvStatusText}</p>
                  <button onclick="startCameraStream()" class="btn-tactile px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-600 text-xs font-bold text-white">
                    Włącz kamerę
                  </button>
                </div>
              `}
            </div>

            ${gameState.scanErrorMsg ? `
              <div class="p-3 rounded-xl bg-rose-950/80 border border-rose-500/50 text-xs font-semibold text-rose-200">
                ⚠️ ${gameState.scanErrorMsg}
              </div>
            ` : ""}

            ${gameState.pendingReplacementCard ? `
              <div class="p-3.5 rounded-xl bg-amber-950/80 border border-amber-400/50 space-y-2.5">
                <div class="text-xs font-bold text-amber-200">
                  Talia osiągnęła limit (${gameState.deckCapacity} kart)! Wybierz kartę z talii do zastąpienia przez <strong>${gameState.pendingReplacementCard.rank}${SUIT_META[gameState.pendingReplacementCard.suit].symbol}</strong>:
                </div>
                <div class="grid grid-cols-3 sm:grid-cols-5 gap-2 max-h-40 overflow-y-auto">
                  ${gameState.deck.map((c, i) => `
                    <button onclick="replaceCardInDeck(${i})" class="p-2 rounded-lg bg-[#120b24] hover:bg-rose-950 border border-purple-500/35 text-xs font-bold text-left">
                      ${c.rank}${SUIT_META[c.suit].symbol}
                    </button>
                  `).join("")}
                </div>
                <button onclick="cancelReplacementCard()" class="px-3 py-1 rounded-lg bg-black/50 text-xs text-purple-200">Anuluj dodanie</button>
              </div>
            ` : ""}

            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <button onclick="captureManualCameraScan()" class="btn-tactile px-4 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-600 border border-purple-400/40 text-xs font-bold text-white">
                  📸 Zeskanuj teraz
                </button>
                <button onclick="undoLastScannedCard()" ${gameState.deck.length === 0 ? "disabled" : ""} class="btn-tactile px-3.5 py-2.5 rounded-xl bg-[#18102b] disabled:opacity-40 border border-purple-500/30 text-xs font-bold text-purple-200">
                  ↩ Cofnij ostatnią
                </button>
              </div>

              ${!isInitialScan ? `
                <button onclick="advanceFloorAfterNonCombat()" class="btn-tactile px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-xs font-bold text-white">
                  Dalej na mapę ➔
                </button>
              ` : ""}
            </div>
          </div>

          <!-- Prawa kolumna: Skaner Symulowany i podgląd talii -->
          <div class="lg:col-span-5 arcane-panel rounded-2xl p-4 md:p-5 space-y-4">
            <div class="border-b border-purple-500/20 pb-3">
              <h3 class="font-arcane text-xs md:text-sm font-bold text-amber-300">🎛️ Skaner Symulowany (Szybki Test / Brak Kart)</h3>
              <p class="text-xs text-purple-300/75 mt-1">Wybierz kolor i rangę, aby dodać kartę bezpośrednio do talii.</p>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-[11px] font-bold text-purple-300/80 mb-1">Kolor (Suit)</label>
                <select onchange="gameState.simSuit = this.value; render();" class="w-full bg-[#0c0817] border border-purple-500/35 rounded-xl px-3 py-2 text-xs font-bold text-purple-100">
                  ${SUITS.map(s => `<option value="${s}" ${gameState.simSuit === s ? "selected" : ""}>${SUIT_META[s].symbol} ${SUIT_META[s].label} (${SUIT_META[s].role})</option>`).join("")}
                </select>
              </div>
              <div>
                <label class="block text-[11px] font-bold text-purple-300/80 mb-1">Ranga (Rank)</label>
                <select onchange="gameState.simRank = this.value; render();" class="w-full bg-[#0c0817] border border-purple-500/35 rounded-xl px-3 py-2 text-xs font-bold text-purple-100">
                  ${RANKS.map(r => `<option value="${r}" ${gameState.simRank === r ? "selected" : ""}>${r} (${RANK_NAMES_PL[r]} • ${formatEnergyVal(getCardEnergyCost(r))}⚡)</option>`).join("")}
                </select>
              </div>
            </div>

            <div class="p-3.5 rounded-xl bg-[#0e091b] border border-purple-500/25 flex items-center justify-between">
              <div>
                <div class="font-arcane text-sm font-bold text-white">
                  ${gameState.simRank} <span class="${SUIT_META[gameState.simSuit].colorText}">${SUIT_META[gameState.simSuit].symbol}</span>
                </div>
                <div class="text-xs text-purple-200/80 mt-0.5">
                  ${calculateCardEffects({ suit: gameState.simSuit, rank: gameState.simRank }, 1).summaryDetailed}
                </div>
              </div>
              <button onclick="handleScannedCardCandidate(gameState.simSuit, gameState.simRank)" class="btn-tactile px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 text-xs font-bold text-white shrink-0">
                + Dodaj
              </button>
            </div>

            <!-- Szybkie losowanie kart do talii -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button onclick="addRandomCardToDeck()" class="btn-tactile px-3.5 py-2.5 rounded-xl bg-purple-900/75 hover:bg-purple-800/85 border border-purple-400/40 text-xs font-bold text-purple-100">
                🎲 Losuj 1 kartę ${isInitialScan ? "(Darmowe)" : "(1🔮)"}
              </button>
              <button onclick="fillRemainingDeckRandomly()" class="btn-tactile px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-fuchsia-700 to-indigo-700 hover:from-fuchsia-600 hover:to-indigo-600 border border-fuchsia-400/40 text-xs font-bold text-white">
                ✨ Wylosuj wszystkie brakujące (${Math.max(0, target - gameState.deck.length)})
              </button>
            </div>

            <div class="space-y-2">
              <div class="text-xs font-bold text-purple-200/85">Karty w talii (${gameState.deck.length}):</div>
              <div class="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-[250px] overflow-y-auto pr-1">
                ${gameState.deck.map(card => {
                  const m = SUIT_META[card.suit];
                  const fx = calculateCardEffects(card, 1);
                  return `
                    <div class="rounded-xl ${m.bgCard} border ${m.borderCard} p-2 text-xs">
                      <div class="flex items-center justify-between font-bold">
                        <span>${card.rank}<span class="${m.colorText}">${m.symbol}</span></span>
                        <span class="text-[10px] text-sky-300">${formatEnergyVal(fx.energyCost)}⚡</span>
                      </div>
                      <div class="text-[10px] text-purple-100/75 mt-1 truncate">
                        ${fx.isSpade ? `×${fx.spadeMultiplier}` : `${fx.rawDamage} obr.`}
                      </div>
                    </div>
                  `;
                }).join("")}
              </div>
            </div>
          </div>
        </div>
      `;
    }

    function renderMapScreen() {
      return `
        <div class="border-t border-b border-purple-500/35 bg-[#090612]/90 px-4 py-6 md:px-8 md:py-7 space-y-6">
          <div class="flex flex-col items-center text-center border-b border-purple-500/20 pb-4 space-y-1">
            <h2 class="font-arcane text-lg md:text-2xl font-bold tracking-wider text-purple-200">🗺️ Mapa ${TOTAL_FLOORS} Kręgów Otchłani</h2>
            <p class="text-xs text-purple-300/70">
              Krąg ${gameState.currentFloorIndex + 1} / ${TOTAL_FLOORS} • Pokonani wrogowie: <span class="text-purple-100 font-bold">${gameState.stats.enemiesDefeated}</span>
            </p>
          </div>

          <div class="relative max-w-5xl mx-auto">
            <!-- Centralna pionowa linia łącząca kręgi -->
            <div class="pointer-events-none absolute top-4 bottom-4 left-1/2 -translate-x-1/2 w-px bg-gradient-to-b from-amber-400/50 via-purple-500/35 to-rose-500/40"></div>

            <div class="space-y-4">
              ${gameState.map.map((floorObj, idx) => {
                const isCurrent = idx === gameState.currentFloorIndex && !floorObj.completed;
                const isPast = floorObj.completed;
                const hasThreeChoices = floorObj.choices.length === 3;
                return `
                  <div id="dungeon-floor-${idx}" class="relative z-10 flex flex-col items-center text-center py-2.5 px-2 transition scroll-mt-8 ${hasThreeChoices ? "w-full" : "max-w-2xl mx-auto w-full"} ${isCurrent ? "opacity-100" : isPast ? "opacity-55" : "opacity-45"}">
                    <!-- Mały nagłówek kręgu i status -->
                    <div class="inline-flex items-center gap-2 px-2.5 py-0.5 mb-2 bg-[#07050d] border ${isCurrent ? "border-amber-400/70" : "border-purple-500/25"} text-[10px] tracking-widest uppercase">
                      <span class="font-arcane text-purple-300/85">Krąg ${floorObj.floor}</span>
                      ${isCurrent
                        ? `<span class="text-amber-300 font-bold">• Jesteś tutaj</span>`
                        : isPast
                          ? `<span class="text-emerald-400 font-bold">• Ukończony</span>`
                          : ""}
                    </div>

                    <!-- Wyśrodkowane ścieżki wyboru -->
                    <div class="${hasThreeChoices ? "grid grid-cols-3 gap-2 sm:gap-3 w-full" : "flex flex-wrap items-stretch justify-center gap-3 w-full"}">
                      ${floorObj.choices.map(ch => `
                        <button
                          onclick="selectMapChoice(${idx}, '${ch.id}')"
                          ${!isCurrent ? "disabled" : ""}
                          class="btn-tactile border flex items-center gap-3 transition ${hasThreeChoices
                            ? "min-w-0 max-w-none w-full flex-col text-center px-1.5 py-3 md:flex-row md:text-left md:px-4"
                            : "px-4 py-3 text-left min-w-[215px] max-w-[260px] flex-1"} ${
                            isCurrent
                              ? "bg-[#150e26] hover:bg-[#21153b] border-amber-400/65 shadow-[0_0_18px_rgba(251,191,36,0.12)] cursor-pointer"
                              : "bg-[#0d0917] border-purple-500/25 cursor-not-allowed"
                          }"
                        >
                          <span class="text-lg md:text-xl shrink-0">${ch.icon}</span>
                          <div class="min-w-0">
                            <div class="font-arcane ${hasThreeChoices ? "text-[10px] md:text-sm whitespace-normal leading-tight" : "text-xs md:text-sm truncate"} font-bold text-white">${ch.name}</div>
                            <div class="${hasThreeChoices ? "text-[9px] sm:text-[10px] md:text-[11px]" : "text-[11px]"} text-purple-200/70 leading-snug">${ch.desc}</div>
                          </div>
                        </button>
                      `).join("")}
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </div>
        </div>
      `;
    }

    function renderCombatScreen() {
      const c = gameState.combat;
      if (!c) return "";
      const enemy = c.enemy;
      const enemyHpPct = Math.max(0, Math.min(100, Math.round((enemy.hp / enemy.maxHp) * 100)));

      return `
        <div class="space-y-4">
          <!-- Górny pasek: Przeciwnik oraz Status gracza / Mnożnik Pika / Dziennik -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <!-- Przeciwnik -->
            <div id="enemy-card-box" class="lg:col-span-6 relative arcane-panel rounded-2xl p-4 md:p-5 border border-rose-500/35 flex flex-col justify-between space-y-3 ${c.enemyDeathAnimation ? "enemy-death" : c.enemyAttackAnimation ? "enemy-lunge" : c.enemyHitAnimation ? "enemy-hit-flash" : ""}">
              <div class="flex items-start justify-between gap-3">
                <div class="flex items-center gap-3">
                  <div class="w-14 h-14 rounded-2xl bg-rose-950/60 border border-rose-500/40 flex items-center justify-center text-3xl">
                    ${enemy.icon}
                  </div>
                  <div>
                    <div class="font-arcane text-base md:text-lg font-bold text-white">${enemy.name}</div>
                    <div class="text-xs text-rose-200/80">
                      Intencja ataku: <strong>${enemy.baseDamage} obr.</strong>
                      ${enemy.block > 0 ? ` • 🛡️ Blok: <strong>${enemy.block}</strong>` : ""}
                    </div>
                    ${enemy.isBoss ? `<div class="text-[10px] text-orange-300 mt-1">🔥 Wypala losową kartę po każdym dobraniu.</div>` : ""}
                  </div>
                </div>

                <div class="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                  ${enemy.poison > 0 ? `<span class="px-2.5 py-1 rounded-lg bg-emerald-950 border border-emerald-500/40 text-emerald-300">🧪 ${enemy.poison}</span>` : ""}
                  ${enemy.weakTurns > 0 ? `<span class="px-2.5 py-1 rounded-lg bg-amber-950 border border-amber-500/40 text-amber-300">💫 Osłab. (${enemy.weakTurns}t)</span>` : ""}
                  ${enemy.stunned ? `<span class="px-2.5 py-1 rounded-lg bg-purple-950 border border-purple-400/50 text-purple-200">💫 Ogłuszony</span>` : ""}
                </div>
              </div>

              <div class="space-y-1">
                <div class="flex justify-between text-xs font-bold text-rose-200">
                  <span>HP Przeciwnika</span>
                  <span>${enemy.hp} / ${enemy.maxHp}</span>
                </div>
                <div class="w-full h-3 rounded-full bg-black/70 border border-rose-500/30 overflow-hidden">
                  <div class="h-full bg-gradient-to-r from-rose-600 to-red-400 transition-all duration-300" style="width: ${enemyHpPct}%"></div>
                </div>
              </div>
            </div>

            <!-- Status gracza, aktywny mnożnik Pika i dziennik -->
            <div id="player-status-box" class="lg:col-span-6 relative arcane-panel rounded-2xl p-4 md:p-5 flex flex-col justify-between space-y-3 ${c.playerHitAnimation ? "player-impact" : ""}">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <span id="player-block-badge" class="px-3 py-1 rounded-xl bg-sky-950/80 border border-sky-500/40 text-xs font-bold text-sky-300">
                    🛡️ Blok: ${c.block}
                  </span>
                  <span class="px-3 py-1 rounded-xl ${c.spadeMultiplier > 1 ? "bg-purple-800/80 border-purple-300 text-white shadow-[0_0_16px_rgba(168,85,247,0.65)]" : "bg-[#150e26] border-purple-500/30 text-purple-300/75"} border text-xs font-bold">
                    ♠ Mnożnik ataku: ×${c.spadeMultiplier}
                  </span>
                </div>

                <div class="text-xs font-bold text-purple-300/80">
                  Tura ${c.turn} • Dobieranie: ${c.drawPile.length} • Odrzut: ${c.discardPile.length}
                </div>
              </div>

              <div class="bg-[#090612]/90 border border-purple-500/20 rounded-xl p-2.5 h-28 overflow-y-auto space-y-1 text-xs">
                ${c.logs.map((entry, idx) => `
                  <div class="${idx === 0 ? "text-purple-100 font-semibold" : "text-purple-300/65"}">${entry}</div>
                `).join("")}
              </div>
              ${c.lastBurnedCard ? `
                <div class="boss-burn-notice rounded-xl border border-orange-400/50 bg-orange-950/70 px-3 py-2 flex items-center justify-center gap-3 text-xs font-bold text-orange-200" aria-live="polite">
                  <div class="burned-card ${SUIT_META[c.lastBurnedCard.suit].bgCard} ${SUIT_META[c.lastBurnedCard.suit].borderCard}" aria-hidden="true">
                    <span>${c.lastBurnedCard.rank}</span>
                    <span class="${SUIT_META[c.lastBurnedCard.suit].colorText}">${SUIT_META[c.lastBurnedCard.suit].symbol}</span>
                  </div>
                  <span>🔥 Malakor wypala ${c.lastBurnedCard.rank}${SUIT_META[c.lastBurnedCard.suit].symbol} z Twojej ręki!</span>
                </div>
              ` : ""}
            </div>
          </div>

          <!-- Środek nad ręką: przycisk przetasowania ręki z talią po środku -->
          <div class="flex items-center justify-center">
            <button
              onclick="reshuffleHandWithDeck()"
              ${c.isEnemyTurn || gameState.isPlayingCardAnim || c.energy + 1e-6 < 1 || c.hand.length === 0 ? "disabled" : ""}
              class="btn-tactile px-5 py-2.5 rounded-2xl bg-[#1c1333] hover:bg-[#281b48] disabled:opacity-40 border border-purple-400/40 font-arcane text-xs md:text-sm font-bold text-purple-100 shadow-lg"
            >
              🔀 Przetasuj rękę z talią (1⚡)
            </button>
          </div>

          <!-- Karty na ręce gracza -->
          <div class="grid ${c.hand.length <= 3 ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-2 md:grid-cols-4"} gap-3 md:gap-4">
            ${c.hand.length === 0
              ? `<div class="col-span-full py-10 text-center text-xs md:text-sm text-purple-300/70 arcane-panel rounded-2xl">Brak kart na ręce. Przetasuj talię lub zakończ turę.</div>`
              : c.hand.map((card, idx) => {
                  const meta = SUIT_META[card.suit];
                  const fx = calculateCardEffects(card, c.spadeMultiplier);
                  const canAfford = (c.energy + 1e-6 >= fx.energyCost) && !c.isEnemyTurn && !gameState.isPlayingCardAnim;
                  return `
                    <button
                      id="hand-card-${idx}"
                      onclick="playCardFromHand(${idx})"
                      ${!canAfford ? "disabled" : ""}
                      class="tarot-card card-enter rounded-2xl ${meta.bgCard} border ${canAfford ? meta.borderCard : "border-purple-900/50 opacity-45"} p-4 text-left flex flex-col justify-between min-h-[192px] shadow-xl"
                    >
                      <div class="flex items-center justify-between">
                        <span class="font-arcane font-bold text-lg md:text-xl text-white">
                          ${card.rank}<span class="${meta.colorText} ml-1">${meta.symbol}</span>
                        </span>
                        <span class="px-2.5 py-0.5 rounded-lg bg-black/65 border border-sky-500/40 text-xs font-bold text-sky-300">
                          ${formatEnergyVal(fx.energyCost)}⚡
                        </span>
                      </div>

                      <div class="my-2 text-center">
                        <span class="text-3xl ${meta.colorText}">${meta.symbol}</span>
                        ${!fx.isSpade ? `
                          <div class="font-arcane text-sm font-bold mt-1 ${fx.isBoosted ? "text-amber-300" : "text-white"}">
                            ${fx.finalDamage} OBR. ${fx.isBoosted ? `(×${c.spadeMultiplier})` : ""}
                          </div>
                        ` : `
                          <div class="font-arcane text-xs font-bold mt-1 text-purple-300">
                            MNOŻNIK ${c.spadeMultiplier > 1 ? `×${c.spadeMultiplier} → ` : ""}×${Number((c.spadeMultiplier * fx.spadeMultiplier).toFixed(4))}
                          </div>
                        `}
                      </div>

                      <div class="text-xs text-purple-100/85 leading-snug border-t border-white/10 pt-2">
                        ${fx.summaryShort}
                      </div>
                    </button>
                  `;
                }).join("")}
          </div>

          <!-- Dolny prawy bok: Energia obok przycisku ZAKOŃCZ TURĘ -->
          <div class="flex flex-wrap items-center justify-end gap-3 pt-1">
            <div class="px-4 py-2 rounded-2xl bg-sky-950/80 border border-sky-500/45 flex items-center gap-2.5 shadow-lg">
              <span class="text-base">⚡</span>
              <div class="leading-tight">
                <div class="text-[10px] uppercase tracking-wider text-sky-300/80 font-bold">Energia</div>
                <div class="font-arcane font-bold text-sm md:text-base text-white">${formatEnergyVal(c.energy)} / ${gameState.maxEnergy}</div>
              </div>
            </div>

            <button
              onclick="endPlayerTurn()"
              ${c.isEnemyTurn || gameState.isPlayingCardAnim ? "disabled" : ""}
              class="btn-tactile py-3.5 px-6 rounded-2xl bg-gradient-to-r from-purple-700 to-indigo-700 hover:from-purple-600 hover:to-indigo-600 disabled:opacity-40 border border-purple-400/45 text-white font-arcane font-bold text-xs md:text-sm shadow-lg"
            >
              ${c.isEnemyTurn ? "⏳ Ruch wroga..." : "ZAKOŃCZ TURĘ ➔"}
            </button>
          </div>
        </div>
      `;
    }

    function renderShopScreen() {
      return `
        <div class="arcane-panel rounded-2xl p-5 md:p-6 space-y-5">
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-purple-500/20 pb-3">
            <div>
              <h2 class="font-arcane text-base md:text-xl font-bold text-amber-300">🛒 Mroczny Kupiec</h2>
              <p class="text-xs md:text-sm text-purple-300/75">Ulepszenia kumulują się do końca wyprawy; część z nich można kupować ponownie w kolejnych sklepach.</p>
            </div>
            <button onclick="advanceFloorAfterNonCombat()" class="btn-tactile px-4 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-600 text-xs font-bold text-white">
              Opuść sklep ➔
            </button>
          </div>

          <div class="rounded-xl bg-purple-950/40 border border-purple-500/25 px-4 py-3 text-xs text-purple-100/85">
            Ulepszenia wyprawy: +${gameState.bonusHandSize} karta na turę · obrażenia ×${gameState.baseDamageMultiplier.toFixed(2)} · złoto ×${gameState.baseGoldMultiplier.toFixed(2)} · leczenie ×${gameState.healingMultiplier.toFixed(2)} · limit HP ${gameState.maxHp}
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            ${gameState.shopStock.map(item => {
              const isUnavailable = item.id === "potion" && gameState.hp >= gameState.maxHp;
              const canBuy = !item.bought && !isUnavailable && gameState.gold >= item.cost;
              return `
                <div class="rounded-2xl bg-[#120c22] border border-purple-500/30 p-4 flex flex-col justify-between space-y-4">
                  <div class="space-y-1.5">
                    <div class="flex items-center justify-between">
                      <span class="text-2xl">${item.icon}</span>
                      <span class="px-2.5 py-0.5 rounded-lg bg-amber-950/80 border border-amber-400/40 text-xs font-bold text-amber-300">${item.cost}🪙</span>
                    </div>
                    <div class="font-arcane text-sm font-bold text-white">${item.name}</div>
                    <p class="text-xs text-purple-200/80 leading-relaxed">${item.desc}</p>
                  </div>

                  <button
                    onclick="buyShopItem('${item.id}')"
                    ${!canBuy ? "disabled" : ""}
                    class="btn-tactile w-full py-2.5 rounded-xl ${item.bought ? "bg-emerald-950/60 text-emerald-300 border border-emerald-500/30" : "bg-gradient-to-r from-amber-600 to-orange-600 disabled:opacity-40 text-white"} text-xs font-bold"
                  >
                    ${item.bought ? "✓ Zakupiono" : "Kup przedmiot"}
                  </button>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      `;
    }

    function renderCurseScreen() {
      const curse = gameState.pendingCurse;
      if (!curse) {
        return `
          <div class="arcane-panel rounded-2xl p-6 text-center space-y-4">
            <p class="text-sm text-rose-200">Nie udało się wylosować klątwy.</p>
            <button onclick="advanceFloorAfterNonCombat()" class="btn-tactile px-5 py-3 rounded-xl bg-purple-700 text-sm font-bold text-white">
              Wróć na mapę
            </button>
          </div>
        `;
      }

      return `
        <div class="arcane-panel rounded-3xl p-7 md:p-10 max-w-2xl mx-auto text-center space-y-6 border border-violet-400/40">
          <div class="text-5xl">${curse.icon}</div>
          <div class="space-y-2">
            <h2 class="font-arcane text-xl md:text-3xl font-bold text-violet-200">Pokój Klątw</h2>
            <p class="text-xs md:text-sm text-purple-200/75">Mrok proponuje losowy pakt. Możesz go przyjąć albo odejść bez konsekwencji.</p>
          </div>
          <div class="rounded-2xl bg-[#0d0818] border border-violet-400/35 p-5 text-left space-y-4">
            <h3 class="font-arcane text-lg md:text-xl font-bold text-rose-200">${curse.icon} ${curse.name}</h3>
            <div class="space-y-2 text-sm">
              <p class="text-emerald-200"><span class="font-bold">Zyskasz:</span> ${curse.benefit}</p>
              <p class="text-rose-200"><span class="font-bold">Cena:</span> ${curse.cost}</p>
            </div>
          </div>
          <div class="flex flex-col sm:flex-row items-stretch justify-center gap-3">
            <button onclick="resolveCurse(true)" class="btn-tactile px-6 py-3.5 rounded-xl bg-gradient-to-r from-violet-700 to-fuchsia-700 border border-violet-300/40 font-arcane text-sm font-bold text-white">
              ☠️ Przyjmij klątwę
            </button>
            <button onclick="resolveCurse(false)" class="btn-tactile px-6 py-3.5 rounded-xl bg-[#160f28] hover:bg-[#21163b] border border-purple-500/35 font-arcane text-sm font-bold text-purple-200">
              Odrzuć i wróć na mapę
            </button>
          </div>
        </div>
      `;
    }

    function renderRestScreen() {
      const healPreview = Math.min(gameState.maxHp - gameState.hp, Math.round(gameState.maxHp * 0.35 * gameState.healingMultiplier));
      return `
        <div class="arcane-panel rounded-2xl p-6 md:p-8 max-w-2xl mx-auto text-center space-y-6">
          <div class="text-4xl">🔥</div>
          <div class="space-y-1.5">
            <h2 class="font-arcane text-lg md:text-2xl font-bold text-amber-300">Widmowe Ognisko</h2>
            <p class="text-xs md:text-sm text-purple-200/80">Wybierz jeden rytuał przed zejściem głębiej w Otchłań.</p>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button onclick="restHealAction()" ${healPreview <= 0 ? "disabled" : ""} class="btn-tactile p-5 rounded-2xl bg-rose-950/50 hover:bg-rose-900/60 disabled:opacity-40 border border-rose-500/40 text-left space-y-1">
              <div class="font-arcane text-sm font-bold text-rose-300">❤️ Ogrzej Ciało</div>
              <div class="text-xs text-rose-100/85">Przywraca około ${healPreview} HP.</div>
            </button>
            <button onclick="restGainScanPoint()" class="btn-tactile p-5 rounded-2xl bg-purple-950/60 hover:bg-purple-900/70 border border-purple-400/40 text-left space-y-1">
              <div class="font-arcane text-sm font-bold text-purple-200">🔮 Medytacja Nad Kartami</div>
              <div class="text-xs text-purple-100/85">Zyskujesz +2 Punkty Skanowania.</div>
            </button>
          </div>
        </div>
      `;
    }

    function renderEndScreen(isVictory) {
      return `
        <div class="${isVictory ? "" : "fixed inset-0 z-[85] flex items-center justify-center bg-black/90 backdrop-blur-md p-4"}">
        <div class="arcane-panel rounded-3xl p-7 md:p-10 max-w-xl w-full mx-auto text-center space-y-5 ${isVictory ? "" : "death-screen-panel"}">
          <div class="text-5xl">${isVictory ? "👑" : "💀"}</div>
          <h2 class="font-arcane text-2xl md:text-3xl font-bold ${isVictory ? "text-amber-300" : "text-rose-400"}">
            ${isVictory ? "Zwycięstwo nad Otchłanią!" : "Poległeś w Mroku"}
          </h2>
          <p class="text-xs md:text-sm text-purple-200/80">
            ${isVictory
              ? "Malakor, Suweren Cienia został pokonany, a Twoja talia zapisała się w legendach."
              : "Twój widmowy płomień zgasł. Zbierz 20 nowych kart i spróbuj ponownie."}
          </p>

          <div class="grid grid-cols-3 gap-2.5 text-xs bg-[#0d0818] p-4 rounded-2xl border border-purple-500/25">
            <div>
              <div class="text-purple-300/70">Pokonani</div>
              <div class="font-arcane text-base font-bold text-white mt-0.5">${gameState.stats.enemiesDefeated}</div>
            </div>
            <div>
              <div class="text-purple-300/70">Obrażenia</div>
              <div class="font-arcane text-base font-bold text-rose-300 mt-0.5">${gameState.stats.damageDealt}</div>
            </div>
            <div>
              <div class="text-purple-300/70">Zeskanowane</div>
              <div class="font-arcane text-base font-bold text-amber-300 mt-0.5">${gameState.stats.cardsScanned}</div>
            </div>
          </div>

          <div class="space-y-2" aria-live="polite">
            ${gameState.runSaveStatus === "saving" ? `<p class="text-xs text-amber-200">Zapisywanie wyniku w leadboard.json...</p>` : ""}
            ${gameState.runSaveStatus === "saved" ? `<p class="text-xs text-emerald-300">Wynik zapisano w rankingu.</p>` : ""}
            ${gameState.runSaveStatus === "error" ? `
              <p class="text-xs text-rose-300">Nie udało się zapisać wyniku: ${escapeHtml(gameState.runSaveError)}</p>
              <button onclick="saveRunToLeaderboard()" class="btn-tactile px-4 py-2 rounded-xl bg-rose-900/70 border border-rose-400/40 text-xs font-bold text-rose-100">
                Spróbuj zapisać ponownie
              </button>
            ` : ""}
          </div>

          <button onclick="${isVictory ? "startNewExpedition()" : "returnToTitle()"}" class="btn-tactile px-6 py-3.5 rounded-2xl bg-gradient-to-r from-purple-700 to-indigo-700 font-arcane text-sm font-bold text-white">
            ${isVictory ? "🔄 Nowa Wyprawa" : "↩ Wróć do menu głównego"}
          </button>
        </div>
        </div>
      `;
    }

    function render() {
      const app = document.getElementById("app");
      if (!app) return;

      let bodyHtml = "";
      if (gameState.screen === "TITLE") {
        bodyHtml = renderTitleScreen();
      } else if (gameState.screen === "INIT_SCAN") {
        bodyHtml = renderScannerSection(true);
      } else if (gameState.screen === "SCAN_ROOM") {
        bodyHtml = renderScannerSection(false);
      } else if (gameState.screen === "MAP") {
        bodyHtml = renderMapScreen();
      } else if (gameState.screen === "COMBAT") {
        bodyHtml = renderCombatScreen();
      } else if (gameState.screen === "SHOP") {
        bodyHtml = renderShopScreen();
      } else if (gameState.screen === "REST") {
        bodyHtml = renderRestScreen();
      } else if (gameState.screen === "CURSE") {
        bodyHtml = renderCurseScreen();
      } else if (gameState.screen === "VICTORY") {
        bodyHtml = renderEndScreen(true);
      } else if (gameState.screen === "DEFEAT") {
        bodyHtml = renderEndScreen(false);
      }

      const isLowHealth = gameState.screen !== "TITLE"
        && gameState.screen !== "DEFEAT"
        && gameState.hp > 0
        && gameState.hp / gameState.maxHp <= 0.3;
      app.innerHTML = renderTopHud() + bodyHtml
        + (isLowHealth ? `<div class="low-health-overlay" aria-hidden="true"></div>` : "");
      if (gameState.screen === "MAP") {
        const currentFloorIndex = gameState.currentFloorIndex;
        requestAnimationFrame(() => {
          if (gameState.screen !== "MAP") return;
          const currentFloor = document.getElementById(`dungeon-floor-${currentFloorIndex}`);
          if (currentFloor) currentFloor.scrollIntoView({ behavior: "smooth", block: "center" });
        });
      }
      if (gameState.cameraActive) {
        attachStreamToVideoElement();
      }
    }

    window.addEventListener("DOMContentLoaded", () => {
      render();
      refreshLeaderboard();
    });
