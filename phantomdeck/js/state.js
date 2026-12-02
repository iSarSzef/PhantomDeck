// 3. STAN GRY I GENEROWANIE 15 KRĘGÓW OTCHŁANI
    // =========================================================================
    function createInitialGameState(difficulty = "krupier", playerName = "") {
      return {
        screen: "TITLE",
        difficulty: DIFFICULTY_LEVELS[difficulty] ? difficulty : "krupier",
        playerName,
        runSaveStatus: null,
        runSaveError: null,
        soundEnabled: true,
        hp: 80,
        maxHp: 80,
        energy: 3,
        maxEnergy: 3,
        gold: 35,
        bonusHandSize: 0,
        baseDamageMultiplier: 1,
        baseGoldMultiplier: 1,
        healingMultiplier: 1,
        enemyDamageMultiplier: 0.8,
        activeCurses: [],
        vampirismActive: false,
        vampiricCardPlayPending: false,
        pendingCurse: null,
        scanPoints: 0,
        freeInitialScans: STARTING_DECK_TARGET,
        deckCapacity: STARTING_DECK_TARGET,
        cloneTokens: 0,
        cloneModeActive: false,
        deck: [],
        lastScannedCard: null,
        map: generateDungeonMap(),
        currentFloorIndex: 0,
        combat: null,
        isPlayingCardAnim: false,
        pendingReplacementCard: null,
        pendingScanCost: 1,
        scanErrorMsg: null,
        isScanning: false,
        cameraActive: false,
        cameraFacingMode: "environment",
        autoScanEnabled: true,
        roiSizeMode: "small",
        cvStatusText: "Oczekiwanie na kartę w małej ramce...",
        cvDetectedLabel: null,
        cvLockStartTs: 0,
        cvLockProgress: 0,
        cvCooldownUntilTs: 0,
        cvLastCandidateKey: null,
        cvDebugCardDataUrl: null,
        cvDebugCornerDataUrl: null,
        simSuit: "Pik",
        simRank: "A",
        shopStock: generateShopStock(),
        stats: {
          enemiesDefeated: 0,
          damageDealt: 0,
          cardsScanned: 0
        }
      };
    }

    let gameState = createInitialGameState();
    let leaderboardState = { players: [], loading: true, error: null };

    function updatePlayerName(value) {
      gameState.playerName = value.slice(0, 32);
      const startButton = document.getElementById("start-expedition-button");
      if (startButton) startButton.disabled = !gameState.playerName.trim();
      const nameError = document.getElementById("player-name-error");
      if (nameError) nameError.classList.toggle("hidden", Boolean(gameState.playerName.trim()));
    }

    function escapeHtml(value) {
      return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      })[character]);
    }

    async function refreshLeaderboard() {
      leaderboardState.loading = true;
      leaderboardState.error = null;
      if (gameState.screen === "TITLE") render();

      try {
        const response = await fetch("/api/leaderboard");
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Nie udało się pobrać rankingu.");
        if (!payload || !Array.isArray(payload.players)) {
          throw new Error("Serwer zwrócił nieprawidłowy ranking.");
        }
        leaderboardState.players = payload.players;
      } catch (error) {
        leaderboardState.error = error.message || "Nie udało się pobrać rankingu.";
      } finally {
        leaderboardState.loading = false;
        if (gameState.screen === "TITLE") render();
      }
    }

    async function saveRunToLeaderboard() {
      const savedState = gameState;
      if (savedState.runSaveStatus === "saving" || savedState.runSaveStatus === "saved") return;
      savedState.runSaveStatus = "saving";
      savedState.runSaveError = null;
      render();

      try {
        const response = await fetch("/api/leaderboard/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: savedState.playerName,
            difficulty: DIFFICULTY_LEVELS[savedState.difficulty].name,
            floorReached: Math.max(1, Math.min(TOTAL_FLOORS, savedState.currentFloorIndex + 1)),
            enemiesDefeated: savedState.stats.enemiesDefeated,
            damageDealt: savedState.stats.damageDealt,
            cardsScanned: savedState.stats.cardsScanned
          })
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Serwer nie zapisał wyniku.");
        if (gameState !== savedState) return;
        savedState.runSaveStatus = "saved";
        await refreshLeaderboard();
      } catch (error) {
        if (gameState !== savedState) return;
        savedState.runSaveStatus = "error";
        savedState.runSaveError = error.message || "Nie udało się zapisać wyniku.";
      }
      if (gameState === savedState) render();
    }

    function returnToTitle() {
      stopCameraStream();
      gameState.screen = "TITLE";
      render();
      refreshLeaderboard();
    }

    function generateDungeonMap() {
      const floors = [];
      for (let floor = 1; floor <= TOTAL_FLOORS; floor++) {
        if (floor === TOTAL_FLOORS) {
          floors.push({
            floor: TOTAL_FLOORS,
            completed: false,
            choices: [
              { id: `f${TOTAL_FLOORS}-boss`, type: "BOSS", name: "Malakor, Suweren Cienia", icon: "👑", desc: "Władca Piętnastego Kręgu" }
            ]
          });
          continue;
        }

        const pool = [
          { type: "COMBAT", name: "Widmowy Strażnik", icon: "⚔️", desc: "Starcie w mroku", weight: 5 },
          { type: "SCAN_ROOM", name: "Ołtarz Skanowania", icon: "🔮", desc: "Wydaj punkty na nowe karty", weight: 4 },
          { type: "REST", name: "Widmowe Ognisko", icon: "🔥", desc: "Leczenie lub oczyszczenie", weight: 4 },
          { type: "CURSE", name: "Pokój Klątw", icon: "☠️", desc: "Przyjmij ryzykowny pakt lub odrzuć go", weight: 1 }
        ];

        function pickChoice(excludedTypes = []) {
          const eligibleChoices = pool.filter(choice =>
            !excludedTypes.includes(choice.type)
          );
          const totalWeight = eligibleChoices.reduce((total, choice) => total + choice.weight, 0);
          let roll = Math.random() * totalWeight;

          for (const choice of eligibleChoices) {
            roll -= choice.weight;
            if (roll < 0) {
              const selectedChoice = { ...choice };
              delete selectedChoice.weight;
              return selectedChoice;
            }
          }

          throw new Error("Nie udało się wylosować węzła mapy.");
        }

        const choiceCount = [3, 6, 8].includes(floor) ? 3 : 2;
        const hasGuaranteedShop = SHOP_FLOORS.includes(floor);
        const choices = [];
        const shopChoice = hasGuaranteedShop
          ? { type: "SHOP", name: "Mroczny Kupiec", icon: "🛒", desc: "Energia, klonowanie i ulepszenia" }
          : null;
        const regularChoiceCount = choiceCount - (hasGuaranteedShop ? 1 : 0);

        while (choices.length < regularChoiceCount) {
          const excludedTypes = choices.map(choice => choice.type);
          choices.push(pickChoice(excludedTypes));
        }

        if (shopChoice) {
          const shopPosition = Math.floor(Math.random() * (choices.length + 1));
          choices.splice(shopPosition, 0, shopChoice);
        }

        const choiceIds = ["L", "R", "C"];
        floors.push({
          floor,
          completed: false,
          choices: choices.map((choice, index) => ({
            ...choice,
            id: `f${floor}-${choiceIds[index]}`
          }))
        });
      }
      return floors;
    }

    function generateShopStock() {
      return [
        { id: "energy-up", name: "Rdzeń Burzy (+1⚡)", icon: "⚡", cost: 45, bought: false, desc: "Zwiększa maksymalny limit Energii na turę o +1⚡." },
        { id: "clone-token", name: "Żeton Klonowania", icon: "🧬", cost: 35, bought: false, desc: "Pozwala skanować duplikaty kart (zużywa 2× więcej punktów skanowania: 2🔮)." },
        { id: "deck-up", name: "Rozbudowa Talii (+2)", icon: "📚", cost: 40, bought: false, desc: "Zwiększa maksymalną pojemność talii o +2 karty." },
        { id: "potion", name: "Eliksir Krwi (+30 HP)", icon: "🧪", cost: 28, bought: false, desc: "Natychmiast przywraca 30 punktów zdrowia." },
        { id: "hand-up", name: "Zwoje Przewidywania (+1 karta)", icon: "🖐️", cost: 65, bought: false, desc: "Na początku walki i każdej tury dobierasz na stałe +1 kartę." },
        { id: "damage-up", name: "Runiczne Ostrze (×1,25 obrażeń)", icon: "⚔️", cost: 70, bought: false, desc: "Zwiększa obrażenia zadawane kartami o 25%. Efekt kumuluje się." },
        { id: "gold-up", name: "Pieczęć Chciwości (×1,25 monet)", icon: "🪙", cost: 60, bought: false, desc: "Zwiększa zdobywane złoto o 25%. Efekt kumuluje się." },
        { id: "health-up", name: "Serce Tytana (+20 HP)", icon: "💖", cost: 55, bought: false, desc: "Zwiększa limit zdrowia o 20 HP i natychmiast dodaje 20 HP." },
        { id: "healing-up", name: "Esencja Życia (×1,25 leczenia)", icon: "🌿", cost: 55, bought: false, desc: "Zwiększa skuteczność leczenia o 25%. Efekt kumuluje się." },
        { id: "purge-card", name: "Rytuał Wygnania", icon: "🔥", cost: 32, bought: false, desc: "Usuwa 1 wybraną kartę z Twojej talii." }
      ];
    }

    function createEnemyForFloor(floor, isBoss = false) {
      const scale = 1 + (floor - 1) * 0.24;
      const difficultyMultiplier = DIFFICULTY_LEVELS[gameState.difficulty].enemyMultiplier;
      if (isBoss) {
        const hp = Math.round(165 * scale * difficultyMultiplier);
        return {
          name: "Malakor, Suweren Cienia",
          icon: "👑",
          isBoss: true,
          hp,
          maxHp: hp,
          block: 14,
          poison: 0,
          weakTurns: 0,
          stunned: false,
          baseDamage: Math.max(1, Math.round(16 * scale * difficultyMultiplier * gameState.enemyDamageMultiplier * 0.6)),
          goldReward: Math.round(85 * GOLD_REWARD_MULTIPLIER),
          scanReward: 3
        };
      }

      const roster = [
        { name: "Szeptacz Otchłani", icon: "👻", hp: 38, dmg: 8, block: 4 },
        { name: "Krwawy Akolita", icon: "🧛", hp: 46, dmg: 10, block: 6 },
        { name: "Golem z Obsydianu", icon: "🗿", hp: 56, dmg: 11, block: 10 },
        { name: "Żniwiarz Dusz", icon: "💀", hp: 52, dmg: 13, block: 5 }
      ];
      const base = roster[(floor - 1) % roster.length];
      const hp = Math.round(base.hp * scale * difficultyMultiplier);
      return {
        name: `${base.name} (Krąg ${floor})`,
        icon: base.icon,
        isBoss: false,
        hp,
        maxHp: hp,
        block: Math.round(base.block * (1 + (floor - 1) * 0.15)),
        poison: 0,
        weakTurns: 0,
        stunned: false,
        baseDamage: Math.max(1, Math.round(Math.max(6, base.dmg * scale * difficultyMultiplier) * gameState.enemyDamageMultiplier)),
        goldReward: Math.round((20 + floor * 5) * GOLD_REWARD_MULTIPLIER),
        scanReward: floor % 2 === 0 ? 2 : 1
      };
    }

    function shuffleArray(arr) {
      const copy = arr.map(item => ({ ...item }));
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    }

    function hasCardInDeck(suit, rank) {
      return gameState.deck.some(c => c.suit === suit && c.rank === rank);
    }

    function getScanCostForCard(suit, rank, isInitialFreeScan) {
      if (isInitialFreeScan) return 0;
      const isDuplicate = hasCardInDeck(suit, rank);
      if (isDuplicate && gameState.cloneModeActive && gameState.cloneTokens > 0) {
        return 2;
      }
      return 1;
    }

    // =========================================================================
