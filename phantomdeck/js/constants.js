// 1. STAŁE, TABELE RANG I OBLICZENIA EFEKTÓW KART
    // =========================================================================
    const SUITS = ["Pik", "Kier", "Karo", "Trefl"];
    const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];

    const RANK_VALUES = {
      "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9, "10": 10,
      "J": 11, "Q": 12, "K": 13, "A": 15
    };

    const RANK_NAMES_PL = {
      "2": "Dwójka", "3": "Trójka", "4": "Czwórka", "5": "Piątka", "6": "Szóstka",
      "7": "Siódemka", "8": "Ósemka", "9": "Dziewiątka", "10": "Dziesiątka",
      "J": "Walet", "Q": "Dama", "K": "Król", "A": "As"
    };

    const SUIT_META = {
      Pik: {
        symbol: "♠",
        label: "Pik",
        colorText: "text-purple-400",
        borderCard: "border-purple-500/50",
        bgCard: "bg-gradient-to-br from-[#1d1236] via-[#120c22] to-[#0b0714]",
        badgeBg: "bg-purple-950/80 text-purple-200 border-purple-500/40",
        role: "Mnożnik Ataku"
      },
      Kier: {
        symbol: "♥",
        label: "Kier",
        colorText: "text-rose-400",
        borderCard: "border-rose-500/50",
        bgCard: "bg-gradient-to-br from-[#2d1022] via-[#190a15] to-[#0d060c]",
        badgeBg: "bg-rose-950/80 text-rose-200 border-rose-500/40",
        role: "Leczenie i Ochrona"
      },
      Karo: {
        symbol: "♦",
        label: "Karo",
        colorText: "text-amber-300",
        borderCard: "border-amber-400/50",
        bgCard: "bg-gradient-to-br from-[#2b200c] via-[#191307] to-[#0d0a04]",
        badgeBg: "bg-amber-950/80 text-amber-200 border-amber-400/40",
        role: "Dobieranie i Energia"
      },
      Trefl: {
        symbol: "♣",
        label: "Trefl",
        colorText: "text-emerald-400",
        borderCard: "border-emerald-500/50",
        bgCard: "bg-gradient-to-br from-[#0d261e] via-[#081713] to-[#050d0b]",
        badgeBg: "bg-emerald-950/80 text-emerald-200 border-emerald-500/40",
        role: "Trucizna i Klątwa"
      }
    };

    const STARTING_DECK_TARGET = 20;
    const TOTAL_FLOORS = 15;
    const SHOP_FLOORS = [4, 9, 14];
    const GOLD_REWARD_MULTIPLIER = 1.5;
    const VAMPIRISM_HEAL_RATIO = 0.25;
    const CV_LOCK_DURATION_MS = 500;
    const CV_COOLDOWN_DURATION_MS = 1000;
    const DIFFICULTY_LEVELS = {
      pajac: { name: "Pajac", enemyMultiplier: 0.75, effect: "−25% życia i obrażeń przeciwników" },
      krupier: { name: "Krupier", enemyMultiplier: 1, effect: "Bazowe życie i obrażenia przeciwników" },
      prokerzysta: { name: "PROkerzysta", enemyMultiplier: 1.25, effect: "+25% życia i obrażeń przeciwników" },
      magik: { name: "Magik", enemyMultiplier: 1.6, effect: "+60% życia i obrażeń przeciwników" }
    };
    const CURSES = [
      {
        id: "void-heart",
        name: "Serce Pustki",
        icon: "🖤",
        benefit: "+30 maksymalnego zdrowia i pełne leczenie.",
        cost: "Złoto i punkty skanowania spadają do zera."
      },
      {
        id: "blood-hunger",
        name: "Głód Ostrza",
        icon: "🩸",
        benefit: "Mnożnik obrażeń kart rośnie ×1,5.",
        cost: "Maksymalne zdrowie spada o 20 HP."
      },
      {
        id: "fractured-hand",
        name: "Rozdarta Ręka",
        icon: "🖐️",
        benefit: "Dobierasz 2 dodatkowe karty na początku walki i każdej tury.",
        cost: "Wrogowie zadają o 25% więcej obrażeń."
      },
      {
        id: "greedy-whisper",
        name: "Szept Chciwości",
        icon: "🪙",
        benefit: "Natychmiast zyskujesz 100 monet.",
        cost: "Mnożnik zdobywanego złota spada do 75% obecnej wartości."
      },
      {
        id: "ash-bargain",
        name: "Układ z Popiołem",
        icon: "🔮",
        benefit: "Zyskujesz 8 punktów skanowania.",
        cost: "Maksymalna energia spada o 1 (minimum 1)."
      },
      {
        id: "vampirism",
        name: "Wampiryzm",
        icon: "🧛",
        benefit: "Odzyskujesz 25% zadanych obrażeń jako zdrowie.",
        cost: "Po wyjściu z pokoju niebojowego w następnej walce automatycznie zagra się jedna losowa karta z ręki, jeśli starczy Energii."
      }
    ];

    function getCardEnergyCost(rank) {
      if (["2", "3", "4"].includes(rank)) return 0.5;
      if (["5", "6", "7"].includes(rank)) return 1;
      if (["8", "9", "10", "J"].includes(rank)) return 2;
      return 3; // Q, K, A
    }

    function formatEnergyVal(val) {
      return Number.isInteger(val) ? `${val}` : val.toFixed(1);
    }

    function getSpadeMultiplier(rank) {
      const val = RANK_VALUES[rank];
      if (val <= 5) return 1.25;
      if (val <= 9) return 1.5;
      if (val <= 12) return 1.75;
      return 2.0; // K (13) i A (15)
    }

    function calculateCardEffects(card, activeSpadeMultiplier = 1, baseDamageMultiplier = gameState.baseDamageMultiplier, healingMultiplier = gameState.healingMultiplier, baseGoldMultiplier = gameState.baseGoldMultiplier) {
      const rawVal = RANK_VALUES[card.rank];
      const energyCost = getCardEnergyCost(card.rank);
      const costStr = formatEnergyVal(energyCost);

      if (card.suit === "Pik") {
        const mult = getSpadeMultiplier(card.rank);
        return {
          energyCost,
          isSpade: true,
          spadeMultiplier: mult,
          rawDamage: 0,
          finalDamage: 0,
          isBoosted: false,
          summaryShort: `Nast. atak ×${mult}`,
          summaryDetailed: `Koszt: ${costStr}⚡. Nie zadaje surowych obr. Wzmacnia następny atak mnożnikiem ×${mult}.`
        };
      }

      const finalDamage = Math.round(rawVal * activeSpadeMultiplier * baseDamageMultiplier);
      const isBoosted = activeSpadeMultiplier > 1;

      if (card.suit === "Kier") {
        const block = Math.ceil(rawVal / 2);
        const heal = Math.max(1, Math.floor(rawVal / 3 * healingMultiplier));
        return {
          energyCost,
          isSpade: false,
          rawDamage: rawVal,
          finalDamage,
          isBoosted,
          block,
          heal,
          summaryShort: `+${block} Blok • +${heal} HP`,
          summaryDetailed: `Koszt: ${costStr}⚡. Zadaje ${finalDamage} obr., daje ${block} Bloku i leczy ${heal} HP.`
        };
      }

      if (card.suit === "Karo") {
        const gold = Math.round(Math.max(1, Math.floor(rawVal / 2)) * baseGoldMultiplier * GOLD_REWARD_MULTIPLIER);
        const energyGain = rawVal >= 7 ? 1 : 0;
        return {
          energyCost,
          isSpade: false,
          rawDamage: rawVal,
          finalDamage,
          isBoosted,
          draw: 1,
          gold,
          energyGain,
          summaryShort: `+1 Karta • +${gold}🪙${energyGain ? " • +1⚡" : ""}`,
          summaryDetailed: `Koszt: ${costStr}⚡. Zadaje ${finalDamage} obr., dobiera 1 kartę, daje ${gold} Złota${energyGain ? " oraz +1 Energię" : ""}.`
        };
      }

      // Trefl
      const poison = Math.ceil(rawVal / 3);
      const isStun = ["J", "Q", "K", "A"].includes(card.rank);
      const weakTurns = rawVal >= 8 ? 2 : 1;
      return {
        energyCost,
        isSpade: false,
        rawDamage: rawVal,
        finalDamage,
        isBoosted,
        poison,
        weakTurns,
        isStun,
        summaryShort: `+${poison} Truc. • ${isStun ? "Ogłusz. -50%" : `Osłab. ${weakTurns}t`}`,
        summaryDetailed: `Koszt: ${costStr}⚡. Zadaje ${finalDamage} obr., nakłada ${poison} Trucizny i ${isStun ? "Ogłusza wroga (-50% obr.)" : `Osłabia wroga (-25% obr. na ${weakTurns} tur.)`}.`
      };
    }

    // =========================================================================
