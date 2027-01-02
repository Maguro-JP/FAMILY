import {
  Baby, Banknote, BedDouble, Bell, Briefcase, Brush, Cake, Cloud, CloudRain, CloudSnow, Coffee, CookingPot, Soup, DoorOpen, Flower, Flower2,
  Footprints, Gem, Gift, GraduationCap, House, Lightbulb, type LucideIcon, Mail, MessageCircle, Moon, Newspaper, NotebookPen, Palette, Pill,
  Receipt, Shovel, ShoppingBag, Snowflake, Star, Sun, Thermometer, ThermometerSun, Ticket, Tornado, ToyBrick, TrainFront, TriangleAlert, Tv,
  Users, Utensils, Waves, Zap,
} from "lucide-react";
import type { Spectacle } from "../sim/spectacle";
import type { ActionId, LogEntry, World } from "../sim/types";

const WEATHER: Record<World["weather"], LucideIcon> = { 晴れ: Sun, くもり: Cloud, 雨: CloudRain, 雪: CloudSnow, 台風: Tornado, 猛暑: ThermometerSun };

const ACTION: Record<ActionId, LucideIcon> = {
  sleep: Moon, eat: Utensils, cook: CookingPot, help: Soup, talk: MessageCircle, hobby: Palette, tv: Tv, clean: Brush, garden: Shovel, work: Briefcase,
  school: GraduationCap, walk: Footprints, rest: BedDouble, outing: TrainFront, shop: ShoppingBag, play: ToyBrick, splash: Waves, snowman: Snowflake,
  friends: Users, idle: Coffee,
};

const ENTRY: Record<LogEntry["kind"], LucideIcon> = { action: Footprints, talk: MessageCircle, diary: NotebookPen, system: Star, event: Bell, news: Tv, thought: Lightbulb };

const MOMENT: Record<Spectacle["kind"], LucideIcon> = {
  birth: Baby, death: Flower2, wedding: Gem, newYear: Flower, quake: TriangleAlert, birthday: Cake, move: House, career: Briefcase, fortune: Gift,
};

const GOD: Record<string, LucideIcon> = {
  lottery: Ticket, bonus: Banknote, expense: Receipt, typhoon: Tornado, snow: Snowflake, quake: TriangleAlert, cold: Thermometer, heal: Pill,
  visitor: DoorOpen, offer: Mail, rumor: Newspaper,
};

/** The sky as it is now: a clear night shows the moon. */
export function WeatherIcon({ weather, night, size }: { weather: World["weather"]; night: boolean; size: number }) {
  const Icon = weather === "晴れ" && night ? Moon : WEATHER[weather];
  return <Icon size={size} aria-hidden />;
}

export function ActionIcon({ action, size }: { action: ActionId; size: number }) {
  const Icon = ACTION[action];
  return <Icon size={size} aria-hidden />;
}

export function EntryIcon({ kind, size }: { kind: LogEntry["kind"]; size: number }) {
  const Icon = ENTRY[kind];
  return <Icon size={size} aria-hidden />;
}

export function MomentIcon({ kind, size }: { kind: Spectacle["kind"]; size: number }) {
  const Icon = MOMENT[kind];
  return (
    <span className={`moment moment-${kind}`} style={{ width: size * 1.9, height: size * 1.9 }}>
      <Icon size={size} aria-hidden />
    </span>
  );
}

export function GodIcon({ id, size }: { id: string; size: number }) {
  const Icon = GOD[id] ?? Zap;
  return <Icon size={size} aria-hidden />;
}
