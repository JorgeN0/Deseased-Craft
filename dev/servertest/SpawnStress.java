package dcprobe;

import com.tacz.guns.api.item.IGun;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.MobSpawnType;
import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.event.entity.living.MobSpawnEvent.FinalizeSpawn;
import net.minecraftforge.eventbus.api.EventPriority;
import net.minecraftforge.registries.ForgeRegistries;

final class SpawnStress {
    private final ConcurrentMap<String, AtomicInteger> natural = new ConcurrentSkipListMap<>();
    private final AtomicInteger posts = new AtomicInteger(), guns = new AtomicInteger(),
        restored = new AtomicInteger(), errors = new AtomicInteger(), wrong = new AtomicInteger();
    private final ThreadLocal<Mob> current = new ThreadLocal<>();
    private final CountDownLatch done = new CountDownLatch(6);
    private long start;
    private int scriptTicks;

    SpawnStress() {
        MinecraftForge.EVENT_BUS.addListener(EventPriority.HIGHEST, true, FinalizeSpawn.class, e -> {
            if (current.get() == null) {
                String key = Thread.currentThread().getName() + "/" + e.getSpawnType();
                natural.computeIfAbsent(key, k -> new AtomicInteger()).incrementAndGet();
            }
        });
    }

    void start(ServerLevel world) {
        // Registered after startup scripts. Check that HIGH actually cleared the hand.
        MinecraftForge.EVENT_BUS.addListener(EventPriority.HIGH, false, FinalizeSpawn.class, e -> {
            if (current.get() == e.getEntity() && !e.getEntity().m_21205_().m_41619_()) wrong.incrementAndGet();
        });
        var gate = new CountDownLatch(1);
        for (int n = 0; n < 6; n++) {
            // Mobs TACZ prevents replacing a selected gun until world join.
            // Construct each soldier once on the server thread.
            Mob[] soldiers = new Mob[200];
            for (int i = 0; i < soldiers.length; i++) soldiers[i] = mob(world, "apocalypsenow:soldiers");
            var cow = mob(world, "minecraft:cow");
            var difficulty = world.m_6436_(cow.m_20183_());
            new Thread(() -> {
                try {
                    gate.await();
                    for (int i = 0; i < 4000; i++) {
                        Mob mob = i % 20 == 0 ? soldiers[i / 20] : cow;
                        var original = mob.m_21205_();
                        current.set(mob);
                        try {
                            MinecraftForge.EVENT_BUS.post(new FinalizeSpawn(mob, world, 0, 0, 0,
                                difficulty, MobSpawnType.CHUNK_GENERATION, null, null, null));
                            posts.incrementAndGet();
                            if (mob == cow) {
                                if (!mob.m_21205_().m_41619_()) wrong.incrementAndGet();
                            } else if (IGun.mainHandHoldGun(mob)) guns.incrementAndGet();
                            else if (!original.m_41619_() && mob.m_21205_() == original) restored.incrementAndGet();
                            else wrong.incrementAndGet();
                        } catch (Throwable ex) {
                            if (errors.incrementAndGet() == 1) ex.printStackTrace();
                        }
                    }
                } catch (InterruptedException ex) { errors.incrementAndGet(); }
                finally { done.countDown(); }
            }, "dc-spawn-" + n).start();
        }
        start = System.nanoTime();
        gate.countDown();
    }

    private Mob mob(ServerLevel world, String id) {
        return (Mob)ForgeRegistries.ENTITY_TYPES.getValue(new ResourceLocation(id)).m_20615_(world);
    }

    boolean finished(boolean scriptRan) {
        // Mobs also spawn on the world generation threads, where Rhino scripts were known to break
        if (scriptRan && done.getCount() > 0) scriptTicks++;
        long ms = (System.nanoTime() - start) / 1000000;
        if (done.getCount() != 0 && ms < 15000) return false;
        Probe.check("spawn stress " + posts + " posts, guns=" + guns + " restored=" + restored
            + " errors=" + errors + " wrong=" + wrong + " overlapping script ticks=" + scriptTicks + " ms=" + ms,
            done.getCount() == 0 && posts.get() == 24000 && errors.get() == 0 && wrong.get() == 0
            && scriptTicks > 0 && guns.get() > 0 && restored.get() > 0);
        System.out.println("Other FinalizeSpawn events " + natural);
        return true;
    }
}
