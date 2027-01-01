/**
 * How each kind of home looks, inside and out: roof and walls, wallpaper, floors, wood and cloth colours.
 * Only looks live here. Where furniture stands, and where people sit, is the same in every
 * home (plan.ts), so moving house never changes how the family moves about.
 */
import type { HomeKind } from "../../sim/types";

/** The three tones a piece of wooden furniture is drawn in. */
export interface Wood {
  wood: string;
  woodDark: string;
  woodLight: string;
}
export type IndoorRoom = "bedroom" | "kids" | "study" | "living" | "kitchen";
/** The home seen from outside. */
export interface Shell {
  /** tiled with eaves, flat with a railing, the balcony of the flat above, or thatched */
  roof: "tiles" | "flat" | "balcony" | "thatch";
  roofColor: string;
  /** The outside of the walls. */
  face: string;
  /** Walls and floors where the house is cut open. */
  cut: string;
  /** The front door. */
  door: string;
}
export interface HomeStyle {
  shell: Shell;
  wood: Wood;
  /** Wall colour and its darker partner, by room. */
  wall: Record<IndoorRoom, [string, string]>;
  /** striped paper over panels, plain paper, or plaster between dark timbers */
  wallKind: "stripes" | "plain" | "timber";
  floorKind: "boards" | "parquet" | "carpet" | "tatami";
  floor: { main: string; bedroom: string; study: string };
  kitchenFloor: [string, string];
  /** null hangs paper screens beside the window in place of curtains */
  curtain: Record<IndoorRoom, string> | null;
  /** sofa body and seat */
  sofa: [string, string];
  /** The quilt of the table they sit round in winter. */
  quilt: string;
  /** cushions on the floor in place of a sofa, and futons in place of beds */
  floorLiving: boolean;
  bedCover: string;
  rug: { living: string; bedroom: string };
}

const WARM_WOOD: Wood = { wood: "#b07a45", woodDark: "#8a5a2b", woodLight: "#cf9a62" };

const HOUSE: HomeStyle = {
  shell: { roof: "tiles", roofColor: "#c9583c", face: "#f0e0c4", cut: "#fdf6e8", door: "#b5342a" },
  wood: WARM_WOOD,
  wall: { bedroom: ["#efe4dc", "#e3d3c8"], kids: ["#e4efe6", "#d2e2d5"], study: ["#e8e0d2", "#d8ccb8"], living: ["#f6ecd8", "#eadbbd"], kitchen: ["#f7f3ea", "#e6dfcf"] },
  wallKind: "stripes",
  floorKind: "boards",
  floor: { main: "#cc9f6a", bedroom: "#c39464", study: "#9c7048" },
  kitchenFloor: ["#efe9dd", "#d3dbd6"],
  curtain: { bedroom: "#d9503a", kids: "#f08a24", study: "#4f7a6a", living: "#d9503a", kitchen: "#f2c14e" },
  sofa: ["#c44d2e", "#e06a48"],
  quilt: "#c4553c",
  floorLiving: false,
  bedCover: "#e8452c",
  rug: { living: "#8fae9a", bedroom: "#b86a5a" },
};

export const HOME_STYLE: Record<HomeKind, HomeStyle> = {
  一戸建て: HOUSE,
  // Small and light: painted walls, a carpet, pale cheap wood.
  アパート: {
    ...HOUSE,
    shell: { roof: "flat", roofColor: "#8b979f", face: "#d3dcdf", cut: "#f3f5f4", door: "#4a7898" },
    wood: { wood: "#d9b98a", woodDark: "#a98a5e", woodLight: "#ecd3aa" },
    wall: { bedroom: ["#eef0ea", "#dbdfd6"], kids: ["#eef0ea", "#dbdfd6"], study: ["#eef0ea", "#dbdfd6"], living: ["#f2f0e6", "#dfdccd"], kitchen: ["#eaf1ee", "#cfdcd7"] },
    wallKind: "plain",
    floorKind: "carpet",
    floor: { main: "#b9ad97", bedroom: "#a9b3b0", study: "#b9ad97" },
    kitchenFloor: ["#e3d3b2", "#d3c19c"],
    curtain: { bedroom: "#7fa8c4", kids: "#7fa8c4", study: "#7fa8c4", living: "#8fae5a", kitchen: "#e9d08a" },
    sofa: ["#4f7fa6", "#6f9fc4"],
    quilt: "#3f7f8c",
    bedCover: "#4a90c2",
    rug: { living: "#d98a5a", bedroom: "#8a9ab0" },
  },
  // Cool and new: grey walls, pale parquet, dark slim furniture.
  マンション: {
    ...HOUSE,
    shell: { roof: "balcony", roofColor: "#b9bec3", face: "#c8bfb2", cut: "#f1f1ef", door: "#4b4a50" },
    wood: { wood: "#6b5f58", woodDark: "#463d39", woodLight: "#8f827a" },
    wall: { bedroom: ["#dde0e6", "#c5cad3"], kids: ["#dfe8ef", "#c6d4df"], study: ["#d8dcdf", "#bfc5ca"], living: ["#e4e5e8", "#cdd0d5"], kitchen: ["#f1f3f5", "#d5dade"] },
    wallKind: "plain",
    floorKind: "parquet",
    floor: { main: "#d8c1a0", bedroom: "#cbb596", study: "#b89f7f" },
    kitchenFloor: ["#c9ced2", "#b7bdc2"],
    curtain: { bedroom: "#6f7c94", kids: "#f08a24", study: "#5b6670", living: "#f4f1ea", kitchen: "#f4f1ea" },
    sofa: ["#5b6670", "#7d8993"],
    quilt: "#b03a30",
    bedCover: "#5f6f94",
    rug: { living: "#e8452c", bedroom: "#8f98ab" },
  },
  // Grown over two generations: deep reddish wood and green paper.
  二世帯住宅: {
    ...HOUSE,
    shell: { roof: "tiles", roofColor: "#44607f", face: "#ecdcbc", cut: "#fbf3e2", door: "#3f6f55" },
    wood: { wood: "#8f4f32", woodDark: "#643321", woodLight: "#b5714c" },
    wall: { bedroom: ["#ece0cc", "#dcc9ab"], kids: ["#f3e6c9", "#e4d1a6"], study: ["#cfd8c4", "#b4c1a6"], living: ["#dde4cd", "#c3cfac"], kitchen: ["#f6eddc", "#e2d2b3"] },
    floor: { main: "#b57b50", bedroom: "#ad7650", study: "#8a5638" },
    kitchenFloor: ["#f0e2c6", "#c98f6c"],
    curtain: { bedroom: "#8a4a5c", kids: "#e0a030", study: "#7a3b2a", living: "#b8803a", kitchen: "#c0563f" },
    sofa: ["#4f7452", "#6d9670"],
    quilt: "#c98a2e",
    bedCover: "#8a4a5c",
    rug: { living: "#b8503c", bedroom: "#a58a5c" },
  },
  // Old farmhouse: plaster and black timbers, straw mats, cushions round a low table.
  古民家: {
    ...HOUSE,
    shell: { roof: "thatch", roofColor: "#b6975a", face: "#e6d9ba", cut: "#6d4a30", door: "#7d5233" },
    wood: { wood: "#6e4a30", woodDark: "#452c1c", woodLight: "#936848" },
    wall: { bedroom: ["#ece2c8", "#d8caa8"], kids: ["#ece2c8", "#d8caa8"], study: ["#e2d8bd", "#cbbd98"], living: ["#ece2c8", "#d8caa8"], kitchen: ["#dccfb2", "#c4b48f"] },
    wallKind: "timber",
    floorKind: "tatami",
    floor: { main: "#bdb878", bedroom: "#c2bd80", study: "#b3ae70" },
    kitchenFloor: ["#8a6547", "#7b583d"],
    curtain: null,
    sofa: ["#3f5f8a", "#5a7dab"],
    quilt: "#3f6f5c",
    floorLiving: true,
    bedCover: "#3f5f8a",
    rug: { living: "#a8553c", bedroom: "#9a8f5a" },
  },
};
