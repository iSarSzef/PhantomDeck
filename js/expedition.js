// 4. LOGIKA DODAWANIA KART I PRZEBIEG ROZGRYWKI
    // =========================================================================
    function startNewExpedition() {
      const playerName = gameState.playerName.trim().slice(0, 32);
      if (!playerName) {
        render();
        const nameInput = document.getElementById("player-name");
        if (nameInput) nameInput.focus();
        return;
      }
      const selectedDifficulty = gameState.difficulty;
      stopCameraStream();
      gameState = createInitialGameState(selectedDifficulty, playerName);
      gameState.screen = "INIT_SCAN";
      render();
      startCameraStream();
    }

    function handleScannedCardCandidate(suit, rank) {
      if (!SUITS.includes(suit) || !RANKS.includes(rank)) {
        gameState.scanErrorMsg = "Nieprawidłowe dane karty. Spróbuj ponownie.";
        playSound("error");
        render();
        return;
      }

      const isInitScan = gameState.screen === "INIT_SCAN";
      const isDuplicate = hasCardInDeck(suit, rank);

      if (isDuplicate) {
        if (gameState.cloneModeActive && gameState.cloneTokens > 0) {
          const neededPoints = isInitScan ? 0 : 2;
          if (!isInitScan && gameState.scanPoints < neededPoints) {
            gameState.scanErrorMsg = `Klonowanie duplikatu ${rank}${SUIT_META[suit].symbol} wymaga ${neededPoints}🔮 (masz ${gameState.scanPoints}🔮).`;
            playSound("error");
            render();
            return;
          }
          if (!isInitScan) {
            gameState.scanPoints -= neededPoints;
          }
          gameState.cloneTokens -= 1;
          if (gameState.cloneTokens <= 0) {
            gameState.cloneModeActive = false;
          }
        } else {
          gameState.scanErrorMsg = `Karta ${rank} ${SUIT_META[suit].label} znajduje się już w talii! Kup Żeton Klonowania (🧬) w sklepie, aby powielać karty.`;
          playSound("error");
          showToast("Duplikat zablokowany — brak aktywnego Żetonu Klonowania!", "warn");
          render();
          return;
        }
      } else if (!isInitScan) {
        if (gameState.scanPoints < 1) {
          gameState.scanErrorMsg = "Brak punktów skanowania (🔮)! Zdobądź je podczas walk.";
          playSound("error");
          render();
          return;
        }
        gameState.scanPoints -= 1;
      }

      const newCard = {
        id: `${suit}-${rank}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        suit,
        rank
      };

      if (gameState.deck.length >= gameState.deckCapacity) {
        gameState.pendingReplacementCard = newCard;
        gameState.scanErrorMsg = null;
        playSound("scan");
        render();
        return;
      }

      finalizeCardAddition(newCard, isInitScan);
    }

    function finalizeCardAddition(card, isInitScan) {
      gameState.deck.push(card);
      gameState.lastScannedCard = card;
      gameState.stats.cardsScanned += 1;
      gameState.scanErrorMsg = null;

      if (isInitScan && gameState.freeInitialScans > 0) {
        gameState.freeInitialScans -= 1;
      }

      playSound("scan");
      showToast(`Dodano kartę: ${card.rank}${SUIT_META[card.suit].symbol} (${RANK_NAMES_PL[card.rank]})`, "success");

      if (isInitScan && gameState.deck.length >= STARTING_DECK_TARGET) {
        stopCameraStream();
        gameState.screen = "MAP";
        showToast("Talia startowa 20 kart gotowa! Wybierz drogę w Kręgu 1.", "success");
      }

      render();
    }

    function replaceCardInDeck(deckIndex) {
      if (!gameState.pendingReplacementCard) return;
      const removed = gameState.deck[deckIndex];
      const added = gameState.pendingReplacementCard;
      gameState.deck[deckIndex] = added;
      gameState.pendingReplacementCard = null;
      gameState.lastScannedCard = added;
      gameState.stats.cardsScanned += 1;
      playSound("scan");
      showToast(`Zastąpiono ${removed.rank}${SUIT_META[removed.suit].symbol} kartą ${added.rank}${SUIT_META[added.suit].symbol}`, "info");
      render();
    }

    function cancelReplacementCard() {
      gameState.pendingReplacementCard = null;
      render();
    }

    function selectMapChoice(floorIdx, choiceId) {
      const floorObj = gameState.map[floorIdx];
      if (!floorObj || floorObj.completed) return;
      const choice = floorObj.choices.find(ch => ch.id === choiceId);
      if (!choice) return;

      floorObj.completed = true;
      gameState.currentFloorIndex = floorIdx;

      if (choice.type === "COMBAT" || choice.type === "BOSS") {
        startCombat(floorObj.floor, choice.type === "BOSS");
      } else if (choice.type === "SCAN_ROOM") {
        gameState.screen = "SCAN_ROOM";
        gameState.scanErrorMsg = null;
        render();
        startCameraStream();
      } else if (choice.type === "SHOP") {
        gameState.shopStock = generateShopStock();
        gameState.screen = "SHOP";
        render();
      } else if (choice.type === "REST") {
        gameState.screen = "REST";
        render();
      } else if (choice.type === "CURSE") {
        gameState.pendingCurse = CURSES[Math.floor(Math.random() * CURSES.length)];
        gameState.screen = "CURSE";
        render();
      }
    }

    function resolveCurse(accept) {
      const curse = gameState.pendingCurse;
      if (!curse) return;

      if (accept) {
        if (curse.id === "void-heart") {
          gameState.maxHp += 30;
          gameState.hp = gameState.maxHp;
          gameState.gold = 0;
          gameState.scanPoints = 0;
        } else if (curse.id === "blood-hunger") {
          gameState.baseDamageMultiplier = Math.round(gameState.baseDamageMultiplier * 1.5 * 100) / 100;
          gameState.maxHp = Math.max(20, gameState.maxHp - 20);
          gameState.hp = Math.min(gameState.hp, gameState.maxHp);
        } else if (curse.id === "fractured-hand") {
          gameState.bonusHandSize += 2;
          gameState.enemyDamageMultiplier = Math.round(gameState.enemyDamageMultiplier * 1.25 * 100) / 100;
        } else if (curse.id === "greedy-whisper") {
          gameState.gold += 100;
          gameState.baseGoldMultiplier = Math.max(
            0.25,
            Math.round(gameState.baseGoldMultiplier * 0.75 * 100) / 100
          );
        } else if (curse.id === "ash-bargain") {
          gameState.scanPoints += 8;
          gameState.maxEnergy = Math.max(1, gameState.maxEnergy - 1);
          gameState.energy = Math.min(gameState.energy, gameState.maxEnergy);
        } else if (curse.id === "vampirism") {
          gameState.vampirismActive = true;
        }

        gameState.activeCurses.push(curse.name);
        showToast(`Przyjęto klątwę: ${curse.name}.`, "warn");
      } else {
        showToast(`Odrzucono klątwę: ${curse.name}.`, "info");
      }

      gameState.pendingCurse = null;
      advanceFloorAfterNonCombat();
    }

    function advanceFloorAfterNonCombat() {
      if (gameState.vampirismActive) {
        gameState.vampiricCardPlayPending = true;
      }
      if (gameState.currentFloorIndex < gameState.map.length - 1) {
        gameState.currentFloorIndex += 1;
      }
      gameState.screen = "MAP";
      render();
    }

    // =========================================================================
