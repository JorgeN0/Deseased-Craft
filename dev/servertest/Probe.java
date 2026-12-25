package dcprobe;

import com.mojang.authlib.GameProfile;
import io.netty.channel.embedded.EmbeddedChannel;
import java.util.UUID;
import net.minecraft.network.Connection;
import net.minecraft.network.protocol.PacketFlow;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.monster.Zombie;
import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.event.server.ServerStoppedEvent;

@Mod("dcprobe")
public class Probe {
    private ServerPlayer player;
    private Zombie zombie;
    private final Scenarios tests = new Scenarios();
    private final Shooting shooting = new Shooting();
    private final GunPool pool = new GunPool();
    private final SpawnStress stress = new SpawnStress();
    private int tick;
    public static int scriptTicks;
    private int lastScriptTick;
    private int stage; // 0 shooting, 1 gun pool, 2 stress
    private boolean finished;

    public Probe() {
        MinecraftForge.EVENT_BUS.addListener(this::onTick);
        MinecraftForge.EVENT_BUS.addListener(this::onStopped);
    }

    private void onStopped(ServerStoppedEvent event) {
        // A pack executor stays alive after shutdown. Wait for the server thread
        // to finish all stop listeners and log flushing before exiting the JVM.
        Thread serverThread = Thread.currentThread();
        new Thread(() -> {
            try { serverThread.join(); }
            catch (InterruptedException ignored) { return; }
            System.exit(finished ? 0 : 1);
        }, "dcprobe-exit").start();
    }

    static void check(String name, boolean ok) {
        System.out.println("[DC-TEST] " + (ok ? "PASS " : "FAIL ") + name);
    }

    private void onTick(TickEvent.ServerTickEvent event) {
        if (finished || event.phase != TickEvent.Phase.END) return;
        MinecraftServer server = event.getServer();
        try {
            if (!step(server, ++tick)) return;
            System.out.println("[DC-TEST] DONE");
        } catch (Throwable error) {
            error.printStackTrace();
            check("probe exception " + error, false);
        }
        finished = true;
        server.m_7570_(false); // halt after this tick
    }

    private boolean step(MinecraftServer server, int t) throws Exception {
        var world = server.m_129783_();
        var list = server.m_6846_();
        if (t == 5) {
            var connection = new Connection(PacketFlow.SERVERBOUND);
            new EmbeddedChannel(connection);
            player = new ServerPlayer(server, world, new GameProfile(UUID.randomUUID(), "DCProbe"));
            list.m_11261_(connection, player); // placeNewPlayer
        }
        if (t == 6) tests.prepare(server, player);
        if (t == 20) {
            // The pack can relocate a new player. The embedded connection
            // sends no movement packets to refresh the chunk tickets.
            world.m_8602_((int)Math.floor(player.m_20185_()) >> 4, (int)Math.floor(player.m_20189_()) >> 4, true);
        }
        if (t == 50) {
            zombie = new Zombie(world);
            zombie.m_6034_(player.m_20185_(), player.m_20186_()+4, player.m_20189_());
            zombie.m_20242_(true); // no gravity
            zombie.m_21557_(true);
            check("spawn zombie", world.m_7967_(zombie));
        }
        // Embedded connections have no listener in the server's socket loop.
        if (player != null) {
            player.f_8906_.m_9933_();
            // Nobody answers the server's keep-alive: without this the player is kicked after 30 seconds.
            var pending = player.f_8906_.getClass().getDeclaredField("f_9748_");
            pending.setAccessible(true);
            pending.setBoolean(player.f_8906_, false);
        }
        if (t < 75) return false;
        if (t > 75) {
            if (t < 220) player = tests.step(server, player, zombie, t);
            if (t == 220) {
                zombie.m_146870_();
                shooting.start(world);
            }
            if (t <= 220) return false;
            if (stage == 0) {
                if (shooting.done(t)) { pool.start(server, world, t); stage = 1; }
                return false;
            }
            if (stage == 1) {
                if (!pool.done(t)) return false;
                if (pool.again(server, world, t)) return false;
                lastScriptTick = scriptTicks;
                stress.start(world);
                stage = 2;
                return false;
            }
            boolean ran = scriptTicks > lastScriptTick;
            lastScriptTick = scriptTicks;
            return stress.finished(ran);
        }
        check("listed player ticks", list.m_11314_().contains(player) && player.m_19880_().contains("dc_tick"));
        System.out.println("Zombie alive=" + zombie.m_6084_() + " ticks=" + zombie.f_19797_);
        check("live zombie ticks", zombie.m_6084_() && zombie.f_19797_ > 0);
        return false;
    }
}
