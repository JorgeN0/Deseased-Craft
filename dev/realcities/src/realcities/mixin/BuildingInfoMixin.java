package realcities.mixin;

import mcjty.lostcities.worldgen.lost.BuildingInfo;
import mcjty.lostcities.worldgen.lost.Direction;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;
import realcities.RealCities;

@Mixin(value = BuildingInfo.class, remap = false)
abstract class BuildingInfoMixin {
	/** A street goes on where it climbs to the next level: Slopes builds the slope */
	@Inject(method = "hasRoadConnection", at = @At("HEAD"), cancellable = true)
	private static void realcities$slope(BuildingInfo a, BuildingInfo b, CallbackInfoReturnable<Boolean> result) {
		if (Math.abs(a.cityLevel - b.cityLevel) == 1 && RealCities.climbs(a, b)) result.setReturnValue(true);
	}

	/** The stairs of Lost Cities lead to parks as well as to streets, and are left out where two are close together */
	@Inject(method = "getActualStairDirection", at = @At("HEAD"), cancellable = true)
	private void realcities$noStairs(CallbackInfoReturnable<Direction> result) {
		if (RealCities.plans((BuildingInfo) (Object) this)) result.setReturnValue(null);
	}
}
