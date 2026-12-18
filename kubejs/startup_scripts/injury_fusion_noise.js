// injury_fusion: gunfire draws zombies (TaCZ guns).
// The noise itself is handled in server_scripts/injury_fusion/base.js, which can be reloaded with /reload.
// This part only loads at game start.
ForgeEvents.onEvent('com.tacz.guns.api.event.common.GunShootEvent', event => {
	try {
		if (!event.getLogicalSide().isServer()) return;
		let shooter = event.getShooter();
		if (shooter == null || typeof global.injuryFusionNoise != 'function') return;
		// Readable Minecraft method name if KubeJS translated it, otherwise Minecraft's internal name.
		let mc = (o, name, srg) => typeof o[name] == 'function' ? o[name]() : o[srg]();
		let gun = event.getGunItemStack();
		let tag = typeof gun.getNbt == 'function' ? gun.getNbt() : mc(gun, 'getTag', 'm_41783_'); // KubeJS calls it getNbt
		let quiet = tag != null && /silenc|suppress/i.test(String(tag)); // suppressor attached
		let level = typeof shooter.level == 'function' ? shooter.level() : (typeof shooter.m_9236_ == 'function' ? shooter.m_9236_() : shooter.level);
		global.injuryFusionNoise(level, mc(shooter, 'getX', 'm_20185_'), mc(shooter, 'getY', 'm_20186_'), mc(shooter, 'getZ', 'm_20189_'), quiet);
	} catch (e) {
		console.warn('[injury_fusion] gunfire noise failed: ' + e);
	}
});
