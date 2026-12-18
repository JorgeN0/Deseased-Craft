// priority: 0
// Injury Fusion: ties Cripple Player (limb loss + prosthetics) into
// Apocalypse Now (bleeding, pain, broken legs) and Hordes (the infection).
//
//  1. Losing a limb makes you bleed and hurt.
//  2. No broken leg / splint effects once both legs are gone.
//  3. Saw (apocalypsenow:saw): right-click picks a limb, sneak + right-click twice cuts it off.
//     Morphine or painkillers first = less damage and no pain.
//     On another player: right-click them to pick their limb, sneak + right-click twice to cut.
//     They have to be crouching, to show they agree.
//  4. Infection (Hordes "Infection" effect, stages I-IV):
//     - you're told where you were bitten
//     - sawing off the bitten limb at stage I or II cures it
//     - stage messages, coughing fits at III, weakness at IV
//     - antibiotics push it back one stage (handled in medical.js); only a golden apple cures it
//     - dying infected turns you into a zombie carrying your items (Hordes config)
//
// This is a server script: edit it, then run /reload in-game to apply changes.

(function () {
	const CFG = {
		SAW: 'apocalypsenow:saw',
		CONFIRM_TICKS: 100,              // 5 s to confirm a cut
		NUMB_TICKS: 3600,                // morphine numbs you for 3 min
		CUT_DAMAGE: 8,                   // health lost sawing without painkillers (never kills you by itself)
		CUT_DAMAGE_NUMB: 2,              // health lost with painkillers or morphine
		SAW_WEAR: 25,                    // saw durability used per cut
		MAX_CUT_STAGE: 1,                // sawing off the bitten limb cures stage I (0) and II (1)
		STAGE_SECONDS: 400,              // length of one Hordes infection stage (ticksForEffectStage 8000 / 20)
		ANTIBIOTIC_COOLDOWN_TICKS: 2400, // 2 min between antibiotic doses
		COUGH_CHANCE: 1 / 30,            // per second, at stage III and IV
		BITE_WINDOW_TICKS: 12000,        // only for Apocalypse Now bites, which are off in this pack
		KNOCKOUT_LIMB_CHANCE: 0.08,      // Cripple Player's own chance (baseTriggerChance) of a lethal hit costing a limb
		KNOCKOUT_HIT_TICKS: 40           // the zombie hit has to be this recent to count as what knocked you down
	};

	const LIMBS = [
		{ part: 'left_arm', label: 'left arm', getter: 'cripple_player$isLeftArmDisabled', nbt: 'LeftArmDisabled', arm: 'LEFT' },
		{ part: 'right_arm', label: 'right arm', getter: 'cripple_player$isRightArmDisabled', nbt: 'RightArmDisabled', arm: 'RIGHT' },
		{ part: 'left_leg', label: 'left leg', getter: 'cripple_player$isLeftLegDisabled', nbt: 'LeftLegDisabled', arm: null },
		{ part: 'right_leg', label: 'right leg', getter: 'cripple_player$isRightLegDisabled', nbt: 'RightLegDisabled', arm: null }
	];

	// Where a zombie bite lands. Torso bites can't be cut off.
	const BITE_SPOTS = [['left_arm', 25], ['right_arm', 25], ['left_leg', 20], ['right_leg', 20], ['torso', 10]];

	const HORDES_INFECTION = 'hordes:infected';
	const INFECTION_EFFECTS = [
		HORDES_INFECTION,
		// Apocalypse Now's own infection chain (switched off in its config; handled anyway in case it's turned on)
		'apocalypsenow:bite', 'apocalypsenow:scratch', 'apocalypsenow:infection',
		'apocalypsenow:posinfectioneffect', 'apocalypsenow:zombification'
	];
	const LEG_INJURY_EFFECTS = ['apocalypsenow:brokenleg', 'apocalypsenow:posbrokenleg', 'apocalypsenow:splintedleg'];
	const PAINKILLER_EFFECTS = ['apocalypsenow:painkillerseffect', 'legendarysurvivaloverhaul:painkiller'];
	const MORPHINE_ITEMS = ['apocalypsenow:morphine', 'apocalypsenow:morphinepot', 'legendarysurvivaloverhaul:morphine'];
	const ANTIBIOTIC_ITEMS = ['apocalypsenow:antibiotics', 'apocalypsenow:homemadeantibiotics'];
	const ROMAN = ['I', 'II', 'III', 'IV'];

	// Per-player saved data keys
	const K = {
		prev: 'if_prev_limbs',
		target: 'if_saw_target',
		confirmPart: 'if_saw_confirm_part',
		confirmUntil: 'if_saw_confirm_until',
		numbUntil: 'if_numb_until',
		lastHit: 'if_last_hit',
		lastHitAt: 'if_last_hit_at',
		bite: 'if_bite_limb',
		biteAt: 'if_bite_at',
		stage: 'if_inf_stage',
		abxUntil: 'if_abx_until',
		interactAt: 'if_interact_at',          // shared with medical.js
		koSeen: 'if_ko_seen',                  // knocked down (Hardcore Revival), already handled
		patient: 'if_saw_patient',             // sawing someone else: whose limb
		patientTarget: 'if_saw_patient_target',
		patientConfirm: 'if_saw_patient_confirm',
		patientConfirmUntil: 'if_saw_patient_confirm_until'
	};

	// ---------- helpers ----------

	// Game clock. KubeJS on this pack does not expose Level.getGameTime() by name, so try the
	// readable name, then Minecraft's internal name (m_46467_), then level data, then real time.
	let timeWay = 0;
	function gameTicks(server) {
		const lvl = server.overworld();
		const ways = [
			() => lvl.getGameTime(),
			() => lvl.m_46467_(),
			() => lvl.getLevelData().getGameTime(),
			() => Math.floor(Date.now() / 50)
		];
		for (let i = timeWay; i < ways.length; i++) {
			try {
				const v = Number(ways[i]());
				if (isFinite(v)) { if (i != timeWay) { timeWay = i; console.info("injury_fusion: game clock via method " + i); } return v; }
			} catch (e) { }
		}
		return Math.floor(Date.now() / 50);
	}
	function now(p) { return gameTicks(p.getServer()); }

	// Hardcore Revival catches a lethal hit before Cripple Player's own "lose a limb instead of dying" roll,
	// so that roll is done here instead, when a zombie knocks you down.
	const HR = (function () {
		try { return Java.loadClass('net.blay09.mods.hardcorerevival.api.HardcoreRevivalAPI'); } catch (e) { return null; }
	})();
	function knockedOut(p) {
		if (HR == null) return false;
		try { return !!HR.isKnockedOut(p); } catch (e) { return false; }
	}
	function nameOf(p) { return String(p.getGameProfile().getName()); }
	function run(p, cmd) { return p.getServer().runCommandSilent(cmd); }

	function limbGone(p, limb) {
		try {
			if (typeof p[limb.getter] === 'function') return !!p[limb.getter]();
		} catch (e) { }
		try { // fallback: read Cripple Player's saved data
			let nbt = p.nbt;
			if (nbt.contains(limb.nbt)) return nbt.getBoolean(limb.nbt);
			if (nbt.contains('cripple_player')) return nbt.getCompound('cripple_player').getBoolean(limb.nbt);
		} catch (e) { }
		return false;
	}

	// "0110" style string: one char per LIMBS entry, '1' = missing
	function limbState(p) {
		let s = '';
		for (let i = 0; i < LIMBS.length; i++) s += limbGone(p, LIMBS[i]) ? '1' : '0';
		return s;
	}

	function limbIndex(part) {
		for (let i = 0; i < LIMBS.length; i++) if (LIMBS[i].part == part) return i;
		return -1;
	}

	function spotLabel(part) {
		let i = limbIndex(part);
		return i >= 0 ? LIMBS[i].label : 'torso';
	}

	// Finds an active effect by translation key (effect.<mod>.<name>), so it works for any
	// mod's effect without needing KubeJS to convert the id.
	function getFx(p, id) {
		let key = 'effect.' + id.replace(':', '.');
		try {
			let it = p.getActiveEffects().iterator();
			while (it.hasNext()) {
				let e = it.next();
				if (String(e.getDescriptionId()) == key) return e;
			}
		} catch (err) { }
		return null;
	}
	function hasFx(p, id) { return getFx(p, id) != null; }
	function giveFx(p, id, seconds, amp) {
		run(p, 'effect give ' + nameOf(p) + ' ' + id + ' ' + seconds + ' ' + amp + ' true');
	}
	function clearFx(p, id) {
		if (hasFx(p, id)) run(p, 'effect clear ' + nameOf(p) + ' ' + id);
	}

	// Hordes infection stage: 0 = I ... 3 = IV, -1 = not infected
	function infectionStage(p) {
		let e = getFx(p, HORDES_INFECTION);
		return e == null ? -1 : Number(e.getAmplifier());
	}

	function isNumb(p) {
		for (let i = 0; i < PAINKILLER_EFFECTS.length; i++) if (hasFx(p, PAINKILLER_EFFECTS[i])) return true;
		return now(p) < Number(p.persistentData.getLong(K.numbUntil));
	}

	function isInfected(p) {
		for (let i = 0; i < INFECTION_EFFECTS.length; i++) if (hasFx(p, INFECTION_EFFECTS[i])) return true;
		return false;
	}

	// Can the infection still be cut out with the bitten limb?
	function canCutOut(p) {
		let stage = infectionStage(p);
		if (stage >= 0) return stage <= CFG.MAX_CUT_STAGE;
		return now(p) - Number(p.persistentData.getLong(K.biteAt)) <= CFG.BITE_WINDOW_TICKS;
	}

	function isUndead(e) {
		try { if (e.isInvertedHealAndHarm()) return true; } catch (err) { }
		return /zombie|undead|infected|walker|rotten/.test(String(e.type));
	}

	// Pick where a bite lands, skipping limbs that are already gone
	function rollBiteSpot(p) {
		let state = limbState(p);
		let options = [];
		let total = 0;
		for (let i = 0; i < BITE_SPOTS.length; i++) {
			let idx = limbIndex(BITE_SPOTS[i][0]);
			if (idx >= 0 && state.charAt(idx) == '1') continue;
			options.push(BITE_SPOTS[i]);
			total += BITE_SPOTS[i][1];
		}
		let r = Math.random() * total;
		for (let i = 0; i < options.length; i++) {
			r -= options[i][1];
			if (r < 0) return options[i][0];
		}
		return 'torso';
	}

	function clearInfectionData(pd) {
		pd.remove(K.bite);
		pd.remove(K.biteAt);
		pd.remove(K.stage);
	}

	// Losing the bitten limb (by saw or in a fight) stops the infection, if it's early enough
	function checkBiteCure(p, part) {
		let pd = p.persistentData;
		if (!pd.contains(K.bite)) return;
		let bite = String(pd.getString(K.bite));
		if (bite != part) {
			p.tell('§7The bite was on your ' + spotLabel(bite) + ', so this won\'t stop the infection.');
			return;
		}
		if (!canCutOut(p)) {
			p.tell('§7Too late. The infection had already spread past it.');
			return;
		}
		for (let i = 0; i < INFECTION_EFFECTS.length; i++) clearFx(p, INFECTION_EFFECTS[i]);
		clearInfectionData(pd);
		p.tell('§aThe infection went with the limb. It won\'t spread now.');
	}

	// Limb lost to Cripple Player's own damage (fatal hits, explosions)
	function onLimbLost(p, limb) {
		// Cripple Player leaves you at 1 HP, so regular bleeding: severe would just kill you.
		giveFx(p, 'apocalypsenow:bleeding', 30, 0);
		if (!isNumb(p)) giveFx(p, 'apocalypsenow:pain', 60, 0);
		p.tell('§4You lost your ' + limb.label + '! §cYou\'re bleeding. Bandage it, then fit a prosthesis.');
		checkBiteCure(p, limb.part);
	}

	// p = whose limb, user = who holds the saw (the same player when sawing your own)
	function cutLimb(p, limb, user, hand) {
		let name = nameOf(p);
		run(p, 'cripple ' + name + ' ' + limb.part + ' true');
		if (!limbGone(p, limb)) {
			user.tell('§cThe saw didn\'t work: Cripple Player rejected the command. Check logs/kubejs/server.log.');
			console.warn('[injury_fusion] /cripple failed for ' + name + ' ' + limb.part);
			return;
		}
		p.persistentData.putString(K.prev, limbState(p)); // so the tick check doesn't treat it as a second loss

		let numb = isNumb(p);
		let dmg = Math.min(numb ? CFG.CUT_DAMAGE_NUMB : CFG.CUT_DAMAGE, Math.max(0, p.getHealth() - 1));
		if (dmg > 0) p.setHealth(p.getHealth() - dmg);

		giveFx(p, 'apocalypsenow:severebleeding', 30, 0);
		if (!numb) {
			giveFx(p, 'apocalypsenow:pain', 120, 0);
			giveFx(p, 'minecraft:nausea', 10, 0);
		}
		run(p, 'execute at ' + name + ' run playsound minecraft:item.axe.strip player @a ~ ~ ~ 1 0.6');
		run(p, 'execute at ' + name + ' run playsound minecraft:entity.player.hurt player @a ~ ~ ~ 1 0.8');
		user.damageEquipment(Java.loadClass('net.minecraft.world.entity.EquipmentSlot')[hand == 'MAIN_HAND' ? 'MAINHAND' : 'OFFHAND'], CFG.SAW_WEAR);

		if (user.getId() == p.getId()) {
			p.tell('§4You sawed off your ' + limb.label + '. §cYou\'re bleeding badly: use a suture kit or bandages, fast.');
		} else {
			p.tell('§4' + nameOf(user) + ' sawed off your ' + limb.label + '. §cYou\'re bleeding badly: you need a suture kit or bandages, fast.');
			user.tell('§7You sawed off ' + name + '\'s ' + limb.label + '. §cStop the bleeding: right-click them with a suture kit or bandage.');
		}
		checkBiteCure(p, limb.part);
	}

	function stageMessage(p, stage, bite) {
		let canSaw = bite != '' && bite != 'torso';
		if (stage == 1) {
			p.tell('§6Infection II: you\'re running a fever. The infection is spreading.'
				+ (canSaw ? ' §eLast chance to saw off your ' + spotLabel(bite) + '.' : ''));
		} else if (stage == 2) {
			p.tell('§cInfection III: it\'s in your blood now.'
				+ (canSaw ? ' Cutting off your ' + spotLabel(bite) + ' won\'t help anymore.' : '')
				+ ' Only a golden apple can cure it. Antibiotics can buy time.');
		} else if (stage >= 3) {
			p.tell('§4Infection IV: you\'re turning. Without a cure you will die and come back as one of them.');
		}
	}

	// ---------- events ----------

	// Remember where the last zombie hit landed, so a bite has a location
	EntityEvents.hurt(event => {
		let p = event.entity;
		if (!p.isPlayer()) return;
		let src = event.source;
		let attacker = src.getEntity();
		let direct = src.getDirectEntity();
		if (attacker == null || direct == null || attacker.getId() != direct.getId()) return; // melee only
		if (!isUndead(attacker)) return;
		p.persistentData.putString(K.lastHit, rollBiteSpot(p));
		p.persistentData.putLong(K.lastHitAt, now(p));
	});

	PlayerEvents.tick(event => {
		let p = event.player;
		let t = now(p);
		if (t % 20 != 0) return; // once a second
		let pd = p.persistentData;
		let state = limbState(p);

		// 1. Limb lost since last check -> bleeding + pain
		if (!pd.contains(K.prev)) {
			pd.putString(K.prev, state);
		} else {
			let prev = String(pd.getString(K.prev));
			if (prev != state) {
				for (let i = 0; i < LIMBS.length; i++) {
					if (state.charAt(i) == '1' && prev.charAt(i) != '1') onLimbLost(p, LIMBS[i]);
				}
				pd.putString(K.prev, state);
			}
		}

		// 1b. Knocked down by a zombie: sometimes it takes the limb it got hold of
		if (knockedOut(p)) {
			if (!pd.getBoolean(K.koSeen)) {
				pd.putBoolean(K.koSeen, true);
				let idx = limbIndex(String(pd.getString(K.lastHit)));
				let fresh = pd.contains(K.lastHitAt) && t - Number(pd.getLong(K.lastHitAt)) <= CFG.KNOCKOUT_HIT_TICKS;
				if (fresh && idx >= 0 && state.charAt(idx) != '1' && Math.random() < CFG.KNOCKOUT_LIMB_CHANCE) {
					run(p, 'cripple ' + nameOf(p) + ' ' + LIMBS[idx].part + ' true'); // bleeding and pain follow on the next check
				}
			}
		} else if (pd.getBoolean(K.koSeen)) {
			pd.remove(K.koSeen);
		}

		// 2. No broken leg once both legs are gone (prosthetics don't break like bone)
		if (state.charAt(2) == '1' && state.charAt(3) == '1') {
			for (let i = 0; i < LEG_INJURY_EFFECTS.length; i++) clearFx(p, LEG_INJURY_EFFECTS[i]);
		}

		// 3. Infection
		if (!isInfected(p)) {
			if (pd.contains(K.bite) || pd.contains(K.stage)) clearInfectionData(pd); // cured, or never infected
			return;
		}

		// 3a. New infection: decide where the bite is
		if (!pd.contains(K.bite)) {
			let recentHit = pd.contains(K.lastHit) && t - Number(pd.getLong(K.lastHitAt)) < 600;
			let spot = recentHit ? String(pd.getString(K.lastHit)) : rollBiteSpot(p);
			let idx = limbIndex(spot);
			if (idx >= 0 && state.charAt(idx) == '1') spot = rollBiteSpot(p); // that limb is already gone
			pd.putString(K.bite, spot);
			pd.putLong(K.biteAt, t);
			if (spot == 'torso') {
				p.tell('§cYou\'ve been bitten on the torso and the wound is infected. You can\'t cut that off: find a golden apple, and use antibiotics to buy time.');
			} else {
				p.tell('§cYou\'ve been bitten on your ' + spotLabel(spot) + ' and the wound is infected. §eSaw it off before the infection reaches stage III, or find a golden apple.');
			}
		}

		// 3b. Stage changes and symptoms (Hordes infection only)
		let stage = infectionStage(p);
		if (stage >= 0) {
			let last = pd.contains(K.stage) ? Number(pd.getInt(K.stage)) : 0;
			if (stage > last) stageMessage(p, stage, String(pd.getString(K.bite)));
			pd.putInt(K.stage, stage);

			if (stage >= 2 && Math.random() < CFG.COUGH_CHANCE) {
				giveFx(p, 'minecraft:nausea', 6, 0);
				p.setStatusMessage('§7*you double over coughing*');
			}
			if (stage >= 3 && !hasFx(p, 'minecraft:weakness')) giveFx(p, 'minecraft:weakness', 5, 0);
		}
	});

	ItemEvents.rightClicked(event => {
		let p = event.player;
		let id = String(event.item.id);
		let pd = p.persistentData;
		let t = now(p);

		// Just used this item on another player: don't also use it on yourself.
		if (pd.contains(K.interactAt) && t - Number(pd.getLong(K.interactAt)) <= 1) {
			pd.remove(K.interactAt);
			event.cancel(); // must be last: it ends the handler
		}

		// Morphine numbs you for a while (for the saw)
		if (MORPHINE_ITEMS.indexOf(id) >= 0) {
			pd.putLong(K.numbUntil, t + CFG.NUMB_TICKS);
			return;
		}

		// (Antibiotics are handled in medical.js, which treats both kinds of infection.)

		if (id != CFG.SAW) return;

		let state = limbState(p);
		let hand = String(event.hand.name());          // MAIN_HAND or OFF_HAND
		let mainArm = String(p.getMainArm().name());   // RIGHT or LEFT
		let sawArm = hand == 'MAIN_HAND' ? mainArm : (mainArm == 'RIGHT' ? 'LEFT' : 'RIGHT');

		// Right-click: pick the next limb that's still there
		if (!p.isShiftKeyDown()) {
			let cur = limbIndex(String(pd.getString(K.target)));
			let next = -1;
			for (let n = 1; n <= LIMBS.length; n++) {
				let i = (cur + n) % LIMBS.length;
				if (state.charAt(i) != '1') { next = i; break; }
			}
			if (next < 0) {
				p.setStatusMessage('§7You have no limbs left to saw off.');
				return;
			}
			pd.putString(K.target, LIMBS[next].part);
			pd.remove(K.confirmPart);
			pd.remove(K.confirmUntil);
			p.setStatusMessage('§eSaw target: §f' + LIMBS[next].label + ' §7(sneak + right-click to cut)');
			return;
		}

		// Sneak + right-click: cut, after a confirmation click
		let idx = limbIndex(String(pd.getString(K.target)));
		if (idx < 0 || state.charAt(idx) == '1') {
			p.setStatusMessage('§7Right-click (not sneaking) to pick a limb first.');
			return;
		}
		let limb = LIMBS[idx];
		if (limb.arm != null && limb.arm == sawArm) {
			p.tell('§cYou can\'t saw off the arm that\'s holding the saw. Swap hands first.');
			return;
		}
		if (String(pd.getString(K.confirmPart)) != limb.part || t > Number(pd.getLong(K.confirmUntil))) {
			pd.putString(K.confirmPart, limb.part);
			pd.putLong(K.confirmUntil, t + CFG.CONFIRM_TICKS);
			p.tell('§4Sneak + right-click again within 5 seconds to saw off your ' + limb.label + '.');
			if (!isNumb(p)) p.tell('§cYou\'re not on painkillers or morphine. This is going to hurt.');
			return;
		}
		pd.remove(K.confirmPart);
		pd.remove(K.confirmUntil);
		cutLimb(p, limb, p, hand);
	});

	// Sawing off someone else's limb. Returns the message for the saw holder's action bar ('' = none).
	function sawOther(m, p, hand) {
		let mpd = m.persistentData;
		let t = now(m);
		let pid = String(p.getStringUUID());
		let state = limbState(p);
		let pname = nameOf(p);

		// Right-click: pick the next limb of theirs that's still there
		if (!m.isShiftKeyDown()) {
			let cur = String(mpd.getString(K.patient)) == pid ? limbIndex(String(mpd.getString(K.patientTarget))) : -1;
			for (let n = 1; n <= LIMBS.length; n++) {
				let i = (cur + n + LIMBS.length) % LIMBS.length;
				if (state.charAt(i) != '1') {
					mpd.putString(K.patient, pid);
					mpd.putString(K.patientTarget, LIMBS[i].part);
					mpd.remove(K.patientConfirm);
					return '§eSaw target: §f' + pname + '\'s ' + LIMBS[i].label + ' §7(sneak + right-click to cut; they must crouch)';
				}
			}
			return '§7' + pname + ' has no limbs left to saw off.';
		}

		// Sneak + right-click: they must agree (crouch), then a confirmation click
		let idx = String(mpd.getString(K.patient)) == pid ? limbIndex(String(mpd.getString(K.patientTarget))) : -1;
		if (idx < 0 || state.charAt(idx) == '1') return '§7Right-click them (not sneaking) to pick a limb first.';
		let limb = LIMBS[idx];
		if (!p.isShiftKeyDown()) {
			m.tell('§c' + pname + ' has to crouch to let you do this.');
			p.tell('§e' + nameOf(m) + ' wants to saw off your ' + limb.label + '. §7Crouch if you agree.');
			return '';
		}
		let key = pid + '/' + limb.part;
		if (String(mpd.getString(K.patientConfirm)) != key || t > Number(mpd.getLong(K.patientConfirmUntil))) {
			mpd.putString(K.patientConfirm, key);
			mpd.putLong(K.patientConfirmUntil, t + CFG.CONFIRM_TICKS);
			m.tell('§4Sneak + right-click again within 5 seconds to saw off ' + pname + '\'s ' + limb.label + '.');
			p.tell('§4' + nameOf(m) + ' is about to saw off your ' + limb.label + '. §7Stop crouching to refuse.'
				+ (isNumb(p) ? '' : ' §cYou\'re not on painkillers. This is going to hurt.'));
			return '';
		}
		mpd.remove(K.patientConfirm);
		mpd.remove(K.patientConfirmUntil);
		cutLimb(p, limb, m, hand);
		return '';
	}

	ItemEvents.entityInteracted(event => {
		if (String(event.item.id) != CFG.SAW) return;
		let m = event.player;
		let p = event.target;
		if (p == null || !p.isPlayer() || p.getId() == m.getId()) return;
		let msg = sawOther(m, p, String(event.hand.name()));
		if (msg) m.setStatusMessage(msg);
		m.persistentData.putLong(K.interactAt, now(m)); // stops the same click also picking your own limb
		event.cancel(); // must be last
	});

	// Fresh start after death: no bite, no pending cut, no numbness.
	// (Dying infected already spawned your zombie through Hordes.)
	PlayerEvents.respawned(event => {
		let p = event.player;
		let pd = p.persistentData;
		let keys = [K.bite, K.biteAt, K.stage, K.confirmPart, K.confirmUntil, K.lastHit, K.lastHitAt, K.numbUntil, K.abxUntil, K.koSeen,
			K.interactAt, K.patient, K.patientTarget, K.patientConfirm, K.patientConfirmUntil];
		for (let i = 0; i < keys.length; i++) pd.remove(keys[i]);
		pd.putString(K.prev, limbState(p));
	});
})();
