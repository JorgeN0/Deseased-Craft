package realcities.mixin;

import mcjty.lostcities.varia.ChunkCoord;
import mcjty.lostcities.worldgen.ChunkHeightmap;
import mcjty.lostcities.worldgen.IDimensionInfo;
import mcjty.lostcities.worldgen.LostCityTerrainFeature;
import net.minecraft.world.level.WorldGenLevel;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import realcities.RealCities;
import realcities.Slopes;

@Mixin(value = LostCityTerrainFeature.class, remap = false)
abstract class TerrainMixin {
	@Shadow
	@Final
	public IDimensionInfo provider;

	@Inject(method = "correctTerrainShape", at = @At("HEAD"), cancellable = true)
	private void realcities$blend(WorldGenLevel level, ChunkCoord coord, ChunkHeightmap heightmap, CallbackInfo done) {
		if (!RealCities.plans(provider)) return;
		Slopes.blend(provider, coord, heightmap);
		done.cancel();
	}
}
