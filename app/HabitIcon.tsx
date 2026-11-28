import {
  BookOpen,
  Compass,
  Dumbbell,
  Footprints,
  Moon,
  NotebookPen,
  Phone,
  Sparkles,
  Target,
  TrendingUp,
  Truck,
  type LucideIcon,
} from "lucide-react";

// Picked from the habit's name and slug, so new habits get a sensible icon without a setting.
const RULES: [RegExp, LucideIcon][] = [
  [/tanker/, Truck],
  [/train|workout|gym|lift|run|pushup/, Dumbbell],
  [/light|sleep|bed/, Moon],
  [/step|walk/, Footprints],
  [/deep|focus/, Target],
  [/project|forward|progress/, TrendingUp],
  [/read|book/, BookOpen],
  [/new|try|explore/, Compass],
  [/call|family|phone|friend/, Phone],
  [/journal|reflect|write/, NotebookPen],
  [/meditat|affirm|breath/, Sparkles],
];

export default function HabitIcon({ name, slug }: { name: string; slug: string }) {
  const key = `${slug} ${name}`.toLowerCase();
  const Icon = RULES.find(([re]) => re.test(key))?.[1];
  if (!Icon) return <span className="row-letter">{name.trim().charAt(0).toUpperCase()}</span>;
  return <Icon size={20} strokeWidth={2.2} aria-hidden="true" />;
}
