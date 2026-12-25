// injury_fusion: stop armed mobs from crashing the game through Shots Fired (spent bullet casings).
//
// Shots Fired assumes whoever fires a TaCZ gun is a player, so a mob firing (Mobs TACZ) crashes the
// server. It only drops a casing when the gun's id (its GunId tag) is on its casing list. So for the
// instant a mob's shot is being announced, this hides the gun's id, and puts it back right after,
// before TaCZ spawns the bullet. Players' shots are left alone, so they keep their casings.
// This part only loads at game start.
(function () {
	let MinecraftForge, EventPriority, GunFireEvent;
	try {
		MinecraftForge = Java.loadClass('net.minecraftforge.common.MinecraftForge');
		EventPriority = Java.loadClass('net.minecraftforge.eventbus.api.EventPriority');
		GunFireEvent = Java.loadClass('com.tacz.guns.api.event.common.GunFireEvent');
	} catch (e) {
		console.error('[injury_fusion] Shots Fired fix could not start, armed mobs may crash the game: ' + e);
		return;
	}
	let HIDDEN_ID = 'injury_fusion:no_casing';
	// Readable Minecraft method name if KubeJS translated it, otherwise Minecraft's internal name.
	let MC = (o, names, a, b) => {
		for (let i = 0; i < names.length; i++) {
			if (typeof o[names[i]] == 'function') return b === undefined ? (a === undefined ? o[names[i]]() : o[names[i]](a)) : o[names[i]](a, b);
		}
		throw new TypeError('no method ' + names[0]);
	};
	let isPlayer = (e) => typeof e.isPlayer == 'function' || typeof e.m_230897_ == 'function'
		? MC(e, ['isPlayer', 'm_230897_']) : String(e.getClass().getName()).indexOf('Player') >= 0;
	let hidden = []; // One entry per server event, even if the shot changes no gun id.

	MinecraftForge.EVENT_BUS.addListener(EventPriority.HIGHEST, true, GunFireEvent, event => {
		if (!event.getLogicalSide().isServer()) return;
		let shot = { tag: null, id: null };
		hidden.push(shot);
		try {
			let shooter = event.getShooter();
			if (shooter == null || isPlayer(shooter)) return;
			let tag = MC(event.getGunItemStack(), ['getNbt', 'getTag', 'm_41783_']); // KubeJS calls it getNbt
			if (tag == null || !MC(tag, ['contains', 'm_128441_'], 'GunId')) return;
			shot.id = String(MC(tag, ['getString', 'm_128461_'], 'GunId'));
			shot.tag = tag;
			MC(tag, ['putString', 'm_128359_'], 'GunId', HIDDEN_ID);
		} catch (e) {
			console.warn('[injury_fusion] Shots Fired fix: could not hide the gun id: ' + e);
		}
	});

	// Runs last, even if something cancelled the shot, so the gun always gets its id back.
	MinecraftForge.EVENT_BUS.addListener(EventPriority.LOWEST, true, GunFireEvent, event => {
		if (!event.getLogicalSide().isServer()) return;
		let shot = hidden.pop();
		if (shot == null || shot.tag == null) return;
		try {
			MC(shot.tag, ['putString', 'm_128359_'], 'GunId', shot.id);
		} catch (e) {
			console.error('[injury_fusion] Shots Fired fix: could not restore the gun id ' + shot.id + ': ' + e);
		}
	});
	console.info('[injury_fusion] Shots Fired fix active: mobs firing guns no longer drop casings');
})();
