// injury_fusion: block tags for the base system (base.js).
//
//  injury_fusion:zombie_bash/flimsy  glass, panes, leaves, wool: zombies get through in seconds
//  injury_fusion:zombie_bash/wood    wooden doors, trapdoors, fences, gates, planks: takes a while, faster for a crowd
//  injury_fusion:zombie_bash/heavy   iron doors, iron bars, logs: only a horde can break these
//
// Built walls (stone and bricks, concrete, metal, reinforced blocks) are added to Enhanced AI's
// miner blacklist, so its digging zombies can't tunnel through them either. Natural stone and dirt
// stay diggable, as before.
ServerEvents.tags('block', event => {
	const REINFORCED = /^securitycraft:reinforced_/;

	event.add('injury_fusion:zombie_bash/flimsy', [
		'#forge:glass', '#forge:glass_panes', '#minecraft:leaves', '#minecraft:wool', '#minecraft:wool_carpets'
	]);
	event.add('injury_fusion:zombie_bash/wood', [
		'#minecraft:wooden_doors', '#minecraft:wooden_trapdoors', '#minecraft:fence_gates', '#minecraft:wooden_fences',
		'#minecraft:planks', '#minecraft:wooden_slabs', '#minecraft:wooden_stairs'
	]);
	event.add('injury_fusion:zombie_bash/heavy', [
		'minecraft:iron_door', 'minecraft:iron_trapdoor', 'minecraft:iron_bars', 'minecraft:chain', '#minecraft:logs'
	]);
	event.remove('injury_fusion:zombie_bash/flimsy', REINFORCED);
	event.remove('injury_fusion:zombie_bash/wood', REINFORCED);

	event.add('enhancedai:miner_block_blacklist', [
		'#forge:cobblestone', '#minecraft:stone_bricks', '#minecraft:walls', '#forge:storage_blocks',
		/^minecraft:.*brick/, /^minecraft:.*_concrete$/, /^minecraft:polished_/,
		/^minecraft:(cobblestone|mossy_cobblestone|cobbled_deepslate)_(stairs|slab)$/,
		'minecraft:smooth_stone', 'minecraft:smooth_stone_slab',
		'minecraft:obsidian', 'minecraft:crying_obsidian',
		'minecraft:iron_door', 'minecraft:iron_trapdoor', 'minecraft:iron_bars', 'minecraft:chain', '#minecraft:logs',
		REINFORCED,
		/^create:.*_casing$/, 'create:industrial_iron_block',
		/^immersiveengineering:(sheetmetal_|concrete|steel_|alu_|storage_)/
	]);
});
