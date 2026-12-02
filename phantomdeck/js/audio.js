// 2. SILNIK DŹWIĘKU (WEB AUDIO API)
    // =========================================================================
    let audioCtx = null;
    function getAudioCtx() {
      try {
        if (!audioCtx) {
          const Ctx = window.AudioContext || window.webkitAudioContext;
          if (Ctx) audioCtx = new Ctx();
        }
        if (audioCtx && audioCtx.state === "suspended") {
          audioCtx.resume();
        }
        return audioCtx;
      } catch (_) {
        return null;
      }
    }

    function playSound(type) {
      if (!gameState || !gameState.soundEnabled) return;
      const ctx = getAudioCtx();
      if (!ctx) return;

      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        if (type === "scan") {
          osc.type = "triangle";
          osc.frequency.setValueAtTime(520, now);
          osc.frequency.exponentialRampToValueAtTime(980, now + 0.14);
          gain.gain.setValueAtTime(0.12, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
          osc.start(now);
          osc.stop(now + 0.17);
        } else if (type === "spade") {
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(220, now);
          osc.frequency.exponentialRampToValueAtTime(440, now + 0.2);
          gain.gain.setValueAtTime(0.11, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
          osc.start(now);
          osc.stop(now + 0.23);
        } else if (type === "attack") {
          osc.type = "square";
          osc.frequency.setValueAtTime(160, now);
          osc.frequency.exponentialRampToValueAtTime(55, now + 0.18);
          gain.gain.setValueAtTime(0.13, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
          osc.start(now);
          osc.stop(now + 0.21);
        } else if (type === "playerHit") {
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(115, now);
          osc.frequency.exponentialRampToValueAtTime(42, now + 0.24);
          gain.gain.setValueAtTime(0.16, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
          osc.start(now);
          osc.stop(now + 0.27);
        } else if (type === "enemyDeath") {
          osc.type = "triangle";
          osc.frequency.setValueAtTime(480, now);
          osc.frequency.exponentialRampToValueAtTime(70, now + 0.72);
          gain.gain.setValueAtTime(0.14, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
          osc.start(now);
          osc.stop(now + 0.77);
        } else if (type === "death") {
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(190, now);
          osc.frequency.exponentialRampToValueAtTime(35, now + 1.05);
          gain.gain.setValueAtTime(0.16, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
          osc.start(now);
          osc.stop(now + 1.11);
        } else if (type === "heal") {
          osc.type = "sine";
          osc.frequency.setValueAtTime(392, now);
          osc.frequency.exponentialRampToValueAtTime(659, now + 0.22);
          gain.gain.setValueAtTime(0.11, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
          osc.start(now);
          osc.stop(now + 0.25);
        } else if (type === "shuffle") {
          osc.type = "triangle";
          osc.frequency.setValueAtTime(300, now);
          osc.frequency.exponentialRampToValueAtTime(540, now + 0.12);
          gain.gain.setValueAtTime(0.1, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
          osc.start(now);
          osc.stop(now + 0.15);
        } else if (type === "error") {
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(140, now);
          osc.frequency.linearRampToValueAtTime(105, now + 0.18);
          gain.gain.setValueAtTime(0.1, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
          osc.start(now);
          osc.stop(now + 0.2);
        }
      } catch (_) {}
    }

    function showToast(message, variant = "info") {
      const container = document.getElementById("toast-container");
      if (!container) return;
      const styles = {
        info: "bg-[#19112e] border-purple-500/50 text-purple-100",
        success: "bg-emerald-950/95 border-emerald-400/60 text-emerald-100",
        warn: "bg-amber-950/95 border-amber-400/60 text-amber-100",
        error: "bg-rose-950/95 border-rose-500/60 text-rose-100"
      };
      const el = document.createElement("div");
      el.className = `card-enter px-4 py-2.5 rounded-xl border text-xs md:text-sm font-semibold shadow-xl ${styles[variant] || styles.info}`;
      el.textContent = message;
      container.appendChild(el);
      setTimeout(() => {
        el.style.opacity = "0";
        el.style.transition = "opacity 0.25s ease";
        setTimeout(() => el.remove(), 260);
      }, 2800);
    }

    // =========================================================================
