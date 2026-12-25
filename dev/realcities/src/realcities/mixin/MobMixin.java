package realcities.mixin;

import net.minecraft.server.MinecraftServer;
import net.minecraft.world.entity.Mob;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

/**
 * Not about cities: keeps distant mobs awake. Minecraft starts and stops a mob's goals only on every second server tick.
 * Immersive Optimization gives a distant mob only every 2nd, 3rd, 4th... tick. With an even number that can always be the wrong
 * one (on our test server it always was): the mob then never starts to chase or shoot, and never stops either.
 * Counting the mob's own ticks instead of the server's always gives it a turn. Tested by dev/servertest (GunPool.java).
 */
@Mixin(value = Mob.class, remap = false)
public abstract class MobMixin {
	// serverAiStep, MinecraftServer.getTickCount. require = 0: if another mod changes the same place, lose the fix, not the game.
	@Redirect(method = "m_6140_", at = @At(value = "INVOKE", target = "Lnet/minecraft/server/MinecraftServer;m_129921_()I"), require = 0)
	private int realcities$ownTicks(MinecraftServer server) {
		return ((Mob)(Object)this).f_19797_;
	}
}
