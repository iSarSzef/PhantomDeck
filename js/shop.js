// 6. SKLEP I OGNISKO
    // =========================================================================
    function buyShopItem(itemId) {
      const item = gameState.shopStock.find(i => i.id === itemId);
      if (!item || item.bought) return;

      if (gameState.gold < item.cost) {
        playSound("error");
        showToast("Za mało Złota na ten zakup!", "warn");
        return;
      }

      if (item.id === "purge-card" && gameState.deck.length <= 1) {
        playSound("error");
        showToast("Musisz zachować co najmniej 1 kartę w talii!", "warn");
        return;
      }
      if (item.id === "potion" && gameState.hp >= gameState.maxHp) {
        playSound("error");
        showToast("Masz już pełne zdrowie!", "warn");
        return;
      }

      gameState.gold -= item.cost;
      playSound("heal");

      if (item.id === "energy-up") {
        item.bought = true;
        gameState.maxEnergy += 1;
        gameState.energy = gameState.maxEnergy;
        showToast("Maksymalna Energia zwiększona o +1⚡!", "success");
      } else if (item.id === "clone-token") {
        item.bought = true;
        gameState.cloneTokens += 1;
        gameState.cloneModeActive = true;
        showToast("Zakupiono Żeton Klonowania (🧬)! Aktywowano tryb klonowania (koszt 2🔮).", "success");
      } else if (item.id === "deck-up") {
        item.bought = true;
        gameState.deckCapacity += 2;
        showToast("Pojemność talii zwiększona o +2!", "success");
      } else if (item.id === "potion") {
        item.bought = true;
        const healAmt = Math.min(gameState.maxHp - gameState.hp, Math.round(30 * gameState.healingMultiplier));
        gameState.hp += healAmt;
        showToast(`Wypito Eliksir Krwi (+${healAmt} HP)!`, "success");
      } else if (item.id === "hand-up") {
        item.bought = true;
        gameState.bonusHandSize += 1;
        showToast(`Na stałe dobierasz o ${gameState.bonusHandSize} kartę więcej na początku walki i każdej tury!`, "success");
      } else if (item.id === "damage-up") {
        item.bought = true;
        gameState.baseDamageMultiplier = Math.round(gameState.baseDamageMultiplier * 1.25 * 100) / 100;
        showToast(`Mnożnik obrażeń zwiększony do ×${gameState.baseDamageMultiplier.toFixed(2)}!`, "success");
      } else if (item.id === "gold-up") {
        item.bought = true;
        gameState.baseGoldMultiplier = Math.round(gameState.baseGoldMultiplier * 1.25 * 100) / 100;
        showToast(`Mnożnik zdobywanego złota zwiększony do ×${gameState.baseGoldMultiplier.toFixed(2)}!`, "success");
      } else if (item.id === "health-up") {
        item.bought = true;
        gameState.maxHp += 20;
        gameState.hp = Math.min(gameState.maxHp, gameState.hp + 20);
        showToast(`Limit zdrowia zwiększony o 20 HP. Otrzymujesz +20 HP!`, "success");
      } else if (item.id === "healing-up") {
        item.bought = true;
        gameState.healingMultiplier = Math.round(gameState.healingMultiplier * 1.25 * 100) / 100;
        showToast(`Mnożnik leczenia zwiększony do ×${gameState.healingMultiplier.toFixed(2)}!`, "success");
      } else if (item.id === "purge-card") {
        item.bought = true;
        openDeckModal(true);
      }

      render();
    }

    function purgeCardAtIndex(idx) {
      if (gameState.deck.length <= 1) return;
      const removed = gameState.deck[idx];
      gameState.deck.splice(idx, 1);
      closeDeckModal();
      playSound("scan");
      showToast(`Wygnano kartę ${removed.rank}${SUIT_META[removed.suit].symbol} z talii.`, "info");
      render();
    }

    function restHealAction() {
      const heal = Math.min(gameState.maxHp - gameState.hp, Math.round(gameState.maxHp * 0.35 * gameState.healingMultiplier));
      gameState.hp += heal;
      playSound("heal");
      showToast(`Odpoczęto przy Widmowym Ognisku (+${heal} HP).`, "success");
      advanceFloorAfterNonCombat();
    }

    function restGainScanPoint() {
      gameState.scanPoints += 2;
      playSound("scan");
      showToast("Skupiono widmową energię: +2 Punkty Skanowania (🔮)!", "success");
      advanceFloorAfterNonCombat();
    }

    // =========================================================================
