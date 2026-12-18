mod game;

use game::GameWorld3D;
use macroquad::prelude::*;
use std::path::Path;

fn window_conf() -> Conf {
    Conf {
        window_title: "Страж Башни 3D — От 1-го лица (Rust)".to_owned(),
        window_width: 1280,
        window_height: 760,
        window_resizable: true,
        sample_count: 4,
        ..Default::default()
    }
}

async fn load_cyrillic_font() -> Option<Font> {
    let candidates = [
        // Local custom font if user adds one
        "assets/font.ttf",
        "font.ttf",
        // Windows system fonts (full Cyrillic support)
        r"C:\Windows\Fonts\segoeui.ttf",
        r"C:\Windows\Fonts\arial.ttf",
        r"C:\Windows\Fonts\tahoma.ttf",
        r"C:\Windows\Fonts\calibri.ttf",
        r"C:\Windows\Fonts\verdana.ttf",
        // Linux system fonts
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
        "/usr/share/fonts/TTF/DejaVuSans.ttf",
        // macOS system fonts
        "/System/Library/Fonts/Supplemental/Arial.ttf",
        "/Library/Fonts/Arial.ttf",
    ];

    for path in candidates {
        if Path::new(path).exists() {
            if let Ok(font) = load_ttf_font(path).await {
                return Some(font);
            }
        }
    }
    None
}

#[macroquad::main(window_conf)]
async fn main() {
    let font = load_cyrillic_font().await;
    let mut world = GameWorld3D::new(font);

    loop {
        let dt = get_frame_time().min(0.05);

        world.handle_input();
        world.update(dt);
        world.draw_3d();
        world.draw_hud_2d();

        next_frame().await;
    }
}
