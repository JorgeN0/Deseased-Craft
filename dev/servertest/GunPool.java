package dcprobe;

import com.tacz.guns.api.entity.IGunOperator;
import com.tacz.guns.api.event.common.GunFireEvent;
import com.tacz.guns.api.item.IGun;
import java.lang.reflect.Field;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import java.util.regex.Pattern;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.Difficulty;
import net.minecraft.world.DifficultyInstance;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.MobSpawnType;
import net.minecraft.world.entity.ai.goal.GoalSelector;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.level.Level;
import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.event.ForgeEventFactory;
import net.minecraftforge.event.entity.living.LivingDamageEvent;
import net.minecraftforge.registries.ForgeRegistries;
import static dcprobe.Probe.check;

/**
 * Does a mob really shoot with every gun its pool file can give it, also at a distance? Each mob gets a closed room of its own,
 * one above the other, waits for three seconds, and only then its target appears. Immersive Optimization gives distant mobs only every 2nd,
 * 3rd, 4th... tick; the rooms cover 1 to 4. A second round shifts its counter by one tick, because mobs that got an even
 * number could not start any goal in one of the two cases (see MobMixin in dev/realcities).
 */
final class GunPool {
    private static final int WAIT = 60, TICKS = 400;

    private static final class Lane {
        String name;
        Mob mob, target;
        boolean gun;
        int shots, hits;

        boolean ok() { return hits > 0 && (shots > 1 || !gun); }
    }

    private final List<Lane> lanes = new ArrayList<>();
    private int started, round;
    private Integer normalDistance;

    void start(MinecraftServer server, ServerLevel world, int t) throws Exception {
        if (round++ == 0) {
            MinecraftForge.EVENT_BUS.addListener(this::fired);
            MinecraftForge.EVENT_BUS.addListener(this::damaged);
            normalDistance = blocksPerLevel(20); // what mobs outside the player's view get in single player
        }
        started = t;
        // The strongest difficulty, so that guns with a min_difficulty come up too.
        var difficulty = new DifficultyInstance(Difficulty.valueOf("HARD"), 2400000L, 3600000L, 1f);
        for (String type : new String[] { "soldiers", "looter_1" }) {
            var missing = new TreeSet<String>();
            var ids = Pattern.compile("\"(tacz:[a-z0-9_]+)\"").matcher(Files.readString(Path.of("kubejs/data/apocalypsenow/mob_tacz/" + type + ".json")));
            while (ids.find()) missing.add(ids.group(1));
            for (int i = 0; i < 3000 && !missing.isEmpty(); i++) {
                if (lanes.size() == 3) add(server, world, create(world, "minecraft:zombie"), "zombie", false, -455.5); // every 2nd tick
                Mob mob = create(world, "apocalypsenow:" + type);
                ForgeEventFactory.onFinalizeSpawn(mob, world, difficulty, MobSpawnType.COMMAND, null, null);
                var gun = IGun.getIGunOrNull(mob.m_21205_());
                if (gun == null || !missing.remove(gun.getGunId(mob.m_21205_()).toString())) continue;
                add(server, world, mob, type + " with " + gun.getGunId(mob.m_21205_()), true, -449.5);
            }
            check("every gun of the " + type + " pool comes up" + (missing.isEmpty() ? "" : ": never saw " + missing), missing.isEmpty());
        }
    }

    private static Mob create(ServerLevel world, String id) {
        Mob mob = (Mob)ForgeRegistries.ENTITY_TYPES.getValue(new ResourceLocation(id)).m_20615_(world);
        mob.m_6034_(-460.5, 209, -951.5);
        return mob;
    }

    private void add(MinecraftServer server, ServerLevel world, Mob mob, String name, boolean gun, double targetX) {
        int y = 208 + 6 * lanes.size();
        Scenarios.command(server, "fill -463 " + y + " -956 -441 " + (y + 5) + " -948 minecraft:stone hollow");
        var lane = new Lane();
        lane.name = name;
        lane.gun = gun;
        lane.mob = mob;
        lane.target = create(world, "minecraft:iron_golem");
        lane.target.m_21557_(true);
        lane.target.m_6034_(targetX, y + 1, -951.5);
        mob.m_6034_(-460.5, y + 1, -951.5);
        mob.m_21530_(); // never despawn
        world.m_7967_(mob);
        lanes.add(lane);
    }

    private void fired(GunFireEvent event) {
        for (Lane lane : lanes) if (event.getShooter() == lane.mob && event.getLogicalSide().isServer()) lane.shots++;
    }

    private void damaged(LivingDamageEvent event) {
        for (Lane lane : lanes) if (event.getEntity() == lane.target && event.getSource().m_7639_() == lane.mob) lane.hits++;
    }

    boolean done(int t) throws Exception {
        int passed = t - started;
        boolean all = passed > WAIT;
        for (Lane lane : lanes) {
            // Not earlier: a new mob gets every tick for half a second, and a goal that it starts then keeps running.
            if (passed == WAIT) lane.mob.m_9236_().m_7967_(lane.target);
            if (passed > WAIT && lane.mob.m_5448_() != lane.target) lane.mob.m_6710_(lane.target);
            lane.target.m_21153_(100f); // so that it lasts
            all &= lane.ok();
        }
        if (!all && passed < TICKS) return false;
        for (Lane lane : lanes) {
            String what = "round " + round + ", " + lane.name + (lane.gun ? " shoots and hits" : " attacks");
            System.out.println("Mob pool, " + what + ": " + state(lane, passed));
            check(what + (lane.ok() ? "" : ": " + state(lane, passed)), lane.ok());
            lane.mob.m_146870_();
            lane.target.m_146870_();
        }
        lanes.clear();
        return true;
    }

    /** Starts the second round. False when there is nothing left to do. */
    boolean again(MinecraftServer server, ServerLevel world, int t) throws Exception {
        if (round == 2 || normalDistance == null) {
            if (normalDistance != null) blocksPerLevel(normalDistance);
            return false;
        }
        Field tick = field(levelData(world), "tick");
        tick.setLong(levelData(world), tick.getLong(levelData(world)) + 1);
        start(server, world, t);
        return true;
    }

    private static String state(Lane lane, int passed) throws Exception {
        return lane.shots + " shots, " + lane.hits + " hits, lived " + lane.mob.f_19797_ + " of " + passed + " ticks" + describe(lane.mob, lane.target);
    }

    /** What a mob sees, wants and does, to explain a failed check. */
    static String describe(Mob m, LivingEntity target) throws Exception {
        var world = (ServerLevel)m.m_9236_();
        var text = new StringBuilder(", at " + m.m_20183_().m_123344_() + ", player " + (int)world.m_6907_().get(0).m_20270_(m) + " blocks away");
        Object data = levelData(world);
        if (data != null) text.append(", gets every ").append(((Map<?, ?>)field(data, "priorities").get(data)).get(m.m_19879_()))
            .append(", server and mod ").append(Math.floorMod(world.m_7654_().m_129921_() - field(data, "tick").getLong(data), 2) == 0 ? "in step" : "out of step");
        for (String selector : new String[] { "f_21345_", "f_21346_" }) {
            var goals = new ArrayList<String>();
            ((GoalSelector)field(m, selector).get(m)).m_25386_().forEach(goal -> goals.add(goal.m_26015_().getClass().getSimpleName()));
            text.append(selector.equals("f_21345_") ? ", goals " : ", target goals ").append(goals);
        }
        text.append(", wants ").append(m.m_5448_() == target ? "its target" : String.valueOf(m.m_5448_()));
        if (!m.m_142582_(target)) {
            var hit = world.m_45547_(new ClipContext(m.m_146892_(), target.m_146892_(), ClipContext.Block.valueOf("COLLIDER"), ClipContext.Fluid.valueOf("NONE"), m));
            text.append(", cannot see it: ").append(world.m_8055_(hit.m_82425_())).append(" at ").append(hit.m_82425_().m_123344_());
        }
        var gun = IGun.getIGunOrNull(m.m_21205_());
        if (gun != null) {
            var op = IGunOperator.fromLivingEntity(m);
            text.append(", ").append(gun.getGunId(m.m_21205_())).append(" ammo ").append(gun.getCurrentAmmoCount(m.m_21205_())).append(" + barrel ").append(gun.hasBulletInBarrel(m.m_21205_()))
                .append(", mode ").append(m.getClass().getMethod("mtacz$getMode").invoke(m)).append(", aim off by ").append(m.getClass().getMethod("mtacz$getMaxAimOffset").invoke(m))
                .append(", bolting ").append(op.getSynIsBolting()).append(", reload ").append(op.getSynReloadState().getStateType()).append(", draw ").append(op.getSynDrawCoolDown())
                .append(", sprint ").append(op.getSynSprintTime());
        }
        return text.toString();
    }

    // --- Immersive Optimization, which is not on the compile path. Null when the pack no longer has it.

    private static Class<?> mod(String name) throws Exception {
        try { return Class.forName("net.conczin.immersive_optimization." + name); }
        catch (ClassNotFoundException gone) { return null; }
    }

    private static Object levelData(ServerLevel world) throws Exception {
        var scheduler = mod("TickScheduler");
        return scheduler == null ? null : scheduler.getMethod("getLevelData", Level.class).invoke(scheduler.getField("INSTANCE").get(null), world);
    }

    /** Sets after how many blocks a mob gets one tick less. Returns the value before. */
    private static Integer blocksPerLevel(int blocks) throws Exception {
        var config = mod("config.Config");
        if (config == null) return null;
        Object instance = config.getMethod("getInstance").invoke(null);
        int before = config.getField("blocksPerLevel").getInt(instance);
        config.getField("blocksPerLevel").setInt(instance, blocks);
        return before;
    }

    private static Field field(Object owner, String name) throws Exception {
        for (Class<?> c = owner.getClass(); c != null; c = c.getSuperclass()) {
            try { Field f = c.getDeclaredField(name); f.setAccessible(true); return f; }
            catch (NoSuchFieldException up) { /* look in the parent class */ }
        }
        throw new NoSuchFieldException(name);
    }
}
