// priority: 0
// Injury Fusion, part 2 (works alongside limbs.js):
//
//  1. Wound infection: a new bleeding wound that isn't cleaned within 3 minutes may get infected.
//     Clean it with alcohol, clean rags, a bandage, a suture kit or a medical kit. Plain rags stop
//     the bleeding but don't clean it. An infected wound gets worse in 3 stages (5 min each) and can
//     kill you. Antibiotics cure it (stage III needs two doses).
//  2. Blood: bleeding drains your blood (shown on the action bar). Low blood slows and weakens you,
//     and at 0 you bleed out. Blood bags (+40%) and saline (+15%) put it back; it also refills slowly
//     while you're fed. An empty blood bag draws 25% of your blood into a full one.
//  3. Treating others: right-click another player with a medical item to use it on them.
//     Drawing their blood needs them to crouch, to show they agree.
//  4. Vaccine (injury_fusion:vaccine): immunity to the zombie infection for about an hour.
//  5. Radiation: the wasteland is irradiated. A gas mask or hazmat helmet keeps it out; iodine pills
//     (injury_fusion:iodine_pills) block most of it for 5 minutes.
//  6. Horde zombies (the pack gives them deceasedcraft:entity/... loot tables) bite harder:
//     each hit has an extra chance to infect you.
//
// This is a server script: edit it, then run /reload in-game to apply changes.

(function () {
	const CFG = {
		WOUND_GRACE_TICKS: 3600,         // 3 min to clean a new wound
		WOUND_INFECT_CHANCE: 0.6,        // chance an uncleaned wound gets infected
		SEPSIS_STAGE_TICKS: 6000,        // 5 min per wound-infection stage
		SEPSIS_DAMAGE_EVERY: 10,         // seconds between damage at stage III
		ANTIBIOTIC_COOLDOWN_TICKS: 2400, // 2 min between antibiotic doses
		STAGE_SECONDS: 400,              // one Hordes infection stage (ticksForEffectStage 8000 / 20)

		BLEED_LOSS: 0.5,                 // blood % lost per second while Bleeding
		SEVERE_BLEED_LOSS: 2,            // ... while Severe Bleeding
		BLOOD_REGEN: 0.1,                // % gained per second when not bleeding and fed
		REGEN_MIN_FOOD: 10,              // food level needed to make blood
		BLOOD_BAG: 40,
		SALINE: 15,
		DRAW: 25,                        // % taken by an empty blood bag
		DRAW_MIN: 60,                    // can't give blood below this
		SYRINGE_DRAW: 5,

		VACCINE_TICKS: 72000,            // 1 hour = 3 in-game days

		RAD_UPTAKE: 0.5,                 // dose per second in the wasteland without a mask (100 = max)
		RAD_DECAY: 0.1,                  // dose lost per second elsewhere
		IODINE_TICKS: 6000,              // iodine pills last 5 min
		IODINE_BLOCK: 0.75,              // ... and block 75% of uptake
		IODINE_REMOVE: 10,

		HORDE_BITE_CHANCE: 0.05,         // extra infection chance per horde zombie hit
		HORDE_LOOT_PREFIX: 'deceasedcraft:entity/',
		STATUS_EVERY: 4                  // seconds between action-bar status lines
	};

	const BLEEDING = ['apocalypsenow:bleeding', 'attributeslib:bleeding'];
	const SEVERE = ['apocalypsenow:severebleeding'];
	const HORDES_INFECTION = 'hordes:infected';
	const HORDES_IMMUNITY = 'hordes:immunity';
	const ROMAN = ['I', 'II', 'III', 'IV'];
	const MASKS = [
		'apocalypsenow:gasmask_helmet', 'apocalypsenow:pkm_4gasmask_helmet', 'apocalypsenow:pbf_hamstergasmask_helmet',
		'apocalypsenow:soldier_helmet', 'apocalypsenow:hazmat_suit_helmet'
	];
	const ANTIBIOTICS = ['apocalypsenow:antibiotics', 'apocalypsenow:homemadeantibiotics'];
	const CLEANERS = ['apocalypsenow:cleanrags', 'apocalypsenow:bandage', 'apocalypsenow:suturekit', 'apocalypsenow:medicalkit'];

	// Per-player saved data keys. abxUntil, numbUntil and interactAt are shared with limbs.js.
	const K = {
		wound: 'if_wound',               // '' | dirty | clean | infected
		woundAt: 'if_wound_at',
		wasBleeding: 'if_was_bleeding',
		sepStage: 'if_sep_stage',
		sepAt: 'if_sep_at',
		blood: 'if_blood',
		bloodBand: 'if_blood_band',
		abxUntil: 'if_abx_until',
		numbUntil: 'if_numb_until',
		vaxUntil: 'if_vax_until',
		rad: 'if_rad',
		radBand: 'if_rad_band',
		iodineUntil: 'if_iodine_until',
		inWaste: 'if_in_waste',
		interactAt: 'if_interact_at'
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

	// Hardcore Revival: while you're knocked down, its own timer decides whether you die, so wounds,
	// blood and radiation pause. Picked up with almost no blood, you get enough back to stay up.
	const DOWNED = 'if_downed';
	const REVIVE_MIN_BLOOD = 30;
	const HR = (function () {
		try { return Java.loadClass('net.blay09.mods.hardcorerevival.api.HardcoreRevivalAPI'); } catch (e) { return null; }
	})();
	function knockedOut(p) {
		if (HR == null) return false;
		try { return !!HR.isKnockedOut(p); } catch (e) { return false; }
	}
	function nameOf(p) { return String(p.getGameProfile().getName()); }
	function run(p, cmd) { return p.getServer().runCommandSilent(cmd); }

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
	function anyFx(p, ids) {
		for (let i = 0; i < ids.length; i++) if (hasFx(p, ids[i])) return true;
		return false;
	}
	function giveFx(p, id, seconds, amp) {
		run(p, 'effect give ' + nameOf(p) + ' ' + id + ' ' + seconds + ' ' + amp + ' true');
	}
	function clearFx(p, id) {
		if (hasFx(p, id)) run(p, 'effect clear ' + nameOf(p) + ' ' + id);
	}
	// Keep a short effect running while a condition lasts; it fades a few seconds after.
	function keepFx(p, id, amp) {
		let e = getFx(p, id);
		if (e == null || Number(e.getAmplifier()) < amp || Number(e.getDuration()) < 40) giveFx(p, id, 5, amp);
	}

	// Damage with our own death message; falls back to plain damage if the type didn't load.
	function hurt(p, amount, type) {
		let name = nameOf(p);
		if (!run(p, 'damage ' + name + ' ' + amount + ' injury_fusion:' + type)) run(p, 'damage ' + name + ' ' + amount + ' minecraft:generic');
	}
	function heal(p, amount) {
		let h = Number(p.getHealth()) + amount;
		p.setHealth(Math.max(1, Math.min(Number(p.getMaxHealth()), h)));
	}

	function infectionStage(p) {
		let e = getFx(p, HORDES_INFECTION);
		return e == null ? -1 : Number(e.getAmplifier());
	}

	function getBlood(pd) { return pd.contains(K.blood) ? Number(pd.getDouble(K.blood)) : 100; }
	function setBlood(pd, b) { pd.putDouble(K.blood, Math.max(0, Math.min(100, b))); }
	function addBlood(p, amount) { setBlood(p.persistentData, getBlood(p.persistentData) + amount); }

	function wound(pd) { return String(pd.getString(K.wound)); }
	function clearWound(pd) {
		pd.remove(K.wound); pd.remove(K.woundAt); pd.remove(K.sepStage); pd.remove(K.sepAt);
	}

	function foodLevel(p) {
		try { return Number(p.getFoodData().getFoodLevel()); } catch (e) { return 20; }
	}

	// ---------- 1. wounds and wound infection ----------

	function tickWound(p, pd, t, bleedingNow) {
		let was = pd.getBoolean(K.wasBleeding);
		pd.putBoolean(K.wasBleeding, bleedingNow);
		let w = wound(pd);

		if (bleedingNow && !was && w != 'infected') {
			if (w != 'dirty') p.tell('§cOpen wound. §7Stop the bleeding, then clean it with alcohol, clean rags or a bandage, or it may get infected.');
			pd.putString(K.wound, 'dirty');
			pd.putLong(K.woundAt, t);
			return;
		}
		if (w == 'dirty' || w == 'clean') {
			if (t - Number(pd.getLong(K.woundAt)) < CFG.WOUND_GRACE_TICKS) return;
			if (w == 'dirty' && Math.random() < CFG.WOUND_INFECT_CHANCE) {
				pd.putString(K.wound, 'infected');
				pd.putInt(K.sepStage, 1);
				pd.putLong(K.sepAt, t);
				p.tell('§6Your wound is red, swollen and hot: it\'s infected. §eTake antibiotics before it spreads.');
			} else {
				clearWound(pd);
				if (w == 'dirty') p.tell('§7Your wound is closing up. You were lucky it didn\'t get infected.');
			}
			return;
		}
		if (w != 'infected') return;

		let stage = Math.max(1, Number(pd.getInt(K.sepStage)));
		if (stage < 3 && t - Number(pd.getLong(K.sepAt)) >= CFG.SEPSIS_STAGE_TICKS) {
			stage++;
			pd.putInt(K.sepStage, stage);
			pd.putLong(K.sepAt, t);
			if (stage == 2) p.tell('§6The wound infection is spreading and you\'re running a fever. §eAntibiotics, now.');
			else p.tell('§4Blood poisoning. You\'re getting weaker by the minute, and you will die without antibiotics.');
		}
		if (stage == 1) {
			if (Math.random() < 1 / 30) giveFx(p, 'minecraft:hunger', 10, 0);
		} else if (stage == 2) {
			keepFx(p, 'minecraft:weakness', 0);
			if (Math.random() < 1 / 20) giveFx(p, 'minecraft:slowness', 8, 0);
			if (Math.random() < 1 / 40) giveFx(p, 'minecraft:nausea', 6, 0);
		} else {
			keepFx(p, 'minecraft:weakness', 1);
			keepFx(p, 'minecraft:slowness', 0);
			keepFx(p, 'minecraft:mining_fatigue', 0);
			if (Math.floor(t / 20) % CFG.SEPSIS_DAMAGE_EVERY == 0) hurt(p, 1, 'wound_infection');
		}
	}

	// Cleaning a dirty wound (alcohol, clean rags, bandage, suture kit, medical kit)
	function cleanWound(p, quiet) {
		let pd = p.persistentData;
		if (wound(pd) != 'dirty') return false;
		pd.putString(K.wound, 'clean');
		if (!quiet) p.tell('§aThe wound is clean and dressed. It should heal without trouble.');
		return true;
	}

	// Antibiotics: cure a wound infection and push the zombie infection back a stage.
	// Returns 'used', 'cooldown' or 'none' (nothing to treat).
	function useAntibiotics(p) {
		let pd = p.persistentData;
		let t = now(p);
		let hordes = infectionStage(p);
		let infectedWound = wound(pd) == 'infected';
		if (hordes < 0 && !infectedWound) return 'none';
		if (t < Number(pd.getLong(K.abxUntil))) return 'cooldown';
		pd.putLong(K.abxUntil, t + CFG.ANTIBIOTIC_COOLDOWN_TICKS);

		if (infectedWound) {
			if (Number(pd.getInt(K.sepStage)) >= 3) {
				pd.putInt(K.sepStage, 1);
				pd.putLong(K.sepAt, t);
				p.tell('§aThe antibiotics are fighting the blood poisoning. §eYou\'ll need one more dose to clear it.');
			} else {
				clearWound(pd);
				p.tell('§aThe antibiotics cleared the wound infection.');
			}
		}
		if (hordes >= 0) {
			let newStage = Math.max(0, hordes - 1);
			run(p, 'effect clear ' + nameOf(p) + ' ' + HORDES_INFECTION);
			giveFx(p, HORDES_INFECTION, CFG.STAGE_SECONDS, newStage);
			p.tell(newStage < hordes
				? '§aThe antibiotics pushed the zombie infection back to stage ' + ROMAN[newStage] + '. They won\'t cure it: only a golden apple, or cutting out the bite early.'
				: '§aThe antibiotics slowed the zombie infection down. They won\'t cure it: only a golden apple, or cutting out the bite early.');
		}
		return 'used';
	}

	// ---------- 2. blood ----------

	function tickBlood(p, pd, t, bleeding, severe) {
		let b = getBlood(pd);
		if (severe) b -= CFG.SEVERE_BLEED_LOSS;
		else if (bleeding) b -= CFG.BLEED_LOSS;
		else if (b < 100 && foodLevel(p) >= CFG.REGEN_MIN_FOOD) b += CFG.BLOOD_REGEN;
		setBlood(pd, b);
		b = getBlood(pd);

		let band = b >= 70 ? 0 : b >= 50 ? 1 : b >= 30 ? 2 : b >= 15 ? 3 : 4;
		let prev = Number(pd.getInt(K.bloodBand));
		if (band > prev) {
			if (band == 1) p.tell('§cYou\'ve lost a lot of blood. You feel lightheaded.');
			else if (band == 2) p.tell('§cYour vision keeps going dark. You need a blood bag or saline.');
			else if (band == 3) p.tell('§4You\'re about to pass out from blood loss.');
			else p.tell('§4You\'re bleeding out. Get a blood bag in you now.');
		}
		pd.putInt(K.bloodBand, band);

		if (band >= 1) keepFx(p, 'minecraft:slowness', band >= 3 ? 1 : 0);
		if (band >= 2) {
			keepFx(p, 'minecraft:weakness', band >= 3 ? 1 : 0);
			if (Math.random() < 1 / 20) giveFx(p, 'minecraft:darkness', 3, 0);
		}
		if (band >= 3) {
			keepFx(p, 'minecraft:mining_fatigue', 0);
			if (Math.random() < 1 / 15) giveFx(p, 'minecraft:nausea', 5, 0);
		}
		if (band >= 4) {
			if (Math.random() < 1 / 5) giveFx(p, 'minecraft:blindness', 2, 0);
			if (Math.floor(t / 20) % 5 == 0) hurt(p, 1, 'blood_loss');
		}
		if (b <= 0) hurt(p, 1000, 'blood_loss');
	}

	// ---------- 4. vaccine ----------

	function vaccinate(p) {
		let pd = p.persistentData;
		let t = now(p);
		if (infectionStage(p) >= 0) {
			return 'Too late for a vaccine: it can\'t fight an infection that\'s already in the blood. That needs a cure.';
		}
		let left = Number(pd.getLong(K.vaxUntil)) - t;
		if (left > CFG.VACCINE_TICKS / 2) return 'Already vaccinated (' + Math.ceil(left / 1200) + ' min left). A booster only works in the last half.';
		pd.putLong(K.vaxUntil, t + CFG.VACCINE_TICKS);
		giveFx(p, HORDES_IMMUNITY, CFG.VACCINE_TICKS / 20, 0);
		p.tell('§aVaccinated. You\'re immune to the zombie infection for about an hour (3 in-game days).');
		return '';
	}

	function tickVaccine(p, pd, t) {
		if (!pd.contains(K.vaxUntil)) return;
		let until = Number(pd.getLong(K.vaxUntil));
		if (until > t) {
			let e = getFx(p, HORDES_IMMUNITY); // put it back if milk or anything else cleared it
			if (e == null || Number(e.getDuration()) < 100) giveFx(p, HORDES_IMMUNITY, Math.ceil((until - t) / 20), 0);
		} else {
			pd.remove(K.vaxUntil);
			p.tell('§eYour vaccine has worn off. You can catch the infection again.');
		}
	}

	// ---------- 5. radiation ----------

	function takeIodine(p) {
		let pd = p.persistentData;
		pd.putLong(K.iodineUntil, now(p) + CFG.IODINE_TICKS);
		pd.putDouble(K.rad, Math.max(0, Number(pd.getDouble(K.rad)) - CFG.IODINE_REMOVE));
		p.tell('§aIodine pills taken. For 5 minutes your body soaks up much less radiation.');
	}

	function tickRadiation(p, pd, t) {
		let biome = '';
		try { biome = String(p.block.biomeId); } catch (e) { }
		let head = '';
		try { head = String(p.headArmorItem.id); } catch (e) { }
		let exposed = /wasteland/.test(biome) && MASKS.indexOf(head) < 0;
		let dose = Number(pd.getDouble(K.rad));

		if (exposed) {
			let up = CFG.RAD_UPTAKE;
			if (t < Number(pd.getLong(K.iodineUntil))) up *= 1 - CFG.IODINE_BLOCK;
			dose = Math.min(100, dose + up);
			if (!pd.getBoolean(K.inWaste)) p.tell('§eThe air here is irradiated. §7Put on a gas mask or hazmat helmet. Iodine pills slow it down.');
			let name = nameOf(p);
			run(p, 'execute at ' + name + ' run playsound minecraft:block.note_block.hat player ' + name + ' ~ ~ ~ 0.35 ' + (1.6 + Math.random() * 0.4).toFixed(2));
		} else if (dose > 0) {
			dose = Math.max(0, dose - CFG.RAD_DECAY);
		}
		pd.putBoolean(K.inWaste, exposed);
		if (dose <= 0 && !pd.contains(K.rad)) return;
		pd.putDouble(K.rad, dose);

		let band = dose >= 75 ? 3 : dose >= 50 ? 2 : dose >= 25 ? 1 : 0;
		let prev = Number(pd.getInt(K.radBand));
		if (band > prev) {
			if (band == 1) p.tell('§eRadiation sickness: you feel queasy and tired.');
			else if (band == 2) p.tell('§6Radiation sickness is getting worse. Get out of the wasteland.');
			else p.tell('§4Severe radiation sickness. You\'re dying.');
		}
		pd.putInt(K.radBand, band);

		if (band >= 1) {
			if (Math.random() < 1 / 20) giveFx(p, 'minecraft:hunger', 10, 0);
			if (Math.random() < 1 / 60) giveFx(p, 'minecraft:nausea', 6, 0);
		}
		if (band >= 2) keepFx(p, 'minecraft:weakness', band >= 3 ? 1 : 0);
		if (band >= 3) {
			keepFx(p, 'minecraft:slowness', 0);
			if (Math.floor(t / 20) % 10 == 0) hurt(p, 1, 'radiation');
		}
	}

	// ---------- status line ----------

	function status(p, pd, t, bleedingNow) {
		if (Math.floor(t / 20) % CFG.STATUS_EVERY != 0) return;
		let parts = [];
		let b = getBlood(pd);
		if (b < 95 || bleedingNow) parts.push((b < 50 ? '§4' : '§c') + 'Blood ' + Math.round(b) + '%');
		let w = wound(pd);
		if (w == 'dirty') parts.push('§eWound: dirty');
		else if (w == 'infected') parts.push('§6Wound infected (' + ROMAN[Math.max(0, Number(pd.getInt(K.sepStage)) - 1)] + ')');
		let rad = Number(pd.getDouble(K.rad));
		if (rad >= 1) parts.push('§aRadiation ' + Math.round(rad));
		if (parts.length) p.setStatusMessage(parts.join(' §8| '));
	}

	// ---------- events ----------

	PlayerEvents.tick(event => {
		let p = event.player;
		let t = now(p);
		if (t % 20 != 0) return; // once a second
		if (!p.isAlive() || p.isSpectator()) return;
		let pd = p.persistentData;
		if (knockedOut(p)) { pd.putBoolean(DOWNED, true); return; }
		if (pd.getBoolean(DOWNED)) {
			pd.remove(DOWNED);
			if (getBlood(pd) < REVIVE_MIN_BLOOD) {
				setBlood(pd, REVIVE_MIN_BLOOD);
				p.tell('§eYou\'re back on your feet, barely. §cYou\'ve lost a lot of blood: stop any bleeding and get a blood bag in you.');
			}
		}
		let bleeding = anyFx(p, BLEEDING);
		let severe = anyFx(p, SEVERE);

		tickWound(p, pd, t, bleeding || severe);
		tickBlood(p, pd, t, bleeding, severe);
		tickVaccine(p, pd, t);
		tickRadiation(p, pd, t);
		status(p, pd, t, bleeding || severe);
	});

	// Using items on yourself
	ItemEvents.rightClicked(event => {
		let p = event.player;
		let id = String(event.item.id);
		let pd = p.persistentData;
		let t = now(p);

		// Just used this item on another player: don't also use it on yourself.
		if (pd.contains(K.interactAt) && t - Number(pd.getLong(K.interactAt)) <= 1) {
			pd.remove(K.interactAt);
			event.cancel();
		}

		if (ANTIBIOTICS.indexOf(id) >= 0) {
			let r = useAntibiotics(p);
			if (r == 'none') return; // nothing to treat: leave the item's normal behaviour alone
			if (r == 'cooldown') p.setStatusMessage('§7Too soon for another dose. Wait a bit.');
			else if (!p.isCreative()) event.item.shrink(1);
			event.cancel(); // must be last: it ends the handler
		}

		if (id == 'apocalypsenow:alcohol') {
			let w = wound(pd);
			if (w == 'dirty') {
				cleanWound(p, true);
				if (!p.isCreative()) event.item.shrink(1);
				heal(p, -1);
				p.tell('§eYou pour alcohol on the wound. It burns like hell, but it\'s clean now.');
				event.cancel();
			}
			if (w == 'infected') p.tell('§7It\'s already infected. Cleaning it won\'t help now: you need antibiotics.');
			return;
		}

		if (CLEANERS.indexOf(id) >= 0) {
			if (anyFx(p, BLEEDING) || anyFx(p, SEVERE) || id == 'apocalypsenow:suturekit' || id == 'apocalypsenow:medicalkit') cleanWound(p, false);
			return;
		}
		if (id == 'apocalypsenow:rags') {
			if (wound(pd) == 'dirty' && anyFx(p, BLEEDING)) p.tell('§7The rags will stop the bleeding, but they\'re dirty. Clean the wound with alcohol or it may get infected.');
			return;
		}

		if (id == 'apocalypsenow:bloodbag') {
			addBlood(p, CFG.BLOOD_BAG);
			p.tell('§aBlood transfusion: blood back up to ' + Math.round(getBlood(pd)) + '%.');
			return; // Apocalypse Now still heals you and uses up the bag
		}
		if (id == 'apocalypsenow:saline') {
			addBlood(p, CFG.SALINE);
			p.tell('§aSaline drip: blood volume up to ' + Math.round(getBlood(pd)) + '%.');
			return;
		}
		if (id == 'apocalypsenow:emptybloodbag') {
			if (getBlood(pd) < CFG.DRAW_MIN) {
				p.tell('§cYou\'ve lost too much blood to give any more.');
				event.cancel();
			}
			addBlood(p, -CFG.DRAW);
			return; // Apocalypse Now fills the bag
		}
		if (id == 'apocalypsenow:syringe') {
			addBlood(p, -CFG.SYRINGE_DRAW);
			return;
		}

		if (id == 'injury_fusion:vaccine') {
			let msg = vaccinate(p);
			if (msg) p.tell('§7' + msg);
			else if (!p.isCreative()) event.item.shrink(1);
			event.cancel();
		}
		if (id == 'injury_fusion:iodine_pills') {
			takeIodine(p);
			if (!p.isCreative()) event.item.shrink(1);
			event.cancel();
		}
	});

	// ---------- 3. using items on another player ----------

	function told(medic, patient, toMedic, toPatient) {
		if (toMedic) medic.tell(toMedic);
		if (toPatient) patient.tell(toPatient);
	}

	// Each handler returns true (used: item is consumed), false (refused, with a message) or null (not handled).
	const ON_OTHERS = {
		'apocalypsenow:bandage': (m, p) => dressWound(m, p, 4, 'apocalypsenow:bandaged', true, 'bandaged'),
		'apocalypsenow:cleanrags': (m, p) => dressWound(m, p, 3, 'apocalypsenow:bandagedd', true, 'dressed'),
		'apocalypsenow:rags': (m, p) => dressWound(m, p, -1, 'apocalypsenow:bandagedd', false, 'tied rags around'),
		'apocalypsenow:suturekit': (m, p) => {
			heal(p, 20);
			giveFx(p, 'minecraft:regeneration', 6, 1);
			['apocalypsenow:bleeding', 'apocalypsenow:severebleeding', 'apocalypsenow:scratch'].forEach(id => clearFx(p, id));
			cleanWound(p, true);
			told(m, p, '§aYou stitched up ' + nameOf(p) + '.', '§a' + nameOf(m) + ' stitched up your wounds.');
			return true;
		},
		'apocalypsenow:medicalkit': (m, p) => {
			heal(p, 8);
			giveFx(p, 'minecraft:regeneration', 15, 1);
			['apocalypsenow:bleeding', 'apocalypsenow:scratch'].forEach(id => clearFx(p, id));
			giveFx(p, 'apocalypsenow:bandaged', 15, 1);
			cleanWound(p, true);
			told(m, p, '§aYou patched up ' + nameOf(p) + ' with a medical kit.', '§a' + nameOf(m) + ' patched you up with a medical kit.');
			return true;
		},
		'apocalypsenow:splint': (m, p) => {
			if (!hasFx(p, 'apocalypsenow:brokenleg')) { m.tell('§7' + nameOf(p) + '\'s leg isn\'t broken.'); return false; }
			clearFx(p, 'apocalypsenow:brokenleg');
			giveFx(p, 'apocalypsenow:splintedleg', 6, 1);
			told(m, p, '§aYou set ' + nameOf(p) + '\'s broken leg in a splint.', '§a' + nameOf(m) + ' set your broken leg in a splint.');
			return true;
		},
		'apocalypsenow:pain_killers': (m, p) => {
			heal(p, 3);
			giveFx(p, 'apocalypsenow:painkillerseffect', 40, 1);
			clearFx(p, 'apocalypsenow:pain');
			told(m, p, '§aYou gave ' + nameOf(p) + ' painkillers.', '§a' + nameOf(m) + ' gave you painkillers.');
			return true;
		},
		'apocalypsenow:morphine': (m, p) => {
			giveFx(p, 'minecraft:resistance', 35, 3);
			clearFx(p, 'apocalypsenow:pain');
			p.persistentData.putLong(K.numbUntil, now(p) + 3600);
			told(m, p, '§aYou gave ' + nameOf(p) + ' a shot of morphine.', '§a' + nameOf(m) + ' gave you a shot of morphine. You can\'t feel much now.');
			return true;
		},
		'apocalypsenow:alcohol': (m, p) => {
			if (!cleanWound(p, true)) { m.tell('§7' + nameOf(p) + ' has no fresh wound to clean.'); return false; }
			told(m, p, '§aYou cleaned ' + nameOf(p) + '\'s wound with alcohol.', '§e' + nameOf(m) + ' poured alcohol on your wound. It burns, but it\'s clean now.');
			return true;
		},
		'apocalypsenow:antibiotics': (m, p) => giveAntibioticsTo(m, p),
		'apocalypsenow:homemadeantibiotics': (m, p) => giveAntibioticsTo(m, p),
		'apocalypsenow:bloodbag': (m, p) => {
			addBlood(p, CFG.BLOOD_BAG);
			heal(p, 15);
			told(m, p, '§aYou gave ' + nameOf(p) + ' a blood transfusion.', '§a' + nameOf(m) + ' gave you a blood transfusion. Blood: ' + Math.round(getBlood(p.persistentData)) + '%.');
			return true;
		},
		'apocalypsenow:saline': (m, p) => {
			addBlood(p, CFG.SALINE);
			told(m, p, '§aYou hooked ' + nameOf(p) + ' up to a saline drip.', '§a' + nameOf(m) + ' gave you a saline drip. Blood: ' + Math.round(getBlood(p.persistentData)) + '%.');
			return true;
		},
		'apocalypsenow:emptybloodbag': (m, p) => {
			if (!p.isShiftKeyDown()) {
				told(m, p, '§7' + nameOf(p) + ' has to crouch to let you draw their blood.', '§e' + nameOf(m) + ' wants to draw some of your blood. §7Crouch if you agree.');
				return false;
			}
			if (getBlood(p.persistentData) < CFG.DRAW_MIN || Number(p.getHealth()) <= 4) {
				m.tell('§c' + nameOf(p) + ' is too weak to give blood.');
				return false;
			}
			addBlood(p, -CFG.DRAW);
			heal(p, -2);
			m.give(Item.of('apocalypsenow:bloodbag'));
			told(m, p, '§aYou drew a bag of blood from ' + nameOf(p) + '.', '§e' + nameOf(m) + ' drew a bag of your blood. Blood: ' + Math.round(getBlood(p.persistentData)) + '%.');
			return true;
		},
		'injury_fusion:vaccine': (m, p) => {
			let msg = vaccinate(p);
			if (msg) { m.tell('§7' + nameOf(p) + ': ' + msg); return false; }
			m.tell('§aYou vaccinated ' + nameOf(p) + '.');
			return true;
		},
		'injury_fusion:iodine_pills': (m, p) => {
			takeIodine(p);
			m.tell('§aYou gave ' + nameOf(p) + ' iodine pills.');
			return true;
		}
	};

	function dressWound(m, p, healAmount, dressedFx, cleans, verb) {
		let bleeding = hasFx(p, 'apocalypsenow:bleeding');
		let severe = hasFx(p, 'apocalypsenow:severebleeding');
		let scratch = hasFx(p, 'apocalypsenow:scratch');
		if (!bleeding && !severe && !scratch) { m.tell('§7' + nameOf(p) + ' isn\'t bleeding.'); return false; }
		if (severe && !cleans) { m.tell('§7Rags won\'t hold a wound that bad. Use a bandage or a suture kit.'); return false; }
		heal(p, healAmount);
		['apocalypsenow:bleeding', 'apocalypsenow:severebleeding', 'apocalypsenow:scratch'].forEach(id => clearFx(p, id));
		giveFx(p, dressedFx, 45, 1);
		if (cleans) cleanWound(p, true);
		told(m, p, '§aYou ' + verb + ' ' + nameOf(p) + '\'s wound.', '§a' + nameOf(m) + ' ' + verb + ' your wound.'
			+ (cleans ? '' : ' §7The rags are dirty: clean it with alcohol.'));
		return true;
	}

	function giveAntibioticsTo(m, p) {
		let r = useAntibiotics(p);
		if (r == 'none') { m.tell('§7' + nameOf(p) + ' doesn\'t have an infection.'); return false; }
		if (r == 'cooldown') { m.tell('§7Too soon for another dose for ' + nameOf(p) + '. Wait a bit.'); return false; }
		m.tell('§aYou gave ' + nameOf(p) + ' antibiotics.');
		return true;
	}

	ItemEvents.entityInteracted(event => {
		let m = event.player;
		let p = event.target;
		if (p == null || !p.isPlayer() || p.getId() == m.getId()) return;
		let handler = ON_OTHERS[String(event.item.id)];
		if (!handler) return;
		let used = handler(m, p);
		m.persistentData.putLong(K.interactAt, now(m)); // stops the same click also using it on yourself
		if (used && !m.isCreative()) event.item.shrink(1);
		event.cancel(); // must be last
	});

	// ---------- 6. horde zombies bite harder ----------

	function isHordeMob(e) {
		try { return String(e.getLootTable()).indexOf(CFG.HORDE_LOOT_PREFIX) == 0; } catch (err) { }
		try { return String(e.nbt.getString('DeathLootTable')).indexOf(CFG.HORDE_LOOT_PREFIX) == 0; } catch (err) { }
		return false;
	}

	EntityEvents.hurt(event => {
		let p = event.entity;
		if (!p.isPlayer()) return;
		let src = event.source;
		let attacker = src.getEntity();
		let direct = src.getDirectEntity();
		if (attacker == null || direct == null || attacker.getId() != direct.getId()) return; // melee only
		if (Math.random() >= CFG.HORDE_BITE_CHANCE) return;
		if (!isHordeMob(attacker)) return;
		if (infectionStage(p) >= 0 || hasFx(p, HORDES_IMMUNITY)) return;
		giveFx(p, HORDES_INFECTION, CFG.STAGE_SECONDS, 0);
	});

	// ---------- fresh start after death ----------
	// Blood, wounds and radiation reset. A vaccine that hasn't worn off yet still counts.
	PlayerEvents.respawned(event => {
		let pd = event.player.persistentData;
		[K.wound, K.woundAt, K.wasBleeding, K.sepStage, K.sepAt, K.blood, K.bloodBand,
			K.rad, K.radBand, K.iodineUntil, K.inWaste, K.interactAt, DOWNED].forEach(k => pd.remove(k));
	});
})();
