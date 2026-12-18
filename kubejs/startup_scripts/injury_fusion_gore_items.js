// priority: 0
// Gore pieces that fall on the ground (kubejs/server_scripts/injury_fusion/gore.js drops them).
// They can't be picked up and disappear after a minute. Startup script: needs a full game restart.

StartupEvents.registry('item', event => {
	event.create('injury_fusion:intestines')
		.displayName('Intestines')
		.texture('injury_fusion:item/intestines')
		.maxStackSize(16)
	event.create('injury_fusion:severed_arm')
		.displayName('Severed Arm')
		.texture('injury_fusion:item/severed_arm')
		.maxStackSize(16)
	event.create('injury_fusion:severed_leg')
		.displayName('Severed Leg')
		.texture('injury_fusion:item/severed_leg')
		.maxStackSize(16)
})
