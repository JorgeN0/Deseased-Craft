// Apocalypse Now equips these melee weapons in its constructors. Mobs TACZ
// 1.0.0 skips a nonempty hand in onFinalizeSpawn, before rolling the pool.
// Give its NORMAL listener an empty hand, preserving the exact fallback stack.
(function () {
	// Does not use the shared MC() helper: it remembers names in plain objects, and this runs on several world generation threads.
	// Never count or test the arguments here: Rhino hands an empty ItemStack over as null.
	let named = (o, names) => {
		for (let i = 0; i < names.length; i++) if (typeof o[names[i]] == 'function') return names[i];
		throw new TypeError('no method ' + names[0]);
	};
	let held = (mob) => mob[named(mob, ['getMainHandItem', 'm_21205_'])]();
	let hold = (mob, stack) => { mob[named(mob, ['setItemSlot', 'm_8061_'])](hand, stack); };

	if (!Platform.isLoaded('mobstacz') || !Platform.isLoaded('apocalypsenow')) return;
	let bus = Java.loadClass('net.minecraftforge.common.MinecraftForge').EVENT_BUS;
	let priority = Java.loadClass('net.minecraftforge.eventbus.api.EventPriority');
	let finalize = Java.loadClass('net.minecraftforge.event.entity.living.MobSpawnEvent$FinalizeSpawn');
	let hand = Java.loadClass('net.minecraft.world.entity.EquipmentSlot').MAINHAND;
	let empty = Java.loadClass('net.minecraft.world.item.ItemStack').EMPTY;
	let WeakHashMap = Java.loadClass('java.util.WeakHashMap');
	// Mobs also spawn on the world generation threads, several at once
	let saved = Java.loadClass('java.util.Collections').synchronizedMap(new WeakHashMap());
	let starter = {
		'apocalypsenow:soldiers': 'taser',
		'apocalypsenow:soldiers_02': 'electric_baton',
		'apocalypsenow:looter_1': 'fire_axe',
		'apocalypsenow:looter_2': 'hawkbill_machete',
		'apocalypsenow:looter_3': 'hand_axe',
		'apocalypsenow:looter_4': 'cleaver',
		'apocalypsenow:looter_5': 'red_crowbar'
	};

	bus.addListener(priority.HIGH, false, finalize, function (event) {
		let mob = event.getEntity();
		let id = starter[String(mob.type)];
		if (!id) return;
		let stack = held(mob);
		if (String(stack.id) != 'apocalypsenow:' + id) return;
		saved.put(event, stack);
		hold(mob, empty);
	});

	bus.addListener(priority.LOWEST, true, finalize, function (event) {
		let stack = saved.remove(event);
		if (stack == null) return;
		let mob = event.getEntity();
		if (String(held(mob).id) == 'minecraft:air') hold(mob, stack);
	});
})();
