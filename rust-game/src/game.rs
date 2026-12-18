use macroquad::prelude::*;

const EYE_HEIGHT: f32 = 1.75;
const CUTSCENE_DURATION: f32 = 6.2;

// Embedded studio PNG assets (decoded natively by macroquad 0.4 — zero extra crates needed)
const FLAGSTONE_PNG: &[u8] = include_bytes!("../assets/flagstone.png");
const MASONRY_PNG: &[u8] = include_bytes!("../assets/masonry.png");
const VOLCANIC_PNG: &[u8] = include_bytes!("../assets/volcanic.png");
const SHOP_PISTOL_PNG: &[u8] = include_bytes!("../assets/shop_pistol.png");
const SHOP_RIFLE_PNG: &[u8] = include_bytes!("../assets/shop_rifle.png");
const SHOP_TOWER_PNG: &[u8] = include_bytes!("../assets/shop_tower.png");

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum GameState {
    Title,
    Cutscene,
    Playing,
    Paused,
    Shop,
    GameOver,
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum ShopTab {
    All,
    Weapons,
    Upgrades,
    Defense,
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum ShopAction {
    BuyOrUpgradePistol,
    BuyOrUpgradeRifle,
    UpgradeKnife,
    AmmoPistol,
    AmmoRifle,
    UpgradeTowerDefense,
    HealPlayer,
    RepairTower,
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum WeaponId {
    Knife,
    Pistol,
    Rifle,
}

impl WeaponId {
    pub fn cooldown(self) -> f32 {
        match self {
            WeaponId::Knife => 0.34,
            WeaponId::Pistol => 0.25,
            WeaponId::Rifle => 0.1,
        }
    }

    pub fn damage(self) -> i32 {
        match self {
            WeaponId::Knife => 38,
            WeaponId::Pistol => 44,
            WeaponId::Rifle => 30,
        }
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum MonsterKind {
    Runner,
    Spitter,
    Brute,
    Overlord,
}

pub struct PlayerFps3D {
    pub pos: Vec3,
    pub vel: Vec3,
    pub yaw: f32,
    pub pitch: f32,
    pub on_ground: bool,
    pub hp: i32,
    pub max_hp: i32,
    pub invuln_timer: f32,
    pub gold: u32,
    pub active_weapon: WeaponId,
    pub has_pistol: bool,
    pub has_rifle: bool,
    pub knife_lv: u32,
    pub pistol_lv: u32,
    pub rifle_lv: u32,
    pub ammo_pistol: i32,
    pub reserve_pistol: i32,
    pub ammo_rifle: i32,
    pub reserve_rifle: i32,
    pub fire_cd: f32,
    pub reload_timer: f32,
    pub reload_duration: f32,
    pub recoil: f32,
    pub walk_phase: f32,
}

pub struct Tower3D {
    pub pos: Vec3,
    pub hp: i32,
    pub max_hp: i32,
    pub defense_lv: u32,
    pub turret_timer: f32,
    pub turret_beam_timer: f32,
    pub turret_beam_target: Vec3,
    pub radius: f32,
    pub flash_timer: f32,
}

pub struct Monster3D {
    pub kind: MonsterKind,
    pub pos: Vec3,
    pub hp: i32,
    pub max_hp: i32,
    pub radius: f32,
    pub speed: f32,
    pub damage: i32,
    pub attack_range: f32,
    pub cooldown_timer: f32,
    pub flash_timer: f32,
    pub walk_phase: f32,
    pub aim_dir: Vec2,
}

pub struct Projectile3D {
    pub active: bool,
    pub from_player: bool,
    pub pos: Vec3,
    pub vel: Vec3,
    pub radius: f32,
    pub damage: i32,
    pub life: f32,
}

#[derive(Clone, Copy)]
pub struct Particle3D {
    pub active: bool,
    pub pos: Vec3,
    pub vel: Vec3,
    pub size: f32,
    pub color: Color,
    pub life: f32,
    pub max_life: f32,
}

struct GameTextures {
    floor: Texture2D,
    lane: Texture2D,
    masonry: Texture2D,
    volcanic: Texture2D,
    metal: Texture2D,
    brass: Texture2D,
    grip: Texture2D,
    vortex: Texture2D,
    shield: Texture2D,
    runner: Texture2D,
    spitter: Texture2D,
    brute: Texture2D,
    overlord: Texture2D,
    shop_pistol: Texture2D,
    shop_rifle: Texture2D,
    shop_tower: Texture2D,
}

fn hash_noise(x: f32, y: f32, seed: f32) -> f32 {
    let n = (x * 127.1 + y * 311.7 + seed * 74.7).sin() * 43_758.545;
    n - n.floor()
}

fn clamp_u8(v: f32) -> u8 {
    v.clamp(0.0, 255.0) as u8
}

fn clamp01(v: f32) -> f32 {
    v.clamp(0.0, 1.0)
}

fn smoothstep(edge0: f32, edge1: f32, x: f32) -> f32 {
    let t = clamp01((x - edge0) / (edge1 - edge0));
    t * t * (3.0 - 2.0 * t)
}

fn lerp_color(a: Color, b: Color, t: f32) -> Color {
    let k = clamp01(t);
    Color::new(
        a.r + (b.r - a.r) * k,
        a.g + (b.g - a.g) * k,
        a.b + (b.b - a.b) * k,
        a.a + (b.a - a.a) * k,
    )
}

fn catmull_rom_vec3(p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3, t: f32) -> Vec3 {
    let t2 = t * t;
    let t3 = t2 * t;
    0.5 * ((2.0 * p1)
        + (-p0 + p2) * t
        + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
        + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3)
}

fn sample_path(pts: &[Vec3; 4], t: f32) -> Vec3 {
    let u = clamp01(t) * 3.0;
    let seg = (u.floor() as usize).min(2);
    let local = (u - seg as f32).clamp(0.0, 1.0);
    let i0 = seg.saturating_sub(1);
    let i1 = seg;
    let i2 = (seg + 1).min(3);
    let i3 = (seg + 2).min(3);
    catmull_rom_vec3(pts[i0], pts[i1], pts[i2], pts[i3], local)
}

fn make_texture(img: &Image) -> Texture2D {
    let tex = Texture2D::from_image(img);
    tex.set_filter(FilterMode::Linear);
    tex
}

fn load_embedded_png(bytes: &[u8]) -> Texture2D {
    let tex = Texture2D::from_file_with_format(bytes, Some(ImageFormat::Png));
    tex.set_filter(FilterMode::Linear);
    tex
}

fn generate_lane_texture() -> Texture2D {
    let size: u16 = 256;
    let mut img = Image::gen_image_color(size, size, Color::from_rgba(40, 46, 58, 255));
    for y in 0..size as u32 {
        let ly = y % 64;
        for x in 0..size as u32 {
            let border = x < 14 || x > (size as u32 - 15);
            let curb_line = (x >= 14 && x < 19) || (x <= size as u32 - 15 && x > size as u32 - 20);
            let center_seam = x >= 126 && x <= 129;
            let cross = ly < 3;
            let coarse = (hash_noise((x / 8) as f32, (y / 8) as f32, 43.0) - 0.5) * 12.0;
            let fine = (hash_noise((x / 2) as f32, (y / 2) as f32, 47.0) - 0.5) * 5.0;
            let (mut r, mut g, mut b) = if border {
                (176.0, 128.0, 58.0)
            } else if curb_line {
                (26.0, 30.0, 40.0)
            } else {
                (48.0, 55.0, 70.0)
            };
            if (cross || center_seam) && !border {
                r *= 0.68;
                g *= 0.70;
                b *= 0.74;
            }
            img.set_pixel(
                x,
                y,
                Color::from_rgba(
                    clamp_u8(r + coarse + fine),
                    clamp_u8(g + coarse + fine),
                    clamp_u8(b + coarse + fine),
                    255,
                ),
            );
        }
    }
    make_texture(&img)
}

fn generate_metal_texture(base: (f32, f32, f32), seed: f32) -> Texture2D {
    let size: u16 = 128;
    let mut img = Image::gen_image_color(size, size, WHITE);
    for y in 0..size as u32 {
        let fy = y as f32 / size as f32;
        let grad = (1.0 - fy) * 14.0 - 7.0;
        for x in 0..size as u32 {
            let fx = x as f32 / size as f32;
            let panel_edge = x < 3 || x >= size as u32 - 3 || y < 3 || y >= size as u32 - 3;
            let soft = (hash_noise((x / 8) as f32, (y / 8) as f32, seed) - 0.5) * 12.0;
            let sheen = (fx * std::f32::consts::PI).sin() * 10.0;
            let edge_delta = if panel_edge { -22.0 } else { 0.0 };
            let rx = (x as f32 - 14.0).abs().min((x as f32 - 114.0).abs());
            let ry = (y as f32 - 14.0).abs().min((y as f32 - 114.0).abs());
            let rivet = (rx * rx + ry * ry).sqrt() < 4.0;
            let rivet_boost = if rivet { 28.0 } else { 0.0 };
            img.set_pixel(
                x,
                y,
                Color::from_rgba(
                    clamp_u8(base.0 + grad + soft + sheen + edge_delta + rivet_boost),
                    clamp_u8(base.1 + grad + soft + sheen + edge_delta + rivet_boost),
                    clamp_u8(base.2 + grad + soft + sheen + edge_delta + rivet_boost),
                    255,
                ),
            );
        }
    }
    make_texture(&img)
}

fn generate_grip_texture() -> Texture2D {
    let size: u16 = 64;
    let mut img = Image::gen_image_color(size, size, Color::from_rgba(32, 36, 44, 255));
    for y in 0..size as u32 {
        for x in 0..size as u32 {
            let d1 = ((x + y) % 8) as f32 / 8.0;
            let d2 = ((x + size as u32 - y) % 8) as f32 / 8.0;
            let ridge = if d1 < 0.25 || d2 < 0.25 { -10.0 } else { 8.0 };
            img.set_pixel(
                x,
                y,
                Color::from_rgba(
                    clamp_u8(38.0 + ridge),
                    clamp_u8(42.0 + ridge),
                    clamp_u8(52.0 + ridge),
                    255,
                ),
            );
        }
    }
    make_texture(&img)
}

fn generate_vortex_texture() -> Texture2D {
    let size: u16 = 256;
    let mut img = Image::gen_image_color(size, size, Color::from_rgba(0, 0, 0, 0));
    let cx = size as f32 * 0.5;
    let cy = size as f32 * 0.5;

    for y in 0..size as u32 {
        for x in 0..size as u32 {
            let dx = (x as f32 - cx) / cx;
            let dy = (y as f32 - cy) / cy;
            let r = (dx * dx + dy * dy).sqrt();
            if r > 1.0 {
                img.set_pixel(x, y, Color::from_rgba(0, 0, 0, 0));
                continue;
            }
            let ang = dy.atan2(dx);
            let swirl = ((ang * 5.0 + r * 14.0).sin() * 0.5 + 0.5).powf(1.8);
            let core = (1.0 - r).max(0.0).powf(2.2);
            let rim = (1.0 - ((r - 0.88).abs() / 0.14)).clamp(0.0, 1.0);
            let sparkle = if hash_noise(x as f32, y as f32, 91.0) > 0.992 { 1.0 } else { 0.0 };

            let red = 88.0 + core * 165.0 + swirl * 125.0 + rim * 150.0 + sparkle * 180.0;
            let green = 24.0 + core * 220.0 + swirl * 62.0 + rim * 90.0 + sparkle * 180.0;
            let blue = 148.0 + core * 105.0 + swirl * 110.0 + rim * 105.0 + sparkle * 180.0;
            let alpha = ((1.0 - r).powf(0.35) * 255.0).clamp(0.0, 255.0);
            img.set_pixel(
                x,
                y,
                Color::from_rgba(clamp_u8(red), clamp_u8(green), clamp_u8(blue), clamp_u8(alpha)),
            );
        }
    }
    make_texture(&img)
}

fn generate_shield_texture() -> Texture2D {
    let size: u16 = 128;
    let mut img = Image::gen_image_color(size, size, Color::from_rgba(56, 189, 248, 255));
    for y in 0..size as u32 {
        for x in 0..size as u32 {
            let cell = ((x % 32) < 2 || (y % 32) < 2) as i32 as f32;
            let wave = ((x as f32 * 0.06).sin() + (y as f32 * 0.06).cos()) * 14.0;
            img.set_pixel(
                x,
                y,
                Color::from_rgba(
                    clamp_u8(62.0 + cell * 80.0 + wave),
                    clamp_u8(190.0 + cell * 55.0 + wave),
                    clamp_u8(246.0 + cell * 10.0),
                    255,
                ),
            );
        }
    }
    make_texture(&img)
}

fn generate_warhammer_runner_texture() -> Texture2D {
    let size: u16 = 256;
    let mut img = Image::gen_image_color(size, size, WHITE);
    let c = size as f32 * 0.5;
    for y in 0..size as u32 {
        let fy = y as f32 / size as f32;
        for x in 0..size as u32 {
            let fx = x as f32 / size as f32;
            let dx = x as f32 - c;
            let dy = y as f32 - c;
            let dist = (dx * dx + dy * dy).sqrt() / c;
            let edge_frame = x < 12 || x >= size as u32 - 12 || y < 12 || y >= size as u32 - 12;
            let inner_frame = (x >= 12 && x < 20)
                || (x < size as u32 - 12 && x >= size as u32 - 20)
                || (y >= 12 && y < 20)
                || (y < size as u32 - 12 && y >= size as u32 - 20);
            let mottle = (hash_noise((x / 16) as f32, (y / 16) as f32, 101.0) - 0.5) * 18.0;
            let chev = ((fx - 0.5).abs() * 1.4 + (fy - 0.48).abs()).clamp(0.0, 1.0);
            let emblem = chev < 0.24 && chev > 0.14;
            let core_glow = (1.0 - chev / 0.14).max(0.0);

            let (r, g, b) = if edge_frame {
                (176.0, 126.0, 48.0)
            } else if inner_frame {
                (58.0, 18.0, 18.0)
            } else if emblem {
                (212.0, 152.0, 62.0)
            } else {
                let shade = (1.0 - dist * 0.45).clamp(0.55, 1.0);
                (
                    (138.0 + mottle) * shade + core_glow * 90.0,
                    (28.0 + mottle * 0.3) * shade + core_glow * 52.0,
                    (26.0 + mottle * 0.25) * shade + core_glow * 12.0,
                )
            };
            img.set_pixel(x, y, Color::from_rgba(clamp_u8(r), clamp_u8(g), clamp_u8(b), 255));
        }
    }
    make_texture(&img)
}

fn generate_warhammer_spitter_texture() -> Texture2D {
    let size: u16 = 256;
    let mut img = Image::gen_image_color(size, size, WHITE);
    let pustules: [(f32, f32, f32); 7] = [
        (68.0, 72.0, 24.0),
        (182.0, 84.0, 28.0),
        (124.0, 146.0, 32.0),
        (58.0, 194.0, 22.0),
        (196.0, 188.0, 24.0),
        (132.0, 56.0, 18.0),
        (122.0, 220.0, 16.0),
    ];
    for y in 0..size as u32 {
        for x in 0..size as u32 {
            let fx = x as f32;
            let fy = y as f32;
            let edge_frame = x < 10 || x >= size as u32 - 10 || y < 10 || y >= size as u32 - 10;
            let mottle = (hash_noise((x / 20) as f32, (y / 20) as f32, 203.0) - 0.5) * 24.0;
            let mut r = 64.0 + mottle;
            let mut g = 88.0 + mottle * 1.1;
            let mut b = 46.0 + mottle * 0.6;

            if edge_frame {
                r = 42.0;
                g = 62.0;
                b = 44.0;
            } else {
                for (px, py, pr) in pustules {
                    let dx = fx - px;
                    let dy = fy - py;
                    let d = (dx * dx + dy * dy).sqrt();
                    if d < pr + 6.0 {
                        if d > pr {
                            let rim = 1.0 - (d - pr) / 6.0;
                            r *= 1.0 - rim * 0.42;
                            g *= 1.0 - rim * 0.35;
                            b *= 1.0 - rim * 0.42;
                        } else {
                            let t = (1.0 - d / pr).powf(0.8);
                            r = 122.0 + t * 88.0;
                            g = 176.0 + t * 62.0;
                            b = 44.0 + t * 48.0;
                        }
                    }
                }
            }
            img.set_pixel(x, y, Color::from_rgba(clamp_u8(r), clamp_u8(g), clamp_u8(b), 255));
        }
    }
    make_texture(&img)
}

fn generate_warhammer_brute_texture() -> Texture2D {
    let size: u16 = 256;
    let mut img = Image::gen_image_color(size, size, WHITE);
    for y in 0..size as u32 {
        for x in 0..size as u32 {
            let border = x < 14 || x >= size as u32 - 14 || y < 14 || y >= size as u32 - 14;
            let center_rib = (x >= 122 && x <= 133) || (y >= 122 && y <= 133);
            let hazard = y >= 210 && y < 242 && ((x + y) / 22) % 2 == 0;
            let hazard_dark = y >= 210 && y < 242 && ((x + y) / 22) % 2 == 1;
            let rx = (x as f32 - 28.0).abs().min((x as f32 - 228.0).abs());
            let ry = (y as f32 - 28.0).abs().min((y as f32 - 228.0).abs());
            let rivet = (rx * rx + ry * ry).sqrt() < 6.0;
            let soft = (hash_noise((x / 16) as f32, (y / 16) as f32, 307.0) - 0.5) * 16.0;

            let (r, g, b) = if rivet {
                (232.0, 186.0, 88.0)
            } else if border {
                (184.0, 134.0, 48.0)
            } else if hazard {
                (218.0, 162.0, 38.0)
            } else if hazard_dark {
                (34.0, 36.0, 42.0)
            } else if center_rib {
                (156.0, 114.0, 44.0)
            } else if (x < 128 && y < 128) || (x >= 128 && y >= 128) {
                (128.0 + soft, 28.0 + soft * 0.3, 30.0 + soft * 0.3)
            } else {
                (56.0 + soft, 62.0 + soft, 76.0 + soft)
            };
            img.set_pixel(x, y, Color::from_rgba(clamp_u8(r), clamp_u8(g), clamp_u8(b), 255));
        }
    }
    make_texture(&img)
}

fn generate_warhammer_overlord_texture() -> Texture2D {
    let size: u16 = 256;
    let mut img = Image::gen_image_color(size, size, WHITE);
    let c = size as f32 * 0.5;
    for y in 0..size as u32 {
        for x in 0..size as u32 {
            let border = x < 12 || x >= size as u32 - 12 || y < 12 || y >= size as u32 - 12;
            let dx = x as f32 - c;
            let dy = y as f32 - c;
            let rad = (dx * dx + dy * dy).sqrt();
            let ang = dy.atan2(dx);
            let star_ray = (ang * 4.0).sin().abs() < 0.14 && rad > 16.0 && rad < 98.0;
            let outer_ring = (rad - 88.0).abs() < 6.0;
            let inner_ring = (rad - 48.0).abs() < 5.0;
            let core = rad < 20.0;
            let fall = (1.0 - rad / 170.0).clamp(0.0, 1.0);
            let soft = (hash_noise((x / 16) as f32, (y / 16) as f32, 401.0) - 0.5) * 14.0;

            let (r, g, b) = if border {
                (204.0, 152.0, 56.0)
            } else if core {
                (250.0, 184.0, 255.0)
            } else if star_ray {
                (234.0, 118.0, 248.0)
            } else if outer_ring || inner_ring {
                (218.0, 168.0, 68.0)
            } else {
                (
                    44.0 + fall * 52.0 + soft * 0.5,
                    18.0 + fall * 20.0 + soft * 0.3,
                    76.0 + fall * 74.0 + soft * 0.6,
                )
            };
            img.set_pixel(x, y, Color::from_rgba(clamp_u8(r), clamp_u8(g), clamp_u8(b), 255));
        }
    }
    make_texture(&img)
}

impl GameTextures {
    fn new() -> Self {
        Self {
            floor: load_embedded_png(FLAGSTONE_PNG),
            lane: generate_lane_texture(),
            masonry: load_embedded_png(MASONRY_PNG),
            volcanic: load_embedded_png(VOLCANIC_PNG),
            metal: generate_metal_texture((122.0, 134.0, 152.0), 19.0),
            brass: generate_metal_texture((218.0, 162.0, 56.0), 37.0),
            grip: generate_grip_texture(),
            vortex: generate_vortex_texture(),
            shield: generate_shield_texture(),
            runner: generate_warhammer_runner_texture(),
            spitter: generate_warhammer_spitter_texture(),
            brute: generate_warhammer_brute_texture(),
            overlord: generate_warhammer_overlord_texture(),
            shop_pistol: load_embedded_png(SHOP_PISTOL_PNG),
            shop_rifle: load_embedded_png(SHOP_RIFLE_PNG),
            shop_tower: load_embedded_png(SHOP_TOWER_PNG),
        }
    }
}

// Explicit 0..1 per-cell tiled ground mesh so seamless tiling works on EVERY GPU driver
// regardless of default TextureWrap mode.
fn draw_tiled_ground_grid(
    center: Vec3,
    half_w: f32,
    half_d: f32,
    cols: usize,
    rows: usize,
    texture: &Texture2D,
    color: Color,
) {
    let min_x = center.x - half_w;
    let min_z = center.z - half_d;
    let cell_w = (half_w * 2.0) / cols as f32;
    let cell_d = (half_d * 2.0) / rows as f32;

    let mut vertices = Vec::with_capacity(cols * rows * 4);
    let mut indices = Vec::with_capacity(cols * rows * 6);

    for r in 0..rows {
        let z0 = min_z + r as f32 * cell_d;
        let z1 = z0 + cell_d;
        for c in 0..cols {
            let x0 = min_x + c as f32 * cell_w;
            let x1 = x0 + cell_w;
            let base = vertices.len() as u16;
            vertices.push(Vertex::new(x0, center.y, z0, 0.0, 0.0, color));
            vertices.push(Vertex::new(x1, center.y, z0, 1.0, 0.0, color));
            vertices.push(Vertex::new(x1, center.y, z1, 1.0, 1.0, color));
            vertices.push(Vertex::new(x0, center.y, z1, 0.0, 1.0, color));
            indices.extend_from_slice(&[base, base + 1, base + 2, base, base + 2, base + 3]);
        }
    }
    draw_mesh(&Mesh {
        vertices,
        indices,
        texture: Some(texture.clone()),
    });
}

fn push_tiled_quad(
    vertices: &mut Vec<Vertex>,
    indices: &mut Vec<u16>,
    p0: Vec3,
    p1: Vec3,
    p2: Vec3,
    p3: Vec3,
    cols: usize,
    rows: usize,
    color: Color,
) {
    for r in 0..rows {
        let v0 = r as f32 / rows as f32;
        let v1 = (r + 1) as f32 / rows as f32;
        let l0 = p0.lerp(p3, v0);
        let l1 = p0.lerp(p3, v1);
        let r0 = p1.lerp(p2, v0);
        let r1 = p1.lerp(p2, v1);
        for c in 0..cols {
            let u0 = c as f32 / cols as f32;
            let u1 = (c + 1) as f32 / cols as f32;
            let a = l0.lerp(r0, u0);
            let b = l0.lerp(r0, u1);
            let d = l1.lerp(r1, u1);
            let e = l1.lerp(r1, u0);
            let base = vertices.len() as u16;
            vertices.push(Vertex::new2(a, vec2(0.0, 1.0), color));
            vertices.push(Vertex::new2(b, vec2(1.0, 1.0), color));
            vertices.push(Vertex::new2(d, vec2(1.0, 0.0), color));
            vertices.push(Vertex::new2(e, vec2(0.0, 0.0), color));
            indices.extend_from_slice(&[base, base + 1, base + 2, base, base + 2, base + 3]);
        }
    }
}

fn draw_tiled_box(
    center: Vec3,
    size: Vec3,
    tile_size: f32,
    texture: &Texture2D,
    color: Color,
) {
    let hx = size.x * 0.5;
    let hy = size.y * 0.5;
    let hz = size.z * 0.5;
    let corners = [
        center + vec3(-hx, -hy, -hz), // 0
        center + vec3(hx, -hy, -hz),  // 1
        center + vec3(hx, hy, -hz),   // 2
        center + vec3(-hx, hy, -hz),  // 3
        center + vec3(-hx, -hy, hz),  // 4
        center + vec3(hx, -hy, hz),   // 5
        center + vec3(hx, hy, hz),    // 6
        center + vec3(-hx, hy, hz),   // 7
    ];

    let cx = ((size.x / tile_size).round().max(1.0) as usize).min(10);
    let cy = ((size.y / tile_size).round().max(1.0) as usize).min(8);
    let cz = ((size.z / tile_size).round().max(1.0) as usize).min(10);

    let faces: [([usize; 4], f32, usize, usize); 6] = [
        ([0, 1, 2, 3], 0.86, cx, cy), // front (-Z)
        ([5, 4, 7, 6], 0.94, cx, cy), // back (+Z)
        ([4, 0, 3, 7], 0.80, cz, cy), // left (-X)
        ([1, 5, 6, 2], 1.00, cz, cy), // right (+X)
        ([3, 2, 6, 7], 1.06, cx, cz), // top (+Y)
        ([4, 5, 1, 0], 0.65, cx, cz), // bottom (-Y)
    ];

    let mut vertices = Vec::new();
    let mut indices = Vec::new();
    for (idx, shade, uc, vc) in faces {
        let fc = Color::new(
            (color.r * shade).min(1.0),
            (color.g * shade).min(1.0),
            (color.b * shade).min(1.0),
            color.a,
        );
        push_tiled_quad(
            &mut vertices,
            &mut indices,
            corners[idx[0]],
            corners[idx[1]],
            corners[idx[2]],
            corners[idx[3]],
            uc,
            vc,
            fc,
        );
    }

    draw_mesh(&Mesh {
        vertices,
        indices,
        texture: Some(texture.clone()),
    });
}

fn draw_rotated_disc_z(
    center: Vec3,
    radius: f32,
    angle_z: f32,
    texture: &Texture2D,
    color: Color,
) {
    let c = angle_z.cos();
    let s = angle_z.sin();
    let corners = [
        (-1.0f32, -1.0f32, 0.0, 1.0),
        (1.0, -1.0, 1.0, 1.0),
        (1.0, 1.0, 1.0, 0.0),
        (-1.0, 1.0, 0.0, 0.0),
    ];
    let mut vertices = Vec::with_capacity(4);
    for (lx, ly, u, v) in corners {
        let rx = (lx * c - ly * s) * radius;
        let ry = (lx * s + ly * c) * radius;
        vertices.push(Vertex::new(center.x + rx, center.y + ry, center.z, u, v, color));
    }
    let indices = vec![0, 1, 2, 0, 2, 3];
    draw_mesh(&Mesh {
        vertices,
        indices,
        texture: Some(texture.clone()),
    });
}

fn draw_oriented_box(
    center: Vec3,
    axis_x: Vec3,
    axis_y: Vec3,
    axis_z: Vec3,
    half_size: Vec3,
    texture: &Texture2D,
    color: Color,
) {
    let ex = axis_x * half_size.x;
    let ey = axis_y * half_size.y;
    let ez = axis_z * half_size.z;

    let corners = [
        center - ex - ey - ez,
        center + ex - ey - ez,
        center + ex + ey - ez,
        center - ex + ey - ez,
        center - ex - ey + ez,
        center + ex - ey + ez,
        center + ex + ey + ez,
        center - ex + ey + ez,
    ];

    let faces: [([usize; 4], f32); 6] = [
        ([0, 1, 2, 3], 0.85),
        ([5, 4, 7, 6], 0.92),
        ([4, 0, 3, 7], 0.78),
        ([1, 5, 6, 2], 1.00),
        ([3, 2, 6, 7], 1.05),
        ([4, 5, 1, 0], 0.65),
    ];

    let mut vertices = Vec::with_capacity(24);
    let mut indices = Vec::with_capacity(36);
    for (face_idx, (idx, shade)) in faces.iter().enumerate() {
        let fc = Color::new(
            (color.r * shade).min(1.0),
            (color.g * shade).min(1.0),
            (color.b * shade).min(1.0),
            color.a,
        );
        let base = (face_idx * 4) as u16;
        vertices.push(Vertex::new2(corners[idx[0]], vec2(0.0, 1.0), fc));
        vertices.push(Vertex::new2(corners[idx[1]], vec2(1.0, 1.0), fc));
        vertices.push(Vertex::new2(corners[idx[2]], vec2(1.0, 0.0), fc));
        vertices.push(Vertex::new2(corners[idx[3]], vec2(0.0, 0.0), fc));
        indices.extend_from_slice(&[base, base + 1, base + 2, base, base + 2, base + 3]);
    }

    draw_mesh(&Mesh {
        vertices,
        indices,
        texture: Some(texture.clone()),
    });
}

fn draw_horizontal_gradient(x: f32, y: f32, w: f32, h: f32, left: Color, right: Color, steps: usize) {
    let sw = w / steps as f32;
    for i in 0..steps {
        let t = (i as f32 + 0.5) / steps as f32;
        draw_rectangle(x + i as f32 * sw, y, sw + 1.0, h, lerp_color(left, right, t));
    }
}

fn draw_vertical_gradient(x: f32, y: f32, w: f32, h: f32, top: Color, bottom: Color, steps: usize) {
    let sh = h / steps as f32;
    for i in 0..steps {
        let t = (i as f32 + 0.5) / steps as f32;
        draw_rectangle(x, y + i as f32 * sh, w, sh + 1.0, lerp_color(top, bottom, t));
    }
}

fn draw_bastion_crest(cx: f32, cy: f32, radius: f32) {
    draw_poly(cx, cy, 6, radius, 90.0, Color::from_rgba(18, 22, 32, 255));
    draw_poly_lines(cx, cy, 6, radius, 90.0, 2.5, Color::from_rgba(200, 150, 62, 255));
    draw_poly_lines(cx, cy, 6, radius * 0.84, 90.0, 1.0, Color::from_rgba(200, 150, 62, 115));
    draw_circle_lines(cx, cy, radius * 0.48, 2.5, Color::from_rgba(192, 38, 211, 225));
    // Stylized bastion tower inside emblem
    let tw = radius * 0.34;
    let th = radius * 0.52;
    draw_rectangle(cx - tw * 0.5, cy - th * 0.15, tw, th * 0.8, Color::from_rgba(51, 65, 85, 255));
    draw_triangle(
        vec2(cx - tw * 0.65, cy - th * 0.15),
        vec2(cx, cy - th * 0.72),
        vec2(cx + tw * 0.65, cy - th * 0.15),
        Color::from_rgba(185, 28, 28, 255),
    );
    draw_circle(cx, cy - th * 0.04, radius * 0.11, Color::from_rgba(56, 189, 248, 255));
}

fn draw_knife_emblem(cx: f32, cy: f32) {
    // Handle
    draw_rectangle(cx - 56.0, cy - 8.0, 36.0, 16.0, Color::from_rgba(31, 41, 55, 255));
    draw_rectangle_lines(cx - 56.0, cy - 8.0, 36.0, 16.0, 1.5, Color::from_rgba(71, 85, 105, 255));
    // Brass guard
    draw_rectangle(cx - 20.0, cy - 17.0, 9.0, 34.0, Color::from_rgba(200, 150, 62, 255));
    // Steel blade
    draw_rectangle(cx - 11.0, cy - 10.0, 56.0, 20.0, Color::from_rgba(180, 194, 214, 255));
    draw_triangle(
        vec2(cx + 45.0, cy - 10.0),
        vec2(cx + 66.0, cy),
        vec2(cx + 45.0, cy + 10.0),
        Color::from_rgba(226, 232, 240, 255),
    );
    draw_line(cx - 8.0, cy, cx + 44.0, cy, 2.0, Color::from_rgba(71, 85, 105, 140));
}

fn draw_level_pips(x: f32, y: f32, w: f32, level: u32, max: u32, active_col: Color) {
    let gap = 5.0;
    let seg_w = (w - gap * (max as f32 - 1.0)) / max as f32;
    for i in 0..max {
        let col = if i < level {
            active_col
        } else {
            Color::from_rgba(34, 40, 54, 255)
        };
        draw_rectangle(x + i as f32 * (seg_w + gap), y, seg_w, 6.0, col);
    }
}

fn draw_texture_covered(tex: &Texture2D, rect: Rect, tint: Color) {
    draw_texture_ex(
        tex,
        rect.x,
        rect.y,
        tint,
        DrawTextureParams {
            dest_size: Some(vec2(rect.w, rect.h)),
            ..Default::default()
        },
    );
}

struct ShopLayout {
    panel: Rect,
    close_btn: Rect,
    tabs: [Rect; 4],
    pistol_btn: Rect,
    rifle_btn: Rect,
    upg_knife_btn: Rect,
    upg_pistol_btn: Rect,
    upg_rifle_btn: Rect,
    upg_tower_btn: Rect,
    heal_btn: Rect,
    repair_btn: Rect,
    early_btn: Rect,
    back_btn: Rect,
    // Card regions for rendering
    pistol_card: Rect,
    rifle_card: Rect,
    upg_cards: [Rect; 3],
    tower_banner: Rect,
}

impl ShopLayout {
    fn empty() -> Self {
        let z = Rect::new(0.0, 0.0, 0.0, 0.0);
        Self {
            panel: z,
            close_btn: z,
            tabs: [z; 4],
            pistol_btn: z,
            rifle_btn: z,
            upg_knife_btn: z,
            upg_pistol_btn: z,
            upg_rifle_btn: z,
            upg_tower_btn: z,
            heal_btn: z,
            repair_btn: z,
            early_btn: z,
            back_btn: z,
            pistol_card: z,
            rifle_card: z,
            upg_cards: [z; 3],
            tower_banner: z,
        }
    }
}

fn compute_shop_layout(sw: f32, sh: f32, tab: ShopTab, in_prep: bool) -> ShopLayout {
    let mut l = ShopLayout::empty();
    let pw = 980.0_f32.min(sw - 32.0);
    let ph = 690.0_f32.min(sh - 28.0);
    let px = (sw - pw) * 0.5;
    let py = (sh - ph) * 0.5;
    l.panel = Rect::new(px, py, pw, ph);
    l.close_btn = Rect::new(px + pw - 58.0, py + 16.0, 40.0, 40.0);

    let tab_y = py + 76.0;
    let tab_widths = [64.0, 160.0, 118.0, 102.0];
    let mut tx = px + 22.0;
    for i in 0..4 {
        l.tabs[i] = Rect::new(tx, tab_y, tab_widths[i], 32.0);
        tx += tab_widths[i] + 8.0;
    }

    let content_x = px + 22.0;
    let content_w = pw - 44.0;
    let content_y = py + 126.0;
    let footer_y = py + ph - 62.0;
    let content_h = (footer_y - content_y - 12.0).max(200.0);

    match tab {
        ShopTab::All => {
            let gap = 14.0;
            // Compact all-in-one showcase: Top hero weapons, Middle 3 upgrades, Bottom tower + supply
            let wep_h = (content_h * 0.44).clamp(185.0, 232.0);
            let card_w = (content_w - gap) * 0.5;
            l.pistol_card = Rect::new(content_x, content_y, card_w, wep_h);
            l.rifle_card = Rect::new(content_x + card_w + gap, content_y, card_w, wep_h);
            l.pistol_btn = Rect::new(
                l.pistol_card.x + 14.0,
                l.pistol_card.y + wep_h - 46.0,
                card_w - 28.0,
                34.0,
            );
            l.rifle_btn = Rect::new(
                l.rifle_card.x + 14.0,
                l.rifle_card.y + wep_h - 46.0,
                card_w - 28.0,
                34.0,
            );

            let upg_y = content_y + wep_h + 12.0;
            let upg_h = (content_h * 0.27).clamp(112.0, 148.0);
            let uw = (content_w - gap * 2.0) / 3.0;
            for i in 0..3 {
                l.upg_cards[i] = Rect::new(content_x + i as f32 * (uw + gap), upg_y, uw, upg_h);
            }
            l.upg_knife_btn = Rect::new(
                l.upg_cards[0].x + 12.0,
                l.upg_cards[0].y + upg_h - 40.0,
                uw - 24.0,
                30.0,
            );
            l.upg_pistol_btn = Rect::new(
                l.upg_cards[1].x + 12.0,
                l.upg_cards[1].y + upg_h - 40.0,
                uw - 24.0,
                30.0,
            );
            l.upg_rifle_btn = Rect::new(
                l.upg_cards[2].x + 12.0,
                l.upg_cards[2].y + upg_h - 40.0,
                uw - 24.0,
                30.0,
            );

            let def_y = upg_y + upg_h + 12.0;
            let def_h = (footer_y - def_y - 10.0).max(96.0);
            let banner_w = content_w * 0.64;
            l.tower_banner = Rect::new(content_x, def_y, banner_w, def_h);
            l.upg_tower_btn = Rect::new(
                l.tower_banner.x + l.tower_banner.w - 208.0,
                l.tower_banner.y + def_h - 46.0,
                194.0,
                34.0,
            );
            let sup_x = content_x + banner_w + gap;
            let sup_w = content_w - banner_w - gap;
            let half_sup = (def_h - 8.0) * 0.5;
            l.heal_btn = Rect::new(sup_x, def_y, sup_w, half_sup);
            l.repair_btn = Rect::new(sup_x, def_y + half_sup + 8.0, sup_w, half_sup);
        }
        ShopTab::Weapons => {
            let gap = 18.0;
            let card_w = (content_w - gap) * 0.5;
            let wep_h = content_h.min(390.0);
            let wy = content_y + (content_h - wep_h) * 0.25;
            l.pistol_card = Rect::new(content_x, wy, card_w, wep_h);
            l.rifle_card = Rect::new(content_x + card_w + gap, wy, card_w, wep_h);
            l.pistol_btn = Rect::new(
                l.pistol_card.x + 18.0,
                l.pistol_card.y + wep_h - 56.0,
                card_w - 36.0,
                42.0,
            );
            l.rifle_btn = Rect::new(
                l.rifle_card.x + 18.0,
                l.rifle_card.y + wep_h - 56.0,
                card_w - 36.0,
                42.0,
            );
        }
        ShopTab::Upgrades => {
            let gap = 16.0;
            let uw = (content_w - gap * 2.0) / 3.0;
            let uh = content_h.min(340.0);
            let uy = content_y + (content_h - uh) * 0.3;
            for i in 0..3 {
                l.upg_cards[i] = Rect::new(content_x + i as f32 * (uw + gap), uy, uw, uh);
            }
            l.upg_knife_btn = Rect::new(
                l.upg_cards[0].x + 16.0,
                l.upg_cards[0].y + uh - 54.0,
                uw - 32.0,
                40.0,
            );
            l.upg_pistol_btn = Rect::new(
                l.upg_cards[1].x + 16.0,
                l.upg_cards[1].y + uh - 54.0,
                uw - 32.0,
                40.0,
            );
            l.upg_rifle_btn = Rect::new(
                l.upg_cards[2].x + 16.0,
                l.upg_cards[2].y + uh - 54.0,
                uw - 32.0,
                40.0,
            );
        }
        ShopTab::Defense => {
            let bh = (content_h * 0.62).clamp(210.0, 290.0);
            l.tower_banner = Rect::new(content_x, content_y + 8.0, content_w, bh);
            l.upg_tower_btn = Rect::new(
                l.tower_banner.x + 250.0,
                l.tower_banner.y + bh - 56.0,
                250.0,
                42.0,
            );
            let sup_y = content_y + bh + 24.0;
            let half = (content_w - 16.0) * 0.5;
            l.heal_btn = Rect::new(content_x, sup_y, half, 58.0);
            l.repair_btn = Rect::new(content_x + half + 16.0, sup_y, half, 58.0);
        }
    }

    let back_w = 220.0;
    l.back_btn = Rect::new(px + pw - back_w - 22.0, footer_y + 8.0, back_w, 44.0);
    if in_prep {
        l.early_btn = Rect::new(px + 22.0, footer_y + 8.0, 320.0_f32.min(pw - back_w - 60.0), 44.0);
    }
    l
}

fn title_btn_rects(sw: f32, sh: f32) -> [Rect; 3] {
    let bx = (sw * 0.055).max(32.0);
    let bw = 340.0_f32.min(sw - bx * 2.0);
    let start_y = (sh * 0.52).max(330.0);
    let row_y = start_y + 132.0;
    let half = (bw - 12.0) * 0.5;
    [
        Rect::new(bx, start_y, bw, 52.0),         // New game
        Rect::new(bx, start_y + 64.0, bw, 56.0),  // Continue
        Rect::new(bx, row_y, half.max(150.0), 44.0), // Settings
    ]
}

fn settings_btn_rects(sw: f32, sh: f32) -> [Rect; 3] {
    let cx = sw * 0.5;
    let row_y = sh * 0.48;
    let back_w = 240.0_f32.min(sw - 48.0);
    [
        Rect::new(cx - 140.0, row_y, 58.0, 48.0),
        Rect::new(cx + 82.0, row_y, 58.0, 48.0),
        Rect::new(cx - back_w * 0.5, sh * 0.63, back_w, 50.0),
    ]
}

fn cutscene_skip_rect(sw: f32, sh: f32) -> Rect {
    let bar_h = (sh * 0.09).clamp(54.0, 82.0);
    let bw = 240.0;
    let bh = 40.0;
    Rect::new(sw - bw - 28.0, sh - bar_h + (bar_h - bh) * 0.5, bw, bh)
}

fn paused_btn_rects(sw: f32, sh: f32) -> [Rect; 3] {
    let bw = 290.0_f32.min(sw - 48.0);
    let bh = 52.0;
    let bx = (sw - bw) * 0.5;
    let start_y = sh * 0.44;
    [
        Rect::new(bx, start_y, bw, bh),
        Rect::new(bx, start_y + 66.0, bw, bh),
        Rect::new(bx, start_y + 132.0, bw, bh),
    ]
}

fn gameover_btn_rects(sw: f32, sh: f32) -> [Rect; 2] {
    let bw = 230.0_f32.min((sw - 64.0) * 0.5);
    let bh = 52.0;
    let gap = 16.0;
    let total_w = bw * 2.0 + gap;
    let sx = (sw - total_w) * 0.5;
    let y = sh * 0.60;
    [Rect::new(sx, y, bw, bh), Rect::new(sx + bw + gap, y, bw, bh)]
}

pub struct GameWorld3D {
    pub state: GameState,
    font: Option<Font>,
    textures: GameTextures,
    pub half_w: f32,
    pub min_z: f32,
    pub max_z: f32,
    pub portal_pos: Vec3,
    pub tower: Tower3D,
    pub player: PlayerFps3D,
    pub monsters: Vec<Monster3D>,
    title_monsters: Vec<Monster3D>,
    pub spawn_queue: Vec<MonsterKind>,
    pub spawn_timer: f32,
    pub projectiles: Vec<Projectile3D>,
    pub particles: Vec<Particle3D>,
    pub particle_cursor: usize,
    pub score: u32,
    pub best_score: u32,
    pub wave: u32,
    pub in_prep: bool,
    pub prep_timer: f32,
    pub has_save: bool,
    pub in_settings: bool,
    pub shop_tab: ShopTab,
    pub mouse_sens: f32,
    pub kills: u32,
    pub victory: bool,
    pub time_elapsed: f32,
    cutscene_elapsed: f32,
    cutscene_burst_done: bool,
    pub hit_marker_timer: f32,
    pub muzzle_flash_timer: f32,
    pub cursor_locked: bool,
    pub last_mouse: Vec2,
    pub has_mouse: bool,
}

impl GameWorld3D {
    pub fn new(font: Option<Font>) -> Self {
        let particles = vec![
            Particle3D {
                active: false,
                pos: Vec3::ZERO,
                vel: Vec3::ZERO,
                size: 0.22,
                color: ORANGE,
                life: 0.0,
                max_life: 0.4,
            };
            256
        ];

        let mut world = Self {
            state: GameState::Title,
            font,
            textures: GameTextures::new(),
            half_w: 18.0,
            min_z: -24.0,
            max_z: 18.0,
            portal_pos: vec3(0.0, 0.0, -21.5),
            tower: Self::default_tower(),
            player: Self::default_player(),
            monsters: Vec::new(),
            title_monsters: Self::build_title_monsters(),
            spawn_queue: Vec::new(),
            spawn_timer: 0.5,
            projectiles: Vec::with_capacity(64),
            particles,
            particle_cursor: 0,
            score: 0,
            best_score: 0,
            wave: 1,
            in_prep: false,
            prep_timer: 0.0,
            has_save: false,
            in_settings: false,
            shop_tab: ShopTab::All,
            mouse_sens: 1.0,
            kills: 0,
            victory: false,
            time_elapsed: 0.0,
            cutscene_elapsed: 0.0,
            cutscene_burst_done: false,
            hit_marker_timer: 0.0,
            muzzle_flash_timer: 0.0,
            cursor_locked: false,
            last_mouse: Vec2::ZERO,
            has_mouse: false,
        };
        world.sync_cursor_mode();
        world
    }

    fn build_title_monsters() -> Vec<Monster3D> {
        vec![
            Monster3D {
                kind: MonsterKind::Runner,
                pos: vec3(-4.1, 0.0, -10.5),
                hp: 40,
                max_hp: 40,
                radius: 0.65,
                speed: 1.5,
                damage: 0,
                attack_range: 1.0,
                cooldown_timer: 0.0,
                flash_timer: 0.0,
                walk_phase: 0.4,
                aim_dir: vec2(0.0, 1.0),
            },
            Monster3D {
                kind: MonsterKind::Spitter,
                pos: vec3(-0.2, 0.0, -14.2),
                hp: 60,
                max_hp: 60,
                radius: 0.78,
                speed: 1.2,
                damage: 0,
                attack_range: 1.0,
                cooldown_timer: 0.0,
                flash_timer: 0.0,
                walk_phase: 1.9,
                aim_dir: vec2(0.0, 1.0),
            },
            Monster3D {
                kind: MonsterKind::Brute,
                pos: vec3(3.6, 0.0, -8.5),
                hp: 165,
                max_hp: 165,
                radius: 1.15,
                speed: 1.1,
                damage: 0,
                attack_range: 1.0,
                cooldown_timer: 0.0,
                flash_timer: 0.0,
                walk_phase: 3.1,
                aim_dir: vec2(0.0, 1.0),
            },
        ]
    }

    fn set_state(&mut self, next: GameState) {
        if self.state == next {
            return;
        }
        self.state = next;
        self.sync_cursor_mode();
    }

    fn sync_cursor_mode(&mut self) {
        let should_lock = self.state == GameState::Playing;
        self.cursor_locked = should_lock;
        set_cursor_grab(should_lock);
        show_mouse(!should_lock);
        self.has_mouse = false;
    }

    fn default_tower() -> Tower3D {
        Tower3D {
            pos: vec3(0.0, 0.0, 12.5),
            hp: 100,
            max_hp: 100,
            defense_lv: 1,
            turret_timer: 0.0,
            turret_beam_timer: 0.0,
            turret_beam_target: Vec3::ZERO,
            radius: 2.35,
            flash_timer: 0.0,
        }
    }

    fn default_player() -> PlayerFps3D {
        PlayerFps3D {
            pos: vec3(0.0, 0.0, 4.5),
            vel: Vec3::ZERO,
            yaw: 0.0,
            pitch: 0.0,
            on_ground: true,
            hp: 100,
            max_hp: 100,
            invuln_timer: 0.0,
            gold: 80,
            active_weapon: WeaponId::Knife,
            has_pistol: false,
            has_rifle: false,
            knife_lv: 1,
            pistol_lv: 1,
            rifle_lv: 1,
            ammo_pistol: 12,
            reserve_pistol: 36,
            ammo_rifle: 30,
            reserve_rifle: 90,
            fire_cd: 0.0,
            reload_timer: 0.0,
            reload_duration: 1.0,
            recoil: 0.0,
            walk_phase: 0.0,
        }
    }

    pub fn reset_run(&mut self, with_cutscene: bool) {
        self.tower = Self::default_tower();
        self.player = Self::default_player();
        self.monsters.clear();
        self.projectiles.clear();
        self.score = 0;
        self.kills = 0;
        self.victory = false;
        self.in_prep = false;
        self.prep_timer = 0.0;
        self.has_save = true;
        self.in_settings = false;
        self.shop_tab = ShopTab::All;
        self.hit_marker_timer = 0.0;
        self.muzzle_flash_timer = 0.0;
        self.cutscene_elapsed = 0.0;
        self.cutscene_burst_done = false;
        self.begin_wave(1);
        if with_cutscene {
            self.set_state(GameState::Cutscene);
        } else {
            self.set_state(GameState::Playing);
        }
    }

    fn skip_cutscene(&mut self) {
        if self.state != GameState::Cutscene {
            return;
        }
        self.cutscene_elapsed = CUTSCENE_DURATION;
        self.set_state(GameState::Playing);
    }

    fn start_next_wave_early(&mut self) {
        if !self.in_prep || self.wave >= 5 {
            return;
        }
        let bonus = ((self.prep_timer.max(0.0) as u32) / 3).min(60);
        self.player.gold += bonus;
        self.begin_wave(self.wave + 1);
    }

    fn begin_wave(&mut self, wave: u32) {
        self.wave = wave;
        self.in_prep = false;
        self.prep_timer = 0.0;
        self.spawn_queue.clear();
        let count = 6 + (wave - 1) * 4;
        for i in 0..count {
            let kind = if wave == 1 {
                MonsterKind::Runner
            } else if wave == 2 {
                if i % 3 == 1 {
                    MonsterKind::Spitter
                } else {
                    MonsterKind::Runner
                }
            } else if wave == 5 && i == count - 1 {
                MonsterKind::Overlord
            } else if i % 3 == 2 {
                MonsterKind::Brute
            } else if i % 3 == 1 {
                MonsterKind::Spitter
            } else {
                MonsterKind::Runner
            };
            self.spawn_queue.push(kind);
        }
        self.spawn_timer = 0.6;
    }

    fn spawn_monster_from_portal(&mut self, kind: MonsterKind) {
        let w_idx = self.wave.saturating_sub(1) as f32;
        let hp_mult = 1.0 + w_idx * 0.30;
        let spd_mult = 1.0 + w_idx * 0.08;
        let dmg_mult = 1.0 + w_idx * 0.18;

        let (hp, spd, dmg, rad, range) = match kind {
            MonsterKind::Runner => (36.0, 4.5, 9.0, 0.65, 1.9),
            MonsterKind::Spitter => (54.0, 3.3, 12.0, 0.78, 13.5),
            MonsterKind::Brute => (165.0, 2.35, 20.0, 1.15, 2.4),
            MonsterKind::Overlord => (620.0, 2.0, 26.0, 1.65, 15.0),
        };
        let max_hp = (hp * hp_mult).round() as i32;
        let jitter_x = rand::gen_range(-1.6, 1.6);

        self.monsters.push(Monster3D {
            kind,
            pos: vec3(self.portal_pos.x + jitter_x, 0.0, self.portal_pos.z + 1.2),
            hp: max_hp,
            max_hp,
            radius: rad,
            speed: spd * spd_mult,
            damage: (dmg * dmg_mult).round() as i32,
            attack_range: range,
            cooldown_timer: 0.7,
            flash_timer: 0.0,
            walk_phase: rand::gen_range(0.0, std::f32::consts::TAU),
            aim_dir: vec2(0.0, 1.0),
        });
    }

    fn emit_particles(&mut self, pos: Vec3, count: usize, color: Color, speed: f32) {
        let len = self.particles.len();
        for _ in 0..count {
            let idx = self.particle_cursor;
            self.particle_cursor = (idx + 1) % len;
            let a = rand::gen_range(0.0, std::f32::consts::TAU);
            let mag = rand::gen_range(speed * 0.3, speed);
            let p = &mut self.particles[idx];
            p.active = true;
            p.pos = pos;
            p.vel = vec3(a.cos() * mag, rand::gen_range(1.5, 5.5), a.sin() * mag);
            p.size = rand::gen_range(0.14, 0.28);
            p.color = color;
            p.max_life = rand::gen_range(0.22, 0.45);
            p.life = p.max_life;
        }
    }

    fn adjust_sensitivity(&mut self, delta: f32) {
        self.mouse_sens = ((self.mouse_sens + delta) * 10.0).round() / 10.0;
        self.mouse_sens = self.mouse_sens.clamp(0.4, 2.2);
    }

    fn buy_action(&mut self, action: ShopAction) {
        match action {
            ShopAction::BuyOrUpgradePistol => {
                if !self.player.has_pistol && self.player.gold >= 140 {
                    self.player.gold -= 140;
                    self.player.has_pistol = true;
                    self.player.active_weapon = WeaponId::Pistol;
                } else if self.player.has_pistol && self.player.pistol_lv < 4 {
                    let cost = 100 + (self.player.pistol_lv - 1) * 70;
                    if self.player.gold >= cost {
                        self.player.gold -= cost;
                        self.player.pistol_lv += 1;
                        self.player.ammo_pistol += 3;
                    }
                }
            }
            ShopAction::BuyOrUpgradeRifle => {
                if !self.player.has_rifle && self.player.gold >= 280 {
                    self.player.gold -= 280;
                    self.player.has_rifle = true;
                    self.player.active_weapon = WeaponId::Rifle;
                } else if self.player.has_rifle && self.player.rifle_lv < 4 {
                    let cost = 140 + (self.player.rifle_lv - 1) * 90;
                    if self.player.gold >= cost {
                        self.player.gold -= cost;
                        self.player.rifle_lv += 1;
                        self.player.ammo_rifle += 6;
                    }
                }
            }
            ShopAction::UpgradeKnife => {
                if self.player.knife_lv < 4 {
                    let cost = 75 + (self.player.knife_lv - 1) * 55;
                    if self.player.gold >= cost {
                        self.player.gold -= cost;
                        self.player.knife_lv += 1;
                    }
                }
            }
            ShopAction::AmmoPistol => {
                if self.player.has_pistol && self.player.gold >= 35 {
                    self.player.gold -= 35;
                    self.player.reserve_pistol += 24;
                }
            }
            ShopAction::AmmoRifle => {
                if self.player.has_rifle && self.player.gold >= 60 {
                    self.player.gold -= 60;
                    self.player.reserve_rifle += 60;
                }
            }
            ShopAction::UpgradeTowerDefense => {
                if self.tower.defense_lv < 4 {
                    let cost = 130 + (self.tower.defense_lv - 1) * 80;
                    if self.player.gold >= cost {
                        self.player.gold -= cost;
                        self.tower.defense_lv += 1;
                        self.tower.max_hp += 45;
                        self.tower.hp = (self.tower.hp + 45).min(self.tower.max_hp);
                    }
                }
            }
            ShopAction::HealPlayer => {
                if self.player.hp < self.player.max_hp && self.player.gold >= 45 {
                    self.player.gold -= 45;
                    self.player.hp = (self.player.hp + 40).min(self.player.max_hp);
                }
            }
            ShopAction::RepairTower => {
                if self.tower.hp < self.tower.max_hp && self.player.gold >= 60 {
                    self.player.gold -= 60;
                    self.tower.hp = (self.tower.hp + 40).min(self.tower.max_hp);
                }
            }
        }
    }

    pub fn handle_input(&mut self) {
        let sw = screen_width();
        let sh = screen_height();
        let (mx, my) = mouse_position();
        let mouse_pt = vec2(mx, my);
        let clicked = is_mouse_button_pressed(MouseButton::Left);

        match self.state {
            GameState::Title => {
                if self.in_settings {
                    let [minus_r, plus_r, back_r] = settings_btn_rects(sw, sh);
                    if is_key_pressed(KeyCode::Left)
                        || is_key_pressed(KeyCode::A)
                        || (clicked && minus_r.contains(mouse_pt))
                    {
                        self.adjust_sensitivity(-0.1);
                    }
                    if is_key_pressed(KeyCode::Right)
                        || is_key_pressed(KeyCode::D)
                        || (clicked && plus_r.contains(mouse_pt))
                    {
                        self.adjust_sensitivity(0.1);
                    }
                    if is_key_pressed(KeyCode::Escape)
                        || is_key_pressed(KeyCode::O)
                        || (clicked && back_r.contains(mouse_pt))
                    {
                        self.in_settings = false;
                    }
                } else {
                    let [new_r, cont_r, set_r] = title_btn_rects(sw, sh);
                    if is_key_pressed(KeyCode::Enter)
                        || is_key_pressed(KeyCode::Space)
                        || (clicked && new_r.contains(mouse_pt))
                    {
                        self.reset_run(true);
                    } else if (is_key_pressed(KeyCode::C) || (clicked && cont_r.contains(mouse_pt)))
                        && self.has_save
                    {
                        self.set_state(GameState::Playing);
                    } else if is_key_pressed(KeyCode::O) || (clicked && set_r.contains(mouse_pt)) {
                        self.in_settings = true;
                    }
                }
            }
            GameState::Cutscene => {
                let skip_r = cutscene_skip_rect(sw, sh);
                if (clicked && skip_r.contains(mouse_pt))
                    || (self.cutscene_elapsed > 0.35
                        && (is_key_pressed(KeyCode::Enter)
                            || is_key_pressed(KeyCode::Space)
                            || is_key_pressed(KeyCode::Escape)))
                {
                    self.skip_cutscene();
                }
            }
            GameState::Playing => {
                if !self.cursor_locked && clicked {
                    self.sync_cursor_mode();
                }
                if is_key_pressed(KeyCode::Escape) || is_key_pressed(KeyCode::P) {
                    self.set_state(GameState::Paused);
                }
                if is_key_pressed(KeyCode::B) {
                    self.shop_tab = ShopTab::All;
                    self.set_state(GameState::Shop);
                }
                if is_key_pressed(KeyCode::G) && self.in_prep {
                    self.start_next_wave_early();
                }
                if is_key_pressed(KeyCode::Key1) {
                    self.player.active_weapon = WeaponId::Knife;
                    self.player.reload_timer = 0.0;
                }
                if is_key_pressed(KeyCode::Key2) && self.player.has_pistol {
                    self.player.active_weapon = WeaponId::Pistol;
                    self.player.reload_timer = 0.0;
                }
                if is_key_pressed(KeyCode::Key3) && self.player.has_rifle {
                    self.player.active_weapon = WeaponId::Rifle;
                    self.player.reload_timer = 0.0;
                }
            }
            GameState::Shop => {
                let layout = compute_shop_layout(sw, sh, self.shop_tab, self.in_prep);
                if is_key_pressed(KeyCode::B)
                    || is_key_pressed(KeyCode::Escape)
                    || (clicked && (layout.back_btn.contains(mouse_pt) || layout.close_btn.contains(mouse_pt)))
                {
                    self.set_state(GameState::Playing);
                    return;
                }
                if self.in_prep
                    && (is_key_pressed(KeyCode::G) || (clicked && layout.early_btn.contains(mouse_pt)))
                {
                    self.start_next_wave_early();
                    self.set_state(GameState::Playing);
                    return;
                }
                if clicked {
                    let tab_ids = [ShopTab::All, ShopTab::Weapons, ShopTab::Upgrades, ShopTab::Defense];
                    for i in 0..4 {
                        if layout.tabs[i].contains(mouse_pt) {
                            self.shop_tab = tab_ids[i];
                            return;
                        }
                    }
                    if layout.pistol_btn.w > 0.0 && layout.pistol_btn.contains(mouse_pt) {
                        if self.player.has_pistol {
                            self.buy_action(ShopAction::AmmoPistol);
                        } else {
                            self.buy_action(ShopAction::BuyOrUpgradePistol);
                        }
                    } else if layout.rifle_btn.w > 0.0 && layout.rifle_btn.contains(mouse_pt) {
                        if self.player.has_rifle {
                            self.buy_action(ShopAction::AmmoRifle);
                        } else {
                            self.buy_action(ShopAction::BuyOrUpgradeRifle);
                        }
                    } else if layout.upg_knife_btn.w > 0.0 && layout.upg_knife_btn.contains(mouse_pt) {
                        self.buy_action(ShopAction::UpgradeKnife);
                    } else if layout.upg_pistol_btn.w > 0.0 && layout.upg_pistol_btn.contains(mouse_pt) {
                        if self.player.has_pistol {
                            self.buy_action(ShopAction::BuyOrUpgradePistol);
                        }
                    } else if layout.upg_rifle_btn.w > 0.0 && layout.upg_rifle_btn.contains(mouse_pt) {
                        if self.player.has_rifle {
                            self.buy_action(ShopAction::BuyOrUpgradeRifle);
                        }
                    } else if layout.upg_tower_btn.w > 0.0 && layout.upg_tower_btn.contains(mouse_pt) {
                        self.buy_action(ShopAction::UpgradeTowerDefense);
                    } else if layout.heal_btn.w > 0.0 && layout.heal_btn.contains(mouse_pt) {
                        self.buy_action(ShopAction::HealPlayer);
                    } else if layout.repair_btn.w > 0.0 && layout.repair_btn.contains(mouse_pt) {
                        self.buy_action(ShopAction::RepairTower);
                    }
                }
                // Keyboard shortcuts remain available
                if is_key_pressed(KeyCode::Key1) {
                    self.buy_action(ShopAction::BuyOrUpgradePistol);
                } else if is_key_pressed(KeyCode::Key2) {
                    self.buy_action(ShopAction::BuyOrUpgradeRifle);
                } else if is_key_pressed(KeyCode::Key3) {
                    self.buy_action(ShopAction::UpgradeKnife);
                } else if is_key_pressed(KeyCode::Key4) {
                    self.buy_action(ShopAction::AmmoPistol);
                } else if is_key_pressed(KeyCode::Key5) {
                    self.buy_action(ShopAction::AmmoRifle);
                } else if is_key_pressed(KeyCode::Key6) {
                    self.buy_action(ShopAction::UpgradeTowerDefense);
                } else if is_key_pressed(KeyCode::Key7) {
                    self.buy_action(ShopAction::RepairTower);
                } else if is_key_pressed(KeyCode::Key8) {
                    self.buy_action(ShopAction::HealPlayer);
                }
            }
            GameState::Paused => {
                let [resume_r, restart_r, menu_r] = paused_btn_rects(sw, sh);
                if is_key_pressed(KeyCode::Escape)
                    || is_key_pressed(KeyCode::P)
                    || (clicked && resume_r.contains(mouse_pt))
                {
                    self.set_state(GameState::Playing);
                } else if is_key_pressed(KeyCode::R) || (clicked && restart_r.contains(mouse_pt)) {
                    self.reset_run(false);
                } else if clicked && menu_r.contains(mouse_pt) {
                    self.in_settings = false;
                    self.set_state(GameState::Title);
                }
            }
            GameState::GameOver => {
                let [retry_r, menu_r] = gameover_btn_rects(sw, sh);
                if is_key_pressed(KeyCode::Enter)
                    || is_key_pressed(KeyCode::R)
                    || (clicked && retry_r.contains(mouse_pt))
                {
                    self.reset_run(false);
                } else if clicked && menu_r.contains(mouse_pt) {
                    self.in_settings = false;
                    self.set_state(GameState::Title);
                }
            }
        }
    }

    pub fn update(&mut self, dt: f32) {
        self.time_elapsed += dt;
        self.hit_marker_timer = (self.hit_marker_timer - dt).max(0.0);
        self.muzzle_flash_timer = (self.muzzle_flash_timer - dt).max(0.0);
        self.tower.turret_beam_timer = (self.tower.turret_beam_timer - dt).max(0.0);

        for p in &mut self.particles {
            if !p.active {
                continue;
            }
            p.life -= dt;
            if p.life <= 0.0 {
                p.active = false;
            } else {
                p.vel.y -= 14.0 * dt;
                p.pos += p.vel * dt;
                if p.pos.y < 0.08 {
                    p.pos.y = 0.08;
                    p.vel.y *= -0.35;
                }
            }
        }

        if self.state == GameState::Title {
            if rand::gen_range(0.0, 1.0) < dt * 7.0 {
                self.emit_particles(
                    vec3(
                        self.portal_pos.x + rand::gen_range(-1.8, 1.8),
                        rand::gen_range(1.4, 4.4),
                        self.portal_pos.z + 0.6,
                    ),
                    1,
                    Color::from_rgba(217, 70, 239, 255),
                    2.6,
                );
            }
            for m in &mut self.title_monsters {
                m.walk_phase += dt * 4.0;
                m.pos.z += dt * m.speed;
                if m.pos.z > 2.5 {
                    m.pos.z = -18.5;
                }
            }
            return;
        }

        if self.state == GameState::Cutscene {
            self.cutscene_elapsed += dt;
            if rand::gen_range(0.0, 1.0) < dt * 11.0 {
                self.emit_particles(
                    vec3(
                        self.portal_pos.x + rand::gen_range(-2.1, 2.1),
                        rand::gen_range(1.2, 4.8),
                        self.portal_pos.z + 0.7,
                    ),
                    1,
                    Color::from_rgba(217, 70, 239, 255),
                    3.4,
                );
            }
            if !self.cutscene_burst_done && self.cutscene_elapsed >= CUTSCENE_DURATION * 0.42 {
                self.cutscene_burst_done = true;
                self.emit_particles(
                    self.portal_pos + vec3(0.0, 2.8, 0.9),
                    20,
                    Color::from_rgba(232, 121, 249, 255),
                    5.4,
                );
            }
            if self.cutscene_elapsed >= CUTSCENE_DURATION {
                self.skip_cutscene();
            }
            return;
        }

        if self.state != GameState::Playing {
            return;
        }

        self.tower.flash_timer = (self.tower.flash_timer - dt).max(0.0);

        if self.in_prep {
            self.prep_timer = (self.prep_timer - dt).max(0.0);
            if self.prep_timer <= 0.0 {
                self.begin_wave(self.wave + 1);
            }
        } else if !self.spawn_queue.is_empty() {
            self.spawn_timer -= dt;
            if self.spawn_timer <= 0.0 {
                let kind = self.spawn_queue.remove(0);
                self.spawn_monster_from_portal(kind);
                self.spawn_timer = (1.15 - self.wave.saturating_sub(1) as f32 * 0.13).max(0.55);
            }
        }

        self.update_player(dt);
        self.update_tower_turret(dt);
        self.update_projectiles(dt);
        self.update_monsters(dt);

        self.monsters.retain(|m| m.hp > 0);
        if self.tower.hp <= 0 || self.player.hp <= 0 {
            self.victory = false;
            self.has_save = false;
            self.best_score = self.best_score.max(self.score);
            self.set_state(GameState::GameOver);
            return;
        }

        if !self.in_prep && self.monsters.is_empty() && self.spawn_queue.is_empty() {
            if self.wave >= 5 {
                self.victory = true;
                self.has_save = false;
                self.best_score = self.best_score.max(self.score);
                self.set_state(GameState::GameOver);
            } else {
                self.player.gold += 50 + self.wave * 40;
                self.in_prep = true;
                self.prep_timer = 180.0;
            }
        }
    }

    fn update_player(&mut self, dt: f32) {
        self.player.fire_cd = (self.player.fire_cd - dt).max(0.0);
        self.player.invuln_timer = (self.player.invuln_timer - dt).max(0.0);
        self.player.recoil = (self.player.recoil - dt * 6.5).max(0.0);

        let mpos: Vec2 = mouse_position().into();
        if self.cursor_locked {
            if self.has_mouse {
                let mut delta = mpos - self.last_mouse;
                delta.x = delta.x.clamp(-180.0, 180.0);
                delta.y = delta.y.clamp(-180.0, 180.0);
                let sens = 0.0028 * self.mouse_sens;
                self.player.yaw -= delta.x * sens;
                self.player.pitch = (self.player.pitch - delta.y * sens).clamp(-1.12, 1.12);
            }
            self.last_mouse = mpos;
            self.has_mouse = true;
        }

        if is_key_down(KeyCode::Left) {
            self.player.yaw += 2.1 * dt;
        }
        if is_key_down(KeyCode::Right) {
            self.player.yaw -= 2.1 * dt;
        }
        if is_key_down(KeyCode::Up) {
            self.player.pitch = (self.player.pitch + 1.4 * dt).clamp(-1.12, 1.12);
        }
        if is_key_down(KeyCode::Down) {
            self.player.pitch = (self.player.pitch - 1.4 * dt).clamp(-1.12, 1.12);
        }

        let max_pistol_mag = 12 + (self.player.pistol_lv as i32 - 1) * 3;
        let max_rifle_mag = 30 + (self.player.rifle_lv as i32 - 1) * 6;

        if self.player.reload_timer > 0.0 {
            self.player.reload_timer = (self.player.reload_timer - dt).max(0.0);
            if self.player.reload_timer == 0.0 {
                match self.player.active_weapon {
                    WeaponId::Pistol => {
                        let need = (max_pistol_mag - self.player.ammo_pistol)
                            .max(0)
                            .min(self.player.reserve_pistol);
                        self.player.ammo_pistol += need;
                        self.player.reserve_pistol -= need;
                    }
                    WeaponId::Rifle => {
                        let need = (max_rifle_mag - self.player.ammo_rifle)
                            .max(0)
                            .min(self.player.reserve_rifle);
                        self.player.ammo_rifle += need;
                        self.player.reserve_rifle -= need;
                    }
                    WeaponId::Knife => {}
                }
            }
        } else if is_key_pressed(KeyCode::R) {
            match self.player.active_weapon {
                WeaponId::Pistol
                    if self.player.ammo_pistol < max_pistol_mag
                        && self.player.reserve_pistol > 0 =>
                {
                    self.player.reload_duration = 0.95;
                    self.player.reload_timer = 0.95;
                }
                WeaponId::Rifle
                    if self.player.ammo_rifle < max_rifle_mag
                        && self.player.reserve_rifle > 0 =>
                {
                    self.player.reload_duration = 1.25;
                    self.player.reload_timer = 1.25;
                }
                _ => {}
            }
        }

        let fx = -self.player.yaw.sin();
        let fz = -self.player.yaw.cos();
        let rx = self.player.yaw.cos();
        let rz = -self.player.yaw.sin();

        let mut wish = Vec3::ZERO;
        if is_key_down(KeyCode::W) {
            wish.x += fx;
            wish.z += fz;
        }
        if is_key_down(KeyCode::S) {
            wish.x -= fx;
            wish.z -= fz;
        }
        if is_key_down(KeyCode::D) {
            wish.x += rx;
            wish.z += rz;
        }
        if is_key_down(KeyCode::A) {
            wish.x -= rx;
            wish.z -= rz;
        }
        if wish.length_squared() > 0.0 {
            wish = wish.normalize();
        }
        let spd = if is_key_down(KeyCode::LeftShift) { 12.6 } else { 9.2 };
        let prev_x = self.player.pos.x;
        let prev_z = self.player.pos.z;
        let mut nx = (self.player.pos.x + wish.x * spd * dt)
            .clamp(-self.half_w + 0.7, self.half_w - 0.7);
        let mut nz = (self.player.pos.z + wish.z * spd * dt)
            .clamp(self.min_z + 1.5, self.max_z - 0.7);

        let dx = nx - self.tower.pos.x;
        let dz = nz - self.tower.pos.z;
        let min_d = self.tower.radius + 0.65;
        let dist = (dx * dx + dz * dz).sqrt();
        if dist > 0.001 && dist < min_d {
            nx = self.tower.pos.x + (dx / dist) * min_d;
            nz = self.tower.pos.z + (dz / dist) * min_d;
        }
        self.player.pos.x = nx;
        self.player.pos.z = nz;
        if self.player.on_ground {
            let moved = ((nx - prev_x).powi(2) + (nz - prev_z).powi(2)).sqrt();
            self.player.walk_phase += moved * 2.4;
        }

        if is_key_pressed(KeyCode::Space) && self.player.on_ground {
            self.player.vel.y = 7.2;
            self.player.on_ground = false;
        }
        self.player.vel.y -= 21.0 * dt;
        self.player.pos.y += self.player.vel.y * dt;
        if self.player.pos.y <= 0.0 {
            self.player.pos.y = 0.0;
            self.player.vel.y = 0.0;
            self.player.on_ground = true;
        }

        let wants_fire = if self.player.active_weapon == WeaponId::Rifle {
            is_mouse_button_down(MouseButton::Left) || is_key_down(KeyCode::J)
        } else {
            is_mouse_button_pressed(MouseButton::Left) || is_key_pressed(KeyCode::J)
        };

        if wants_fire && self.player.fire_cd <= 0.0 && self.player.reload_timer <= 0.0 {
            self.perform_player_attack();
        }
    }

    fn perform_player_attack(&mut self) {
        let w = self.player.active_weapon;
        self.player.fire_cd = w.cooldown();
        self.player.recoil = 1.0;

        let fx = -self.player.yaw.sin();
        let fz = -self.player.yaw.cos();
        let lv = match w {
            WeaponId::Knife => self.player.knife_lv,
            WeaponId::Pistol => self.player.pistol_lv,
            WeaponId::Rifle => self.player.rifle_lv,
        };
        let dmg =
            ((w.damage() as f32) * (1.0 + lv.saturating_sub(1) as f32 * 0.25)).round() as i32;

        if w == WeaponId::Knife {
            let reach = 3.4 + lv.saturating_sub(1) as f32 * 0.25;
            let mut hit_pts = Vec::new();
            for m in &mut self.monsters {
                let dx = m.pos.x - self.player.pos.x;
                let dz = m.pos.z - self.player.pos.z;
                let d = (dx * dx + dz * dz).sqrt();
                if d <= reach + m.radius {
                    let dot = if d > 0.01 {
                        (dx / d) * fx + (dz / d) * fz
                    } else {
                        1.0
                    };
                    if dot >= 0.35 {
                        m.hp -= dmg;
                        m.flash_timer = 0.07;
                        hit_pts.push(m.pos + vec3(0.0, 1.1, 0.0));
                        if m.hp <= 0 {
                            self.kills += 1;
                            self.score += 120;
                            self.player.gold += 30;
                        }
                    }
                }
            }
            if !hit_pts.is_empty() {
                self.hit_marker_timer = 0.14;
            }
            for pt in hit_pts {
                self.emit_particles(pt, 7, ORANGE, 5.5);
            }
            return;
        }

        if w == WeaponId::Pistol {
            if self.player.ammo_pistol <= 0 {
                if self.player.reserve_pistol > 0 {
                    self.player.reload_duration = 0.95;
                    self.player.reload_timer = 0.95;
                }
                return;
            }
            self.player.ammo_pistol -= 1;
        } else {
            if self.player.ammo_rifle <= 0 {
                if self.player.reserve_rifle > 0 {
                    self.player.reload_duration = 1.25;
                    self.player.reload_timer = 1.25;
                }
                return;
            }
            self.player.ammo_rifle -= 1;
        }

        self.muzzle_flash_timer = 0.06;

        let cp = self.player.pitch.cos();
        let dir = vec3(
            -self.player.yaw.sin() * cp,
            self.player.pitch.sin(),
            -self.player.yaw.cos() * cp,
        );
        let origin = self.player.pos + vec3(0.0, EYE_HEIGHT, 0.0);

        let mut best_t = 52.0;
        let mut best_idx: Option<usize> = None;
        for (idx, m) in self.monsters.iter().enumerate() {
            let center_y = match m.kind {
                MonsterKind::Overlord => 2.0,
                MonsterKind::Brute => 1.5,
                _ => 1.15,
            };
            let center = m.pos + vec3(0.0, center_y, 0.0);
            let oc = origin - center;
            let b = oc.dot(dir);
            let r = m.radius * 1.25;
            let c = oc.dot(oc) - (r * r + 0.3);
            let disc = b * b - c;
            if disc >= 0.0 {
                let t = -b - disc.sqrt();
                if t > 0.2 && t < best_t {
                    best_t = t;
                    best_idx = Some(idx);
                }
            }
        }

        let right = vec3(self.player.yaw.cos(), 0.0, -self.player.yaw.sin());
        self.projectiles.push(Projectile3D {
            active: true,
            from_player: true,
            pos: origin + right * 0.22 + dir * 0.7 - vec3(0.0, 0.14, 0.0),
            vel: dir * 82.0,
            radius: 0.07,
            damage: 0,
            life: (best_t / 82.0).min(0.45),
        });

        if let Some(idx) = best_idx {
            let m = &mut self.monsters[idx];
            m.hp -= dmg;
            m.flash_timer = 0.07;
            let pt = origin + dir * best_t;
            if m.hp <= 0 {
                self.kills += 1;
                self.score += 150;
                self.player.gold += 35;
            }
            self.hit_marker_timer = 0.14;
            self.emit_particles(pt, 8, YELLOW, 6.2);
        }
    }

    fn update_tower_turret(&mut self, dt: f32) {
        if self.tower.defense_lv < 2 {
            return;
        }
        self.tower.turret_timer = (self.tower.turret_timer - dt).max(0.0);
        if self.tower.turret_timer > 0.0 {
            return;
        }
        let range = 11.0 + self.tower.defense_lv as f32 * 2.5;
        let dmg = 12 + self.tower.defense_lv as i32 * 10;
        let mut best_idx: Option<usize> = None;
        let mut best_d = range;
        for (i, m) in self.monsters.iter().enumerate() {
            if m.hp <= 0 {
                continue;
            }
            let d = vec2(m.pos.x - self.tower.pos.x, m.pos.z - self.tower.pos.z).length();
            if d <= best_d {
                best_d = d;
                best_idx = Some(i);
            }
        }
        if let Some(i) = best_idx {
            self.tower.turret_timer = (2.1 - self.tower.defense_lv as f32 * 0.3).max(0.95);
            let m = &mut self.monsters[i];
            m.hp -= dmg;
            m.flash_timer = 0.07;
            let hit_pos = m.pos + vec3(0.0, 1.2, 0.0);
            self.tower.turret_beam_target = hit_pos;
            self.tower.turret_beam_timer = 0.16;
            if m.hp <= 0 {
                self.kills += 1;
                self.score += 120;
                self.player.gold += 30;
            }
            self.emit_particles(hit_pos, 7, SKYBLUE, 5.5);
        }
    }

    fn update_projectiles(&mut self, dt: f32) {
        let armor_mult = 1.0 - (self.tower.defense_lv.saturating_sub(1) as f32 * 0.13).min(0.4);
        for p in &mut self.projectiles {
            if !p.active {
                continue;
            }
            p.life -= dt;
            p.pos += p.vel * dt;
            if p.life <= 0.0 {
                p.active = false;
                continue;
            }
            if p.from_player {
                continue;
            }
            if vec2(p.pos.x - self.tower.pos.x, p.pos.z - self.tower.pos.z).length()
                <= self.tower.radius + p.radius
            {
                p.active = false;
                let dmg = ((p.damage as f32) * armor_mult).round().max(1.0) as i32;
                self.tower.hp = (self.tower.hp - dmg).max(0);
                self.tower.flash_timer = 0.14;
            } else if self.player.invuln_timer <= 0.0
                && vec2(p.pos.x - self.player.pos.x, p.pos.z - self.player.pos.z).length()
                    <= 0.8 + p.radius
            {
                p.active = false;
                self.player.hp = (self.player.hp - p.damage).max(0);
                self.player.invuln_timer = 0.65;
            }
        }
        self.projectiles.retain(|p| p.active);
    }

    fn update_monsters(&mut self, dt: f32) {
        let armor_mult = 1.0 - (self.tower.defense_lv.saturating_sub(1) as f32 * 0.13).min(0.4);
        let mut shots = Vec::new();
        for m in &mut self.monsters {
            m.flash_timer = (m.flash_timer - dt).max(0.0);
            m.cooldown_timer = (m.cooldown_timer - dt).max(0.0);

            let d_player = vec2(self.player.pos.x - m.pos.x, self.player.pos.z - m.pos.z).length();
            let d_tower = vec2(self.tower.pos.x - m.pos.x, self.tower.pos.z - m.pos.z).length();
            let target_player = d_player < 6.5 || d_player < d_tower * 0.55;
            let (tx, tz, t_rad) = if target_player {
                (self.player.pos.x, self.player.pos.z, 0.85)
            } else {
                (self.tower.pos.x, self.tower.pos.z, self.tower.radius)
            };

            let dx = tx - m.pos.x;
            let dz = tz - m.pos.z;
            let dist = (dx * dx + dz * dz).sqrt().max(0.001);
            let dir = vec3(dx / dist, 0.0, dz / dist);
            m.aim_dir = vec2(dir.x, dir.z);

            if dist > m.attack_range + t_rad {
                m.pos += dir * m.speed * dt;
                m.walk_phase += m.speed * dt * 2.4;
            } else if m.cooldown_timer <= 0.0 {
                if m.kind == MonsterKind::Spitter || m.kind == MonsterKind::Overlord {
                    shots.push((m.pos + vec3(0.0, 1.5, 0.0), dir * 14.5, m.damage));
                } else if target_player && self.player.invuln_timer <= 0.0 {
                    self.player.hp = (self.player.hp - m.damage).max(0);
                    self.player.invuln_timer = 0.65;
                } else if !target_player {
                    let dmg = ((m.damage as f32) * armor_mult).round().max(1.0) as i32;
                    self.tower.hp = (self.tower.hp - dmg).max(0);
                    self.tower.flash_timer = 0.14;
                }
                m.cooldown_timer = 1.3;
            }
        }
        for (pos, vel, damage) in shots {
            self.projectiles.push(Projectile3D {
                active: true,
                from_player: false,
                pos,
                vel,
                radius: 0.25,
                damage,
                life: 2.2,
            });
        }
    }

    fn compute_camera(&self) -> (Vec3, Vec3, Vec3, Vec3, Vec3) {
        if self.state == GameState::Title {
            let sway = (self.time_elapsed * 0.24).sin() * 3.0;
            let pos = vec3(11.0 + sway, 6.0, 15.2);
            let target = vec3(-3.6, 2.8, -5.0);
            let fwd = (target - pos).normalize();
            let right = fwd.cross(Vec3::Y).normalize();
            let up = right.cross(fwd).normalize();
            (pos, target, fwd, right, up)
        } else if self.state == GameState::Cutscene {
            let raw_t = (self.cutscene_elapsed / CUTSCENE_DURATION).clamp(0.0, 1.0);
            let eased_t = raw_t * raw_t * (3.0 - 2.0 * raw_t);
            let pos_pts = [
                vec3(10.8, 5.2, 16.0),
                vec3(4.2, 3.6, 1.8),
                vec3(-2.2, 2.55, -5.0),
                vec3(0.0, EYE_HEIGHT, 4.5),
            ];
            let look_pts = [
                vec3(0.0, 2.7, -8.5),
                vec3(0.0, 2.7, -18.5),
                vec3(0.0, 2.55, -21.5),
                vec3(0.0, EYE_HEIGHT, -21.5),
            ];
            let pos = sample_path(&pos_pts, eased_t);
            let target = sample_path(&look_pts, eased_t);
            let fwd = (target - pos).normalize_or_zero();
            let right = fwd.cross(Vec3::Y).normalize_or_zero();
            let up = right.cross(fwd).normalize_or_zero();
            (pos, target, fwd, right, up)
        } else {
            let bob_y = if self.player.on_ground {
                (self.player.walk_phase * 2.2).sin() * 0.04
            } else {
                0.0
            };
            let eye = self.player.pos + vec3(0.0, EYE_HEIGHT + bob_y, 0.0);
            let eff_pitch = (self.player.pitch + self.player.recoil * 0.032).clamp(-1.2, 1.2);
            let cp = eff_pitch.cos();
            let fwd = vec3(
                -self.player.yaw.sin() * cp,
                eff_pitch.sin(),
                -self.player.yaw.cos() * cp,
            )
            .normalize();
            let right = fwd.cross(Vec3::Y).normalize();
            let up = right.cross(fwd).normalize();
            (eye, eye + fwd, fwd, right, up)
        }
    }

    fn draw_twilight_sky(&self, cam_fwd: Vec3) {
        let sw = screen_width();
        let sh = screen_height();
        let zenith = Color::from_rgba(11, 16, 36, 255);
        let mid = Color::from_rgba(31, 38, 68, 255);
        let horizon = Color::from_rgba(58, 46, 70, 255);
        let split_y = sh * 0.34;
        draw_vertical_gradient(0.0, 0.0, sw, split_y, zenith, mid, 24);
        draw_vertical_gradient(0.0, split_y - 1.0, sw, sh * 0.38, mid, horizon, 24);
        draw_rectangle(0.0, sh * 0.70, sw, sh * 0.30, Color::from_rgba(32, 36, 56, 255));

        // Subtle violet Warp aura rising behind the north portal (-Z)
        let north = (-cam_fwd.z).max(0.0);
        if north > 0.05 {
            let yaw_offset = (cam_fwd.x / north.max(0.35)).clamp(-1.6, 1.6);
            let glow_x = sw * 0.5 - yaw_offset * sw * 0.42;
            let glow_y = sh * (0.44 - cam_fwd.y * 0.35);
            let alpha_mul = north.powf(2.0);
            for i in 0..8 {
                let frac = (i as f32 + 1.0) / 8.0;
                let r = sw * (0.09 + frac * 0.30);
                let a = ((1.0 - frac * 0.85) * 44.0 * alpha_mul) as u8;
                draw_circle(glow_x, glow_y, r, Color::from_rgba(109, 40, 217, a));
            }
        }

        // Crisp twinkling stars drifting gently with camera orientation
        let shift_x = cam_fwd.x * sw * 0.32;
        for i in 0..64 {
            let fi = i as f32;
            let raw_x = hash_noise(fi, 3.1, 17.0) * sw * 1.4 - sw * 0.2;
            let sx = ((raw_x - shift_x).rem_euclid(sw + 40.0)) - 20.0;
            let sy = hash_noise(fi, 9.7, 29.0) * (sh * 0.42);
            let twinkle = 0.5 + 0.5 * (self.time_elapsed * (1.2 + hash_noise(fi, 1.0, 5.0)) + fi).sin();
            let rad = if hash_noise(fi, 5.5, 41.0) > 0.85 { 1.9 } else { 1.2 };
            let alpha = (70.0 + 160.0 * twinkle * (1.0 - sy / (sh * 0.46)).max(0.15)) as u8;
            draw_circle(sx, sy, rad, Color::from_rgba(205, 224, 255, alpha));
        }
    }

    pub fn draw_3d(&self) {
        clear_background(Color::from_rgba(18, 22, 38, 255));
        let (cam_pos, cam_target, cam_fwd, cam_right, cam_up) = self.compute_camera();

        // Draw rich twilight sky, violet warp aura, and twinkling stars behind 3D geometry
        set_default_camera();
        self.draw_twilight_sky(cam_fwd);

        set_camera(&Camera3D {
            position: cam_pos,
            target: cam_target,
            up: Vec3::Y,
            fovy: 68.0_f32.to_radians(),
            ..Default::default()
        });

        let center_z = (self.min_z + self.max_z) * 0.5;
        let half_d = (self.max_z - self.min_z) * 0.5;

        // 0. Outer volcanic basalt terrain extending smoothly past the bastion walls
        draw_tiled_ground_grid(
            vec3(0.0, -0.25, center_z - 12.0),
            68.0,
            68.0,
            14,
            14,
            &self.textures.volcanic,
            Color::from_rgba(165, 174, 194, 255),
        );

        // 1. Photorealistic Basalt Flagstone Courtyard Deck + Center Runner Lane
        draw_tiled_ground_grid(
            vec3(0.0, 0.0, center_z),
            self.half_w,
            half_d,
            9,
            11,
            &self.textures.floor,
            Color::from_rgba(225, 232, 246, 255),
        );
        draw_tiled_ground_grid(
            vec3(0.0, 0.02, center_z),
            2.9,
            half_d - 3.0,
            1,
            9,
            &self.textures.lane,
            Color::from_rgba(205, 214, 230, 255),
        );

        // 2. Fortress Stone Parapet Walls + Merlons (photorealistic masonry)
        let wall_h = 1.45;
        for sx in [-1.0f32, 1.0f32] {
            let wx = sx * (self.half_w + 0.45);
            draw_tiled_box(
                vec3(wx, wall_h * 0.5, center_z),
                vec3(0.95, wall_h, half_d * 2.0),
                2.4,
                &self.textures.masonry,
                Color::from_rgba(205, 214, 230, 255),
            );
            let mut mz = self.min_z + 3.0;
            while mz <= self.max_z - 3.0 {
                draw_tiled_box(
                    vec3(wx, wall_h + 0.36, mz),
                    vec3(1.1, 0.72, 1.6),
                    2.0,
                    &self.textures.masonry,
                    Color::from_rgba(220, 228, 242, 255),
                );
                mz += 5.5;
            }
        }
        draw_tiled_box(
            vec3(0.0, wall_h * 0.5, self.min_z - 0.45),
            vec3(self.half_w * 2.0 + 1.9, wall_h, 0.95),
            2.4,
            &self.textures.masonry,
            Color::from_rgba(198, 206, 222, 255),
        );
        draw_tiled_box(
            vec3(0.0, wall_h * 0.5, self.max_z + 0.45),
            vec3(self.half_w * 2.0 + 1.9, wall_h, 0.95),
            2.4,
            &self.textures.masonry,
            Color::from_rgba(198, 206, 222, 255),
        );

        // 3. Courtyard Iron Braziers + Warm Layered Amber-Orange Flames
        let flame_flicker = (self.time_elapsed * 9.0).sin() * 0.08;
        for bx in [-11.5f32, 11.5f32] {
            for bz in [-13.5f32, -1.5f32, 10.0f32] {
                draw_cylinder(
                    vec3(bx, 0.58, bz),
                    0.42,
                    0.58,
                    1.15,
                    Some(&self.textures.masonry),
                    Color::from_rgba(220, 226, 238, 255),
                );
                draw_cylinder(
                    vec3(bx, 1.26, bz),
                    0.66,
                    0.34,
                    0.42,
                    Some(&self.textures.metal),
                    WHITE,
                );
                draw_cylinder(
                    vec3(bx, 1.82 + flame_flicker * 0.4, bz),
                    0.02,
                    0.36 + flame_flicker * 0.14,
                    0.92 + flame_flicker,
                    None,
                    Color::from_rgba(234, 88, 12, 255),
                );
                draw_cylinder(
                    vec3(bx, 1.72 + flame_flicker * 0.25, bz),
                    0.02,
                    0.22,
                    0.58,
                    None,
                    Color::from_rgba(251, 146, 60, 255),
                );
            }
        }

        // 4. Volcanic Rock Horizon Peaks (textured with volcanic.png)
        let peaks = [
            (-26.0f32, -44.0f32, 14.0f32, 10.5f32),
            (26.0, -44.0, 16.0, 11.5),
            (-10.0, -52.0, 11.0, 12.0),
            (11.0, -54.0, 12.5, 13.0),
            (-42.0, -18.0, 14.0, 11.0),
            (42.0, -18.0, 15.0, 11.5),
        ];
        for (px, pz, ph, pr) in peaks {
            draw_cylinder(
                vec3(px, ph * 0.36 - 2.6, pz),
                pr * 0.12,
                pr,
                ph,
                Some(&self.textures.volcanic),
                Color::from_rgba(148, 156, 178, 255),
            );
        }

        // 5. Central Defense Tower
        let t_tint = if self.tower.flash_timer > 0.0 {
            Color::from_rgba(255, 255, 255, 255)
        } else {
            Color::from_rgba(220, 228, 244, 255)
        };
        let tpos = self.tower.pos;
        draw_cylinder(
            tpos + vec3(0.0, 0.6, 0.0),
            2.35,
            2.65,
            1.2,
            Some(&self.textures.masonry),
            t_tint,
        );
        draw_cylinder(
            tpos + vec3(0.0, 3.9, 0.0),
            1.75,
            2.15,
            5.4,
            Some(&self.textures.masonry),
            t_tint,
        );
        for i in 0..4 {
            let a = (i as f32 / 4.0) * std::f32::consts::TAU + std::f32::consts::FRAC_PI_4;
            draw_cube(
                tpos + vec3(a.cos() * 2.02, 3.8, a.sin() * 2.02),
                vec3(0.36, 5.6, 0.36),
                Some(&self.textures.metal),
                WHITE,
            );
        }
        draw_cylinder(
            tpos + vec3(0.0, 6.75, 0.0),
            2.18,
            1.85,
            0.55,
            Some(&self.textures.metal),
            WHITE,
        );
        let core_scale = 1.0 + (self.tower.defense_lv.saturating_sub(1) as f32) * 0.14;
        let core_y = 7.95 + (self.time_elapsed * 2.4).sin() * 0.15;
        draw_sphere(
            tpos + vec3(0.0, core_y, 0.0),
            0.82 * core_scale,
            Some(&self.textures.shield),
            WHITE,
        );
        draw_cylinder(
            tpos + vec3(0.0, 9.85, 0.0),
            0.05,
            2.35,
            1.85,
            Some(&self.textures.masonry),
            Color::from_rgba(140, 152, 174, 255),
        );
        if self.tower.defense_lv >= 2 {
            let ring_y = 3.6 + (self.time_elapsed * 2.2).sin() * 0.3;
            let segs = 24;
            let rad = 2.85 + (self.tower.defense_lv - 2) as f32 * 0.25;
            for i in 0..segs {
                let a0 = (i as f32 / segs as f32) * std::f32::consts::TAU + self.time_elapsed * 0.9;
                let a1 =
                    ((i + 1) as f32 / segs as f32) * std::f32::consts::TAU + self.time_elapsed * 0.9;
                draw_line_3d(
                    tpos + vec3(a0.cos() * rad, ring_y, a0.sin() * rad),
                    tpos + vec3(a1.cos() * rad, ring_y, a1.sin() * rad),
                    SKYBLUE,
                );
            }
        }
        if self.tower.turret_beam_timer > 0.0 {
            let origin = tpos + vec3(0.0, core_y, 0.0);
            draw_line_3d(origin, self.tower.turret_beam_target, Color::from_rgba(125, 211, 252, 255));
            draw_sphere(self.tower.turret_beam_target, 0.34, Some(&self.textures.shield), WHITE);
        }

        // 6. Monumental Monster Portal (photorealistic masonry)
        let pp = self.portal_pos;
        draw_tiled_box(
            pp + vec3(0.0, 0.22, 0.0),
            vec3(9.2, 0.45, 3.4),
            1.9,
            &self.textures.masonry,
            WHITE,
        );
        for px in [-3.3f32, 3.3f32] {
            draw_tiled_box(
                pp + vec3(px, 3.1, 0.0),
                vec3(1.45, 5.8, 1.55),
                1.9,
                &self.textures.masonry,
                WHITE,
            );
            draw_tiled_box(
                pp + vec3(px, 6.1, 0.0),
                vec3(1.85, 0.65, 1.9),
                1.8,
                &self.textures.metal,
                WHITE,
            );
        }
        draw_tiled_box(
            pp + vec3(0.0, 6.85, 0.0),
            vec3(8.8, 1.25, 1.75),
            1.9,
            &self.textures.masonry,
            WHITE,
        );
        draw_sphere(
            pp + vec3(0.0, 8.05, 0.0),
            0.52,
            None,
            Color::from_rgba(244, 114, 182, 255),
        );
        draw_rotated_disc_z(
            pp + vec3(0.0, 3.35, 0.22),
            2.65,
            -self.time_elapsed * 1.45,
            &self.textures.vortex,
            WHITE,
        );

        // 7. Multi-Part Armored Warhammer Monsters (showcase on Title Screen too!)
        let list = if self.state == GameState::Title {
            &self.title_monsters
        } else {
            &self.monsters
        };
        for m in list {
            self.draw_monster(m);
        }

        // 8. Projectiles & Tracers
        for proj in &self.projectiles {
            if proj.from_player {
                draw_line_3d(
                    proj.pos,
                    proj.pos + proj.vel.normalize_or_zero() * 0.9,
                    Color::from_rgba(253, 230, 138, 255),
                );
            } else {
                draw_sphere(
                    proj.pos,
                    proj.radius,
                    Some(&self.textures.spitter),
                    Color::from_rgba(110, 231, 183, 255),
                );
            }
        }

        // 9. Particles
        for pt in &self.particles {
            if pt.active {
                let a = (pt.life / pt.max_life).clamp(0.0, 1.0);
                draw_cube(pt.pos, Vec3::splat(pt.size * a), None, pt.color);
            }
        }

        // 10. First-Person 3D Weapon Viewmodel (only in active play)
        if self.state == GameState::Playing {
            self.draw_weapon_viewmodel(cam_pos, cam_fwd, cam_right, cam_up);
        }

        set_default_camera();
    }

    fn draw_monster(&self, m: &Monster3D) {
        let tex = match m.kind {
            MonsterKind::Runner => &self.textures.runner,
            MonsterKind::Spitter => &self.textures.spitter,
            MonsterKind::Brute => &self.textures.brute,
            MonsterKind::Overlord => &self.textures.overlord,
        };
        let tint = if m.flash_timer > 0.0 {
            Color::from_rgba(255, 255, 255, 255)
        } else {
            Color::from_rgba(248, 248, 252, 255)
        };
        let accent = match m.kind {
            MonsterKind::Runner => Color::from_rgba(249, 115, 22, 255),
            MonsterKind::Spitter => Color::from_rgba(163, 230, 53, 255),
            MonsterKind::Brute => Color::from_rgba(218, 168, 78, 255),
            MonsterKind::Overlord => Color::from_rgba(232, 121, 249, 255),
        };
        let (body_h, torso_w, torso_d, head_s) = match m.kind {
            MonsterKind::Overlord => (1.85, 1.80, 1.05, 0.92),
            MonsterKind::Brute => (1.42, 1.42, 0.88, 0.72),
            MonsterKind::Spitter => (1.06, 1.04, 0.68, 0.56),
            MonsterKind::Runner => (0.94, 0.86, 0.58, 0.50),
        };
        let side = vec3(-m.aim_dir.y, 0.0, m.aim_dir.x).normalize_or_zero();
        let fwd = vec3(m.aim_dir.x, 0.0, m.aim_dir.y).normalize_or_zero();
        let up = Vec3::Y;
        let bob = (m.walk_phase * 2.0).sin().abs() * 0.07;
        let stride = m.walk_phase.sin() * 0.18;

        let leg_h = body_h * 0.68;
        for s in [-1.0f32, 1.0f32] {
            let leg_pos = m.pos
                + side * (s * torso_w * 0.28)
                + fwd * (s * stride)
                + up * (leg_h * 0.5);
            draw_oriented_box(
                leg_pos,
                side,
                up,
                fwd,
                vec3(torso_w * 0.16, leg_h * 0.5, torso_d * 0.26),
                &self.textures.metal,
                tint,
            );
            draw_oriented_box(
                leg_pos + fwd * (torso_d * 0.08) + up * (leg_h * 0.12),
                side,
                up,
                fwd,
                vec3(torso_w * 0.18, leg_h * 0.28, torso_d * 0.24),
                tex,
                tint,
            );
        }

        let waist_y = leg_h + bob;
        draw_oriented_box(
            m.pos + up * (waist_y + 0.08),
            side,
            up,
            fwd,
            vec3(torso_w * 0.44, 0.12, torso_d * 0.42),
            &self.textures.metal,
            tint,
        );
        let torso_y = waist_y + body_h * 0.5 + 0.10;
        draw_oriented_box(
            m.pos + up * torso_y,
            side,
            up,
            fwd,
            vec3(torso_w * 0.50, body_h * 0.50, torso_d * 0.50),
            tex,
            tint,
        );

        for s in [-1.0f32, 1.0f32] {
            let p_center = m.pos + side * (s * torso_w * 0.64) + up * (torso_y + body_h * 0.28);
            draw_oriented_box(
                p_center,
                side,
                up,
                fwd,
                vec3(torso_w * 0.24, body_h * 0.26, torso_d * 0.44),
                tex,
                tint,
            );
            draw_oriented_box(
                p_center + up * (body_h * 0.22),
                side,
                up,
                fwd,
                vec3(torso_w * 0.25, 0.05, torso_d * 0.45),
                &self.textures.brass,
                tint,
            );
            let arm_pos = m.pos
                + side * (s * torso_w * 0.68)
                + fwd * (torso_d * 0.22 - s * stride * 0.6)
                + up * (torso_y - body_h * 0.05);
            draw_oriented_box(
                arm_pos,
                side,
                up,
                fwd,
                vec3(torso_w * 0.14, body_h * 0.30, torso_d * 0.22),
                &self.textures.metal,
                tint,
            );
        }

        let wep_pos = m.pos + side * (torso_w * 0.72) + fwd * (torso_d * 0.55) + up * (torso_y + 0.05);
        match m.kind {
            MonsterKind::Runner => {
                draw_oriented_box(wep_pos, side, up, fwd, vec3(0.06, 0.10, 0.55), &self.textures.brass, accent);
            }
            MonsterKind::Spitter => {
                draw_oriented_box(wep_pos, side, up, fwd, vec3(0.14, 0.14, 0.48), &self.textures.spitter, accent);
            }
            MonsterKind::Brute | MonsterKind::Overlord => {
                draw_oriented_box(wep_pos + up * 0.28, side, up, fwd, vec3(0.12, 0.72, 0.20), &self.textures.brass, tint);
            }
        }

        let head_y = torso_y + body_h * 0.52 + head_s * 0.52;
        draw_oriented_box(
            m.pos + up * head_y + fwd * (torso_d * 0.08),
            side,
            up,
            fwd,
            vec3(head_s * 0.50, head_s * 0.46, head_s * 0.48),
            tex,
            tint,
        );
        for es in [-1.0f32, 1.0f32] {
            let eye_pos = m.pos
                + up * (head_y + head_s * 0.06)
                + fwd * (torso_d * 0.08 + head_s * 0.48)
                + side * (es * head_s * 0.22);
            draw_sphere(eye_pos, head_s * 0.12, None, accent);
        }

        if m.kind == MonsterKind::Brute || m.kind == MonsterKind::Overlord {
            let horn_h = if m.kind == MonsterKind::Overlord { 0.85 } else { 0.52 };
            for hs in [-1.0f32, 1.0f32] {
                let hpos = m.pos + up * (head_y + head_s * 0.46 + horn_h * 0.45) + side * (hs * head_s * 0.44);
                draw_cylinder(hpos, 0.03, 0.12, horn_h, None, Color::from_rgba(220, 174, 78, 255));
            }
        }
        if m.kind == MonsterKind::Overlord {
            for ws in [-1.0f32, 1.0f32] {
                let wpos = m.pos
                    + side * (ws * (torso_w * 0.98))
                    + fwd * (-torso_d * 0.55)
                    + up * (torso_y + body_h * 0.42);
                draw_oriented_box(wpos, side, up, fwd, vec3(0.95, 0.72, 0.08), &self.textures.overlord, tint);
            }
        }
    }

    fn draw_weapon_viewmodel(&self, cam_pos: Vec3, fwd: Vec3, right: Vec3, up: Vec3) {
        let sway_x = self.player.walk_phase.cos() * 0.014;
        let sway_y = self.player.walk_phase.sin().abs() * 0.012;
        let reload_dip = if self.player.reload_timer > 0.0 && self.player.reload_duration > 0.0 {
            ((self.player.reload_timer / self.player.reload_duration) * std::f32::consts::PI).sin()
                * 0.16
        } else {
            0.0
        };
        let recoil_back = self.player.recoil * 0.065;
        let base = cam_pos
            + right * (0.25 + sway_x)
            + up * (-0.23 - sway_y - reload_dip)
            + fwd * (0.48 - recoil_back);

        match self.player.active_weapon {
            WeaponId::Knife => {
                let slash = self.player.recoil;
                let kbase = base - right * (slash * 0.16) + fwd * (slash * 0.12);
                let kup = (up * 0.92 + fwd * 0.35 - right * (0.22 + slash * 0.45)).normalize();
                let kright = kup.cross(fwd).normalize();
                let kfwd = kright.cross(kup).normalize();

                draw_oriented_box(kbase - kup * 0.07, kright, kup, kfwd, vec3(0.019, 0.072, 0.022), &self.textures.grip, WHITE);
                draw_oriented_box(kbase + kup * 0.006, kright, kup, kfwd, vec3(0.018, 0.011, 0.044), &self.textures.brass, WHITE);
                draw_oriented_box(
                    kbase + kup * 0.105,
                    kright,
                    kup,
                    kfwd,
                    vec3(0.008, 0.095, 0.021),
                    &self.textures.metal,
                    Color::from_rgba(235, 242, 250, 255),
                );
            }
            WeaponId::Pistol => {
                draw_oriented_box(
                    base - up * 0.055 - fwd * 0.03,
                    right,
                    (up - fwd * 0.25).normalize(),
                    (fwd + up * 0.25).normalize(),
                    vec3(0.02, 0.068, 0.026),
                    &self.textures.grip,
                    WHITE,
                );
                draw_oriented_box(base + up * 0.022 + fwd * 0.055, right, up, fwd, vec3(0.022, 0.024, 0.115), &self.textures.metal, WHITE);
                draw_oriented_box(
                    base + up * 0.05 + fwd * 0.155,
                    right,
                    up,
                    fwd,
                    vec3(0.006, 0.008, 0.008),
                    &self.textures.shield,
                    Color::from_rgba(52, 211, 153, 255),
                );
                if self.muzzle_flash_timer > 0.0 {
                    draw_sphere(base + up * 0.022 + fwd * 0.22, 0.065, None, Color::from_rgba(254, 240, 138, 255));
                }
            }
            WeaponId::Rifle => {
                draw_oriented_box(
                    base + up * 0.01 + fwd * 0.08,
                    right,
                    up,
                    fwd,
                    vec3(0.028, 0.034, 0.19),
                    &self.textures.metal,
                    Color::from_rgba(180, 188, 204, 255),
                );
                draw_oriented_box(base + up * 0.012 + fwd * 0.26, right, up, fwd, vec3(0.022, 0.024, 0.11), &self.textures.grip, WHITE);
                draw_oriented_box(base + up * 0.048 + fwd * 0.11, right, up, fwd, vec3(0.016, 0.008, 0.14), &self.textures.brass, WHITE);
                draw_oriented_box(
                    base + up * 0.015 + fwd * 0.39,
                    right,
                    up,
                    fwd,
                    vec3(0.01, 0.01, 0.12),
                    &self.textures.metal,
                    Color::from_rgba(120, 128, 145, 255),
                );
                draw_oriented_box(
                    base - up * 0.065 + fwd * 0.14,
                    right,
                    (up + fwd * 0.22).normalize(),
                    (fwd - up * 0.22).normalize(),
                    vec3(0.016, 0.065, 0.028),
                    &self.textures.metal,
                    WHITE,
                );
                if self.muzzle_flash_timer > 0.0 {
                    draw_sphere(base + up * 0.015 + fwd * 0.54, 0.085, None, Color::from_rgba(254, 240, 138, 255));
                }
            }
        }
    }

    fn draw_ui_text(&self, text: &str, x: f32, y: f32, size: f32, color: Color) {
        let font_size = size.round().max(10.0) as u16;
        draw_text_ex(
            text,
            x + 1.5,
            y + 1.5,
            TextParams {
                font: self.font.as_ref(),
                font_size,
                color: Color::from_rgba(0, 0, 0, 210),
                ..Default::default()
            },
        );
        draw_text_ex(
            text,
            x,
            y,
            TextParams {
                font: self.font.as_ref(),
                font_size,
                color,
                ..Default::default()
            },
        );
    }

    fn draw_ui_text_centered(&self, text: &str, y: f32, size: f32, color: Color) {
        let font_size = size.round().max(10.0) as u16;
        let dim = measure_text(text, self.font.as_ref(), font_size, 1.0);
        let x = (screen_width() - dim.width) * 0.5;
        self.draw_ui_text(text, x, y, size, color);
    }

    fn draw_ui_button(
        &self,
        rect: Rect,
        label: &str,
        font_size_f: f32,
        bg: Color,
        hover_bg: Color,
        border: Color,
        text_col: Color,
        enabled: bool,
    ) {
        let (mx, my) = mouse_position();
        let hovered = enabled && rect.contains(vec2(mx, my));
        let fill = if !enabled {
            Color::from_rgba(24, 28, 38, 215)
        } else if hovered {
            hover_bg
        } else {
            bg
        };
        let bcol = if !enabled {
            Color::from_rgba(44, 52, 68, 255)
        } else if hovered {
            WHITE
        } else {
            border
        };
        let tcol = if !enabled {
            Color::from_rgba(104, 116, 136, 255)
        } else {
            text_col
        };

        draw_rectangle(rect.x, rect.y, rect.w, rect.h, fill);
        draw_rectangle_lines(rect.x, rect.y, rect.w, rect.h, if hovered { 2.0 } else { 1.2 }, bcol);
        let font_size = font_size_f.round().max(11.0) as u16;
        let dim = measure_text(label, self.font.as_ref(), font_size, 1.0);
        let tx = rect.x + (rect.w - dim.width) * 0.5;
        let ty = rect.y + rect.h * 0.5 + font_size_f * 0.34;
        self.draw_ui_text(label, tx, ty, font_size_f, tcol);
    }

    fn draw_weapon_showcase_card(
        &self,
        rect: Rect,
        btn: Rect,
        tex: &Texture2D,
        key_hint: &str,
        title: &str,
        owned: bool,
        lv: u32,
        buy_cost: u32,
        ammo_cost: u32,
        ammo_pack: i32,
        dmg: i32,
        mag: i32,
        reload_s: &str,
        desc: &str,
    ) {
        draw_rectangle(rect.x, rect.y, rect.w, rect.h, Color::from_rgba(20, 25, 35, 255));
        let art_h = (rect.h * 0.52).min(196.0);
        draw_texture_covered(tex, Rect::new(rect.x, rect.y, rect.w, art_h), WHITE);
        // Dark contrast scrim at bottom of artwork so gold/white title always pops
        draw_vertical_gradient(
            rect.x,
            rect.y + art_h * 0.38,
            rect.w,
            art_h * 0.62,
            Color::from_rgba(14, 18, 26, 15),
            Color::from_rgba(20, 25, 35, 250),
            12,
        );
        self.draw_ui_text(
            &format!("{} · Ур. {}/4", key_hint, if owned { lv } else { 0 }),
            rect.x + 14.0,
            rect.y + art_h - 32.0,
            13.0,
            Color::from_rgba(200, 150, 62, 255),
        );
        self.draw_ui_text(title, rect.x + 14.0, rect.y + art_h - 10.0, 20.0, WHITE);
        let badge = if owned {
            "В арсенале".to_owned()
        } else {
            format!("{} зол.", buy_cost)
        };
        let bw = measure_text(&badge, self.font.as_ref(), 14, 1.0).width;
        self.draw_ui_text(&badge, rect.x + rect.w - bw - 14.0, rect.y + art_h - 12.0, 14.0, Color::from_rgba(253, 230, 138, 255));

        if rect.h >= 210.0 {
            self.draw_ui_text(desc, rect.x + 14.0, rect.y + art_h + 20.0, 12.5, Color::from_rgba(154, 164, 182, 255));
            let stat_y = rect.y + art_h + 36.0;
            if stat_y + 30.0 < btn.y {
                let sw = (rect.w - 28.0) / 3.0;
                draw_line(rect.x + 14.0, stat_y, rect.x + rect.w - 14.0, stat_y, 1.0, Color::from_rgba(36, 43, 58, 255));
                let stats = [("Урон", format!("{}", dmg)), ("Обойма", format!("{}", mag)), ("Перезаряд", reload_s.to_owned())];
                for (i, (label, val)) in stats.iter().enumerate() {
                    let sx = rect.x + 14.0 + i as f32 * sw + sw * 0.5;
                    let lw = measure_text(label, self.font.as_ref(), 11, 1.0).width;
                    let vw = measure_text(val, self.font.as_ref(), 14, 1.0).width;
                    self.draw_ui_text(label, sx - lw * 0.5, stat_y + 16.0, 11.0, Color::from_rgba(123, 134, 156, 255));
                    self.draw_ui_text(val, sx - vw * 0.5, stat_y + 34.0, 14.0, WHITE);
                }
            }
        }

        if !owned {
            let can = self.player.gold >= buy_cost;
            let lbl = if can {
                format!("Купить · {} зол.", buy_cost)
            } else {
                format!("Не хватает {} зол.", buy_cost - self.player.gold)
            };
            self.draw_ui_button(
                btn,
                &lbl,
                14.0,
                Color::from_rgba(217, 83, 38, 255),
                Color::from_rgba(194, 69, 28, 255),
                Color::from_rgba(245, 158, 11, 150),
                WHITE,
                can,
            );
        } else {
            let can = self.player.gold >= ammo_cost;
            self.draw_ui_button(
                btn,
                &format!("+{} патронов · {} зол.", ammo_pack, ammo_cost),
                13.5,
                Color::from_rgba(32, 26, 17, 255),
                Color::from_rgba(48, 38, 22, 255),
                Color::from_rgba(200, 150, 62, 180),
                Color::from_rgba(253, 230, 138, 255),
                can,
            );
        }
        draw_rectangle_lines(rect.x, rect.y, rect.w, rect.h, 1.2, Color::from_rgba(43, 51, 68, 255));
    }

    fn draw_upgrade_card(
        &self,
        rect: Rect,
        btn: Rect,
        tex: Option<&Texture2D>,
        title: &str,
        owned: bool,
        lv: u32,
        cost: Option<u32>,
        stat_line: &str,
    ) {
        draw_rectangle(rect.x, rect.y, rect.w, rect.h, Color::from_rgba(20, 25, 35, 255));
        let show_art = rect.h >= 190.0;
        let mut cursor_y = rect.y + 14.0;
        if show_art {
            let art_r = Rect::new(rect.x + 12.0, cursor_y, rect.w - 24.0, 96.0);
            draw_rectangle(art_r.x, art_r.y, art_r.w, art_r.h, Color::from_rgba(14, 18, 26, 255));
            if let Some(t) = tex {
                let tint = if owned { WHITE } else { Color::from_rgba(120, 128, 140, 140) };
                draw_texture_covered(t, art_r, tint);
            } else {
                draw_knife_emblem(art_r.x + art_r.w * 0.5, art_r.y + art_r.h * 0.5);
            }
            cursor_y += 114.0;
        }
        self.draw_ui_text(title, rect.x + 14.0, cursor_y + 6.0, 16.0, WHITE);
        let lv_txt = format!("Ур. {}/4", if owned { lv } else { 0 });
        let lw = measure_text(&lv_txt, self.font.as_ref(), 13, 1.0).width;
        self.draw_ui_text(&lv_txt, rect.x + rect.w - lw - 14.0, cursor_y + 6.0, 13.0, Color::from_rgba(56, 189, 248, 255));
        draw_level_pips(
            rect.x + 14.0,
            cursor_y + 16.0,
            rect.w - 28.0,
            if owned { lv } else { 0 },
            4,
            Color::from_rgba(56, 189, 248, 255),
        );
        self.draw_ui_text(stat_line, rect.x + 14.0, cursor_y + 42.0, 12.5, Color::from_rgba(154, 164, 182, 255));

        let (label, can) = match (owned, cost) {
            (false, _) => ("Сначала купите".to_owned(), false),
            (true, None) => ("Макс. уровень".to_owned(), false),
            (true, Some(c)) => (format!("Улучшить · {} зол.", c), self.player.gold >= c),
        };
        self.draw_ui_button(
            btn,
            &label,
            13.0,
            Color::from_rgba(28, 36, 52, 255),
            Color::from_rgba(38, 50, 72, 255),
            Color::from_rgba(59, 71, 94, 255),
            WHITE,
            can,
        );
        draw_rectangle_lines(rect.x, rect.y, rect.w, rect.h, 1.2, Color::from_rgba(42, 50, 66, 255));
    }

    pub fn draw_hud_2d(&self) {
        let sw = screen_width();
        let sh = screen_height();

        match self.state {
            GameState::Title => {
                // Asymmetric left-third dark scrim (exposes live 3D Bastion & Portal on right)
                draw_horizontal_gradient(
                    0.0,
                    0.0,
                    sw * 0.72,
                    sh,
                    Color::from_rgba(8, 10, 16, 242),
                    Color::from_rgba(9, 12, 19, 0),
                    24,
                );
                if self.in_settings {
                    draw_rectangle(0.0, 0.0, sw, sh, Color::from_rgba(8, 10, 16, 175));
                    self.draw_ui_text_centered("НАСТРОЙКИ", sh * 0.30, 40.0, WHITE);
                    self.draw_ui_text_centered(
                        "Чувствительность мыши",
                        sh * 0.42,
                        20.0,
                        Color::from_rgba(186, 198, 218, 255),
                    );
                    let [minus_r, plus_r, back_r] = settings_btn_rects(sw, sh);
                    self.draw_ui_button(
                        minus_r,
                        "-",
                        28.0,
                        Color::from_rgba(26, 34, 48, 245),
                        Color::from_rgba(44, 58, 82, 255),
                        SKYBLUE,
                        WHITE,
                        self.mouse_sens > 0.41,
                    );
                    self.draw_ui_text_centered(
                        &format!("{:.1}x", self.mouse_sens),
                        minus_r.y + minus_r.h * 0.5 + 9.0,
                        28.0,
                        GOLD,
                    );
                    self.draw_ui_button(
                        plus_r,
                        "+",
                        28.0,
                        Color::from_rgba(26, 34, 48, 245),
                        Color::from_rgba(44, 58, 82, 255),
                        SKYBLUE,
                        WHITE,
                        self.mouse_sens < 2.19,
                    );
                    self.draw_ui_button(
                        back_r,
                        "Назад  [ESC]",
                        20.0,
                        Color::from_rgba(32, 40, 56, 245),
                        Color::from_rgba(52, 64, 88, 255),
                        Color::from_rgba(217, 83, 38, 255),
                        WHITE,
                        true,
                    );
                } else {
                    let bx = (sw * 0.055).max(32.0);
                    self.draw_ui_text(
                        "Оборона башни от 1-го лица · Warhammer Dark Fantasy",
                        bx,
                        42.0,
                        14.0,
                        Color::from_rgba(154, 164, 182, 255),
                    );
                    if self.best_score > 0 {
                        let bs = format!("Рекорд · {}", self.best_score);
                        let bsw = measure_text(&bs, self.font.as_ref(), 14, 1.0).width;
                        self.draw_ui_text(&bs, sw - bsw - 34.0, 42.0, 14.0, Color::from_rgba(253, 230, 138, 255));
                    }

                    let title_y = (sh * 0.34).max(200.0);
                    draw_bastion_crest(bx + 32.0, title_y - 72.0, 32.0);
                    draw_line(bx + 78.0, title_y - 72.0, bx + 168.0, title_y - 72.0, 1.5, Color::from_rgba(200, 150, 62, 165));

                    self.draw_ui_text("Страж", bx, title_y, 50.0, Color::from_rgba(243, 239, 230, 255));
                    self.draw_ui_text("Башни 3D", bx, title_y + 52.0, 50.0, Color::from_rgba(243, 239, 230, 255));
                    self.draw_ui_text(
                        "Удержите бастион перед ордами Варпа: сражайтесь с ножом,",
                        bx,
                        title_y + 88.0,
                        15.0,
                        Color::from_rgba(188, 197, 211, 255),
                    );
                    self.draw_ui_text(
                        "пистолетом и автоматом, укрепляйте защиту в магазине.",
                        bx,
                        title_y + 108.0,
                        15.0,
                        Color::from_rgba(188, 197, 211, 255),
                    );

                    let [new_r, cont_r, set_r] = title_btn_rects(sw, sh);
                    self.draw_ui_button(
                        new_r,
                        "Создать новую игру   [Enter]",
                        18.0,
                        Color::from_rgba(217, 83, 38, 255),
                        Color::from_rgba(194, 69, 28, 255),
                        Color::from_rgba(245, 158, 11, 140),
                        WHITE,
                        true,
                    );
                    let cont_label = if self.has_save {
                        format!("Продолжить · Волна {} · {} зол.", self.wave, self.player.gold)
                    } else {
                        "Продолжить · нет сохранения".to_owned()
                    };
                    self.draw_ui_button(
                        cont_r,
                        &cont_label,
                        15.5,
                        Color::from_rgba(21, 24, 32, 238),
                        Color::from_rgba(32, 36, 48, 250),
                        Color::from_rgba(200, 150, 62, 165),
                        Color::from_rgba(253, 230, 138, 255),
                        self.has_save,
                    );
                    self.draw_ui_button(
                        set_r,
                        "Настройки",
                        15.0,
                        Color::from_rgba(19, 23, 32, 238),
                        Color::from_rgba(30, 38, 52, 250),
                        Color::from_rgba(47, 55, 71, 255),
                        Color::from_rgba(229, 224, 213, 255),
                        true,
                    );

                    self.draw_ui_text(
                        "WASD Движение · Мышь Обзор · ЛКМ Атака · B Магазин · G Старт волны · R Перезарядка",
                        bx,
                        sh - 30.0,
                        13.5,
                        Color::from_rgba(154, 164, 182, 255),
                    );
                }
            }
            GameState::Cutscene => {
                let p = clamp01(self.cutscene_elapsed / CUTSCENE_DURATION);
                let bars_f = smoothstep(0.0, 0.04, p) * (1.0 - smoothstep(0.89, 1.0, p));
                let title_in = smoothstep(0.01, 0.11, p);
                let title_out = 1.0 - smoothstep(0.78, 0.91, p);
                let title_a = title_in * title_out;
                let sub_a = smoothstep(0.09, 0.21, p) * title_out;

                // Subtle top-sky darkening behind greeting so Bastion & Portal remain unobstructed
                draw_vertical_gradient(
                    0.0,
                    0.0,
                    sw,
                    sh * 0.56,
                    Color::from_rgba(6, 8, 14, (145.0 * title_a.max(0.25)) as u8),
                    Color::from_rgba(6, 8, 14, 0),
                    14,
                );

                let bar_h = (sh * 0.09).clamp(54.0, 82.0);
                let top_y = (bars_f - 1.0) * bar_h;
                let bot_y = sh - bars_f * bar_h;
                draw_rectangle(0.0, top_y, sw, bar_h, Color::from_rgba(6, 8, 14, 255));
                draw_rectangle(0.0, bot_y, sw, bar_h, Color::from_rgba(6, 8, 14, 255));

                // Progress hairline along top edge of bottom letterbox bar
                draw_rectangle(0.0, bot_y, sw, 2.5, Color::from_rgba(26, 32, 48, 255));
                draw_rectangle(0.0, bot_y, sw * p, 2.5, Color::from_rgba(234, 148, 40, 255));

                // Upper-sky greeting lockup
                let shift_y = (1.0 - title_in) * 14.0 - (1.0 - title_out) * 10.0;
                let kicker_y = bar_h + sh * 0.07 + shift_y;
                let cx = sw * 0.5;
                let kcol = Color::from_rgba(229, 193, 120, (title_a * 255.0) as u8);
                let kw = measure_text("ЖЕЛЕЗНЫЙ БАСТИОН", self.font.as_ref(), 14, 1.0).width;
                draw_line(cx - kw * 0.5 - 78.0, kicker_y - 5.0, cx - kw * 0.5 - 18.0, kicker_y - 5.0, 1.4, kcol);
                draw_line(cx + kw * 0.5 + 18.0, kicker_y - 5.0, cx + kw * 0.5 + 78.0, kicker_y - 5.0, 1.4, kcol);
                self.draw_ui_text_centered("ЖЕЛЕЗНЫЙ БАСТИОН", kicker_y, 14.0, kcol);

                self.draw_ui_text_centered(
                    "Добро пожаловать, воин",
                    kicker_y + 58.0,
                    50.0,
                    Color::from_rgba(247, 243, 234, (title_a * 255.0) as u8),
                );
                self.draw_ui_text_centered(
                    "Портал Варпа пробудился. Удержите башню любой ценой.",
                    kicker_y + 92.0,
                    18.0,
                    Color::from_rgba(212, 220, 232, (sub_a * 255.0) as u8),
                );

                // Bottom bar label & clickable Skip button
                self.draw_ui_text(
                    "Вступительная сцена · Волна 1",
                    28.0,
                    bot_y + bar_h * 0.5 + 5.0,
                    13.5,
                    Color::from_rgba(140, 150, 168, 255),
                );
                let skip_r = cutscene_skip_rect(sw, sh);
                self.draw_ui_button(
                    Rect::new(skip_r.x, bot_y + (bar_h - skip_r.h) * 0.5, skip_r.w, skip_r.h),
                    "Пропустить  [Enter / Esc]",
                    13.5,
                    Color::from_rgba(18, 23, 33, 255),
                    Color::from_rgba(32, 39, 54, 255),
                    Color::from_rgba(200, 150, 62, 180),
                    Color::from_rgba(229, 224, 213, 255),
                    true,
                );
            }
            GameState::Playing => {
                let cx = sw * 0.5;
                let cy = sh * 0.5;
                draw_rectangle(cx - 1.5, cy - 1.5, 3.0, 3.0, WHITE);
                draw_line(cx - 12.0, cy, cx - 4.0, cy, 2.0, WHITE);
                draw_line(cx + 4.0, cy, cx + 12.0, cy, 2.0, WHITE);
                draw_line(cx, cy - 12.0, cx, cy - 4.0, 2.0, WHITE);
                draw_line(cx, cy + 4.0, cx, cy + 12.0, 2.0, WHITE);

                if self.hit_marker_timer > 0.0 {
                    let hcol = Color::from_rgba(245, 158, 11, 255);
                    draw_line(cx - 9.0, cy - 9.0, cx - 3.0, cy - 3.0, 2.5, hcol);
                    draw_line(cx + 9.0, cy - 9.0, cx + 3.0, cy - 3.0, 2.5, hcol);
                    draw_line(cx - 9.0, cy + 9.0, cx - 3.0, cy + 3.0, 2.5, hcol);
                    draw_line(cx + 9.0, cy + 9.0, cx + 3.0, cy + 3.0, 2.5, hcol);
                }

                let tower_pct = (self.tower.hp as f32 / self.tower.max_hp as f32).clamp(0.0, 1.0);
                self.draw_ui_text(
                    &format!("БАШНЯ Ур.{}  {}/{}", self.tower.defense_lv, self.tower.hp, self.tower.max_hp),
                    24.0,
                    30.0,
                    17.0,
                    SKYBLUE,
                );
                draw_rectangle(24.0, 36.0, 196.0, 8.0, Color::from_rgba(18, 22, 32, 230));
                draw_rectangle(24.0, 36.0, 196.0 * tower_pct, 8.0, if tower_pct > 0.35 { SKYBLUE } else { RED });

                let player_pct = (self.player.hp as f32 / self.player.max_hp as f32).clamp(0.0, 1.0);
                self.draw_ui_text(
                    &format!("СТРАЖ  {}/{}", self.player.hp, self.player.max_hp),
                    24.0,
                    66.0,
                    17.0,
                    Color::from_rgba(253, 186, 116, 255),
                );
                draw_rectangle(24.0, 72.0, 196.0, 8.0, Color::from_rgba(18, 22, 32, 230));
                draw_rectangle(24.0, 72.0, 196.0 * player_pct, 8.0, if player_pct > 0.35 { ORANGE } else { RED });

                self.draw_ui_text(&format!("ЗОЛОТО  {}", self.player.gold), 24.0, 102.0, 19.0, GOLD);

                let enemies_left = self.monsters.len() + self.spawn_queue.len();
                let right = format!(
                    "ВОЛНА {}/5   ВРАГИ {}   СЧЁТ {}   [B] Магазин",
                    self.wave, enemies_left, self.score
                );
                let rw = measure_text(&right, self.font.as_ref(), 18, 1.0).width;
                self.draw_ui_text(&right, sw - rw - 24.0, 32.0, 18.0, WHITE);

                if self.in_prep {
                    let secs = self.prep_timer.ceil().max(0.0) as u32;
                    let mm = secs / 60;
                    let ss = secs % 60;
                    let bonus = (secs / 3).min(60);
                    self.draw_ui_text_centered(
                        &format!(
                            "ВОЛНА {} ЧЕРЕЗ {:02}:{:02} · [G] Начать заранее (+{} зол.)",
                            self.wave + 1,
                            mm,
                            ss,
                            bonus
                        ),
                        38.0,
                        20.0,
                        SKYBLUE,
                    );
                }

                if self.player.reload_timer > 0.0 && self.player.reload_duration > 0.0 {
                    let prog = 1.0 - (self.player.reload_timer / self.player.reload_duration);
                    self.draw_ui_text_centered("ПЕРЕЗАРЯДКА...", sh - 102.0, 16.0, GOLD);
                    draw_rectangle(cx - 80.0, sh - 92.0, 160.0, 6.0, Color::from_rgba(18, 22, 32, 230));
                    draw_rectangle(cx - 80.0, sh - 92.0, 160.0 * prog.clamp(0.0, 1.0), 6.0, GOLD);
                }

                // Bottom weapon slots bar
                let slot_w = 122.0;
                let slot_gap = 10.0;
                let dock_x = cx - (slot_w * 3.0 + slot_gap * 2.0) * 0.5;
                let dock_y = sh - 66.0;
                let slots = [
                    ("[1] Нож", "беск.".to_owned(), self.player.active_weapon == WeaponId::Knife, true),
                    (
                        "[2] Пистолет",
                        if self.player.has_pistol {
                            format!("{}/{}", self.player.ammo_pistol, self.player.reserve_pistol)
                        } else {
                            "140 зол.".to_owned()
                        },
                        self.player.active_weapon == WeaponId::Pistol,
                        self.player.has_pistol,
                    ),
                    (
                        "[3] Автомат",
                        if self.player.has_rifle {
                            format!("{}/{}", self.player.ammo_rifle, self.player.reserve_rifle)
                        } else {
                            "280 зол.".to_owned()
                        },
                        self.player.active_weapon == WeaponId::Rifle,
                        self.player.has_rifle,
                    ),
                ];
                for (i, (name, sub, active, unlocked)) in slots.iter().enumerate() {
                    let sx = dock_x + i as f32 * (slot_w + slot_gap);
                    draw_rectangle(
                        sx,
                        dock_y,
                        slot_w,
                        46.0,
                        if *active {
                            Color::from_rgba(38, 28, 20, 240)
                        } else {
                            Color::from_rgba(18, 22, 32, 215)
                        },
                    );
                    draw_rectangle_lines(
                        sx,
                        dock_y,
                        slot_w,
                        46.0,
                        if *active { 2.0 } else { 1.0 },
                        if *active {
                            Color::from_rgba(217, 83, 38, 255)
                        } else {
                            Color::from_rgba(52, 60, 76, 255)
                        },
                    );
                    self.draw_ui_text(
                        name,
                        sx + 10.0,
                        dock_y + 19.0,
                        13.0,
                        if *unlocked { WHITE } else { Color::from_rgba(110, 120, 138, 255) },
                    );
                    self.draw_ui_text(
                        sub,
                        sx + 10.0,
                        dock_y + 37.0,
                        12.0,
                        if *unlocked { GOLD } else { Color::from_rgba(120, 130, 148, 255) },
                    );
                }
            }
            GameState::Shop => {
                draw_rectangle(0.0, 0.0, sw, sh, Color::from_rgba(6, 8, 13, 232));
                let l = compute_shop_layout(sw, sh, self.shop_tab, self.in_prep);
                let p = l.panel;
                draw_rectangle(p.x, p.y, p.w, p.h, Color::from_rgba(15, 19, 27, 255));
                draw_rectangle(p.x, p.y, p.w, 68.0, Color::from_rgba(20, 25, 35, 255));
                draw_rectangle(p.x, p.y + 68.0, p.w, 48.0, Color::from_rgba(17, 22, 32, 255));
                draw_rectangle(p.x, p.y + p.h - 62.0, p.w, 62.0, Color::from_rgba(18, 23, 33, 255));
                draw_line(p.x, p.y + 68.0, p.x + p.w, p.y + 68.0, 1.0, Color::from_rgba(34, 40, 54, 255));
                draw_line(p.x, p.y + 116.0, p.x + p.w, p.y + 116.0, 1.0, Color::from_rgba(34, 40, 54, 255));
                draw_line(p.x, p.y + p.h - 62.0, p.x + p.w, p.y + p.h - 62.0, 1.0, Color::from_rgba(34, 40, 54, 255));
                draw_rectangle_lines(p.x, p.y, p.w, p.h, 1.5, Color::from_rgba(52, 61, 79, 255));

                // Header
                self.draw_ui_text("Оружейная Бастиона", p.x + 22.0, p.y + 34.0, 24.0, Color::from_rgba(243, 239, 230, 255));
                let phase_lbl = if self.in_prep { "Перерыв" } else { "Бой активен" };
                self.draw_ui_text(
                    &format!(
                        "Волна {}/5 · {} · Башня {}/{} · Страж {}/{}",
                        self.wave, phase_lbl, self.tower.hp, self.tower.max_hp, self.player.hp, self.player.max_hp
                    ),
                    p.x + 22.0,
                    p.y + 56.0,
                    12.5,
                    Color::from_rgba(154, 164, 182, 255),
                );
                let g_rect = Rect::new(l.close_btn.x - 134.0, p.y + 16.0, 122.0, 40.0);
                draw_rectangle(g_rect.x, g_rect.y, g_rect.w, g_rect.h, Color::from_rgba(29, 23, 14, 255));
                draw_rectangle_lines(g_rect.x, g_rect.y, g_rect.w, g_rect.h, 1.2, Color::from_rgba(200, 150, 62, 180));
                self.draw_ui_text(
                    &format!("{} зол.", self.player.gold),
                    g_rect.x + 14.0,
                    g_rect.y + 26.0,
                    17.0,
                    Color::from_rgba(253, 230, 138, 255),
                );
                self.draw_ui_button(
                    l.close_btn,
                    "X",
                    16.0,
                    Color::from_rgba(26, 32, 44, 255),
                    Color::from_rgba(44, 52, 70, 255),
                    Color::from_rgba(52, 61, 79, 255),
                    Color::from_rgba(203, 213, 225, 255),
                    true,
                );

                // Tabs
                let tab_defs = [
                    (ShopTab::All, "Все"),
                    (ShopTab::Weapons, "Оружие и патроны"),
                    (ShopTab::Upgrades, "Улучшения"),
                    (ShopTab::Defense, "Оборона"),
                ];
                for (i, (tid, lbl)) in tab_defs.iter().enumerate() {
                    let active = self.shop_tab == *tid;
                    self.draw_ui_button(
                        l.tabs[i],
                        lbl,
                        13.0,
                        if active { Color::from_rgba(38, 30, 20, 255) } else { Color::from_rgba(17, 22, 32, 255) },
                        Color::from_rgba(28, 36, 52, 255),
                        if active { Color::from_rgba(200, 150, 62, 200) } else { Color::from_rgba(34, 40, 54, 255) },
                        if active { Color::from_rgba(253, 230, 138, 255) } else { Color::from_rgba(154, 164, 182, 255) },
                        true,
                    );
                }

                // Weapon showcase cards
                if l.pistol_card.w > 0.0 {
                    let p_dmg = ((WeaponId::Pistol.damage() as f32) * (1.0 + (self.player.pistol_lv - 1) as f32 * 0.25)).round() as i32;
                    let p_mag = 12 + (self.player.pistol_lv as i32 - 1) * 3;
                    self.draw_weapon_showcase_card(
                        l.pistol_card,
                        l.pistol_btn,
                        &self.textures.shop_pistol,
                        "Клавиша 2",
                        "Болт-пистолет",
                        self.player.has_pistol,
                        self.player.pistol_lv,
                        140,
                        35,
                        24,
                        p_dmg,
                        p_mag,
                        "0.95с",
                        "Тяжёлый полуавтоматический пистолет",
                    );
                    let r_dmg = ((WeaponId::Rifle.damage() as f32) * (1.0 + (self.player.rifle_lv - 1) as f32 * 0.25)).round() as i32;
                    let r_mag = 30 + (self.player.rifle_lv as i32 - 1) * 6;
                    self.draw_weapon_showcase_card(
                        l.rifle_card,
                        l.rifle_btn,
                        &self.textures.shop_rifle,
                        "Клавиша 3",
                        "Штурмовой автомат",
                        self.player.has_rifle,
                        self.player.rifle_lv,
                        280,
                        60,
                        60,
                        r_dmg,
                        r_mag,
                        "1.25с",
                        "Скорострельное оружие бастиона против волн",
                    );
                }

                // Upgrade cards
                if l.upg_cards[0].w > 0.0 {
                    let kc = if self.player.knife_lv < 4 { Some(75 + (self.player.knife_lv - 1) * 55) } else { None };
                    let pc = if self.player.pistol_lv < 4 { Some(100 + (self.player.pistol_lv - 1) * 70) } else { None };
                    let rc = if self.player.rifle_lv < 4 { Some(140 + (self.player.rifle_lv - 1) * 90) } else { None };
                    let k_dmg = ((WeaponId::Knife.damage() as f32) * (1.0 + (self.player.knife_lv - 1) as f32 * 0.25)).round() as i32;
                    let p_dmg = ((WeaponId::Pistol.damage() as f32) * (1.0 + (self.player.pistol_lv - 1) as f32 * 0.25)).round() as i32;
                    let r_dmg = ((WeaponId::Rifle.damage() as f32) * (1.0 + (self.player.rifle_lv - 1) as f32 * 0.25)).round() as i32;
                    self.draw_upgrade_card(l.upg_cards[0], l.upg_knife_btn, None, "Нож", true, self.player.knife_lv, kc, &format!("Урон: {} (+25%/ур.)", k_dmg));
                    self.draw_upgrade_card(l.upg_cards[1], l.upg_pistol_btn, Some(&self.textures.shop_pistol), "Пистолет", self.player.has_pistol, self.player.pistol_lv, pc, &format!("Урон: {} (+25%/ур.)", p_dmg));
                    self.draw_upgrade_card(l.upg_cards[2], l.upg_rifle_btn, Some(&self.textures.shop_rifle), "Автомат", self.player.has_rifle, self.player.rifle_lv, rc, &format!("Урон: {} (+25%/ур.)", r_dmg));
                }

                // Tower Defense Banner & Quick Supplies
                if l.tower_banner.w > 0.0 {
                    let tb = l.tower_banner;
                    draw_rectangle(tb.x, tb.y, tb.w, tb.h, Color::from_rgba(17, 28, 42, 255));
                    let img_w = (tb.w * 0.34).min(220.0);
                    draw_texture_covered(&self.textures.shop_tower, Rect::new(tb.x, tb.y, img_w, tb.h), WHITE);
                    draw_horizontal_gradient(
                        tb.x + img_w * 0.58,
                        tb.y,
                        img_w * 0.42,
                        tb.h,
                        Color::from_rgba(17, 28, 42, 0),
                        Color::from_rgba(17, 28, 42, 245),
                        10,
                    );
                    let tx = tb.x + img_w + 18.0;
                    self.draw_ui_text("Защита и авто-турель Башни", tx, tb.y + 24.0, 17.0, WHITE);
                    self.draw_ui_text(
                        &format!("Ур. {}/4", self.tower.defense_lv),
                        tb.x + tb.w - 72.0,
                        tb.y + 24.0,
                        13.5,
                        Color::from_rgba(56, 189, 248, 255),
                    );
                    draw_level_pips(tx, tb.y + 34.0, (tb.w - img_w - 36.0).min(220.0), self.tower.defense_lv, 4, Color::from_rgba(56, 189, 248, 255));
                    let armor = ((self.tower.defense_lv - 1) * 13).min(40);
                    let turret = if self.tower.defense_lv >= 2 { 12 + self.tower.defense_lv as i32 * 10 } else { 0 };
                    self.draw_ui_text(
                        &format!("HP {} · Броня {}% · Турель {}", self.tower.max_hp, armor, turret),
                        tx,
                        tb.y + 56.0,
                        12.5,
                        Color::from_rgba(141, 162, 186, 255),
                    );
                    let (tlbl, tcan) = if self.tower.defense_lv >= 4 {
                        ("Макс. защита".to_owned(), false)
                    } else {
                        let tc = 130 + (self.tower.defense_lv - 1) * 80;
                        (format!("Улучшить защиту · {} зол.", tc), self.player.gold >= tc)
                    };
                    self.draw_ui_button(
                        l.upg_tower_btn,
                        &tlbl,
                        13.5,
                        Color::from_rgba(2, 132, 199, 255),
                        Color::from_rgba(3, 105, 161, 255),
                        Color::from_rgba(56, 189, 248, 180),
                        WHITE,
                        tcan,
                    );
                    draw_rectangle_lines(tb.x, tb.y, tb.w, tb.h, 1.2, Color::from_rgba(34, 66, 96, 255));

                    let heal_can = self.player.hp < self.player.max_hp && self.player.gold >= 45;
                    self.draw_ui_button(
                        l.heal_btn,
                        if self.player.hp >= self.player.max_hp { "Аптечка Стража · Полное" } else { "Аптечка Стража (+40 HP) · 45 зол." },
                        13.0,
                        Color::from_rgba(20, 25, 35, 255),
                        Color::from_rgba(22, 38, 34, 255),
                        Color::from_rgba(16, 185, 129, 170),
                        WHITE,
                        heal_can,
                    );
                    let rep_can = self.tower.hp < self.tower.max_hp && self.player.gold >= 60;
                    self.draw_ui_button(
                        l.repair_btn,
                        if self.tower.hp >= self.tower.max_hp { "Ремонт Башни · Полная" } else { "Ремонт Башни (+40 HP) · 60 зол." },
                        13.0,
                        Color::from_rgba(20, 25, 35, 255),
                        Color::from_rgba(21, 32, 46, 255),
                        Color::from_rgba(56, 189, 248, 170),
                        WHITE,
                        rep_can,
                    );
                }

                // Footer
                if self.in_prep {
                    let bonus = ((self.prep_timer.max(0.0) as u32) / 3).min(60);
                    self.draw_ui_button(
                        l.early_btn,
                        &format!("Начать волну {} заранее (+{} зол.)", self.wave + 1, bonus),
                        14.0,
                        Color::from_rgba(37, 28, 14, 255),
                        Color::from_rgba(51, 38, 18, 255),
                        Color::from_rgba(200, 150, 62, 200),
                        Color::from_rgba(253, 230, 138, 255),
                        true,
                    );
                } else {
                    self.draw_ui_text(
                        "Перерыв между волнами 3 мин · нажмите B в любой момент",
                        p.x + 22.0,
                        p.y + p.h - 26.0,
                        12.5,
                        Color::from_rgba(123, 134, 156, 255),
                    );
                }
                self.draw_ui_button(
                    l.back_btn,
                    "Вернуться в бой  [B]",
                    15.0,
                    Color::from_rgba(217, 83, 38, 255),
                    Color::from_rgba(194, 69, 28, 255),
                    Color::from_rgba(245, 158, 11, 140),
                    WHITE,
                    true,
                );
            }
            GameState::Paused => {
                draw_rectangle(0.0, 0.0, sw, sh, Color::from_rgba(8, 11, 18, 198));
                self.draw_ui_text_centered("ПАУЗА", sh * 0.34, 46.0, WHITE);
                let [resume_r, restart_r, menu_r] = paused_btn_rects(sw, sh);
                self.draw_ui_button(
                    resume_r,
                    "Продолжить  [ESC]",
                    20.0,
                    Color::from_rgba(217, 83, 38, 255),
                    Color::from_rgba(194, 69, 28, 255),
                    Color::from_rgba(245, 158, 11, 150),
                    WHITE,
                    true,
                );
                self.draw_ui_button(
                    restart_r,
                    "Начать заново  [R]",
                    19.0,
                    Color::from_rgba(28, 36, 52, 245),
                    Color::from_rgba(44, 56, 80, 255),
                    GOLD,
                    WHITE,
                    true,
                );
                self.draw_ui_button(
                    menu_r,
                    "В главное меню",
                    19.0,
                    Color::from_rgba(22, 28, 40, 245),
                    Color::from_rgba(38, 48, 68, 255),
                    SKYBLUE,
                    SKYBLUE,
                    true,
                );
            }
            GameState::GameOver => {
                draw_rectangle(0.0, 0.0, sw, sh, Color::from_rgba(8, 11, 18, 212));
                let title = if self.victory { "ПОБЕДА!" } else { "БАШНЯ ПАЛА" };
                self.draw_ui_text_centered(title, sh * 0.36, 50.0, ORANGE);
                self.draw_ui_text_centered(
                    &format!(
                        "СЧЁТ: {}   ·   ЛУЧШИЙ: {}   ·   ВОЛНА: {}/5   ·   УБИТО: {}",
                        self.score, self.best_score, self.wave, self.kills
                    ),
                    sh * 0.48,
                    20.0,
                    WHITE,
                );
                let [retry_r, menu_r] = gameover_btn_rects(sw, sh);
                self.draw_ui_button(
                    retry_r,
                    "Играть снова",
                    20.0,
                    Color::from_rgba(217, 83, 38, 255),
                    Color::from_rgba(194, 69, 28, 255),
                    Color::from_rgba(245, 158, 11, 150),
                    WHITE,
                    true,
                );
                self.draw_ui_button(
                    menu_r,
                    "В главное меню",
                    20.0,
                    Color::from_rgba(26, 34, 48, 245),
                    Color::from_rgba(44, 56, 80, 255),
                    SKYBLUE,
                    SKYBLUE,
                    true,
                );
            }
        }
    }
}
