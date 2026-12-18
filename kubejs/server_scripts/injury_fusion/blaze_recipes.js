// priority: 0
// Blazes no longer spawn in the overworld (only zombies and humans do; see config/incontrol/spawner.json),
// so blaze rods and Create's blaze burners need another way in:
//  - Blaze Rod: 4 magma blocks around a stick (magma is common in volcano biomes).
//  - Blaze Burner: an empty blaze burner with 3 blaze rods and a magma block (normally you'd trap a blaze in it).
// Blaze powder still comes from blaze rods as usual.
//
// This is a server script: edit it, then run /reload in-game to apply changes.

ServerEvents.recipes(event => {
	event.shaped('minecraft:blaze_rod', [' M ', 'MSM', ' M '], {
		M: 'minecraft:magma_block',
		S: 'minecraft:stick'
	}).id('injury_fusion:blaze_rod_from_magma');

	event.shaped('create:blaze_burner', [' R ', 'RER', ' M '], {
		R: 'minecraft:blaze_rod',
		E: 'create:empty_blaze_burner',
		M: 'minecraft:magma_block'
	}).id('injury_fusion:blaze_burner');
});
