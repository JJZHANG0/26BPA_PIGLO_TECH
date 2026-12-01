export const parts = [
  {
    id: "Cleaning_Chamber",
    name: "Cleaning chamber",
    zh: "清洗仓",
    material: "PP · aluminum trim",
    role: "Guides the brush during cleaning",
    description:
      "A smooth entry guides wet bristles through the center of the upper reserve and into the wash vessel below. The raised rim catches splashes.",
  },
  {
    id: "Rotary_Control",
    name: "Smart rotary control",
    zh: "智能旋钮",
    material: "Aluminum alloy",
    role: "Selects the cleaning setting",
    description:
      "A finely textured dial sits above an ice-blue light ring. Turn the dial to preview its three visual settings.",
  },
  {
    id: "Observation_Window",
    name: "Observation window",
    zh: "水位观察窗",
    material: "Transparent PC",
    role: "Makes the water level visible",
    description:
      "A clear, curved viewing window follows the end of the housing, keeping the water level visible from the worktable.",
  },
  {
    id: "Filtration_Module",
    name: "Filtration module",
    zh: "过滤组件",
    material: "Filter media under evaluation",
    role: "Retains suspended pigment",
    description:
      "A removable cartridge holds the filter medium. PP nonwoven is a candidate pending filtration tests.",
  },
  {
    id: "Sedimentation_Tank",
    name: "Pigment drawer",
    zh: "底部集色抽屉",
    material: "PP",
    role: "Collects settled pigment",
    description:
      "Heavier pigment settles into this shallow bottom tray. A recessed grip lets the tray slide out at the left end for emptying.",
  },
  {
    id: "Water_Reservoir",
    name: "Upper clean-water reserve",
    zh: "上层清水仓",
    material: "PP",
    role: "Holds a separate supply of clean water",
    description:
      "An annular reservoir holds clean water above the wash vessel. Its inner wall isolates the clear supply from the painted brush passing through the center.",
  },
];
parts.push(
  {
    id: "Lower_Agitator",
    name: "Lower impeller",
    zh: "下置搅动叶轮",
    material: "PP",
    role: "Agitates the lower wash water",
    description:
      "Curved vanes rotate beneath the brush tip in the lower wash vessel. They slow before the pigment settles.",
  },
  {
    id: "Wash_Zone",
    name: "Lower wash vessel",
    zh: "下层搅洗仓",
    material: "PP",
    role: "Contains the working water",
    description:
      "Color leaves the brush in this lower vessel. Heavier particles descend through the collection opening into the drawer below.",
  },
);
export const materials = [
  {
    key: "abs",
    name: "Matte ABS",
    zh: "哑光 ABS",
    use: "Main housing",
    description:
      "A fine matte surface softens reflections across the continuous curves of the outer shell.",
  },
  {
    key: "pc",
    name: "Clear PC",
    zh: "透明聚碳酸酯",
    use: "Observation window",
    description:
      "A transparent, thick-walled window reveals the reservoir while retaining the rounded profile of the body.",
  },
  {
    key: "pp",
    name: "Polypropylene",
    zh: "聚丙烯",
    use: "Water vessels & pigment drawer",
    description:
      "Molded vessels keep the upper clean supply separate from the lower washing zone. A shallow PP drawer receives the settled pigment.",
  },
  {
    key: "metal",
    name: "Aluminum alloy",
    zh: "铝合金",
    use: "Rotary control & trim",
    description:
      "Satin metal catches a narrow highlight on the chamber rim and the finely ridged side of the dial.",
  },
  {
    key: "silicone",
    name: "Silicone",
    zh: "硅胶",
    use: "Water-path seals",
    description:
      "Flexible sealing rings follow the joints between removable components in the water path.",
  },
];
export const views = ["45°", "Front", "Top", "Side", "Internal"];

export const assemblyParts = [
  {
    id: "Top_Cover",
    name: "Top cover",
    zh: "顶部盖板",
    material: "Matte ABS",
    role: "Frames the cleaning opening",
    description:
      "The removable crown carries the chamber opening and the rotary control markings.",
  },
  {
    id: "Main_Body",
    name: "Main housing",
    zh: "主体外壳",
    material: "Matte ABS",
    role: "Encloses the modular assembly",
    description:
      "The rounded shell wraps around the modules. Its cutout exposes the water-level window.",
  },
  {
    id: "Silicone_Seals",
    name: "Silicone seals",
    zh: "密封组件",
    material: "Silicone",
    role: "Seals the docking interfaces",
    description:
      "Flexible rings sit at the docking faces of the reservoir, chamber and filter.",
  },
  {
    id: "Internal_Support",
    name: "Internal support",
    zh: "内部支撑",
    material: "ABS",
    role: "Positions the filter cartridge",
    description:
      "An open seat and support posts locate the removable filter inside the right-hand end of the body.",
  },
  {
    id: "Bottom_Base",
    name: "Bottom base",
    zh: "底座",
    material: "ABS · silicone feet",
    role: "Supports the assembled device",
    description:
      "The molded lower pan closes the underside. Inset feet support the device on the work surface.",
  },
];
