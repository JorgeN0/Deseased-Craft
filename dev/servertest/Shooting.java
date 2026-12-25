package dcprobe;

import com.tacz.guns.api.item.IGun;
import com.tacz.guns.entity.EntityKineticBullet;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.MobSpawnType;
import net.minecraft.world.entity.animal.Cow;
import net.minecraftforge.event.entity.living.LivingDamageEvent;
import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.event.ForgeEventFactory;
import net.minecraftforge.event.entity.living.LivingDeathEvent;
import net.minecraftforge.registries.ForgeRegistries;
import static dcprobe.Probe.check;

final class Shooting {
    private Mob soldier;
    private Mob target;
    private LivingEntity other;
    private boolean bulletKill;

    // The pools deliberately have a chance to keep the melee weapon.
    // Exercise actual spawn rolls, without supplying a gun or firing for the AI.
    private Mob armed(ServerLevel world, String type) {
        var entityType = ForgeRegistries.ENTITY_TYPES.getValue(new ResourceLocation("apocalypsenow:" + type));
        Mob selected = null;
        boolean fallback = false;
        for (int i = 0; i < 32; i++) {
            Mob mob = (Mob)entityType.m_20615_(world);
            mob.m_6034_(-460.5, 200, -951.5);
            var difficulty = world.m_6436_(mob.m_20183_());
            ForgeEventFactory.onFinalizeSpawn(mob, world, difficulty, MobSpawnType.COMMAND, null, null);
            System.out.println(type + " roll " + i + ": " + mob.m_21205_() + " " + mob.m_21205_().m_41783_());
            if (IGun.mainHandHoldGun(mob)) selected = mob;
            else if (type.equals("looter_1")) {
                var item = ForgeRegistries.ITEMS.getKey(mob.m_21205_().m_41720_());
                fallback = new ResourceLocation("apocalypsenow:fire_axe").equals(item);
                if (!fallback) break;
            }
            if (selected != null && (fallback || type.equals("soldiers"))) break;
        }
        if (type.equals("looter_1")) check("looter melee fallback", fallback);
        return selected;
    }

    void start(ServerLevel world) {
        MinecraftForge.EVENT_BUS.addListener(this::death);
        MinecraftForge.EVENT_BUS.addListener(this::damage);
        check("looter gun pool", armed(world, "looter_1") != null);
        soldier = armed(world, "soldiers");
        check("soldier equipped on spawn", soldier != null && world.m_7967_(soldier));
        if (soldier == null) return;
        target = (Cow)ForgeRegistries.ENTITY_TYPES.getValue(new ResourceLocation("minecraft:cow")).m_20615_(world);
        target.m_21557_(true);
        target.m_6034_(-449.5, 200, -951.5);
        check("shooting target", world.m_7967_(target));
        target.m_21153_(1f);
        soldier.m_6710_(target);
    }

    private void damage(LivingDamageEvent event) {
        if (event.getEntity() == target) System.out.println("Target damage " + event.getAmount() + " from " + event.getSource());
    }

    private void death(LivingDeathEvent event) {
        if (target == null || event.getEntity() != target) return;
        var source = event.getSource();
        System.out.println("Target death " + source + " shooter=" + source.m_7639_() + " direct=" + source.m_7640_());
        bulletKill = source.m_7639_() == soldier && source.m_7640_() instanceof EntityKineticBullet;
    }

    boolean done(int t) throws Exception {
        if (target != null && target.m_6084_() && t < 530) {
            if (soldier.m_5448_() != target) {
                if (other != soldier.m_5448_()) System.out.println("Soldier turned to " + soldier.m_5448_());
                other = soldier.m_5448_();
                soldier.m_6710_(target);
            }
            if (t % 40 == 0) System.out.println("Soldier" + GunPool.describe(soldier, target));
            return false;
        }
        boolean ok = bulletKill && !target.m_6084_();
        check("soldier killed target with TaCZ bullet" + (ok ? "" : GunPool.describe(soldier, target) + ", last turned to " + other), ok);
        return true;
    }
}
