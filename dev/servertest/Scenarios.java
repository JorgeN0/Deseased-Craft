package dcprobe;

import com.tacz.guns.api.event.common.GunFireEvent;
import com.tacz.guns.api.event.common.GunShootEvent;
import com.tacz.guns.entity.EntityKineticBullet;
import net.minecraft.core.BlockPos;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.MobSpawnType;
import net.minecraftforge.event.entity.living.MobSpawnEvent;
import net.minecraft.world.entity.monster.Zombie;
import net.minecraft.world.item.ItemStack;
import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.fml.LogicalSide;
import net.minecraftforge.registries.ForgeRegistries;
import static dcprobe.Probe.check;

final class Scenarios {
    private Mob survivor;
    private boolean hidden;

    static int command(MinecraftServer server, String text) {
        return server.m_129892_().m_230957_(server.m_129893_(), text);
    }

    // The unpatched SRG compile jar lacks Forge and Cripple Player mixins.
    private static CompoundTag data(Entity e) throws Exception {
        return (CompoundTag)e.getClass().getMethod("kjs$getPersistentData").invoke(e);
    }

    private static boolean missing(ServerPlayer p) throws Exception {
        return (boolean)p.getClass().getMethod("cripple_player$isLeftLegDisabled").invoke(p);
    }

    void prepare(MinecraftServer s, ServerPlayer p) {
        var world = s.m_129783_();
        world.m_8615_(60000);
        command(s, "incontrol days 4");
        world.m_8602_(-29, -60, true);
        world.m_8602_(-28, -60, true);
        p.m_8999_(world, -455.5, 200, -951.5, 0, 0);
        command(s, "fill -463 199 -959 -433 199 -945 minecraft:stone");
        command(s, "fill -447 200 -959 -447 205 -945 minecraft:stone");
        command(s, "setblock -440 200 -952 minecraft:spawner{SpawnData:{entity:{id:\"minecraft:zombie\"}},Delay:800s}");
        check("blaze and medical recipes", s.m_129894_().m_44043_(new ResourceLocation("injury_fusion:blaze_rod_from_magma")).isPresent()
            && s.m_129894_().m_44043_(new ResourceLocation("injury_fusion:vaccine")).isPresent());
        check("base defence tag", command(s, "execute if block -455 199 -952 #enhancedai:miner_block_blacklist") == 0
            && command(s, "setblock -455 199 -952 minecraft:iron_block") > 0
            && command(s, "execute if block -455 199 -952 #enhancedai:miner_block_blacklist") > 0);
        var table = s.m_278653_().m_278676_(new ResourceLocation("deceasedcraft:chests/building_apartmentsmallabroken/top/medical_storage"));
        var json = net.minecraft.world.level.storage.loot.Deserializers.m_78800_().create().toJson(table);
        check("medical loot pool", json.contains("injury_fusion:chests/medical_supplies"));
        check("city biome tag", command(s, "fillbiome -462 194 -958 -450 206 -946 minecraft:cherry_grove") > 0
            && command(s, "execute if biome -456 200 -952 #deceasedcraft:highrise_residential") > 0);
        MinecraftForge.EVENT_BUS.addListener(this::observeShot);
        MinecraftForge.EVENT_BUS.addListener(this::equipNest);
    }

    private void equipNest(MobSpawnEvent.FinalizeSpawn event) {
        if (event.getSpawnType() != MobSpawnType.SPAWNER || !(event.getEntity() instanceof Zombie z)) return;
        var sword = new ItemStack(ForgeRegistries.ITEMS.getValue(new ResourceLocation("minecraft:iron_sword")));
        sword.m_41784_().m_128359_("probe", "nest_sword");
        sword.m_41784_().m_128405_("Damage", 7);
        z.m_8061_(EquipmentSlot.OFFHAND, sword);
    }

    private void observeShot(GunFireEvent e) {
        hidden = !"tacz:m870".equals(e.getGunItemStack().m_41784_().m_128461_("GunId"));
    }

    // Use TaCZ's projectile as the direct entity. Deliver controlled impacts
    // through LivingEntity.hurt, independent of aiming, spread and gun AI.
    private static boolean hit(LivingEntity victim, LivingEntity shooter, int immunity) {
        var world = victim.m_9236_();
        var bullet = new EntityKineticBullet(EntityKineticBullet.TYPE, world);
        bullet.m_6034_(victim.m_20185_(), victim.m_20186_()+1, victim.m_20189_());
        victim.f_19802_ = immunity;
        return victim.m_6469_(victim.m_269291_().m_269299_(bullet, shooter), 2f);
    }

    ServerPlayer step(MinecraftServer s, ServerPlayer p, Zombie z, int t) throws Exception {
        var world = s.m_129783_();
        var pd = data(p);
        if (t == 76) {
            survivor = (Mob)ForgeRegistries.ENTITY_TYPES.getValue(new ResourceLocation("apocalypsenow:survivor_1")).m_20615_(world);
            survivor.m_6034_(-454.5, 200, -951.5);
            survivor.m_21557_(true);
            check("spawn survivor", world.m_7967_(survivor));
            z.m_6034_(-453.5, 200, -951.5);
            var other = new Zombie(world);
            other.m_6034_(-453, 200, -951);
            other.m_21557_(true);
            world.m_7967_(other);
            command(s, "gamemode spectator DCProbe");
            z.m_6710_(null);
            z.m_6710_(other);
            System.out.println("target after zombie=" + z.m_5448_());
            check("zombies ignore zombies", z.m_5448_() == null);
        }
        if (t == 123) {
            System.out.println("hunt target=" + z.m_5448_() + " victim=" + survivor + " player=" + p);
            check("hunt survivor", z.m_5448_() == survivor);
            command(s, "gamemode survival DCProbe");
            var gun = new ItemStack(ForgeRegistries.ITEMS.getValue(new ResourceLocation("tacz:modern_kinetic_gun")));
            gun.m_41784_().m_128359_("GunId", "tacz:m870");
            survivor.m_8061_(EquipmentSlot.MAINHAND, gun);
            MinecraftForge.EVENT_BUS.post(new GunShootEvent(survivor, gun, LogicalSide.SERVER));
            MinecraftForge.EVENT_BUS.post(new GunFireEvent(survivor, gun, LogicalSide.SERVER));
            check("gunfire noise handler", p.m_19880_().contains("dc_noise"));
            check("Shots Fired hides and restores mob gun", hidden && "tacz:m870".equals(gun.m_41784_().m_128461_("GunId")));
            hit(survivor, p, 0);
            check("mob torso damage", data(survivor).m_128459_("if_mb_torso") > 0);
            hit(p, survivor, 0);
            check("bullet wound", pd.m_128451_("if_bullet_open") > 0 || pd.m_128461_("if_bullets").startsWith("1"));
            check("immune pellet rejected without shotgun gore",
                !hit(p, survivor, 20) && !pd.m_128441_("if_gutted"));
            check("HUD hit location", "torso".equals(pd.m_128461_("if_hud_hit_part")));
            hit(p, survivor, 0);
            check("bleeding effect", p.m_21023_(ForgeRegistries.MOB_EFFECTS.getValue(new ResourceLocation("apocalypsenow:severebleeding"))));
            check("shotgun gore", pd.m_128441_("if_gutted") &&
                command(s, "execute if entity @e[type=item,nbt={Item:{id:\"injury_fusion:intestines\"}}]") > 0);
        }
        if (t == 150) {
            check("dirty wound and blood loss", "dirty".equals(pd.m_128461_("if_wound"))
                && pd.m_128459_("if_blood") > 0 && pd.m_128459_("if_blood") < 100);
            command(s, "cripple DCProbe left_leg true");
            check("missing limb before death", missing(p));
        }
        if (t == 210) {
            command(s, "gamemode spectator DCProbe");
            command(s, "kill @e[type=!minecraft:player,x=-456,y=200,z=-952,distance=..32]");
            world.m_8615_(66000);
        }
        if (t == 180) {
            check("limb loss recorded", pd.m_128461_("if_prev_limbs").contains("1") && missing(p));
            command(s, "kill DCProbe");
            check("real player death", !p.m_6084_());
        }
        if (t == 185 && !p.m_6084_()) {
            p = s.m_6846_().m_11236_(p, false);
            p.f_8906_.f_9743_ = p; // the game's packet handler does this; without it a teleport moves the dead player
            check("restoreLimbsOnDeath", !missing(p) && p.m_6084_() && s.m_6846_().m_11314_().contains(p));
            check("respawn clears injuries", !data(p).m_128441_("if_gutted") && !data(p).m_128441_("if_bullet_hit_at"));
        }
        if (t == 190) {
            var armMob = (Mob)ForgeRegistries.ENTITY_TYPES.getValue(new ResourceLocation("apocalypsenow:survivor_1")).m_20615_(world);
            armMob.m_7678_(-450.5, 200, -951.5, 0f, 0f);
            armMob.m_21557_(true);
            var item = ForgeRegistries.ITEMS.getValue(new ResourceLocation("minecraft:emerald"));
            armMob.m_8061_(EquipmentSlot.MAINHAND, new ItemStack(item));
            armMob.m_8061_(EquipmentSlot.OFFHAND, new ItemStack(item));
            world.m_7967_(armMob);
            var bullet = new EntityKineticBullet(EntityKineticBullet.TYPE, world);
            bullet.m_6034_(armMob.m_20185_() - 0.4 * armMob.m_20205_(), armMob.m_20186_() + 1.0, armMob.m_20189_());
            armMob.f_19802_ = 0;
            armMob.m_6469_(armMob.m_269291_().m_269299_(bullet, p), armMob.m_21233_() * 0.4f);
            check("crippled mob arm drops held item",
                (armMob.m_21205_().m_41619_() || armMob.m_21206_().m_41619_())
                && command(s, "execute if entity @e[type=item,nbt={Item:{id:\"minecraft:emerald\"}}]") > 0);
            // Math.PI is missing in the pack's Rhino: without a number for it every melee hit counted as the torso
            var headMob = (Mob)ForgeRegistries.ENTITY_TYPES.getValue(new ResourceLocation("apocalypsenow:survivor_1")).m_20615_(world);
            headMob.m_7678_(-448.5, 200, -951.5, 0f, 0f);
            headMob.m_21557_(true);
            world.m_7967_(headMob);
            p.m_8999_(world, -448.5, 200, -953.5, 0f, 0f);
            headMob.m_6469_(headMob.m_269291_().m_269075_(p), 1f);
            boolean head = data(headMob).m_128459_("if_mb_head") > 0;
            check("melee hits the part the player aims at" + (head ? "" : ": mob " + headMob.m_20182_() + " health " + headMob.m_21223_() + " " + data(headMob)
                + ", player " + p.m_20182_() + " eyes " + p.m_20188_() + " " + p.m_20089_()), head);
        }
        if (t == 175) {
            check("nest removed spawner", world.m_8055_(new BlockPos(-440, 200, -952)).m_60795_());
            boolean placed = false, gear = false;
            for (Entity e : world.m_8583_()) {
                if (e instanceof Zombie nestZombie && data(e).m_128461_("if_nest").contains(",-440,200,-952,")) {
                    placed = true;
                    String saved = data(e).m_128461_("if_nest_gear");
                    gear |= saved.contains("nest_sword") && !saved.contains("Damage:7")
                        && nestZombie.m_21206_().m_41784_().m_128451_("Damage") == 7;
                }
            }
            check("nest placed hidden zombies", placed);
            check("nest remembers sword data without copying wear or changing the item", gear);
        }
        return p;
    }
}
