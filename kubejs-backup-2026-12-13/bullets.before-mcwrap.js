// priority: 0
// Injury Fusion, part 4: gunshot wounds (works alongside medical.js and limbs.js).
//
//  - Getting shot by any TaCZ gun (another player, or an armed mob) can leave the bullet lodged in
//    your chest, an arm or a leg; you're told where. Some go straight through instead. A bulletproof
//    vest can stop chest hits and a ballistic helmet head hits. Head hits never lodge: they graze.
//  - While a bullet is in you, the wound keeps tearing open, the limb works badly (a leg slows you,
//    an arm tires you, the chest weakens you) and after 10 minutes the wound goes bad (infected).
//  - Carve it out: hold a scalpel (or a knife, which is worse) and right-click to see your bullets
//    and pick one, then sneak + right-click to dig it out. Surgical clamps in your other hand make it
//    far more likely to come out. Painkillers or morphine first take most of the pain and damage;
//    alcohol on the wound first keeps it clean. You can't cut into the arm holding the blade.
//  - On someone else: right-click them with the scalpel to pick a bullet, then sneak + right-click.
//    They have to crouch to show they agree.
//  - The hole left behind (or a bullet that went straight through) keeps bleeding until you patch
//    it: a bandage, suture kit, medical kit or rags, anything that stops the bleeding.
//  - Cutting off a limb takes any bullets in it with it.
//
// This is a server script: edit it, then run /reload in-game to apply changes.

(function () {
	const CFG = {
		LODGE_CHANCE: 0.7,            // otherwise the bullet goes straight through
		VEST_STOP: 0.7,               // a bulletproof vest stops a chest hit
		HELMET_STOP: 0.6,             // a ballistic helmet stops a head hit
		MAX_PER_PART: 3,
		HIT_COOLDOWN_TICKS: 5,        // one wound per burst of shotgun pellets
		REOPEN_TICKS: 1800,           // a lodged bullet tears the wound open again every 90 s...
		REOPEN_TICKS_CHEST: 1200,     // ...60 s in the chest
		ROT_SECONDS: 600,             // 10 min with a bullet in you and the wound gets infected
		SURGERY_COOLDOWN_TICKS: 20,
		SELECT_TICKS: 1200,           // how long a medic's choice of bullet is remembered

		// Chance the bullet comes out on one try
		CHANCE: { scalpel: 0.5, knife: 0.3 },
		CHANCE_CLAMPS: { scalpel: 0.95, knife: 0.7 },
		MEDIC_BONUS: 0.15,            // someone else doing it can see what they're doing
		SELF_CHEST_PENALTY: 0.2,      // digging in your own chest is hard

		// Health lost per try (never kills you)
		CUT_DAMAGE: { scalpel: 3, knife: 5 },
		CHEST_EXTRA: 1,
		NUMB_DAMAGE: 1,               // on painkillers or morphine
		SCALPEL_BREAK_CHANCE: 0.2     // if the scalpel has no durability bar: chance it snaps per use
	};

	const SCALPEL = 'apocalypsenow:scalpel';
	const CLAMPS = 'apocalypsenow:surgicalclamps';
	const BLEEDING = ['apocalypsenow:bleeding', 'attributeslib:bleeding'];
	const SEVERE = ['apocalypsenow:severebleeding'];
	const PAINKILLER_EFFECTS = ['apocalypsenow:painkillerseffect', 'legendarysurvivaloverhaul:painkiller'];
	const BULLET_NBT = "{display:{Name:'{\"text\":\"Extracted Bullet\",\"italic\":false}',Lore:['{\"text\":\"Dug out of a gunshot wound.\",\"color\":\"gray\",\"italic\":true}']}}";

	const PARTS = [
		{ key: 'chest', label: 'chest', limb: null, arm: null },
		{ key: 'left_arm', label: 'left arm', limb: 'cripple_player$isLeftArmDisabled', arm: 'LEFT' },
		{ key: 'right_arm', label: 'right arm', limb: 'cripple_player$isRightArmDisabled', arm: 'RIGHT' },
		{ key: 'left_leg', label: 'left leg', limb: 'cripple_player$isLeftLegDisabled', arm: null },
		{ key: 'right_leg', label: 'right leg', limb: 'cripple_player$isRightLegDisabled', arm: null }
	];

	// Per-player saved data. wound, woundAt, wasBleeding, sepStage, sepAt, numbUntil and interactAt
	// are shared with medical.js and limbs.js.
	const K = {
		bullets: 'if_bullets',        // one digit per PARTS entry: how many bullets are lodged there
		open: 'if_bullet_open',       // holes still to be patched
		reopenAt: 'if_bullet_reopen_at',
		rot: 'if_bullet_rot',
		hitAt: 'if_bullet_hit_at',
		sel: 'if_bullet_sel',         // which of your own bullets you picked
		surgeryAt: 'if_surgery_at',
		pt: 'if_bullet_pt',           // medic: whose bullet...
		ptPart: 'if_bullet_pt_part',  // ...and which one
		ptAt: 'if_bullet_pt_at',
		wound: 'if_wound',
		woundAt: 'if_wound_at',
		wasBleeding: 'if_was_bleeding',
		sepStage: 'if_sep_stage',
		sepAt: 'if_sep_at',
		numbUntil: 'if_numb_until',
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
	function nameOf(p) { return String(p.getGameProfile().getName()); }
	function uuidOf(p) { return String(p.getStringUUID()); }
	function run(p, cmd) { return p.getServer().runCommandSilent(cmd); }

	const HR = (function () {
		try { return Java.loadClass('net.blay09.mods.hardcorerevival.api.HardcoreRevivalAPI'); } catch (e) { return null; }
	})();
	function knockedOut(p) {
		if (HR == null) return false;
		try { return !!HR.isKnockedOut(p); } catch (e) { return false; }
	}
	const EquipmentSlot = (function () {
		try { return Java.loadClass('net.minecraft.world.entity.EquipmentSlot'); } catch (e) { return null; }
	})();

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
	function keepFx(p, id, amp) {
		let e = getFx(p, id);
		if (e == null || Number(e.getAmplifier()) < amp || Number(e.getDuration()) < 40) giveFx(p, id, 5, amp);
	}
	function isNumb(p) {
		for (let i = 0; i < PAINKILLER_EFFECTS.length; i++) if (hasFx(p, PAINKILLER_EFFECTS[i])) return true;
		return now(p) < Number(p.persistentData.getLong(K.numbUntil));
	}
	function sound(p, id) {
		run(p, 'execute at ' + nameOf(p) + ' run playsound ' + id + ' player @a ~ ~ ~ 1 1');
	}
	// Surgery hurts but never kills
	function cut(p, amount) {
		let hp = Number(p.getHealth());
		p.setHealth(Math.max(1, hp - amount));
		sound(p, 'minecraft:entity.player.hurt');
	}

	function armorId(p, slot) {
		try { return String(p.getItemBySlot(EquipmentSlot[slot]).id); } catch (e) { return ''; }
	}
	function limbMissing(p, part) {
		if (!part.limb) return false;
		try { return !!p[part.limb](); } catch (e) { return false; }
	}

	// Bullet counts, one digit per part
	function bullets(pd) {
		let s = String(pd.getString(K.bullets));
		while (s.length < PARTS.length) s += '0';
		return s;
	}
	function countAt(pd, i) { return Number(bullets(pd).charAt(i)); }
	function setCount(pd, i, n) {
		let s = bullets(pd);
		s = s.substring(0, i) + Math.max(0, Math.min(9, n)) + s.substring(i + 1);
		if (/^0+$/.test(s)) pd.remove(K.bullets); else pd.putString(K.bullets, s);
	}
	function total(pd) {
		let s = bullets(pd), n = 0;
		for (let i = 0; i < s.length; i++) n += Number(s.charAt(i));
		return n;
	}
	function partIndex(key) {
		for (let i = 0; i < PARTS.length; i++) if (PARTS[i].key == key) return i;
		return -1;
	}
	function listBullets(pd) {
		let out = [];
		for (let i = 0; i < PARTS.length; i++) {
			let n = countAt(pd, i);
			if (n > 0) out.push(PARTS[i].label + (n > 1 ? ' x' + n : ''));
		}
		return out.join(', ');
	}
	// The next part (after `from`) that has a bullet in it
	function nextLodged(pd, from) {
		for (let k = 1; k <= PARTS.length; k++) {
			let i = (from + k + PARTS.length) % PARTS.length;
			if (countAt(pd, i) > 0) return i;
		}
		return -1;
	}

	function toolKind(id) {
		if (id == SCALPEL) return 'scalpel';
		if (/knife/.test(id) && !/spear|utensil|throw/.test(id)) return 'knife';
		return null;
	}
	function otherHandId(m, hand) {
		try { return String((hand == 'MAIN_HAND' ? m.getOffhandItem() : m.getMainHandItem()).id); } catch (e) { return ''; }
	}
	function toolArm(m, hand) {
		let mainArm = String(m.getMainArm().name());
		return hand == 'MAIN_HAND' ? mainArm : (mainArm == 'RIGHT' ? 'LEFT' : 'RIGHT');
	}
	function wearTool(m, stack) {
		if (m.isCreative()) return;
		try {
			if (stack.isDamageableItem()) {
				let d = Number(stack.getDamageValue()) + 1;
				if (d >= Number(stack.getMaxDamage())) {
					stack.shrink(1);
					sound(m, 'minecraft:entity.item.break');
				} else stack.setDamageValue(d);
				return;
			}
		} catch (e) { }
		if (Math.random() < CFG.SCALPEL_BREAK_CHANCE) {
			stack.shrink(1);
			sound(m, 'minecraft:entity.item.break');
			m.tell('§7The blade snapped.');
		}
	}

	// ---------- getting shot ----------

	function entityId(e) {
		try { let t = e.type; if (t != null) return String(t); } catch (x) { }
		try { return String(e.getEncodeId()); } catch (x) { }
		return '';
	}
	function isBullet(e) {
		if (e == null) return false;
		try { if (/bullet/i.test(String(e.getClass().getSimpleName()))) return true; } catch (x) { }
		return /bullet/.test(entityId(e));
	}
	// The bullet entity if this damage is a gunshot (null when it's a gunshot without one), else false
	function gunshot(src) {
		let d = null, a = null, msg = '';
		try { d = src.getDirectEntity(); } catch (x) { }
		try { a = src.getEntity(); } catch (x) { }
		if (isBullet(d)) return d;
		if (isBullet(a)) return a;
		try { msg = String(src.getMsgId()); } catch (x) { }
		if (msg.indexOf('tacz.bullet') == 0) return null;
		return false;
	}

	function num(v, k) {
		try { return Number(v[k]()); } catch (e) { }
		try { return Number(v[k]); } catch (e) { }
		return 0;
	}

	// Where on the body the bullet hit: head, chest, left_arm, right_arm, left_leg or right_leg
	function hitPart(p, bullet) {
		if (bullet == null) {
			let r = Math.random();
			return r < 0.4 ? 'chest' : r < 0.55 ? 'left_arm' : r < 0.7 ? 'right_arm' : r < 0.85 ? 'left_leg' : 'right_leg';
		}
		let px = Number(p.getX()), py = Number(p.getY()), pz = Number(p.getZ());
		let h = Number(p.getBbHeight()) || 1.8;
		let bx = Number(bullet.getX()), by = Number(bullet.getY()), bz = Number(bullet.getZ());
		let v = bullet.getDeltaMovement();
		let vx = num(v, 'x'), vy = num(v, 'y'), vz = num(v, 'z');
		// Follow the bullet's path to where it passes closest to the player's middle
		let vh2 = vx * vx + vz * vz;
		let s = vh2 > 1e-6 ? -((bx - px) * vx + (bz - pz) * vz) / vh2 : 0;
		s = Math.max(-1.5, Math.min(1.5, s));
		let hx = bx + vx * s, hy = by + vy * s, hz = bz + vz * s;

		let rel = Math.max(0, Math.min(1, (hy - py) / h));
		if (rel >= 0.76) return 'head';
		let yaw = 0;
		try { yaw = Number(p.yBodyRot); } catch (e) { }
		if (!isFinite(yaw)) yaw = Number(p.getYRot());
		let rad = yaw * Math.PI / 180;
		let lat = (hx - px) * -Math.cos(rad) + (hz - pz) * -Math.sin(rad); // > 0: the player's right
		let side = lat > 0.03 ? 'right' : lat < -0.03 ? 'left' : (Math.random() < 0.5 ? 'right' : 'left'); // dead centre: either leg
		if (rel < 0.42) return side + '_leg';
		return Math.abs(lat) > 0.17 ? side + '_arm' : 'chest';
	}

	function onShot(p, part, t) {
		let pd = p.persistentData;
		if (part == 'head') {
			if (/bullet_helmet|ballistic/.test(armorId(p, 'HEAD')) && Math.random() < CFG.HELMET_STOP) {
				giveFx(p, 'minecraft:nausea', 4, 0);
				p.tell('§eYour helmet stopped a bullet. §7Your ears are ringing.');
				return;
			}
			giveFx(p, 'apocalypsenow:bleeding', 30, 0);
			giveFx(p, 'minecraft:nausea', 8, 0);
			giveFx(p, 'minecraft:blindness', 2, 0);
			p.tell('§cA bullet grazed your head. §7You\'re seeing double, and it\'s bleeding.');
			return;
		}
		let i = partIndex(part);
		let label = PARTS[i].label;
		if (part == 'chest' && /bulletproo/.test(armorId(p, 'CHEST')) && Math.random() < CFG.VEST_STOP) {
			giveFx(p, 'minecraft:slowness', 3, 1);
			p.tell('§eYour vest caught the bullet. §7It still feels like getting kicked by a horse.');
			return;
		}
		if (limbMissing(p, PARTS[i])) {
			p.tell('§7The bullet hit where your ' + label + ' used to be. Nothing there for it to lodge in.');
			return;
		}
		if (Math.random() < CFG.LODGE_CHANCE && countAt(pd, i) < CFG.MAX_PER_PART) {
			if (total(pd) == 0) pd.putInt(K.rot, 0);
			setCount(pd, i, countAt(pd, i) + 1);
			pd.putLong(K.reopenAt, t);
			giveFx(p, 'apocalypsenow:bleeding', 45, 0);
			giveFx(p, 'apocalypsenow:pain', 20, 0);
			p.tell('§cYou\'ve been shot in the ' + label + ' and the bullet\'s still in there. '
				+ '§7Dig it out with a scalpel (surgical clamps help), then patch the wound.');
		} else {
			pd.putInt(K.open, Number(pd.getInt(K.open)) + 1);
			giveFx(p, 'apocalypsenow:bleeding', 600, 0);
			giveFx(p, 'apocalypsenow:pain', 15, 0);
			p.tell('§cA bullet went straight through your ' + label + '. '
				+ '§7Nothing to dig out, but it won\'t stop bleeding until you patch it: bandage, suture kit or medical kit.');
		}
	}

	EntityEvents.hurt(event => {
		let p = event.entity;
		if (!p.isPlayer() || p.isCreative() || p.isSpectator()) return;
		let bullet = gunshot(event.source);
		if (bullet === false) return;
		if (knockedOut(p)) return;
		try { if (p.isBlocking()) return; } catch (e) { }
		try { if (Number(p.invulnerableTime) > 10) return; } catch (e) { } // this hit won't land
		let pd = p.persistentData;
		let t = now(p);
		if (pd.contains(K.hitAt) && t - Number(pd.getLong(K.hitAt)) < CFG.HIT_COOLDOWN_TICKS) return;
		pd.putLong(K.hitAt, t);
		onShot(p, hitPart(p, bullet), t);
	});

	// ---------- living with it ----------

	PlayerEvents.tick(event => {
		let p = event.player;
		let t = now(p);
		if (t % 20 != 0) return; // once a second
		if (!p.isAlive() || p.isSpectator()) return;
		let pd = p.persistentData;
		if (!pd.contains(K.bullets) && !pd.contains(K.open)) return;
		if (knockedOut(p)) return;

		let bleeding = anyFx(p, BLEEDING);
		let severe = anyFx(p, SEVERE);

		// A hole is patched once something has stopped the bleeding
		if (pd.contains(K.open) && !bleeding && !severe) {
			pd.remove(K.open);
			p.tell('§aThe bullet wound is patched. §7Keep it clean.');
		}

		// Losing a limb takes its bullets with it
		for (let i = 0; i < PARTS.length; i++) {
			if (countAt(pd, i) > 0 && limbMissing(p, PARTS[i])) setCount(pd, i, 0);
		}
		if (total(pd) == 0) {
			pd.remove(K.rot); pd.remove(K.reopenAt); pd.remove(K.sel);
			return;
		}

		let chest = countAt(pd, 0) > 0;
		let arms = countAt(pd, 1) + countAt(pd, 2) > 0;
		let legL = countAt(pd, 3) > 0, legR = countAt(pd, 4) > 0;
		if (legL || legR) keepFx(p, 'minecraft:slowness', legL && legR ? 1 : 0);
		if (arms) keepFx(p, 'minecraft:mining_fatigue', 0);
		if (chest) keepFx(p, 'minecraft:weakness', 0);

		// The wound keeps tearing open around the bullet
		let every = chest ? CFG.REOPEN_TICKS_CHEST : CFG.REOPEN_TICKS;
		if (bleeding || severe) pd.putLong(K.reopenAt, t);
		else if (t - Number(pd.getLong(K.reopenAt)) >= every) {
			pd.putLong(K.reopenAt, t);
			giveFx(p, 'apocalypsenow:bleeding', 30, 0);
			giveFx(p, 'apocalypsenow:pain', 15, 0);
			let where = PARTS[nextLodged(pd, -1)].label;
			p.tell('§cThe bullet in your ' + where + ' shifts and the wound tears open again. §7It has to come out.');
		}

		// Left in long enough, the wound goes bad
		let rot = Number(pd.getInt(K.rot)) + 1;
		if (rot >= CFG.ROT_SECONDS) {
			rot = 0;
			if (String(pd.getString(K.wound)) != 'infected') {
				pd.putString(K.wound, 'infected');
				pd.putInt(K.sepStage, 1);
				pd.putLong(K.sepAt, t);
				p.tell('§6The wound around the bullet has gone bad: it\'s infected. §eGet the bullet out, and take antibiotics.');
			}
		}
		pd.putInt(K.rot, rot);
	});

	// ---------- carving it out ----------

	// One try at getting the bullet at PARTS[i] out of p. m is whoever holds the blade (may be p).
	function extract(m, p, i, kind, hand, stack) {
		let self = uuidOf(m) == uuidOf(p);
		let pd = p.persistentData;
		let t = now(p);
		let part = PARTS[i];
		let clamps = otherHandId(m, hand) == CLAMPS;

		let chance = (clamps ? CFG.CHANCE_CLAMPS : CFG.CHANCE)[kind];
		if (!self) chance += CFG.MEDIC_BONUS;
		else if (part.key == 'chest') chance -= CFG.SELF_CHEST_PENALTY;
		chance = Math.max(0.05, Math.min(0.98, chance));

		let numb = isNumb(p);
		cut(p, numb ? CFG.NUMB_DAMAGE : CFG.CUT_DAMAGE[kind] + (part.key == 'chest' ? CFG.CHEST_EXTRA : 0));
		if (!numb) {
			giveFx(p, 'apocalypsenow:pain', 40, 0);
			giveFx(p, 'minecraft:nausea', 6, 0);
		}
		wearTool(m, stack);

		let whose = self ? 'your ' : nameOf(p) + '\'s ';
		if (Math.random() >= chance) {
			giveFx(p, 'apocalypsenow:bleeding', 40, 0);
			if (kind == 'knife' && Math.random() < 0.2) giveFx(p, 'apocalypsenow:severebleeding', 10, 0);
			let tip = clamps ? '' : ' §8Surgical clamps in your other hand would help.';
			let scream = !self && !numb ? ' while they scream' : '';
			m.tell('§cYou dig into ' + whose + part.label + scream + ' but can\'t get a grip on the bullet. §7It\'s still in there.' + tip);
			if (!self) p.tell('§c' + nameOf(m) + ' dug into your ' + part.label + ' but couldn\'t get the bullet out.');
			return;
		}

		setCount(pd, i, countAt(pd, i) - 1);
		if (total(pd) == 0) { pd.remove(K.rot); pd.remove(K.reopenAt); pd.remove(K.sel); }

		// The hole left behind: clean if you cleaned it first and used a scalpel, dirty otherwise
		let w = String(pd.getString(K.wound));
		if (kind == 'scalpel' && w == 'clean') pd.putBoolean(K.wasBleeding, true); // medical.js: not a new wound
		else if (w != 'infected') {
			pd.putString(K.wound, 'dirty');
			pd.putLong(K.woundAt, t);
		}
		pd.putInt(K.open, Number(pd.getInt(K.open)) + 1);
		giveFx(p, 'apocalypsenow:severebleeding', 15, 0);
		giveFx(p, 'apocalypsenow:bleeding', 600, 0);
		p.give(Item.of('minecraft:iron_nugget', BULLET_NBT));
		sound(p, 'minecraft:entity.item.pickup');

		let left = total(pd);
		let patch = ' §7Now patch the hole: bandage, suture kit or medical kit.';
		let more = left > 0 ? ' §e' + left + ' more still in: ' + listBullets(pd) + '.' : '';
		if (self) p.tell('§aYou pulled the bullet out of your ' + part.label + '.' + patch + more);
		else {
			m.tell('§aYou pulled the bullet out of ' + nameOf(p) + '\'s ' + part.label + '.' + patch + more);
			p.tell('§a' + nameOf(m) + ' pulled the bullet out of your ' + part.label + '.' + patch + more);
		}
	}

	// On yourself
	ItemEvents.rightClicked(event => {
		let p = event.player;
		let kind = toolKind(String(event.item.id));
		if (!kind) return;
		let pd = p.persistentData;
		let t = now(p);
		// Just used on another player: medical.js and limbs.js cancel this click
		if (pd.contains(K.interactAt) && t - Number(pd.getLong(K.interactAt)) <= 1) return;
		if (total(pd) == 0) return; // nothing to dig out: leave the item's normal use alone

		let hand = String(event.hand.name());
		let sel = partIndex(String(pd.getString(K.sel)));
		if (!p.isShiftKeyDown()) {
			let i = nextLodged(pd, sel);
			pd.putString(K.sel, PARTS[i].key);
			p.tell('§eBullets in you: ' + listBullets(pd) + '. §7Picked: ' + PARTS[i].label
				+ '. Sneak + right-click to dig it out' + (kind == 'knife' ? ' (a scalpel would be cleaner)' : '') + '.');
			event.cancel(); // must be last
		}
		if (t - Number(pd.getLong(K.surgeryAt)) < CFG.SURGERY_COOLDOWN_TICKS) event.cancel();
		let i = sel >= 0 && countAt(pd, sel) > 0 ? sel : nextLodged(pd, -1);
		if (PARTS[i].arm != null && PARTS[i].arm == toolArm(p, hand)) {
			p.tell('§7You can\'t cut into your ' + PARTS[i].label + ' with the blade in that hand. Switch hands, or get someone to do it.');
			event.cancel();
		}
		pd.putLong(K.surgeryAt, t);
		extract(p, p, i, kind, hand, event.item);
		event.cancel();
	});

	// On someone else: they have to crouch
	ItemEvents.entityInteracted(event => {
		let m = event.player;
		let p = event.target;
		let kind = toolKind(String(event.item.id));
		if (!kind || p == null || !p.isPlayer() || uuidOf(p) == uuidOf(m)) return;
		let mpd = m.persistentData;
		let pd = p.persistentData;
		let t = now(m);
		if (total(pd) == 0) {
			if (kind != 'scalpel') return;
			m.persistentData.putLong(K.interactAt, t);
			m.tell('§7' + nameOf(p) + ' has no bullets in them.');
			event.cancel();
		}
		mpd.putLong(K.interactAt, t); // stops the same click also counting as using it on yourself

		let pid = uuidOf(p);
		let picked = String(mpd.getString(K.pt)) == pid && t - Number(mpd.getLong(K.ptAt)) < CFG.SELECT_TICKS
			? partIndex(String(mpd.getString(K.ptPart))) : -1;
		if (!m.isShiftKeyDown()) {
			let i = nextLodged(pd, picked);
			mpd.putString(K.pt, pid);
			mpd.putString(K.ptPart, PARTS[i].key);
			mpd.putLong(K.ptAt, t);
			m.tell('§eBullets in ' + nameOf(p) + ': ' + listBullets(pd) + '. §7Picked: ' + PARTS[i].label
				+ '. Sneak + right-click to dig it out; they have to crouch.');
			event.cancel();
		}
		if (!p.isShiftKeyDown()) {
			m.tell('§7' + nameOf(p) + ' has to crouch to let you cut into them.');
			p.tell('§e' + nameOf(m) + ' wants to dig a bullet out of you. §7Crouch if you agree.');
			event.cancel();
		}
		if (t - Number(mpd.getLong(K.surgeryAt)) < CFG.SURGERY_COOLDOWN_TICKS) event.cancel();
		let i = picked >= 0 && countAt(pd, picked) > 0 ? picked : nextLodged(pd, -1);
		mpd.putLong(K.surgeryAt, t);
		extract(m, p, i, kind, String(event.hand.name()), event.item);
		event.cancel();
	});

	// Surgical clamps: the pack had removed them along with their handle part, so they get a simpler recipe.
	ServerEvents.recipes(event => {
		event.shaped('apocalypsenow:surgicalclamps', [' N', 'IN', 'S '], {
			N: 'minecraft:iron_nugget',
			I: 'minecraft:iron_ingot',
			S: 'minecraft:stick'
		}).id('injury_fusion:surgical_clamps');
	});

	// ---------- fresh start after death ----------
	PlayerEvents.respawned(event => {
		let pd = event.player.persistentData;
		[K.bullets, K.open, K.reopenAt, K.rot, K.hitAt, K.sel, K.surgeryAt, K.pt, K.ptPart, K.ptAt].forEach(k => pd.remove(k));
	});
})();
