import cargoToml from '../../rust-game/Cargo.toml?raw';
import mainRs from '../../rust-game/src/main.rs?raw';
import gameRs from '../../rust-game/src/game.rs?raw';
import readmeMd from '../../rust-game/README.md?raw';

export interface RustSourceFile {
  id: 'cargo' | 'main' | 'game' | 'readme';
  path: string;
  label: string;
  language: string;
  content: string;
}

export const RUST_SOURCE_FILES: RustSourceFile[] = [
  {
    id: 'main',
    path: 'src/main.rs',
    label: 'src/main.rs',
    language: 'rust',
    content: mainRs,
  },
  {
    id: 'game',
    path: 'src/game.rs',
    label: 'src/game.rs',
    language: 'rust',
    content: gameRs,
  },
  {
    id: 'cargo',
    path: 'Cargo.toml',
    label: 'Cargo.toml',
    language: 'toml',
    content: cargoToml,
  },
  {
    id: 'readme',
    path: 'README.md',
    label: 'README.md',
    language: 'markdown',
    content: readmeMd,
  },
];
