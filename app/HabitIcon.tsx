import {
  Apple,
  Bed,
  Bike,
  BookOpen,
  Brain,
  Briefcase,
  Check,
  Clock,
  Code,
  Coffee,
  Compass,
  Droplet,
  Dumbbell,
  Flame,
  Footprints,
  Guitar,
  Heart,
  Languages,
  Laptop,
  Leaf,
  Moon,
  Mountain,
  Music,
  NotebookPen,
  PenLine,
  Phone,
  Plane,
  Salad,
  Smile,
  Sparkles,
  Sun,
  Target,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

/** The icon library shown in the habit editor. Keys are what's saved in habits.icon. */
export const ICONS: Record<string, { Icon: LucideIcon; label: string }> = {
  moon: { Icon: Moon, label: "Moon" },
  sun: { Icon: Sun, label: "Sun" },
  bed: { Icon: Bed, label: "Bed" },
  dumbbell: { Icon: Dumbbell, label: "Dumbbell" },
  footprints: { Icon: Footprints, label: "Footprints" },
  bike: { Icon: Bike, label: "Bike" },
  mountain: { Icon: Mountain, label: "Mountain" },
  heart: { Icon: Heart, label: "Heart" },
  flame: { Icon: Flame, label: "Flame" },
  droplet: { Icon: Droplet, label: "Water" },
  apple: { Icon: Apple, label: "Apple" },
  salad: { Icon: Salad, label: "Salad" },
  coffee: { Icon: Coffee, label: "Coffee" },
  book: { Icon: BookOpen, label: "Book" },
  journal: { Icon: NotebookPen, label: "Journal" },
  pen: { Icon: PenLine, label: "Pen" },
  languages: { Icon: Languages, label: "Languages" },
  brain: { Icon: Brain, label: "Brain" },
  target: { Icon: Target, label: "Target" },
  trending: { Icon: TrendingUp, label: "Progress" },
  briefcase: { Icon: Briefcase, label: "Briefcase" },
  laptop: { Icon: Laptop, label: "Laptop" },
  code: { Icon: Code, label: "Code" },
  truck: { Icon: Truck, label: "Truck" },
  wallet: { Icon: Wallet, label: "Wallet" },
  phone: { Icon: Phone, label: "Phone" },
  users: { Icon: Users, label: "People" },
  smile: { Icon: Smile, label: "Smile" },
  compass: { Icon: Compass, label: "Compass" },
  plane: { Icon: Plane, label: "Plane" },
  music: { Icon: Music, label: "Music" },
  guitar: { Icon: Guitar, label: "Guitar" },
  leaf: { Icon: Leaf, label: "Leaf" },
  sparkles: { Icon: Sparkles, label: "Sparkles" },
  clock: { Icon: Clock, label: "Clock" },
  check: { Icon: Check, label: "Check" },
};

export const ICON_KEYS = Object.keys(ICONS);

// Used when a habit has no icon chosen: picked from its name and slug.
const RULES: [RegExp, string][] = [
  [/tanker/, "truck"],
  [/train|workout|gym|lift|run|pushup/, "dumbbell"],
  [/light|sleep|bed/, "moon"],
  [/step|walk/, "footprints"],
  [/deep|focus/, "target"],
  [/project|forward|progress/, "trending"],
  [/read|book/, "book"],
  [/new|try|explore/, "compass"],
  [/call|family|phone|friend/, "phone"],
  [/journal|reflect|write/, "journal"],
  [/meditat|affirm|breath/, "sparkles"],
];

export function guessIcon(name: string, slug: string): string | null {
  const key = `${slug} ${name}`.toLowerCase();
  return RULES.find(([re]) => re.test(key))?.[1] ?? null;
}

export default function HabitIcon({
  name,
  slug,
  icon,
  size = 20,
}: {
  name: string;
  slug: string;
  icon?: string | null;
  size?: number;
}) {
  const key = icon && ICONS[icon] ? icon : guessIcon(name, slug);
  const Icon = key ? ICONS[key].Icon : null;
  if (!Icon) return <span className="row-letter">{name.trim().charAt(0).toUpperCase()}</span>;
  return <Icon size={size} strokeWidth={2.2} aria-hidden="true" />;
}
