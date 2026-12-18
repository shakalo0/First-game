use macroquad::prelude::*;

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum GameState {
    Title,
    Playing,
    Paused,
    Shop,
    GameOver,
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
    metal: Texture2D,
    brass: Texture2D,
    grip: Texture2D,
    vortex: Texture2D,
    shield: Texture2D,
    runner: Texture2D,
    spitter: Texture2D,
    brute: Texture2D,
    overlord: Texture2D,
}

fn hash_noise(x: f32, y: f32, seed: f32) -> f32 {
    let n = (x * 127.1 + y * 311.7 + seed * 74.7).sin() * 43_758.545;
    n - n.floor()
}

fn make_texture(img: &Image) -> Texture2D {
    let tex = Texture2D::from_image(img);
    tex.set_filter(FilterMode::Linear);
    tex
}

fn clamp_u8(v: f32) -> u8 {
    v.clamp(0.0, 255.0) as u8
}

fn generate_flagstone_texture() -> Texture2D {
    let size: u16 = 256;
    let mut img = Image::gen_image_color(size, size, Color::from_rgba(52, 58, 72, 255));
    let tile_w = 64u32;
    let tile_h = 64u32;

    for y in 0..size as u32 {
        let row = y / tile_h;
        let ly = y % tile_h;
        let offset = if row % 2 == 1 { tile_w / 2 } else { 0 };
        for x in 0..size as u32 {
            let sx = (x + offset) % size as u32;
            let col = sx / tile_w;
            let lx = sx % tile_w;

            let edge_dist = lx.min(tile_w - 1 - lx).min(ly.min(tile_h - 1 - ly));
            let stone_var = hash_noise(col as f32, row as f32, 11.0);
            let coarse = (hash_noise((x / 8) as f32, (y / 8) as f32, 5.0) - 0.5) * 14.0;
            let fine = (hash_noise((x / 2) as f32, (y / 2) as f32, 29.0) - 0.5) * 6.0;

            let mut r = 64.0 + stone_var * 20.0 + coarse + fine;
            let mut g = 70.0 + stone_var * 22.0 + coarse + fine;
            let mut b = 86.0 + stone_var * 26.0 + coarse + fine;

            if edge_dist <= 2 {
                r *= 0.52;
                g *= 0.54;
                b *= 0.58;
            } else if edge_dist <= 5 {
                let rim = if lx <= 5 || ly <= 5 { 1.09 } else { 0.90 };
                r *= rim;
                g *= rim;
                b *= rim;
            }

            img.set_pixel(x, y, Color::from_rgba(clamp_u8(r), clamp_u8(g), clamp_u8(b), 255));
        }
    }
    make_texture(&img)
}

fn generate_lane_texture() -> Texture2D {
    let size: u16 = 256;
    let mut img = Image::gen_image_color(size, size, Color::from_rgba(46, 52, 66, 255));
    for y in 0..size as u32 {
        let ly = y % 64;
        for x in 0..size as u32 {
            let border = x < 14 || x > (size as u32 - 15);
            let curb_line = (x >= 14 && x < 18) || (x <= size as u32 - 15 && x > size as u32 - 19);
            let center_seam = x >= 126 && x <= 129;
            let cross = ly < 3;
            let coarse = (hash_noise((x / 8) as f32, (y / 8) as f32, 43.0) - 0.5) * 10.0;
            let fine = (hash_noise((x / 2) as f32, (y / 2) as f32, 47.0) - 0.5) * 4.0;
            let (mut r, mut g, mut b) = if border {
                (148.0, 108.0, 56.0)
            } else if curb_line {
                (34.0, 38.0, 48.0)
            } else {
                (54.0, 62.0, 78.0)
            };
            if (cross || center_seam) && !border {
                r *= 0.72;
                g *= 0.73;
                b *= 0.76;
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

fn generate_masonry_texture() -> Texture2D {
    let size: u16 = 256;
    let mut img = Image::gen_image_color(size, size, Color::from_rgba(88, 96, 110, 255));
    let bw = 64u32;
    let bh = 32u32;

    for y in 0..size as u32 {
        let row = y / bh;
        let ly = y % bh;
        let offset = if row % 2 == 1 { bw / 2 } else { 0 };
        for x in 0..size as u32 {
            let sx = (x + offset) % size as u32;
            let col = sx / bw;
            let lx = sx % bw;
            let seam = lx <= 1 || ly <= 1;
            let brick_t = hash_noise(col as f32, row as f32, 71.0);
            let coarse = (hash_noise((x / 6) as f32, (y / 6) as f32, 13.0) - 0.5) * 14.0;
            let fine = (hash_noise((x / 2) as f32, (y / 2) as f32, 17.0) - 0.5) * 6.0;

            let mut r = 88.0 + brick_t * 28.0 + coarse + fine;
            let mut g = 94.0 + brick_t * 26.0 + coarse + fine;
            let mut b = 110.0 + brick_t * 26.0 + coarse + fine;

            if seam {
                r *= 0.44;
                g *= 0.46;
                b *= 0.52;
            } else if ly == 2 || lx == 2 {
                r *= 1.12;
                g *= 1.12;
                b *= 1.12;
            } else if ly == bh - 1 || lx == bw - 1 {
                r *= 0.84;
                g *= 0.84;
                b *= 0.86;
            }

            img.set_pixel(x, y, Color::from_rgba(clamp_u8(r), clamp_u8(g), clamp_u8(b), 255));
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
            let sheen = ((fx * 3.14159).sin()) * 8.0;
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
    // Khorne Bloodletter: bold smooth crimson daemonplate with burnished brass trim & ember crest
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
            // Bold Khorne diamond chevron emblem in center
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
    // Nurgle Plaguebearer: clean mottled olive carapace with large shaded chartreuse pustules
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
    // Chaos Juggernaut: split crimson & dark gunmetal ceramite with bold brass trim & hazard stripes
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
    // Daemon Prince: deep obsidian-violet armor with crisp gold/magenta 8-pointed Chaos star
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
            let star_ray = ((ang * 4.0).sin()).abs() < 0.14 && rad > 16.0 && rad < 98.0;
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
            floor: generate_flagstone_texture(),
            lane: generate_lane_texture(),
            masonry: generate_masonry_texture(),
            metal: generate_metal_texture((122.0, 134.0, 152.0), 19.0),
            brass: generate_metal_texture((218.0, 162.0, 56.0), 37.0),
            grip: generate_grip_texture(),
            vortex: generate_vortex_texture(),
            shield: generate_shield_texture(),
            runner: generate_warhammer_runner_texture(),
            spitter: generate_warhammer_spitter_texture(),
            brute: generate_warhammer_brute_texture(),
            overlord: generate_warhammer_overlord_texture(),
        }
    }
}

fn draw_tiled_ground_quad(
    center: Vec3,
    half_w: f32,
    half_d: f32,
    u_repeat: f32,
    v_repeat: f32,
    texture: &Texture2D,
    color: Color,
) {
    let vertices = vec![
        Vertex::new(center.x - half_w, center.y, center.z - half_d, 0.0, 0.0, color),
        Vertex::new(center.x + half_w, center.y, center.z - half_d, u_repeat, 0.0, color),
        Vertex::new(center.x + half_w, center.y, center.z + half_d, u_repeat, v_repeat, color),
        Vertex::new(center.x - half_w, center.y, center.z + half_d, 0.0, v_repeat, color),
    ];
    let indices = vec![0, 1, 2, 0, 2, 3];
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
    let corners = [(-1.0f32, -1.0f32, 0.0, 1.0), (1.0, -1.0, 1.0, 1.0), (1.0, 1.0, 1.0, 0.0), (-1.0, 1.0, 0.0, 0.0)];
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
        center - ex - ey - ez, // 0
        center + ex - ey - ez, // 1
        center + ex + ey - ez, // 2
        center - ex + ey - ez, // 3
        center - ex - ey + ez, // 4
        center + ex - ey + ez, // 5
        center + ex + ey + ez, // 6
        center - ex + ey + ez, // 7
    ];

    let faces: [([usize; 4], f32); 6] = [
        ([0, 1, 2, 3], 0.85), // front (-Z)
        ([5, 4, 7, 6], 0.92), // back (+Z)
        ([4, 0, 3, 7], 0.78), // left (-X)
        ([1, 5, 6, 2], 1.00), // right (+X)
        ([3, 2, 6, 7], 1.05), // top (+Y)
        ([4, 5, 1, 0], 0.65), // bottom (-Y)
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

    let ux = (size.x / tile_size).max(0.5);
    let uy = (size.y / tile_size).max(0.5);
    let uz = (size.z / tile_size).max(0.5);

    let faces: [([usize; 4], f32, f32, f32); 6] = [
        ([0, 1, 2, 3], 0.86, ux, uy), // front (-Z)
        ([5, 4, 7, 6], 0.94, ux, uy), // back (+Z)
        ([4, 0, 3, 7], 0.80, uz, uy), // left (-X)
        ([1, 5, 6, 2], 1.00, uz, uy), // right (+X)
        ([3, 2, 6, 7], 1.06, ux, uz), // top (+Y)
        ([4, 5, 1, 0], 0.65, ux, uz), // bottom (-Y)
    ];

    let mut vertices = Vec::with_capacity(24);
    let mut indices = Vec::with_capacity(36);
    for (face_idx, (idx, shade, u_rep, v_rep)) in faces.iter().enumerate() {
        let fc = Color::new(
            (color.r * shade).min(1.0),
            (color.g * shade).min(1.0),
            (color.b * shade).min(1.0),
            color.a,
        );
        let base = (face_idx * 4) as u16;
        vertices.push(Vertex::new2(corners[idx[0]], vec2(0.0, *v_rep), fc));
        vertices.push(Vertex::new2(corners[idx[1]], vec2(*u_rep, *v_rep), fc));
        vertices.push(Vertex::new2(corners[idx[2]], vec2(*u_rep, 0.0), fc));
        vertices.push(Vertex::new2(corners[idx[3]], vec2(0.0, 0.0), fc));
        indices.extend_from_slice(&[base, base + 1, base + 2, base, base + 2, base + 3]);
    }

    draw_mesh(&Mesh {
        vertices,
        indices,
        texture: Some(texture.clone()),
    });
}

fn title_btn_rects(sw: f32, sh: f32) -> [Rect; 3] {
    let bw = 340.0_f32.min(sw - 48.0);
    let bh = 54.0;
    let bx = (sw - bw) * 0.5;
    let start_y = sh * 0.45;
    [
        Rect::new(bx, start_y, bw, bh),
        Rect::new(bx, start_y + 68.0, bw, bh),
        Rect::new(bx, start_y + 136.0, bw, bh),
    ]
}

fn settings_btn_rects(sw: f32, sh: f32) -> [Rect; 3] {
    let cx = sw * 0.5;
    let row_y = sh * 0.47;
    let back_w = 240.0_f32.min(sw - 48.0);
    [
        Rect::new(cx - 140.0, row_y, 58.0, 48.0),
        Rect::new(cx + 82.0, row_y, 58.0, 48.0),
        Rect::new(cx - back_w * 0.5, sh * 0.62, back_w, 50.0),
    ]
}

fn shop_btn_rects(sw: f32, sh: f32, in_prep: bool) -> (Rect, [Rect; 7], Rect, Rect) {
    let pw = 700.0_f32.min(sw - 36.0);
    let ph = 526.0_f32.min(sh - 32.0);
    let px = (sw - pw) * 0.5;
    let py = (sh - ph) * 0.5;
    let panel = Rect::new(px, py, pw, ph);

    let avail_h = (ph - 160.0).max(260.0);
    let gap = 7.0;
    let row_h = ((avail_h - gap * 6.0) / 7.0).clamp(32.0, 46.0);
    let rx = px + 24.0;
    let rw = pw - 48.0;
    let start_y = py + 82.0;

    let items = [
        Rect::new(rx, start_y + 0.0 * (row_h + gap), rw, row_h),
        Rect::new(rx, start_y + 1.0 * (row_h + gap), rw, row_h),
        Rect::new(rx, start_y + 2.0 * (row_h + gap), rw, row_h),
        Rect::new(rx, start_y + 3.0 * (row_h + gap), rw, row_h),
        Rect::new(rx, start_y + 4.0 * (row_h + gap), rw, row_h),
        Rect::new(rx, start_y + 5.0 * (row_h + gap), rw, row_h),
        Rect::new(rx, start_y + 6.0 * (row_h + gap), rw, row_h),
    ];

    let btn_y = py + ph - 62.0;
    let btn_h = 44.0;
    let (early_rect, back_rect) = if in_prep {
        let half = (rw - 14.0) * 0.5;
        (
            Rect::new(rx, btn_y, half, btn_h),
            Rect::new(rx + half + 14.0, btn_y, half, btn_h),
        )
    } else {
        let bw = 290.0_f32.min(rw);
        (
            Rect::new(0.0, 0.0, 0.0, 0.0),
            Rect::new((sw - bw) * 0.5, btn_y, bw, btn_h),
        )
    };
    (panel, items, early_rect, back_rect)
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
    pub mouse_sens: f32,
    pub kills: u32,
    pub victory: bool,
    pub time_elapsed: f32,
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
            mouse_sens: 1.0,
            kills: 0,
            victory: false,
            time_elapsed: 0.0,
            hit_marker_timer: 0.0,
            muzzle_flash_timer: 0.0,
            cursor_locked: false,
            last_mouse: Vec2::ZERO,
            has_mouse: false,
        };
        world.sync_cursor_mode();
        world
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

    pub fn reset_run(&mut self) {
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
        self.hit_marker_timer = 0.0;
        self.muzzle_flash_timer = 0.0;
        self.begin_wave(1);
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

    fn buy_shop_slot(&mut self, slot: usize) {
        match slot {
            0 => {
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
            1 => {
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
            2 => {
                if self.player.knife_lv < 4 {
                    let cost = 75 + (self.player.knife_lv - 1) * 55;
                    if self.player.gold >= cost {
                        self.player.gold -= cost;
                        self.player.knife_lv += 1;
                    }
                }
            }
            3 => {
                if self.player.has_pistol && self.player.gold >= 35 {
                    self.player.gold -= 35;
                    self.player.reserve_pistol += 24;
                }
            }
            4 => {
                if self.player.has_rifle && self.player.gold >= 60 {
                    self.player.gold -= 60;
                    self.player.reserve_rifle += 60;
                }
            }
            5 => {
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
            6 => {
                if self.tower.hp < self.tower.max_hp && self.player.gold >= 60 {
                    self.player.gold -= 60;
                    self.tower.hp = (self.tower.hp + 40).min(self.tower.max_hp);
                }
            }
            _ => {}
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
                        self.reset_run();
                    } else if (is_key_pressed(KeyCode::C) || (clicked && cont_r.contains(mouse_pt)))
                        && self.has_save
                    {
                        self.set_state(GameState::Playing);
                    } else if is_key_pressed(KeyCode::O) || (clicked && set_r.contains(mouse_pt)) {
                        self.in_settings = true;
                    }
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
                let (_, item_rects, early_rect, back_rect) = shop_btn_rects(sw, sh, self.in_prep);
                if is_key_pressed(KeyCode::B)
                    || is_key_pressed(KeyCode::Escape)
                    || (clicked && back_rect.contains(mouse_pt))
                {
                    self.set_state(GameState::Playing);
                    return;
                }
                if self.in_prep
                    && (is_key_pressed(KeyCode::G) || (clicked && early_rect.contains(mouse_pt)))
                {
                    self.start_next_wave_early();
                    self.set_state(GameState::Playing);
                    return;
                }
                let keys = [
                    KeyCode::Key1,
                    KeyCode::Key2,
                    KeyCode::Key3,
                    KeyCode::Key4,
                    KeyCode::Key5,
                    KeyCode::Key6,
                    KeyCode::Key7,
                ];
                for i in 0..7 {
                    if is_key_pressed(keys[i]) || (clicked && item_rects[i].contains(mouse_pt)) {
                        self.buy_shop_slot(i);
                    }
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
                    self.reset_run();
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
                    self.reset_run();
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

        // Grabbed relative mouse look (locked to screen center crosshair)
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

        // Keep player outside tower footprint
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

        // Firearm ammo consumption + forward ray hit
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
        let origin = self.player.pos + vec3(0.0, 1.75, 0.0);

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

        // Tracer bolt visual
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

    pub fn draw_3d(&self) {
        clear_background(Color::from_rgba(18, 24, 38, 255));

        let (cam_pos, cam_target, cam_fwd, cam_right, cam_up) = if self.state == GameState::Title {
            let sway = (self.time_elapsed * 0.32).sin() * 4.5;
            let pos = vec3(8.5 + sway, 6.2, 16.0);
            let target = vec3(0.0, 2.8, -8.0);
            let fwd = (target - pos).normalize();
            let right = fwd.cross(Vec3::Y).normalize();
            let up = right.cross(fwd).normalize();
            (pos, target, fwd, right, up)
        } else {
            let bob_y = if self.player.on_ground {
                (self.player.walk_phase * 2.2).sin() * 0.04
            } else {
                0.0
            };
            let eye = self.player.pos + vec3(0.0, 1.75 + bob_y, 0.0);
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
        };

        set_camera(&Camera3D {
            position: cam_pos,
            target: cam_target,
            up: Vec3::Y,
            fovy: 68.0_f32.to_radians(),
            ..Default::default()
        });

        let center_z = (self.min_z + self.max_z) * 0.5;
        let half_d = (self.max_z - self.min_z) * 0.5;

        // 1. Tiled Flagstone Courtyard Deck + Center Runner Lane
        draw_tiled_ground_quad(
            vec3(0.0, 0.0, center_z),
            self.half_w,
            half_d,
            9.0,
            10.5,
            &self.textures.floor,
            Color::from_rgba(225, 232, 244, 255),
        );
        draw_tiled_ground_quad(
            vec3(0.0, 0.02, center_z),
            2.9,
            half_d - 3.0,
            1.0,
            9.0,
            &self.textures.lane,
            Color::from_rgba(210, 218, 232, 255),
        );

        // 2. Fortress Stone Parapet Walls + Merlons (aspect-correct tiled masonry)
        let wall_h = 1.4;
        for sx in [-1.0f32, 1.0f32] {
            let wx = sx * (self.half_w + 0.45);
            draw_tiled_box(
                vec3(wx, wall_h * 0.5, center_z),
                vec3(0.9, wall_h, half_d * 2.0),
                2.2,
                &self.textures.masonry,
                Color::from_rgba(202, 210, 226, 255),
            );
            let mut mz = self.min_z + 3.0;
            while mz <= self.max_z - 3.0 {
                draw_tiled_box(
                    vec3(wx, wall_h + 0.36, mz),
                    vec3(1.05, 0.72, 1.6),
                    2.2,
                    &self.textures.masonry,
                    Color::from_rgba(218, 226, 238, 255),
                );
                mz += 5.5;
            }
        }
        draw_tiled_box(
            vec3(0.0, wall_h * 0.5, self.min_z - 0.45),
            vec3(self.half_w * 2.0 + 1.8, wall_h, 0.9),
            2.2,
            &self.textures.masonry,
            Color::from_rgba(196, 204, 220, 255),
        );
        draw_tiled_box(
            vec3(0.0, wall_h * 0.5, self.max_z + 0.45),
            vec3(self.half_w * 2.0 + 1.8, wall_h, 0.9),
            2.2,
            &self.textures.masonry,
            Color::from_rgba(196, 204, 220, 255),
        );

        // 3. Courtyard Iron Braziers + Flickering Flames
        let flame_flicker = (self.time_elapsed * 9.0).sin() * 0.08;
        for bx in [-11.5f32, 11.5f32] {
            for bz in [-13.5f32, -1.5f32, 10.0f32] {
                draw_cylinder(
                    vec3(bx, 0.58, bz),
                    0.42,
                    0.58,
                    1.15,
                    Some(&self.textures.masonry),
                    WHITE,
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
                    0.36 + flame_flicker * 0.15,
                    0.9 + flame_flicker,
                    None,
                    Color::from_rgba(255, 168, 52, 255),
                );
                draw_sphere(
                    vec3(bx, 1.62, bz),
                    0.22,
                    None,
                    Color::from_rgba(255, 232, 140, 255),
                );
            }
        }

        // 4. Distant Rocky Horizon Peaks (clean atmospheric silhouette, no brick stretching)
        let peaks = [
            (-26.0f32, -46.0f32, 14.0f32, 9.0f32),
            (26.0, -46.0, 16.0, 10.0),
            (-38.0, -14.0, 13.0, 8.5),
            (38.0, -14.0, 15.0, 9.5),
        ];
        for (px, pz, ph, pr) in peaks {
            draw_cylinder(
                vec3(px, ph * 0.42 - 3.0, pz),
                0.25,
                pr,
                ph,
                None,
                Color::from_rgba(36, 44, 62, 255),
            );
        }

        // 5. Central Defense Tower
        let t_tint = if self.tower.flash_timer > 0.0 {
            Color::from_rgba(255, 255, 255, 255)
        } else {
            Color::from_rgba(215, 224, 238, 255)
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
            None,
            Color::from_rgba(52, 62, 82, 255),
        );
        // Upgraded Defense Guard Shield Ring
        if self.tower.defense_lv >= 2 {
            let ring_y = 3.6 + (self.time_elapsed * 2.2).sin() * 0.3;
            let segs = 20;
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
        // Tower Turret Energy Beam
        if self.tower.turret_beam_timer > 0.0 {
            let origin = tpos + vec3(0.0, core_y, 0.0);
            draw_line_3d(origin, self.tower.turret_beam_target, Color::from_rgba(125, 211, 252, 255));
            draw_sphere(self.tower.turret_beam_target, 0.34, Some(&self.textures.shield), WHITE);
        }

        // 6. Monumental Monster Portal with Aspect-Correct Tiled Masonry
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

        // 7. Multi-Part Armored Warhammer Monsters (clean box/oriented UVs, no cylinder stretching)
        for m in &self.monsters {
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

            // Armored legs & greaves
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
                // Faction knee/shin armor plate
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

            // Waist belt & sculpted chest cuirass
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

            // Iconic oversized Warhammer shoulder pauldrons + arms
            for s in [-1.0f32, 1.0f32] {
                let p_center = m.pos
                    + side * (s * torso_w * 0.64)
                    + up * (torso_y + body_h * 0.28);
                draw_oriented_box(
                    p_center,
                    side,
                    up,
                    fwd,
                    vec3(torso_w * 0.24, body_h * 0.26, torso_d * 0.44),
                    tex,
                    tint,
                );
                // Brass trim rim over pauldron
                draw_oriented_box(
                    p_center + up * (body_h * 0.22),
                    side,
                    up,
                    fwd,
                    vec3(torso_w * 0.25, 0.05, torso_d * 0.45),
                    &self.textures.brass,
                    tint,
                );
                // Armored forearm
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

            // Right-hand signature weapon / daemon blade
            let wep_pos = m.pos
                + side * (torso_w * 0.72)
                + fwd * (torso_d * 0.55)
                + up * (torso_y + 0.05);
            match m.kind {
                MonsterKind::Runner => {
                    draw_oriented_box(
                        wep_pos,
                        side,
                        up,
                        fwd,
                        vec3(0.06, 0.10, 0.55),
                        &self.textures.brass,
                        accent,
                    );
                }
                MonsterKind::Spitter => {
                    draw_oriented_box(
                        wep_pos,
                        side,
                        up,
                        fwd,
                        vec3(0.14, 0.14, 0.48),
                        &self.textures.spitter,
                        accent,
                    );
                }
                MonsterKind::Brute | MonsterKind::Overlord => {
                    draw_oriented_box(
                        wep_pos + up * 0.28,
                        side,
                        up,
                        fwd,
                        vec3(0.12, 0.72, 0.20),
                        &self.textures.brass,
                        tint,
                    );
                }
            }

            // Faceted armored head / helm + glowing eyes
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

            // Horns / Chaos crown for Brute & Overlord
            if m.kind == MonsterKind::Brute || m.kind == MonsterKind::Overlord {
                let horn_h = if m.kind == MonsterKind::Overlord { 0.85 } else { 0.52 };
                for hs in [-1.0f32, 1.0f32] {
                    let hpos = m.pos
                        + up * (head_y + head_s * 0.46 + horn_h * 0.45)
                        + side * (hs * head_s * 0.44);
                    draw_cylinder(hpos, 0.03, 0.12, horn_h, None, Color::from_rgba(220, 174, 78, 255));
                }
            }
            // Daemon Prince wings
            if m.kind == MonsterKind::Overlord {
                for ws in [-1.0f32, 1.0f32] {
                    let wpos = m.pos
                        + side * (ws * (torso_w * 0.98))
                        + fwd * (-torso_d * 0.55)
                        + up * (torso_y + body_h * 0.42);
                    draw_oriented_box(
                        wpos,
                        side,
                        up,
                        fwd,
                        vec3(0.95, 0.72, 0.08),
                        &self.textures.overlord,
                        tint,
                    );
                }
            }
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

        // 10. First-Person 3D Weapon Viewmodel (in Playing state)
        if self.state == GameState::Playing {
            self.draw_weapon_viewmodel(cam_pos, cam_fwd, cam_right, cam_up);
        }

        set_default_camera();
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

                // Grip
                draw_oriented_box(
                    kbase - kup * 0.07,
                    kright,
                    kup,
                    kfwd,
                    vec3(0.019, 0.072, 0.022),
                    &self.textures.grip,
                    WHITE,
                );
                // Brass guard
                draw_oriented_box(
                    kbase + kup * 0.006,
                    kright,
                    kup,
                    kfwd,
                    vec3(0.018, 0.011, 0.044),
                    &self.textures.brass,
                    WHITE,
                );
                // Brushed steel blade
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
                // Grip
                draw_oriented_box(
                    base - up * 0.055 - fwd * 0.03,
                    right,
                    (up - fwd * 0.25).normalize(),
                    (fwd + up * 0.25).normalize(),
                    vec3(0.02, 0.068, 0.026),
                    &self.textures.grip,
                    WHITE,
                );
                // Slide / barrel
                draw_oriented_box(
                    base + up * 0.022 + fwd * 0.055,
                    right,
                    up,
                    fwd,
                    vec3(0.022, 0.024, 0.115),
                    &self.textures.metal,
                    WHITE,
                );
                // Front sight glow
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
                    draw_sphere(
                        base + up * 0.022 + fwd * 0.22,
                        0.065,
                        None,
                        Color::from_rgba(254, 240, 138, 255),
                    );
                }
            }
            WeaponId::Rifle => {
                // Receiver
                draw_oriented_box(
                    base + up * 0.01 + fwd * 0.08,
                    right,
                    up,
                    fwd,
                    vec3(0.028, 0.034, 0.19),
                    &self.textures.metal,
                    Color::from_rgba(180, 188, 204, 255),
                );
                // Handguard & brass rail
                draw_oriented_box(
                    base + up * 0.012 + fwd * 0.26,
                    right,
                    up,
                    fwd,
                    vec3(0.022, 0.024, 0.11),
                    &self.textures.grip,
                    WHITE,
                );
                draw_oriented_box(
                    base + up * 0.048 + fwd * 0.11,
                    right,
                    up,
                    fwd,
                    vec3(0.016, 0.008, 0.14),
                    &self.textures.brass,
                    WHITE,
                );
                // Barrel
                draw_oriented_box(
                    base + up * 0.015 + fwd * 0.39,
                    right,
                    up,
                    fwd,
                    vec3(0.01, 0.01, 0.12),
                    &self.textures.metal,
                    Color::from_rgba(120, 128, 145, 255),
                );
                // Magazine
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
                    draw_sphere(
                        base + up * 0.015 + fwd * 0.54,
                        0.085,
                        None,
                        Color::from_rgba(254, 240, 138, 255),
                    );
                }
            }
        }
    }

    fn draw_ui_text(&self, text: &str, x: f32, y: f32, size: f32, color: Color) {
        let font_size = size.round().max(10.0) as u16;
        // Subtle drop shadow for crisp contrast against 3D scene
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
            Color::from_rgba(24, 28, 38, 200)
        } else if hovered {
            hover_bg
        } else {
            bg
        };
        let bcol = if !enabled {
            Color::from_rgba(52, 60, 76, 255)
        } else if hovered {
            WHITE
        } else {
            border
        };
        let tcol = if !enabled {
            Color::from_rgba(120, 130, 148, 255)
        } else {
            text_col
        };

        draw_rectangle(rect.x, rect.y, rect.w, rect.h, fill);
        draw_rectangle_lines(
            rect.x,
            rect.y,
            rect.w,
            rect.h,
            if hovered { 2.5 } else { 1.5 },
            bcol,
        );
        let font_size = font_size_f.round().max(12.0) as u16;
        let dim = measure_text(label, self.font.as_ref(), font_size, 1.0);
        let tx = rect.x + (rect.w - dim.width) * 0.5;
        let ty = rect.y + rect.h * 0.5 + font_size_f * 0.32;
        self.draw_ui_text(label, tx, ty, font_size_f, tcol);
    }

    fn draw_shop_row(
        &self,
        rect: Rect,
        key_hint: &str,
        title: &str,
        price_label: &str,
        accent: Color,
        can_buy: bool,
    ) {
        let (mx, my) = mouse_position();
        let hovered = can_buy && rect.contains(vec2(mx, my));
        let bg = if hovered {
            Color::from_rgba(40, 50, 68, 250)
        } else if can_buy {
            Color::from_rgba(28, 35, 48, 240)
        } else {
            Color::from_rgba(22, 26, 36, 210)
        };
        let border = if hovered {
            accent
        } else if can_buy {
            Color::from_rgba(74, 88, 112, 255)
        } else {
            Color::from_rgba(48, 56, 70, 255)
        };

        draw_rectangle(rect.x, rect.y, rect.w, rect.h, bg);
        draw_rectangle(rect.x, rect.y, 4.0, rect.h, if can_buy { accent } else { Color::from_rgba(68, 76, 92, 255) });
        draw_rectangle_lines(rect.x, rect.y, rect.w, rect.h, if hovered { 2.0 } else { 1.0 }, border);

        let text_y = rect.y + rect.h * 0.5 + 6.5;
        self.draw_ui_text(
            key_hint,
            rect.x + 14.0,
            text_y,
            18.0,
            if can_buy { accent } else { Color::from_rgba(110, 120, 138, 255) },
        );
        self.draw_ui_text(
            title,
            rect.x + 54.0,
            text_y,
            19.0,
            if can_buy { WHITE } else { Color::from_rgba(148, 158, 176, 255) },
        );

        let psize = 18.0;
        let pw = measure_text(price_label, self.font.as_ref(), psize as u16, 1.0).width;
        let pcol = if can_buy {
            GOLD
        } else {
            Color::from_rgba(130, 140, 158, 255)
        };
        self.draw_ui_text(price_label, rect.x + rect.w - pw - 16.0, text_y, psize, pcol);
    }

    pub fn draw_hud_2d(&self) {
        let sw = screen_width();
        let sh = screen_height();

        match self.state {
            GameState::Title => {
                draw_rectangle(0.0, 0.0, sw, sh, Color::from_rgba(10, 14, 22, 185));
                if self.in_settings {
                    self.draw_ui_text_centered("НАСТРОЙКИ", sh * 0.30, 42.0, WHITE);
                    self.draw_ui_text_centered(
                        "Чувствительность мыши",
                        sh * 0.42,
                        22.0,
                        Color::from_rgba(186, 198, 218, 255),
                    );
                    let [minus_r, plus_r, back_r] = settings_btn_rects(sw, sh);
                    self.draw_ui_button(
                        minus_r,
                        "-",
                        28.0,
                        Color::from_rgba(32, 42, 58, 240),
                        Color::from_rgba(52, 68, 92, 250),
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
                        Color::from_rgba(32, 42, 58, 240),
                        Color::from_rgba(52, 68, 92, 250),
                        SKYBLUE,
                        WHITE,
                        self.mouse_sens < 2.19,
                    );
                    self.draw_ui_button(
                        back_r,
                        "Назад  [ESC]",
                        22.0,
                        Color::from_rgba(36, 44, 60, 245),
                        Color::from_rgba(62, 74, 98, 255),
                        ORANGE,
                        WHITE,
                        true,
                    );
                } else {
                    self.draw_ui_text_centered("СТРАЖ БАШНИ 3D", sh * 0.27, 48.0, WHITE);
                    if self.best_score > 0 {
                        self.draw_ui_text_centered(
                            &format!("Лучший счёт: {}", self.best_score),
                            sh * 0.35,
                            20.0,
                            GOLD,
                        );
                    }
                    let [new_r, cont_r, set_r] = title_btn_rects(sw, sh);
                    self.draw_ui_button(
                        new_r,
                        "Создать новую игру",
                        23.0,
                        Color::from_rgba(180, 72, 28, 240),
                        Color::from_rgba(220, 96, 38, 255),
                        Color::from_rgba(251, 146, 60, 255),
                        WHITE,
                        true,
                    );
                    self.draw_ui_button(
                        cont_r,
                        if self.has_save {
                            "Продолжить"
                        } else {
                            "Продолжить (нет сохранения)"
                        },
                        21.0,
                        Color::from_rgba(38, 48, 66, 240),
                        Color::from_rgba(58, 72, 98, 255),
                        GOLD,
                        GOLD,
                        self.has_save,
                    );
                    self.draw_ui_button(
                        set_r,
                        "Настройки",
                        21.0,
                        Color::from_rgba(32, 42, 58, 240),
                        Color::from_rgba(50, 66, 92, 255),
                        SKYBLUE,
                        SKYBLUE,
                        true,
                    );
                    self.draw_ui_text_centered(
                        "WASD Движение · Мышь Обзор · B Магазин · G Старт волны · R Перезарядка",
                        sh * 0.89,
                        17.0,
                        Color::from_rgba(170, 182, 200, 255),
                    );
                }
            }
            GameState::Playing => {
                let cx = sw * 0.5;
                let cy = sh * 0.5;
                // Crisp FPS Crosshair locked at screen center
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

                // Top-left: Tower HP bar + Player HP bar + Gold
                let tower_pct = (self.tower.hp as f32 / self.tower.max_hp as f32).clamp(0.0, 1.0);
                self.draw_ui_text(
                    &format!(
                        "БАШНЯ Ур.{}  {}/{}",
                        self.tower.defense_lv, self.tower.hp, self.tower.max_hp
                    ),
                    24.0,
                    30.0,
                    18.0,
                    SKYBLUE,
                );
                draw_rectangle(24.0, 36.0, 190.0, 9.0, Color::from_rgba(22, 27, 36, 230));
                draw_rectangle(
                    24.0,
                    36.0,
                    190.0 * tower_pct,
                    9.0,
                    if tower_pct > 0.35 { SKYBLUE } else { RED },
                );

                let player_pct =
                    (self.player.hp as f32 / self.player.max_hp as f32).clamp(0.0, 1.0);
                self.draw_ui_text(
                    &format!("СТРАЖ  {}/{}", self.player.hp, self.player.max_hp),
                    24.0,
                    66.0,
                    18.0,
                    Color::from_rgba(253, 186, 116, 255),
                );
                draw_rectangle(24.0, 72.0, 190.0, 8.0, Color::from_rgba(22, 27, 36, 230));
                draw_rectangle(
                    24.0,
                    72.0,
                    190.0 * player_pct,
                    8.0,
                    if player_pct > 0.35 { ORANGE } else { RED },
                );

                self.draw_ui_text(
                    &format!("ЗОЛОТО: {}", self.player.gold),
                    24.0,
                    102.0,
                    20.0,
                    GOLD,
                );

                // Top-right: Wave / Enemies / Score / Shop hint
                let enemies_left = self.monsters.len() + self.spawn_queue.len();
                let right = format!(
                    "ВОЛНА {}/5   ВРАГИ {}   СЧЁТ {}   [B] Магазин",
                    self.wave, enemies_left, self.score
                );
                let rw = measure_text(&right, self.font.as_ref(), 20, 1.0).width;
                self.draw_ui_text(&right, sw - rw - 24.0, 32.0, 20.0, WHITE);

                if self.in_prep {
                    let secs = self.prep_timer.ceil().max(0.0) as u32;
                    let mm = secs / 60;
                    let ss = secs % 60;
                    let bonus = (secs / 3).min(60);
                    self.draw_ui_text_centered(
                        &format!(
                            "ВОЛНА {} ЧЕРЕЗ {:02}:{:02}  ·  [G] Начать заранее (+{} зол.)",
                            self.wave + 1,
                            mm,
                            ss,
                            bonus
                        ),
                        40.0,
                        22.0,
                        SKYBLUE,
                    );
                }

                // Reload progress bar
                if self.player.reload_timer > 0.0 && self.player.reload_duration > 0.0 {
                    let prog = 1.0 - (self.player.reload_timer / self.player.reload_duration);
                    self.draw_ui_text_centered("ПЕРЕЗАРЯДКА...", sh - 102.0, 18.0, GOLD);
                    draw_rectangle(cx - 80.0, sh - 92.0, 160.0, 6.0, Color::from_rgba(22, 27, 36, 230));
                    draw_rectangle(cx - 80.0, sh - 92.0, 160.0 * prog.clamp(0.0, 1.0), 6.0, GOLD);
                }

                // Bottom Weapon Dock
                let ammo_str = match self.player.active_weapon {
                    WeaponId::Knife => format!("[1] Нож Ур.{}  (∞)", self.player.knife_lv),
                    WeaponId::Pistol => format!(
                        "[2] Пистолет Ур.{}  ({}/{})",
                        self.player.pistol_lv, self.player.ammo_pistol, self.player.reserve_pistol
                    ),
                    WeaponId::Rifle => format!(
                        "[3] Автомат Ур.{}  ({}/{})",
                        self.player.rifle_lv, self.player.ammo_rifle, self.player.reserve_rifle
                    ),
                };
                let dock_w = 340.0;
                draw_rectangle(
                    cx - dock_w * 0.5,
                    sh - 68.0,
                    dock_w,
                    42.0,
                    Color::from_rgba(22, 26, 36, 220),
                );
                draw_rectangle_lines(
                    cx - dock_w * 0.5,
                    sh - 68.0,
                    dock_w,
                    42.0,
                    2.0,
                    Color::from_rgba(224, 90, 43, 255),
                );
                self.draw_ui_text_centered(&ammo_str, sh - 41.0, 22.0, GOLD);
            }
            GameState::Shop => {
                draw_rectangle(0.0, 0.0, sw, sh, Color::from_rgba(8, 12, 20, 215));
                let (panel, item_rects, early_rect, back_rect) =
                    shop_btn_rects(sw, sh, self.in_prep);
                draw_rectangle(panel.x, panel.y, panel.w, panel.h, Color::from_rgba(18, 22, 32, 252));
                draw_rectangle_lines(
                    panel.x,
                    panel.y,
                    panel.w,
                    panel.h,
                    2.0,
                    Color::from_rgba(74, 86, 110, 255),
                );

                self.draw_ui_text(
                    "ОРУЖЕЙНЫЙ МАГАЗИН",
                    panel.x + 26.0,
                    panel.y + 42.0,
                    26.0,
                    WHITE,
                );
                let gold_txt = format!("ЗОЛОТО: {}", self.player.gold);
                let gw = measure_text(&gold_txt, self.font.as_ref(), 24, 1.0).width;
                self.draw_ui_text(&gold_txt, panel.x + panel.w - gw - 26.0, panel.y + 42.0, 24.0, GOLD);

                if self.in_prep {
                    let secs = self.prep_timer.ceil().max(0.0) as u32;
                    let mm = secs / 60;
                    let ss = secs % 60;
                    self.draw_ui_text(
                        &format!("Перерыв до волны {}: {:02}:{:02}", self.wave + 1, mm, ss),
                        panel.x + 26.0,
                        panel.y + 68.0,
                        16.0,
                        SKYBLUE,
                    );
                } else {
                    self.draw_ui_text(
                        "Нажмите на товар мышкой или клавишами 1–7",
                        panel.x + 26.0,
                        panel.y + 68.0,
                        16.0,
                        Color::from_rgba(150, 162, 182, 255),
                    );
                }

                // 0: Pistol
                let (p_title, p_price, p_can) = if !self.player.has_pistol {
                    ("Купить Пистолет".to_owned(), "140 зол.".to_owned(), self.player.gold >= 140)
                } else if self.player.pistol_lv >= 4 {
                    ("Пистолет (Ур. 4/4)".to_owned(), "МАКС.".to_owned(), false)
                } else {
                    let c = 100 + (self.player.pistol_lv - 1) * 70;
                    (
                        format!("Улучшить Пистолет  Ур.{}/4", self.player.pistol_lv),
                        format!("{} зол.", c),
                        self.player.gold >= c,
                    )
                };
                // 1: Rifle
                let (r_title, r_price, r_can) = if !self.player.has_rifle {
                    ("Купить Автомат".to_owned(), "280 зол.".to_owned(), self.player.gold >= 280)
                } else if self.player.rifle_lv >= 4 {
                    ("Автомат (Ур. 4/4)".to_owned(), "МАКС.".to_owned(), false)
                } else {
                    let c = 140 + (self.player.rifle_lv - 1) * 90;
                    (
                        format!("Улучшить Автомат  Ур.{}/4", self.player.rifle_lv),
                        format!("{} зол.", c),
                        self.player.gold >= c,
                    )
                };
                // 2: Knife
                let (k_title, k_price, k_can) = if self.player.knife_lv >= 4 {
                    ("Нож (Ур. 4/4)".to_owned(), "МАКС.".to_owned(), false)
                } else {
                    let c = 75 + (self.player.knife_lv - 1) * 55;
                    (
                        format!("Улучшить Нож  Ур.{}/4", self.player.knife_lv),
                        format!("{} зол.", c),
                        self.player.gold >= c,
                    )
                };
                // 5: Tower Defense
                let (t_title, t_price, t_can) = if self.tower.defense_lv >= 4 {
                    ("Защита и турель Башни (Ур. 4/4)".to_owned(), "МАКС.".to_owned(), false)
                } else {
                    let c = 130 + (self.tower.defense_lv - 1) * 80;
                    (
                        format!("Защита и турель Башни  Ур.{}/4", self.tower.defense_lv),
                        format!("{} зол.", c),
                        self.player.gold >= c,
                    )
                };

                let ammo_col = Color::from_rgba(250, 204, 21, 255);
                self.draw_shop_row(item_rects[0], "[1]", &p_title, &p_price, ORANGE, p_can);
                self.draw_shop_row(item_rects[1], "[2]", &r_title, &r_price, ORANGE, r_can);
                self.draw_shop_row(item_rects[2], "[3]", &k_title, &k_price, ORANGE, k_can);
                self.draw_shop_row(
                    item_rects[3],
                    "[4]",
                    "Патроны · Пистолет (+24)",
                    "35 зол.",
                    ammo_col,
                    self.player.has_pistol && self.player.gold >= 35,
                );
                self.draw_shop_row(
                    item_rects[4],
                    "[5]",
                    "Патроны · Автомат (+60)",
                    "60 зол.",
                    ammo_col,
                    self.player.has_rifle && self.player.gold >= 60,
                );
                self.draw_shop_row(item_rects[5], "[6]", &t_title, &t_price, SKYBLUE, t_can);
                self.draw_shop_row(
                    item_rects[6],
                    "[7]",
                    &format!("Ремонт Башни (+40 HP)  {}/{}", self.tower.hp, self.tower.max_hp),
                    if self.tower.hp >= self.tower.max_hp {
                        "ПОЛНАЯ"
                    } else {
                        "60 зол."
                    },
                    SKYBLUE,
                    self.tower.hp < self.tower.max_hp && self.player.gold >= 60,
                );

                if self.in_prep {
                    let bonus = ((self.prep_timer.max(0.0) as u32) / 3).min(60);
                    self.draw_ui_button(
                        early_rect,
                        &format!("Начать волну заранее (+{} зол.)", bonus),
                        18.0,
                        Color::from_rgba(14, 116, 144, 240),
                        Color::from_rgba(22, 146, 180, 255),
                        SKYBLUE,
                        WHITE,
                        true,
                    );
                }
                self.draw_ui_button(
                    back_rect,
                    "Вернуться в бой  [B]",
                    19.0,
                    Color::from_rgba(180, 72, 28, 240),
                    Color::from_rgba(218, 94, 38, 255),
                    Color::from_rgba(251, 146, 60, 255),
                    WHITE,
                    true,
                );
            }
            GameState::Paused => {
                draw_rectangle(0.0, 0.0, sw, sh, Color::from_rgba(10, 14, 22, 190));
                self.draw_ui_text_centered("ПАУЗА", sh * 0.34, 46.0, WHITE);
                let [resume_r, restart_r, menu_r] = paused_btn_rects(sw, sh);
                self.draw_ui_button(
                    resume_r,
                    "Продолжить  [ESC]",
                    22.0,
                    Color::from_rgba(180, 72, 28, 240),
                    Color::from_rgba(218, 94, 38, 255),
                    Color::from_rgba(251, 146, 60, 255),
                    WHITE,
                    true,
                );
                self.draw_ui_button(
                    restart_r,
                    "Начать заново  [R]",
                    21.0,
                    Color::from_rgba(36, 46, 64, 245),
                    Color::from_rgba(58, 72, 98, 255),
                    GOLD,
                    WHITE,
                    true,
                );
                self.draw_ui_button(
                    menu_r,
                    "В главное меню",
                    21.0,
                    Color::from_rgba(30, 38, 54, 245),
                    Color::from_rgba(48, 60, 84, 255),
                    SKYBLUE,
                    SKYBLUE,
                    true,
                );
            }
            GameState::GameOver => {
                draw_rectangle(0.0, 0.0, sw, sh, Color::from_rgba(10, 14, 22, 205));
                let title = if self.victory { "ПОБЕДА!" } else { "БАШНЯ ПАЛА" };
                self.draw_ui_text_centered(title, sh * 0.36, 50.0, ORANGE);
                self.draw_ui_text_centered(
                    &format!(
                        "СЧЁТ: {}   ·   ЛУЧШИЙ: {}   ·   ВОЛНА: {}/5   ·   УБИТО: {}",
                        self.score, self.best_score, self.wave, self.kills
                    ),
                    sh * 0.48,
                    22.0,
                    WHITE,
                );
                let [retry_r, menu_r] = gameover_btn_rects(sw, sh);
                self.draw_ui_button(
                    retry_r,
                    "Играть снова",
                    22.0,
                    Color::from_rgba(180, 72, 28, 240),
                    Color::from_rgba(218, 94, 38, 255),
                    Color::from_rgba(251, 146, 60, 255),
                    WHITE,
                    true,
                );
                self.draw_ui_button(
                    menu_r,
                    "В главное меню",
                    22.0,
                    Color::from_rgba(32, 42, 58, 245),
                    Color::from_rgba(52, 66, 92, 255),
                    SKYBLUE,
                    SKYBLUE,
                    true,
                );
            }
        }
    }
}
