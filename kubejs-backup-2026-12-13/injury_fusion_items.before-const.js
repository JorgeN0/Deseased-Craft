// priority: 0
// Injury Fusion items. What they do is in kubejs/server_scripts/injury_fusion/medical.js.
// Startup script: changes here need a full game restart.

StartupEvents.registry('item', event => {
	// Right-click to inject yourself, or right-click another player to vaccinate them.
	event.create('injury_fusion:vaccine')
		.texture('injury_fusion:item/vaccine')
		.maxStackSize(16)
		.rarity('epic')
		.tooltip(Text.gray('Immunity to the zombie infection for about an hour.'))
		.tooltip(Text.darkGray("Won't cure an infection you already have."))

	// Right-click to take. Cuts how much radiation you soak up in the wasteland.
	event.create('injury_fusion:iodine_pills')
		.texture('injury_fusion:item/iodine_pills')
		.maxStackSize(16)
		.rarity('uncommon')
		.tooltip(Text.gray('Take before going into the wasteland.'))
		.tooltip(Text.darkGray('Blocks most radiation for 5 minutes.'))
})
