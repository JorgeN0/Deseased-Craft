// priority: 0
// Injury Fusion recipes.

ServerEvents.recipes(event => {
	// Saw (the amputation tool). Apocalypse Now's own recipe needs a handle grip, which the pack removes.
	event.shaped('apocalypsenow:saw', [
		'SII',
		' NN'
	], {
		S: 'minecraft:stick',
		I: 'minecraft:iron_ingot',
		N: 'minecraft:iron_nugget'
	}).id('injury_fusion:saw')

	// Keep the pack as it was: these Apocalypse Now recipes use the Saw and were off while it was removed
	// (log spikes, extra planks, road sign axe). Delete this line to turn them on.
	event.remove({ input: 'apocalypsenow:saw' })

	// Vaccine: late game, one step after Formula X. Makes 2, so there is one for a friend.
	event.shapeless('2x injury_fusion:vaccine', [
		'deceasedcraft:formula_x',
		'apocalypsenow:syringe',
		'apocalypsenow:syringe',
		'apocalypsenow:bloodbag',
		'apocalypsenow:antibiotics'
	]).id('injury_fusion:vaccine')

	// Iodine pills from kelp (seaweed is where iodine was first discovered)
	event.shapeless('2x injury_fusion:iodine_pills', [
		'minecraft:dried_kelp', 'minecraft:dried_kelp', 'minecraft:dried_kelp', 'minecraft:sugar'
	]).id('injury_fusion:iodine_pills')
})
