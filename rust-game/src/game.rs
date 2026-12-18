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
    let mut img = Image::gen_image_color(size, size, Color::from_rgba(62, 68, 82, 255));
    let tile_w = 64u32;
    let tile_h = 32u32;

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
            let grain = (hash_noise(x as f32 * 0.65, y as f32 * 0.65, 29.0) - 0.5) * 18.0;
            let coarse = (hash_noise((x / 4) as f32, (y / 4) as f32, 5.0) - 0.5) * 14.0;

            let mut r = 74.0 + stone_var * 24.0 + grain + coarse;
            let mut g = 80.0 + stone_var * 24.0 + grain + coarse;
            let mut b = 96.0 + stone_var * 28.0 + grain + coarse;

            if edge_dist <= 1 {
                // Deep dark mortar seam
                r *= 0.36;
                g *= 0.38;
                b *= 0.44;
            } else if edge_dist <= 3 {
                // Beveled rim shading
                let rim = if lx <= 3 || ly <= 3 { 1.14 } else { 0.84 };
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
    let size: u16 = 128;
    let mut img = Image::gen_image_color(size, size, Color::from_rgba(52, 58, 72, 255));
    for y in 0..size as u32 {
        for x in 0..size as u32 {
            let border = x < 8 || x > (size as u32 - 9);
            let cross = (y % 32) < 2;
            let n = (hash_noise(x as f32 * 0.7, y as f32 * 0.7, 43.0) - 0.5) * 16.0;
            let (mut r, mut g, mut b) = if border {
                (128.0, 96.0, 58.0) // Brass/gold lane edge trim
            } else {
                (54.0, 62.0, 78.0)
            };
            if cross && !border {
                r *= 0.65;
                g *= 0.65;
                b *= 0.68;
            }
            img.set_pixel(
                x,
                y,
                Color::from_rgba(clamp_u8(r + n), clamp_u8(g + n), clamp_u8(b + n), 255),
            );
        }
    }
    make_texture(&img)
}

fn generate_masonry_texture() -> Texture2D {
    let size: u16 = 256;
    let mut img = Image::gen_image_color(size, size, Color::from_rgba(92, 98, 112, 255));
    let bw = 48u32;
    let bh = 24u32;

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
            let grain = (hash_noise(x as f32 * 0.9, y as f32 * 0.9, 13.0) - 0.5) * 20.0;

            let mut r = 92.0 + brick_t * 34.0 + grain;
            let mut g = 98.0 + brick_t * 32.0 + grain;
            let mut b = 114.0 + brick_t * 30.0 + grain;

            if seam {
                r *= 0.34;
                g *= 0.36;
                b *= 0.42;
            } else if ly == 2 {
                r *= 1.15;
                g *= 1.15;
                b *= 1.15;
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
        let streak = (hash_noise(0.0, y as f32, seed) - 0.5) * 28.0;
        for x in 0..size as u32 {
            let micro = (hash_noise(x as f32 * 0.5, y as f32 * 1.4, seed + 7.0) - 0.5) * 14.0;
            let rivet = (x % 32 == 4 || x % 32 == 28) && (y % 32 == 4 || y % 32 == 28);
            let boost = if rivet { 28.0 } else { 0.0 };
            img.set_pixel(
                x,
                y,
                Color::from_rgba(
                    clamp_u8(base.0 + streak + micro + boost),
                    clamp_u8(base.1 + streak + micro + boost),
                    clamp_u8(base.2 + streak + micro + boost),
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
            let ridge = if d1 < 0.28 || d2 < 0.28 { -14.0 } else { 10.0 };
            img.set_pixel(
                x,
                y,
                Color::from_rgba(
                    clamp_u8(40.0 + ridge),
                    clamp_u8(44.0 + ridge),
                    clamp_u8(54.0 + ridge),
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
            let cell = ((x % 16) == 0 || (y % 16) == 0) as i32 as f32;
            let wave = ((x as f32 * 0.12).sin() + (y as f32 * 0.12).cos()) * 18.0;
            img.set_pixel(
                x,
                y,
                Color::from_rgba(
                    clamp_u8(54.0 + cell * 85.0 + wave),
                    clamp_u8(186.0 + cell * 62.0 + wave),
                    clamp_u8(244.0 + cell * 12.0),
                    255,
                ),
            );
        }
    }
    make_texture(&img)
}

fn generate_warhammer_runner_texture() -> Texture2D {
    // Khorne Bloodletter: crimson-obsidian daemonhide with ember fissures & bone ridges
    let size: u16 = 128;
    let mut img = Image::gen_image_color(size, size, WHITE);
    for y in 0..size as u32 {
        let band = ((y % 18) as f32 / 18.0 - 0.5).abs() * 2.0;
        for x in 0..size as u32 {
            let fx = x as f32;
            let fy = y as f32;
            let striation = ((fy * 0.45 + (fx * 0.1).sin() * 3.0).sin() * 0.5 + 0.5) * 38.0;
            let n = (hash_noise(fx * 0.35, fy * 0.35, 101.0) - 0.5) * 28.0;
            let fissure = ((fx * 0.25 + fy * 0.18).sin()).abs() < 0.06 && band < 0.45;
            let (r, g, b) = if fissure {
                (242.0, 118.0, 26.0)
            } else {
                (118.0 + striation + n, 24.0 + striation * 0.22 + n * 0.3, 22.0 + n * 0.25)
            };
            img.set_pixel(x, y, Color::from_rgba(clamp_u8(r), clamp_u8(g), clamp_u8(b), 255));
        }
    }
    make_texture(&img)
}

fn generate_warhammer_spitter_texture() -> Texture2D {
    // Nurgle Plaguebearer: putrid olive chitin with chartreuse pustules & verdigris rot streaks
    let size: u16 = 128;
    let mut img = Image::gen_image_color(size, size, WHITE);
    for y in 0..size as u32 {
        for x in 0..size as u32 {
            let fx = x as f32;
            let fy = y as f32;
            let mottle = hash_noise(fx * 0.12, fy * 0.12, 203.0);
            let boil_cell = hash_noise((x / 16) as f32, (y / 16) as f32, 211.0);
            let lx = (x % 16) as f32 - 8.0;
            let ly = (y % 16) as f32 - 8.0;
            let d = (lx * lx + ly * ly).sqrt();
            let (r, g, b) = if boil_cell > 0.72 && d < 4.8 {
                (186.0, 230.0, 62.0)
            } else if ((fx * 0.3 + fy * 0.05).sin()) > 0.85 {
                (36.0, 148.0, 118.0)
            } else {
                (58.0 + mottle * 34.0, 78.0 + mottle * 42.0, 38.0 + mottle * 24.0)
            };
            img.set_pixel(x, y, Color::from_rgba(clamp_u8(r), clamp_u8(g), clamp_u8(b), 255));
        }
    }
    make_texture(&img)
}

fn generate_warhammer_brute_texture() -> Texture2D {
    // Chaos Juggernaut: riveted dark gunmetal & crimson ceramite armor, brass trim & hazard stripes
    let size: u16 = 128;
    let mut img = Image::gen_image_color(size, size, WHITE);
    for y in 0..size as u32 {
        for x in 0..size as u32 {
            let px = x % 64;
            let py = y % 64;
            let border = px < 4 || px > 59 || py < 4 || py > 59;
            let rivet = (px == 9 || px == 54) && (py == 9 || py == 54);
            let hazard = y >= 108 && y < 122 && ((x + y) / 10) % 2 == 0;
            let n = (hash_noise(x as f32 * 0.5, y as f32 * 0.5, 307.0) - 0.5) * 18.0;
            let (r, g, b) = if rivet {
                (218.0, 168.0, 78.0)
            } else if border {
                (180.0, 128.0, 46.0)
            } else if hazard {
                (218.0, 158.0, 36.0)
            } else if (x < 64 && y < 64) || (x >= 64 && y >= 64) {
                (118.0 + n, 26.0 + n * 0.4, 28.0 + n * 0.4)
            } else {
                (54.0 + n, 60.0 + n, 72.0 + n)
            };
            img.set_pixel(x, y, Color::from_rgba(clamp_u8(r), clamp_u8(g), clamp_u8(b), 255));
        }
    }
    make_texture(&img)
}

fn generate_warhammer_overlord_texture() -> Texture2D {
    // Daemon Prince: obsidian-violet plate etched with magenta-gold Chaos runes
    let size: u16 = 128;
    let mut img = Image::gen_image_color(size, size, WHITE);
    let c = size as f32 * 0.5;
    for y in 0..size as u32 {
        for x in 0..size as u32 {
            let dx = x as f32 - c;
            let dy = y as f32 - c;
            let rad = (dx * dx + dy * dy).sqrt();
            let ang = dy.atan2(dx);
            let star = ((ang * 4.0).sin()).abs() < 0.08 && rad > 10.0 && rad < 52.0;
            let ring = (rad - 28.0).abs() < 2.2 || (rad - 48.0).abs() < 2.2;
            let (r, g, b) = if star {
                (238.0, 126.0, 248.0)
            } else if ring {
                (218.0, 168.0, 68.0)
            } else {
                let fall = (1.0 - rad / 90.0).clamp(0.0, 1.0);
                (38.0 + fall * 46.0, 14.0 + fall * 18.0, 68.0 + fall * 64.0)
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
        let bonus = ((self.prep_timer as i32) / 3).clamp(0, 60);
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

    pub fn handle_input(&mut self) {
        match self.state {
            GameState::Title => {
                if self.in_settings {
                    if is_key_pressed(KeyCode::Left) || is_key_pressed(KeyCode::A) {
                        self.mouse_sens = (self.mouse_sens - 0.1).max(0.4);
                    }
                    if is_key_pressed(KeyCode::Right) || is_key_pressed(KeyCode::D) {
                        self.mouse_sens = (self.mouse_sens + 0.1).min(2.2);
                    }
                    if is_key_pressed(KeyCode::Escape) || is_key_pressed(KeyCode::O) {
                        self.in_settings = false;
                    }
                } else {
                    if is_key_pressed(KeyCode::Enter) || is_key_pressed(KeyCode::Space) {
                        self.reset_run();
                    }
                    if is_key_pressed(KeyCode::C) && self.has_save {
                        self.set_state(GameState::Playing);
                    }
                    if is_key_pressed(KeyCode::O) {
                        self.in_settings = true;
                    }
                }
            }
            GameState::Playing => {
                if !self.cursor_locked && is_mouse_button_pressed(MouseButton::Left) {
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
                if is_key_pressed(KeyCode::B) || is_key_pressed(KeyCode::Escape) {
                    self.set_state(GameState::Playing);
                }
                if is_key_pressed(KeyCode::G) && self.in_prep {
                    self.start_next_wave_early();
                    self.set_state(GameState::Playing);
                }
                if is_key_pressed(KeyCode::Key1) {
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
                if is_key_pressed(KeyCode::Key2) {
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
                if is_key_pressed(KeyCode::Key3) && self.player.knife_lv < 4 {
                    let cost = 75 + (self.player.knife_lv - 1) * 55;
                    if self.player.gold >= cost {
                        self.player.gold -= cost;
                        self.player.knife_lv += 1;
                    }
                }
                if is_key_pressed(KeyCode::Key4) && self.player.has_pistol && self.player.gold >= 35
                {
                    self.player.gold -= 35;
                    self.player.reserve_pistol += 24;
                }
                if is_key_pressed(KeyCode::Key5) && self.player.has_rifle && self.player.gold >= 60
                {
                    self.player.gold -= 60;
                    self.player.reserve_rifle += 60;
                }
                if is_key_pressed(KeyCode::Key6) && self.tower.defense_lv < 4 {
                    let cost = 130 + (self.tower.defense_lv - 1) * 80;
                    if self.player.gold >= cost {
                        self.player.gold -= cost;
                        self.tower.defense_lv += 1;
                        self.tower.max_hp += 45;
                        self.tower.hp = (self.tower.hp + 45).min(self.tower.max_hp);
                    }
                }
                if is_key_pressed(KeyCode::Key7)
                    && self.tower.hp < self.tower.max_hp
                    && self.player.gold >= 60
                {
                    self.player.gold -= 60;
                    self.tower.hp = (self.tower.hp + 40).min(self.tower.max_hp);
                }
            }
            GameState::Paused => {
                if is_key_pressed(KeyCode::Escape) || is_key_pressed(KeyCode::P) {
                    self.set_state(GameState::Playing);
                }
                if is_key_pressed(KeyCode::R) {
                    self.reset_run();
                }
            }
            GameState::GameOver => {
                if is_key_pressed(KeyCode::Enter) || is_key_pressed(KeyCode::R) {
                    self.reset_run();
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
                self.player.gold += 50 + (self.wave as i32) * 40;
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

        // 2. Fortress Stone Parapet Walls + Merlons
        let wall_h = 1.4;
        for sx in [-1.0f32, 1.0f32] {
            let wx = sx * (self.half_w + 0.45);
            draw_cube(
                vec3(wx, wall_h * 0.5, center_z),
                vec3(0.9, wall_h, half_d * 2.0),
                Some(&self.textures.masonry),
                Color::from_rgba(195, 204, 220, 255),
            );
            let mut mz = self.min_z + 3.0;
            while mz <= self.max_z - 3.0 {
                draw_cube(
                    vec3(wx, wall_h + 0.36, mz),
                    vec3(1.05, 0.72, 1.6),
                    Some(&self.textures.masonry),
                    Color::from_rgba(215, 222, 235, 255),
                );
                mz += 5.5;
            }
        }
        draw_cube(
            vec3(0.0, wall_h * 0.5, self.min_z - 0.45),
            vec3(self.half_w * 2.0 + 1.8, wall_h, 0.9),
            Some(&self.textures.masonry),
            Color::from_rgba(190, 198, 216, 255),
        );
        draw_cube(
            vec3(0.0, wall_h * 0.5, self.max_z + 0.45),
            vec3(self.half_w * 2.0 + 1.8, wall_h, 0.9),
            Some(&self.textures.masonry),
            Color::from_rgba(190, 198, 216, 255),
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

        // 4. Distant Rocky Horizon Peaks
        let peaks = [
            (-26.0f32, -46.0f32, 14.0f32, 9.0f32),
            (26.0, -46.0, 16.0, 10.0),
            (-38.0, -14.0, 13.0, 8.5),
            (38.0, -14.0, 15.0, 9.5),
        ];
        for (px, pz, ph, pr) in peaks {
            draw_cylinder(
                vec3(px, ph * 0.42 - 3.0, pz),
                0.2,
                pr,
                ph,
                Some(&self.textures.masonry),
                Color::from_rgba(92, 98, 118, 255),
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
            Some(&self.textures.masonry),
            t_tint,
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

        // 6. Monumental Monster Portal with Swirling Textured Vortex
        let pp = self.portal_pos;
        draw_cube(
            pp + vec3(0.0, 0.22, 0.0),
            vec3(9.2, 0.45, 3.4),
            Some(&self.textures.masonry),
            WHITE,
        );
        for px in [-3.3f32, 3.3f32] {
            draw_cube(
                pp + vec3(px, 3.1, 0.0),
                vec3(1.45, 5.8, 1.55),
                Some(&self.textures.masonry),
                WHITE,
            );
            draw_cube(
                pp + vec3(px, 6.1, 0.0),
                vec3(1.85, 0.65, 1.9),
                Some(&self.textures.metal),
                WHITE,
            );
        }
        draw_cube(
            pp + vec3(0.0, 6.85, 0.0),
            vec3(8.8, 1.25, 1.75),
            Some(&self.textures.masonry),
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

        // 7. Articulated Textured Monsters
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
                Color::from_rgba(245, 245, 250, 255)
            };
            let (body_h, head_y, head_r) = match m.kind {
                MonsterKind::Overlord => (2.5, 3.1, 0.72),
                MonsterKind::Brute => (1.85, 2.35, 0.56),
                MonsterKind::Spitter => (1.35, 1.78, 0.42),
                MonsterKind::Runner => (1.18, 1.56, 0.36),
            };
            let side = vec3(-m.aim_dir.y, 0.0, m.aim_dir.x);
            let fwd = vec3(m.aim_dir.x, 0.0, m.aim_dir.y);
            let bob = (m.walk_phase * 2.0).sin().abs() * 0.08;
            let stride = m.walk_phase.sin() * 0.22;

            // Legs
            for s in [-1.0f32, 1.0f32] {
                let leg_off = side * (s * m.radius * 0.42) + fwd * (s * stride);
                draw_cylinder(
                    m.pos + leg_off + vec3(0.0, 0.38, 0.0),
                    m.radius * 0.22,
                    m.radius * 0.26,
                    0.76,
                    Some(&self.textures.metal),
                    tint,
                );
            }
            // Torso & armored collar
            draw_cylinder(
                m.pos + vec3(0.0, 0.55 + body_h * 0.5 + bob, 0.0),
                m.radius * 0.85,
                m.radius * 0.68,
                body_h,
                Some(tex),
                tint,
            );
            draw_cube(
                m.pos + vec3(0.0, 0.5 + body_h * 0.8 + bob, 0.0),
                vec3(m.radius * 1.9, body_h * 0.24, m.radius * 0.9),
                Some(&self.textures.metal),
                tint,
            );
            // Head + glowing eyes
            draw_sphere(m.pos + vec3(0.0, head_y + bob, 0.0), head_r, Some(tex), tint);
            for es in [-1.0f32, 1.0f32] {
                let eye_pos = m.pos
                    + vec3(0.0, head_y + 0.04 + bob, 0.0)
                    + fwd * (head_r * 0.82)
                    + side * (es * head_r * 0.38);
                draw_sphere(
                    eye_pos,
                    head_r * 0.19,
                    None,
                    Color::from_rgba(254, 240, 138, 255),
                );
            }
            // Brute horns / Overlord crown
            if m.kind == MonsterKind::Brute || m.kind == MonsterKind::Overlord {
                for hs in [-1.0f32, 1.0f32] {
                    let hpos = m.pos
                        + vec3(0.0, head_y + head_r * 0.85 + bob, 0.0)
                        + side * (hs * head_r * 0.72);
                    draw_cylinder(
                        hpos,
                        0.03,
                        0.15,
                        if m.kind == MonsterKind::Overlord { 0.85 } else { 0.55 },
                        Some(&self.textures.brass),
                        WHITE,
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

    pub fn draw_hud_2d(&self) {
        let sw = screen_width();
        let sh = screen_height();

        match self.state {
            GameState::Title => {
                draw_rectangle(0.0, 0.0, sw, sh, Color::from_rgba(10, 14, 22, 180));
                if self.in_settings {
                    self.draw_ui_text_centered("НАСТРОЙКИ", sh * 0.34, 42.0, WHITE);
                    self.draw_ui_text_centered(
                        &format!("Чувствительность мыши: {:.1}x  (Стрелки Влево/Вправо)", self.mouse_sens),
                        sh * 0.48,
                        24.0,
                        SKYBLUE,
                    );
                    self.draw_ui_text_centered(
                        "Нажмите ESC или O, чтобы вернуться в меню",
                        sh * 0.62,
                        20.0,
                        GOLD,
                    );
                } else {
                    self.draw_ui_text_centered("СТРАЖ БАШНИ 3D", sh * 0.30, 48.0, WHITE);
                    if self.best_score > 0 {
                        self.draw_ui_text_centered(
                            &format!("Лучший счёт: {}", self.best_score),
                            sh * 0.39,
                            20.0,
                            GOLD,
                        );
                    }
                    self.draw_ui_text_centered(
                        "[ENTER]  Создать новую игру",
                        sh * 0.50,
                        26.0,
                        ORANGE,
                    );
                    self.draw_ui_text_centered(
                        if self.has_save { "[C]  Продолжить" } else { "[C]  Продолжить (нет сохранения)" },
                        sh * 0.58,
                        22.0,
                        if self.has_save { GOLD } else { Color::from_rgba(120, 130, 148, 255) },
                    );
                    self.draw_ui_text_centered(
                        "[O]  Настройки",
                        sh * 0.66,
                        22.0,
                        SKYBLUE,
                    );
                    self.draw_ui_text_centered(
                        "WASD Движение · Мышь Обзор · B Магазин · G Старт волны · R Перезарядка",
                        sh * 0.88,
                        18.0,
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
                    let secs = self.prep_timer.ceil() as i32;
                    let mm = (secs / 60).max(0);
                    let ss = (secs % 60).max(0);
                    let bonus = (secs / 3).clamp(0, 60);
                    self.draw_ui_text_centered(
                        &format!("ВОЛНА {} ЧЕРЕЗ {:02}:{:02}  ·  [G] Начать заранее (+{} зол.)", self.wave + 1, mm, ss, bonus),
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
                draw_rectangle(0.0, 0.0, sw, sh, Color::from_rgba(10, 14, 22, 215));
                let pw = 660.0_f32.min(sw - 40.0);
                let ph = 450.0;
                let px = (sw - pw) * 0.5;
                let py = (sh - ph) * 0.5;
                draw_rectangle(px, py, pw, ph, Color::from_rgba(20, 24, 34, 250));
                draw_rectangle_lines(px, py, pw, ph, 2.0, Color::from_rgba(68, 78, 98, 255));

                self.draw_ui_text_centered(
                    &format!("ОРУЖЕЙНЫЙ МАГАЗИН   |   ЗОЛОТО: {}", self.player.gold),
                    py + 46.0,
                    28.0,
                    GOLD,
                );

                let p_line = if !self.player.has_pistol {
                    "[1] Купить Пистолет — 140 зол.".to_owned()
                } else if self.player.pistol_lv >= 4 {
                    "[1] Пистолет — Ур.4/4 (МАКС.)".to_owned()
                } else {
                    format!(
                        "[1] Улучшить Пистолет Ур.{}/4 — {} зол.",
                        self.player.pistol_lv,
                        100 + (self.player.pistol_lv - 1) * 70
                    )
                };
                let r_line = if !self.player.has_rifle {
                    "[2] Купить Автомат — 280 зол.".to_owned()
                } else if self.player.rifle_lv >= 4 {
                    "[2] Автомат — Ур.4/4 (МАКС.)".to_owned()
                } else {
                    format!(
                        "[2] Улучшить Автомат Ур.{}/4 — {} зол.",
                        self.player.rifle_lv,
                        140 + (self.player.rifle_lv - 1) * 90
                    )
                };
                let k_line = if self.player.knife_lv >= 4 {
                    "[3] Нож — Ур.4/4 (МАКС.)".to_owned()
                } else {
                    format!(
                        "[3] Улучшить Нож Ур.{}/4 — {} зол.",
                        self.player.knife_lv,
                        75 + (self.player.knife_lv - 1) * 55
                    )
                };
                let t_line = if self.tower.defense_lv >= 4 {
                    "[6] Защита и турель Башни — Ур.4/4 (МАКС.)".to_owned()
                } else {
                    format!(
                        "[6] Защита и турель Башни Ур.{}/4 — {} зол.",
                        self.tower.defense_lv,
                        130 + (self.tower.defense_lv - 1) * 80
                    )
                };

                let lines = [
                    (p_line, WHITE),
                    (r_line, WHITE),
                    (k_line, WHITE),
                    (
                        "[4] Патроны · Пистолет +24 — 35 зол.".to_owned(),
                        Color::from_rgba(253, 230, 138, 255),
                    ),
                    (
                        "[5] Патроны · Автомат +60 — 60 зол.".to_owned(),
                        Color::from_rgba(253, 230, 138, 255),
                    ),
                    (t_line, SKYBLUE),
                    ("[7] Ремонт Башни +40 HP — 60 зол.".to_owned(), SKYBLUE),
                ];

                for (i, (text, col)) in lines.iter().enumerate() {
                    self.draw_ui_text(text, px + 36.0, py + 108.0 + i as f32 * 40.0, 22.0, *col);
                }

                self.draw_ui_text_centered(
                    if self.in_prep { "[G] Начать волну заранее  ·  [B]/[ESC] Вернуться в бой" } else { "Нажмите [B] или [ESC], чтобы вернуться в бой" },
                    py + ph - 32.0,
                    20.0,
                    ORANGE,
                );
            }
            GameState::Paused => {
                draw_rectangle(0.0, 0.0, sw, sh, Color::from_rgba(10, 14, 22, 185));
                self.draw_ui_text_centered("ПАУЗА", sh * 0.44, 46.0, WHITE);
                self.draw_ui_text_centered(
                    "ESC / P — продолжить   ·   R — начать заново",
                    sh * 0.54,
                    22.0,
                    Color::from_rgba(200, 210, 225, 255),
                );
            }
            GameState::GameOver => {
                draw_rectangle(0.0, 0.0, sw, sh, Color::from_rgba(10, 14, 22, 200));
                let title = if self.victory { "ПОБЕДА!" } else { "БАШНЯ ПАЛА" };
                self.draw_ui_text_centered(title, sh * 0.38, 50.0, ORANGE);
                self.draw_ui_text_centered(
                    &format!(
                        "СЧЁТ: {}   ·   ЛУЧШИЙ: {}   ·   ВОЛНА: {}/5   ·   УБИТО: {}",
                        self.score, self.best_score, self.wave, self.kills
                    ),
                    sh * 0.50,
                    24.0,
                    WHITE,
                );
                self.draw_ui_text_centered(
                    "Нажмите ENTER или R, чтобы сыграть снова",
                    sh * 0.62,
                    22.0,
                    GOLD,
                );
            }
        }
    }
}
