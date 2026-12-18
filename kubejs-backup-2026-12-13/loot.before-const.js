// Puts Apocalypse Now medical supplies into the city buildings' containers.
// The items and their odds are in kubejs/data/injury_fusion/loot_tables/chests/medical_supplies.json.
// This only adds a pool to each table, so the pack's own loot stays as it is.
// Table list generated from DCTweaks_5.10.14.jar on 2026-12-13.
(function () {
	const TABLE = 'injury_fusion:chests/medical_supplies'

	// Medicine cabinets and medicine boxes anywhere: 1-2 rolls
	const MEDICAL = [
		'building_apartmentsmallabroken/top/medical_storage',
		'building_hoteld/top/medical_storage',
		'building_office2a/top/medical_storage',
		'building_policeoffice1/ground/medical_storage',
		'fountain_highrise_residential/ambulance/medical_storage',
		'multi_casino_2/floor6/medical_storage',
		'multi_casino_3/base1/medical_storage',
		'multi_casino_3/base8/medical_storage',
		'multi_courtyardofficetower_10/floor5/medicine_boxes',
		'multi_courtyardofficetower_6/floor17/medicine_boxes',
		'multi_courtyardofficetower_9/floor5/medical_storage',
		'multi_filmworkstower_12/base2/medical_storage',
		'multi_flatapartment_0/floor2/medicine_boxes',
		'multi_flatmedium_3/floor1/medicine_boxes',
		'multi_gallery_0/base2/medical_storage',
		'multi_gasstation_0/ground/medical_storage',
		'multi_hospitaldamaged_3/ground/medical_storage',
		'multi_hospitaldamaged_5/ground/medical_storage',
		'multi_hospital_5/ground/medical_storage',
		'multi_oasiscondo_7/floor2/medical_storage',
		'multi_officethefirst_1/floor7/medical_storage',
		'multi_policeapartment_0/floor2/medical_storage',
		'multi_policestation_1/ground/medical_storage',
		'multi_residentialsurvivor_1/floor1/medical_storage',
		'multi_taigaresidence_0/floor5/medicine_boxes',
		'multi_terraceplaza_30/ground/medical_storage',
		'multi_terraceplaza_8/floor4/medical_storage',
		'multi_thering_6/floor16/medical_storage',
		'multi_timbertower_0/ground/medical_storage',
		'multi_timbertower_4/floor14/medical_storage',
		'multi_verticalschool_11/floor13/medical_storage',
		'multi_verticalschool_2/floor7/medical_storage',
		'multi_verticalschool_6/floor30/medical_storage',
		'multi_verticalschool_6/floor5/medical_storage'
	]

	// Every other container in hospitals and clinics: 1 roll
	const CLINIC = [
		'multi_hospitaldamaged_0/base1/cyan_kitchen_drawer',
		'multi_hospitaldamaged_0/base2/white_kitchen_drawer',
		'multi_hospitaldamaged_0/top/safe',
		'multi_hospitaldamaged_1/top/light_gray_kitchen_storage_cabinet',
		'multi_hospitaldamaged_2/ground/market_shelves',
		'multi_hospitaldamaged_3/base2/birch_drawer',
		'multi_hospital_0/base5/white_kitchen_drawer',
		'multi_hospital_1/ground/coke_vending_machine',
		'multi_hospital_1/ground/market_shelves',
		'multi_hospital_1/ground/porpsi_vending_machine',
		'multi_hospital_2/base4/market_shelves',
		'multi_hospital_2/top/light_gray_kitchen_storage_cabinet',
		'multi_hospital_3/base5/iron_locker',
		'multi_hospital_4/base1/cyan_kitchen_drawer',
		'multi_hospital_4/base2/birch_drawer',
		'multi_hospital_4/base2/white_kitchen_drawer',
		'multi_hospital_4/top/safe',
		'multi_polyclinic_0/ground/market_shelves',
		'multi_polyclinic_0/ground/oak_drawer',
		'multi_polyclinic_1/ground/market_shelves',
		'multi_polyclinic_1/ground/oak_drawer',
		'multi_polyclinic_1/ground/red_cooler'
	]

	// Dead bodies and wall (bathroom) cabinets in other buildings: 1 roll
	const MISC = [
		'building_fastfood/ground/wall_cabinet',
		'building_fastfood1/ground/wall_cabinet',
		'building_hotela/floor2/dead_body',
		'building_hotelb/top/dead_body',
		'building_office1a/floor1/wall_cabinet',
		'building_office1a/floor3/wall_cabinet',
		'building_office1b/floor1/wall_cabinet',
		'building_office1b/floor3/wall_cabinet',
		'building_office3c/floor3/wall_cabinet',
		'building_office4/base2/dead_body',
		'fountain/ambulance/dead_body',
		'multi_courtyardofficetower_6/floor17/dead_body',
		'multi_courtyardofficetower_6/floor7/dead_body',
		'multi_filmworkstower_17/base3/dead_body',
		'multi_filmworkstower_5/floor11/dead_body',
		'multi_filmworkstower_8/base2/dead_body',
		'multi_planecrash1_4/floor1/dead_body',
		'multi_terraceplaza_2/base2/wall_cabinet',
		'multi_terraceplaza_24/ground/wall_cabinet',
		'multi_terraceplaza_8/floor4/dead_body',
		'multi_thering_0/base2/dead_body',
		'multi_thering_6/floor20/dead_body',
		'multi_timbertower_7/floor3/dead_body',
		'multi_verticalschool_12/floor27/dead_body'
	]

	ServerEvents.chestLootTables(event => {
		let add = (ids, min, max) => ids.forEach(id => {
			event.modify('deceasedcraft:' + id, table => {
				table.addPool(pool => {
					pool.setUniformRolls(min, max)
					pool.addLootTable(TABLE)
				})
			})
		})
		add(MEDICAL, 1, 2)
		add(CLINIC, 1, 1)
		add(MISC, 1, 1)
	})
})()
