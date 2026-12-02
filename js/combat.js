// 5. SILNIK WALKI, PRZETASOWANIE RĘKI I ANIMACJE KART
    // =========================================================================
    function startCombat(floor, isBoss = false) {
      stopCameraStream();
      const autoPlayVampiricCard = gameState.vampirismActive && gameState.vampiricCardPlayPending;
      gameState.vampiricCardPlayPending = false;
      const enemy = createEnemyForFloor(floor, isBoss);
      gameState.combat = {
        floor,
        enemy,
        turn: 1,
        energy: gameState.maxEnergy,
        block: 0,
        spadeMultiplier: 1,
        drawPile: shuffleArray(gameState.deck),
        hand: [],
        discardPile: [],
        isEnemyTurn: false,
        logs: [`Rozpoczęto walkę z: ${enemy.name}! Dobierasz ${3 + gameState.bonusHandSize} karty.`]
      };
      gameState.isPlayingCardAnim = false;

      drawCards(3 + gameState.bonusHandSize);
      gameState.screen = "COMBAT";
      render();

      if (autoPlayVampiricCard) {
        const combat = gameState.combat;
        const playableIndices = combat.hand
          .map((card, index) => ({
            index,
            energyCost: calculateCardEffects(card, combat.spadeMultiplier).energyCost
          }))
          .filter(card => combat.energy + 1e-6 >= card.energyCost)
          .map(card => card.index);

        if (playableIndices.length > 0) {
          const handIndex = playableIndices[Math.floor(Math.random() * playableIndices.length)];
          addCombatLog("Wampiryzm przejmuje kontrolę i zagrywa losową kartę!");
          playCardFromHand(handIndex);
        } else {
          addCombatLog("Wampiryzm próbuje zagrać kartę, ale żadna karta w ręce nie jest dostępna przy obecnej Energii.");
          render();
        }
      }
    }

    function addCombatLog(msg) {
      if (!gameState.combat) return;
      gameState.combat.logs.unshift(msg);
      if (gameState.combat.logs.length > 8) {
        gameState.combat.logs.pop();
      }
    }

    function drawCards(count) {
      const c = gameState.combat;
      if (!c) return 0;
      let drawn = 0;
      for (let i = 0; i < count; i++) {
        if (c.drawPile.length === 0) {
          if (c.discardPile.length === 0) break;
          c.drawPile = shuffleArray(c.discardPile);
          c.discardPile = [];
        }
        const card = c.drawPile.pop();
        if (card) {
          c.hand.push(card);
          drawn++;
        }
      }
      if (drawn > 0 && c.enemy.isBoss && c.enemy.hp > 0 && c.hand.length > 0) {
        const burnedIndex = Math.floor(Math.random() * c.hand.length);
        const [burnedCard] = c.hand.splice(burnedIndex, 1);
        c.lastBurnedCard = burnedCard;
        c.burnAnimationId = (c.burnAnimationId || 0) + 1;
        const animationId = c.burnAnimationId;
        addCombatLog(`Malakor wypala kartę ${burnedCard.rank}${SUIT_META[burnedCard.suit].symbol} z Twojej ręki!`);
        setTimeout(() => {
          if (gameState.combat !== c || c.burnAnimationId !== animationId) return;
          c.lastBurnedCard = null;
          render();
        }, 1100);
      }
      return drawn;
    }

    function calculatePoisonDamage(enemy) {
      return Math.max(0, Math.round(enemy.poison * gameState.baseDamageMultiplier));
    }

    function reshuffleHandWithDeck() {
      const c = gameState.combat;
      if (!c || c.isEnemyTurn || gameState.isPlayingCardAnim) return;
      if (c.energy + 1e-6 < 1) {
        playSound("error");
        showToast("Za mało Energii na przetasowanie (wymagane 1⚡)!", "warn");
        return;
      }
      if (c.hand.length === 0) return;

      const countToRedraw = c.hand.length;
      c.energy = Math.max(0, Math.round((c.energy - 1) * 10) / 10);
      c.drawPile.push(...c.hand);
      c.hand = [];
      c.drawPile = shuffleArray(c.drawPile);
      drawCards(countToRedraw);

      playSound("shuffle");
      addCombatLog(`Przetasowano rękę z talią (1⚡) i dobrano ${countToRedraw} kart(y).`);
      render();
    }

    function spawnFloatingNumber(boxId, text, colorClass) {
      const box = document.getElementById(boxId);
      if (!box) return;
      const el = document.createElement("div");
      el.className = `floating-number text-base md:text-lg ${colorClass}`;
      el.style.left = `${42 + Math.random() * 16}%`;
      el.style.top = "32%";
      el.textContent = text;
      box.appendChild(el);
      setTimeout(() => el.remove(), 950);
    }

    function triggerShake(boxId) {
      const box = document.getElementById(boxId);
      if (!box) return;
      box.classList.remove("shake-hit");
      void box.offsetWidth;
      box.classList.add("shake-hit");
    }

    function dealDamageToEnemy(amount) {
      const c = gameState.combat;
      if (!c || amount <= 0) return;
      const enemy = c.enemy;

      let remaining = amount;
      if (enemy.block > 0) {
        const absorbed = Math.min(enemy.block, remaining);
        enemy.block -= absorbed;
        remaining -= absorbed;
      }

      if (remaining > 0) {
        const healthDamage = Math.min(enemy.hp, remaining);
        enemy.hp = Math.max(0, enemy.hp - remaining);
        gameState.stats.damageDealt += remaining;
        healFromVampirism(healthDamage);
      }

      c.enemyHitAnimation = true;
      c.enemyHitAnimationId = (c.enemyHitAnimationId || 0) + 1;
      const animationId = c.enemyHitAnimationId;
      setTimeout(() => {
        if (gameState.combat !== c || c.enemyHitAnimationId !== animationId) return;
        c.enemyHitAnimation = false;
        render();
      }, 420);
      playSound("attack");
      triggerShake("enemy-card-box");
      spawnFloatingNumber("enemy-card-box", `-${amount} ⚔️`, "text-rose-400");
    }

    function animateEnemyDefeat() {
      const c = gameState.combat;
      if (!c || c.enemyDeathAnimation) return;

      c.enemyDeathAnimation = true;
      c.isEnemyTurn = true;
      playSound("enemyDeath");
      render();
      setTimeout(() => {
        if (gameState.combat !== c || gameState.screen !== "COMBAT" || c.enemy.hp > 0) return;
        handleCombatVictory();
      }, 1100);
    }

    function healFromVampirism(damage) {
      if (!gameState.vampirismActive || damage <= 0) return 0;
      const healing = Math.min(
        gameState.maxHp - gameState.hp,
        Math.round(damage * VAMPIRISM_HEAL_RATIO)
      );
      if (healing <= 0) return 0;

      gameState.hp += healing;
      addCombatLog(`Wampiryzm przywraca ${healing} HP.`);
      spawnFloatingNumber("player-status-box", `+${healing} ❤️`, "text-fuchsia-300");
      return healing;
    }

    function playCardAnimationEffect(card, handIndex, onComplete) {
      const cardEl = document.getElementById(`hand-card-${handIndex}`);
      if (!cardEl) {
        onComplete();
        return;
      }

      const cardRect = cardEl.getBoundingClientRect();
      const enemyEl = document.getElementById("enemy-card-box");
      const hpEl = document.getElementById("hud-hp-text");
      const shieldEl = document.getElementById("player-block-badge");

      const enemyRect = enemyEl ? enemyEl.getBoundingClientRect() : { left: cardRect.left, top: cardRect.top - 220, width: 100, height: 80 };
      const tx = Math.round((enemyRect.left + enemyRect.width / 2) - (cardRect.left + cardRect.width / 2));
      const ty = Math.round((enemyRect.top + enemyRect.height / 2) - (cardRect.top + cardRect.height / 2));

      cardEl.style.setProperty("--tx", `${tx}px`);
      cardEl.style.setProperty("--ty", `${ty}px`);

      if (card.suit === "Pik") {
        cardEl.classList.add("anim-spade-attack");
      } else if (card.suit === "Trefl") {
        cardEl.classList.add("anim-club-melt");
        for (let i = 0; i < 6; i++) {
          const drop = document.createElement("div");
          drop.className = "card-fx-particle";
          drop.textContent = i % 2 === 0 ? "🧪" : "💧";
          drop.style.left = `${enemyRect.left + enemyRect.width * (0.25 + Math.random() * 0.5)}px`;
          drop.style.top = `${enemyRect.top + enemyRect.height * 0.35}px`;
          drop.style.setProperty("--dx", `${(Math.random() - 0.5) * 60}px`);
          drop.style.setProperty("--dy", `${35 + Math.random() * 45}px`);
          document.body.appendChild(drop);
          setTimeout(() => drop.remove(), 750);
        }
      } else if (card.suit === "Kier") {
        cardEl.classList.add("anim-heart-sway");
        if (shieldEl) {
          shieldEl.classList.remove("shield-flash");
          void shieldEl.offsetWidth;
          shieldEl.classList.add("shield-flash");
        }
        const targetRect = hpEl ? hpEl.getBoundingClientRect() : { left: 80, top: 20 };
        for (let i = 0; i < 6; i++) {
          const heart = document.createElement("div");
          heart.className = "card-fx-particle";
          heart.textContent = i % 2 === 0 ? "❤️" : "🛡️";
          const sx = cardRect.left + cardRect.width * (0.2 + Math.random() * 0.6);
          const sy = cardRect.top + cardRect.height * 0.4;
          heart.style.left = `${sx}px`;
          heart.style.top = `${sy}px`;
          heart.style.setProperty("--dx", `${Math.round(targetRect.left - sx)}px`);
          heart.style.setProperty("--dy", `${Math.round(targetRect.top - sy)}px`);
          heart.style.animationDelay = `${i * 45}ms`;
          document.body.appendChild(heart);
          setTimeout(() => heart.remove(), 800);
        }
      } else if (card.suit === "Karo") {
        cardEl.classList.add("anim-diamond-storm");
        for (let i = 0; i < 8; i++) {
          const p = document.createElement("div");
          p.className = "card-fx-particle";
          p.textContent = i % 3 === 0 ? "⚡" : "🪙";
          p.style.left = `${cardRect.left + cardRect.width * (0.15 + Math.random() * 0.7)}px`;
          p.style.top = `${cardRect.top + cardRect.height * 0.35}px`;
          p.style.setProperty("--dx", `${(Math.random() - 0.5) * 140}px`);
          p.style.setProperty("--dy", `${-70 - Math.random() * 80}px`);
          p.style.animationDelay = `${i * 35}ms`;
          document.body.appendChild(p);
          setTimeout(() => p.remove(), 780);
        }
      }

      setTimeout(onComplete, 540);
    }

    function playCardFromHand(handIndex) {
      const c = gameState.combat;
      if (!c || c.isEnemyTurn || gameState.isPlayingCardAnim) return;
      const card = c.hand[handIndex];
      if (!card) return;

      const fx = calculateCardEffects(card, c.spadeMultiplier);
      if (c.energy + 1e-6 < fx.energyCost) {
        playSound("error");
        showToast(`Za mało Energii! Wymagane ${formatEnergyVal(fx.energyCost)}⚡.`, "warn");
        return;
      }

      gameState.isPlayingCardAnim = true;

      playCardAnimationEffect(card, handIndex, () => {
        gameState.isPlayingCardAnim = false;
        if (!gameState.combat) return;

        c.energy = Math.max(0, Math.round((c.energy - fx.energyCost) * 10) / 10);
        c.hand.splice(handIndex, 1);
        c.discardPile.push(card);

        if (fx.isSpade) {
          const prevMult = c.spadeMultiplier;
          c.spadeMultiplier = Number((c.spadeMultiplier * fx.spadeMultiplier).toFixed(4));
          playSound("spade");
          spawnFloatingNumber("player-status-box", `Mnożnik ×${c.spadeMultiplier}!`, "text-purple-300");
          addCombatLog(`Zagrano ${card.rank}♠: ×${prevMult} · ×${fx.spadeMultiplier} = ×${c.spadeMultiplier}. Następny atak użyje nowego mnożnika.`);
          render();
          return;
        }

        const usedMultiplier = c.spadeMultiplier;
        c.spadeMultiplier = 1;
        dealDamageToEnemy(fx.finalDamage);

        let extraLog = "";
        if (card.suit === "Kier") {
          c.block += fx.block;
          const healed = Math.min(gameState.maxHp - gameState.hp, fx.heal);
          gameState.hp += healed;
          playSound("heal");
          spawnFloatingNumber("player-status-box", `+${fx.block}🛡️ +${healed}❤️`, "text-rose-300");
          extraLog = ` +${fx.block} Bloku, +${healed} HP.`;
        } else if (card.suit === "Karo") {
          const goldGained = fx.gold;
          gameState.gold += goldGained;
          if (fx.energyGain > 0) {
            c.energy = Math.min(gameState.maxEnergy + 2, Math.round((c.energy + fx.energyGain) * 10) / 10);
          }
          const drawnCount = drawCards(fx.draw);
          spawnFloatingNumber("player-status-box", `+${goldGained}🪙${fx.energyGain ? " +1⚡" : ""}`, "text-amber-300");
          extraLog = ` +${drawnCount} karta, +${goldGained}🪙${fx.energyGain ? ", +1⚡" : ""}.`;
        } else if (card.suit === "Trefl") {
          c.enemy.poison += fx.poison;
          if (fx.isStun) {
            c.enemy.stunned = true;
          } else {
            c.enemy.weakTurns = Math.max(c.enemy.weakTurns, fx.weakTurns);
          }
          spawnFloatingNumber("enemy-card-box", `+${fx.poison}🧪`, "text-emerald-300");
          extraLog = ` +${fx.poison} Trucizny, ${fx.isStun ? "Ogłuszenie (-50%)" : `Osłabienie (${fx.weakTurns}t)`}.`;
        }

        const boostNote = usedMultiplier > 1 ? ` (wzmocnione ×${usedMultiplier})` : "";
        addCombatLog(`${card.rank}${SUIT_META[card.suit].symbol} zadało ${fx.finalDamage} obr.${boostNote}.${extraLog}`);

        if (c.enemy.hp <= 0) {
          animateEnemyDefeat();
          return;
        }

        render();
      });
    }

    function endPlayerTurn() {
      const c = gameState.combat;
      if (!c || c.isEnemyTurn || gameState.isPlayingCardAnim) return;

      c.isEnemyTurn = true;
      c.discardPile.push(...c.hand);
      c.hand = [];
      const defeatedByPoison = c.enemy.poison > 0 && c.enemy.hp - calculatePoisonDamage(c.enemy) <= 0;
      if (!c.enemy.stunned && !defeatedByPoison) {
        c.enemyAttackAnimation = true;
        c.playerHitAnimation = true;
      }
      render();

      setTimeout(() => {
        if (!gameState.combat) return;
        c.enemyAttackAnimation = false;
        c.playerHitAnimation = false;
        const enemy = c.enemy;

        if (enemy.poison > 0) {
          const poisonDamage = Math.min(enemy.hp, calculatePoisonDamage(enemy));
          enemy.hp = Math.max(0, enemy.hp - poisonDamage);
          gameState.stats.damageDealt += poisonDamage;
          healFromVampirism(poisonDamage);
          spawnFloatingNumber("enemy-card-box", `-${poisonDamage} 🧪`, "text-emerald-400");
          const poisonMultiplierNote = gameState.baseDamageMultiplier !== 1
            ? ` (mnożnik obrażeń ×${gameState.baseDamageMultiplier})`
            : "";
          addCombatLog(`${enemy.name} otrzymuje ${poisonDamage} obr. od Trucizny${poisonMultiplierNote}.`);
          if (enemy.hp <= 0) {
            animateEnemyDefeat();
            return;
          }
        }

        if (enemy.stunned) {
          enemy.stunned = false;
          addCombatLog(`${enemy.name} jest ogłuszony i traci turę!`);
        } else {
          let dmg = enemy.baseDamage;
          if (enemy.weakTurns > 0) {
            dmg = Math.max(1, Math.round(dmg * 0.75));
            enemy.weakTurns -= 1;
          }
          let rem = dmg;
          if (c.block > 0) {
            const abs = Math.min(c.block, rem);
            c.block -= abs;
            rem -= abs;
          }
          if (rem > 0) {
            gameState.hp = Math.max(0, gameState.hp - rem);
            playSound("playerHit");
          }
          triggerShake("player-status-box");
          spawnFloatingNumber("player-status-box", `-${rem} 💔`, "text-rose-400");
          addCombatLog(`${enemy.name} atakuje za ${dmg} obr. (otrzymano ${rem} obr.).`);
        }

        if (gameState.hp <= 0) {
          gameState.screen = "DEFEAT";
          gameState.runSaveStatus = "pending";
          playSound("death");
          render();
          saveRunToLeaderboard();
          return;
        }

        c.turn += 1;
        c.energy = gameState.maxEnergy;
        c.block = 0;
        c.isEnemyTurn = false;
        const handDrawCount = 3 + gameState.bonusHandSize;
        drawCards(handDrawCount);
        addCombatLog(`Tura ${c.turn}: odnowiono Energię (${gameState.maxEnergy}⚡) i dobrano ${handDrawCount} kart.`);
        render();
      }, 650);
    }

    function handleCombatVictory() {
      const c = gameState.combat;
      const enemy = c.enemy;
      gameState.stats.enemiesDefeated += 1;
      gameState.deckCapacity += 1;
      const goldGained = Math.round(enemy.goldReward * gameState.baseGoldMultiplier);
      gameState.gold += goldGained;
      gameState.scanPoints += enemy.scanReward;
      gameState.combat = null;

      if (enemy.isBoss) {
        gameState.screen = "VICTORY";
      } else {
        if (gameState.currentFloorIndex < gameState.map.length - 1) {
          gameState.currentFloorIndex += 1;
        }
        gameState.screen = "MAP";
      }
      showToast(`Pokonano: ${enemy.name}! +1 miejsce w talii, +${goldGained}🪙 i +${enemy.scanReward}🔮`, "success");
      render();
      if (enemy.isBoss) saveRunToLeaderboard();
    }

    // =========================================================================
