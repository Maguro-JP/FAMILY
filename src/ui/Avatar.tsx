import { moodValue } from "../sim/mind";
import type { Member } from "../sim/types";

/**
 * Chibi characters drawn as SVG, in the same build as Company's fallback avatars
 * (round head, hair cap, body, blinking eyes, a mouth that moves while talking).
 * Every person is assembled from their own Look, so newborns resemble their parents.
 * Size follows age; hair turns grey from 60.
 */

const GREY = "#c9c6c0";

function hairColor(member: Member): string {
  if (member.age >= 70) return GREY;
  if (member.age >= 60) return mix(member.look.hair, GREY);
  return member.look.hair;
}

/** Halfway blend of two #rrggbb colours. */
function mix(a: string, b: string): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift: number) => Math.round((((pa >> shift) & 255) + ((pb >> shift) & 255)) / 2);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, "0")}`;
}

/** Scale of the whole figure by age, so a family reads at a glance. */
function scaleFor(member: Member): number {
  if (member.age < 3) return 0.55;
  if (member.age < 8) return 0.7;
  if (member.age < 14) return 0.82;
  if (member.age < 18) return 0.92;
  return 1;
}

function Hair({ member, color }: { member: Member; color: string }) {
  const style = member.age < 3 ? "baby" : member.look.hairStyle;
  switch (style) {
    case "baby":
      return <path d="M30 10 q6 -6 12 0 q-6 2 -12 0 z" fill={color} />;
    case "spiky":
      return <path d="M19 24 l2 -10 l5 5 l4 -9 l6 7 l6 -7 l4 9 l5 -5 l2 10 q-8 -5 -17 -4 q-9 -1 -17 4 z" fill={color} />;
    case "long":
      return (
        <>
          <path d="M17 26 q-2 26 6 30 h4 v-28 z M55 26 q2 26 -6 30 h-4 v-28 z" fill={color} />
          <path d="M19 24 a17 17 0 0 1 34 0 q-8 -7 -17 -6 q-9 -1 -17 6 z" fill={color} />
        </>
      );
    case "bob":
      return <path d="M17 34 q-2 -24 19 -25 q21 1 19 25 h-5 q-1 -10 -4 -14 q-10 3 -20 0 q-3 4 -4 14 z" fill={color} />;
    case "bun":
      return (
        <>
          <circle cx="36" cy="7" r="6" fill={color} />
          <path d="M19 24 a17 17 0 0 1 34 0 q-8 -6 -17 -5 q-9 -1 -17 5 z" fill={color} />
        </>
      );
    default:
      return <path d="M19 24 a17 17 0 0 1 34 0 q-8 -6 -17 -5 q-9 -1 -17 5 z" fill={color} />;
  }
}

const INK = "#2a2522";

/** Darker shade of a #rrggbb colour, for simple two-tone shading. */
function shade(color: string, amount = 0.22): string {
  const n = parseInt(color.slice(1), 16);
  const ch = (shift: number) => Math.round(((n >> shift) & 255) * (1 - amount));
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, "0")}`;
}

/** Something in hand that shows what the member is doing. */
function Prop({ member }: { member: Member }) {
  switch (member.action) {
    case "hobby":
      return (
        <g transform="translate(50 58)">
          <rect width="12" height="15" rx="1" fill="#f7f1e3" stroke={INK} strokeWidth="1.2" />
          <line x1="6" y1="1" x2="6" y2="14" stroke={INK} strokeWidth="0.8" />
        </g>
      );
    case "cook":
      return (
        <g transform="translate(50 60)">
          <ellipse cx="8" cy="6" rx="8" ry="3.5" fill="#3b3b3b" stroke={INK} strokeWidth="1.2" />
          <rect x="15" y="4.5" width="9" height="2.4" rx="1" fill="#6b4a2a" />
        </g>
      );
    case "eat":
      return (
        <g transform="translate(48 62)">
          <path d="M0 2 h14 q-1 8 -7 8 q-6 0 -7 -8 z" fill="#fff" stroke={INK} strokeWidth="1.2" />
          <path d="M2 2 q5 -4 10 0" fill="#f4efe0" />
        </g>
      );
    case "clean":
      return (
        <g transform="translate(54 40)">
          <line x1="4" y1="0" x2="4" y2="38" stroke="#8a5a2b" strokeWidth="2.2" />
          <path d="M-2 38 h12 l2 8 h-16 z" fill="#e0b84a" stroke={INK} strokeWidth="1" />
        </g>
      );
    case "work":
      return <rect x="50" y="64" width="16" height="12" rx="2" fill="#3a2f28" stroke={INK} strokeWidth="1.2" />;
    case "school":
      return <rect x="10" y="50" width="9" height="22" rx="2" fill={member.sex === "female" ? "#c0392b" : "#2b2b2b"} stroke={INK} strokeWidth="1" />;
    case "shop":
      return (
        <g transform="translate(50 60)">
          <path d="M0 4 h14 l-2 14 h-10 z" fill="#fff" stroke={INK} strokeWidth="1.2" />
          <circle cx="4" cy="3" r="3" fill="#e05a47" />
          <path d="M9 4 l3 -6" stroke="#4c9a2a" strokeWidth="2" />
        </g>
      );
    case "garden":
      return (
        <g transform="translate(50 58)">
          <path d="M0 6 h12 l-2 10 h-8 z" fill="#4a90c2" stroke={INK} strokeWidth="1.2" />
          <path d="M12 8 l7 -4" stroke="#4a90c2" strokeWidth="2.4" />
        </g>
      );
    case "play":
      return <circle cx="58" cy="80" r="6" fill="#e8452c" stroke={INK} strokeWidth="1.2" />;
    default:
      return null;
  }
}

function Person({ member }: { member: Member }) {
  const { skin, outfit, accent } = member.look;
  const elder = member.age >= 65;
  const baby = member.age < 3;
  const skinShade = shade(skin, 0.12);
  const outfitShade = shade(outfit);
  return (
    <>
      {/* legs and shoes: these swing while walking */}
      {!baby && (
        <g className="legs">
          <rect className="leg leg-l" x="27" y="72" width="7" height="13" rx="3" fill={shade(outfit, 0.45)} stroke={INK} strokeWidth="1.2" />
          <rect className="leg leg-r" x="38" y="72" width="7" height="13" rx="3" fill={shade(outfit, 0.45)} stroke={INK} strokeWidth="1.2" />
          <rect x="25" y="82" width="10" height="5" rx="2.5" fill="#2b2b2b" />
          <rect x="37" y="82" width="10" height="5" rx="2.5" fill="#2b2b2b" />
        </g>
      )}
      {/* arms behind the body */}
      {!baby && (
        <>
          <rect className="arm arm-l" x="14" y="50" width="8" height="22" rx="4" fill={outfitShade} stroke={INK} strokeWidth="1.2" />
          <rect className="arm arm-r" x="50" y="50" width="8" height="22" rx="4" fill={outfitShade} stroke={INK} strokeWidth="1.2" />
          <circle cx="18" cy="72" r="3.6" fill={skin} stroke={INK} strokeWidth="1" />
          <circle cx="54" cy="72" r="3.6" fill={skin} stroke={INK} strokeWidth="1" />
        </>
      )}
      {/* body with a darker right side */}
      <path d={baby ? "M18 86 v-22 a18 16 0 0 1 36 0 v22 z" : "M20 76 v-18 a16 12 0 0 1 32 0 v18 z"} fill={outfit} stroke={INK} strokeWidth="1.5" />
      <path d={baby ? "M40 86 v-34 a18 16 0 0 1 14 12 v22 z" : "M40 76 v-29 a16 12 0 0 1 12 11 v18 z"} fill={outfitShade} opacity="0.55" />
      {member.age >= 3 && <path d="M30 47 l6 6 l6 -6" fill="none" stroke={accent} strokeWidth="2.6" strokeLinejoin="round" />}
      <rect x="31" y="40" width="10" height="8" fill={skinShade} />
      {/* head */}
      <circle cx="36" cy="26" r="17" fill={skin} stroke={INK} strokeWidth="1.5" />
      <path d="M44 12 a17 17 0 0 1 0 28 a20 20 0 0 0 0 -28 z" fill={skinShade} opacity="0.6" />
      <circle cx="26" cy="31" r="2.8" fill="#f28b82" opacity="0.4" />
      <circle cx="46" cy="31" r="2.8" fill="#f28b82" opacity="0.4" />
      <g stroke={INK} strokeWidth="1.2">
        <Hair member={member} color={hairColor(member)} />
      </g>
      <path d="M24 16 q6 -5 12 -5" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity="0.35" />
      <g className="eye">
        <ellipse cx="30" cy="27" rx="2.2" ry="2.6" fill="#1b1b1b" />
        <circle cx="30.8" cy="26" r="0.8" fill="#fff" />
      </g>
      <g className="eye">
        <ellipse cx="42" cy="27" rx="2.2" ry="2.6" fill="#1b1b1b" />
        <circle cx="42.8" cy="26" r="0.8" fill="#fff" />
      </g>
      <Mouth member={member} />
      {member.feelings.sorrow >= 60 && <path d="M27 31 q-1.5 3 0 4.5 q1.5 -1.5 0 -4.5 z" fill="#8ab4f8" />}
      {member.sickDays > 0 && <rect x="27" y="31" width="18" height="7" rx="2" fill="#ffffff" stroke="#bbb" strokeWidth=".8" />}
      {elder && (
        <g fill="none" stroke="#5b5b5b" strokeWidth="1.4">
          <circle cx="30" cy="27" r="4.8" />
          <circle cx="42" cy="27" r="4.8" />
          <path d="M34.8 27 h2.4" />
        </g>
      )}
      {!baby && <Prop member={member} />}
    </>
  );
}

/** Smile when happy, a flat line when calm, turned down when sad or worried. */
function Mouth({ member }: { member: Member }) {
  const mood = moodValue(member.feelings);
  const curve = Math.round(mood * 3 * 10) / 10;
  if (Math.abs(curve) < 0.8) return <rect className="mouth" x="33" y="34" width="6" height="1.6" rx=".8" fill="#8c4a3a" />;
  return <path className="mouth" d={`M32 ${34 - curve / 2} q4 ${curve} 8 0`} fill="none" stroke="#8c4a3a" strokeWidth="1.6" strokeLinecap="round" />;
}

function Robot() {
  return (
    <>
      <rect className="leg leg-l" x="24" y="80" width="8" height="7" rx="2" fill="#6f7780" stroke="#111" strokeWidth="1.2" />
      <rect className="leg leg-r" x="40" y="80" width="8" height="7" rx="2" fill="#6f7780" stroke="#111" strokeWidth="1.2" />
      <rect x="20" y="48" width="32" height="34" rx="6" fill="#9aa3ad" stroke="#111" strokeWidth="2" />
      <rect x="40" y="50" width="10" height="30" rx="4" fill="#7f8892" opacity="0.6" />
      <circle cx="36" cy="66" r="5" fill="#f08a24" />
      <rect x="18" y="12" width="36" height="30" rx="8" fill="#c7ced6" stroke="#111" strokeWidth="2" />
      <rect x="22" y="15" width="14" height="4" rx="2" fill="#fff" opacity="0.5" />
      <path d="M36 12 v-7" stroke="#111" strokeWidth="2" />
      <circle cx="36" cy="4" r="3" fill="#d62b1f" />
      <rect className="eye" x="26" y="22" width="6" height="6" rx="1" fill="#111" />
      <rect className="eye" x="40" y="22" width="6" height="6" rx="1" fill="#111" />
      <rect className="mouth" x="30" y="33" width="12" height="2" rx="1" fill="#111" />
    </>
  );
}

function Pet({ member }: { member: Member }) {
  const cat = member.role === "猫";
  const fur = member.look.hair;
  return (
    <>
      <ellipse cx="36" cy="72" rx="20" ry="13" fill={fur} stroke={INK} strokeWidth="1.5" />
      <ellipse cx="38" cy="76" rx="14" ry="7" fill={shade(fur, 0.18)} opacity="0.6" />
      <rect className="leg leg-l" x="22" y="78" width="6" height="9" rx="3" fill={fur} stroke={INK} strokeWidth="1.2" />
      <rect className="leg leg-r" x="42" y="78" width="6" height="9" rx="3" fill={fur} stroke={INK} strokeWidth="1.2" />
      <path d={cat ? "M52 66 q14 -6 10 -22" : "M54 66 q8 -2 8 -10"} fill="none" stroke={fur} strokeWidth="4" strokeLinecap="round" />
      <circle cx="30" cy="48" r="14" fill={fur} stroke={INK} strokeWidth="1.5" />
      {cat ? (
        <path d="M18 42 l2 -14 l9 8 z M42 42 l-2 -14 l-9 8 z" fill={fur} />
      ) : (
        <path d="M16 44 q-4 12 4 14 l4 -14 z M44 44 q4 12 -4 14 l-4 -14 z" fill={mix(fur, "#000000")} />
      )}
      <g className="eye"><circle cx="25" cy="47" r="2.2" fill="#111" /><circle cx="25.7" cy="46.3" r="0.7" fill="#fff" /></g>
      <g className="eye"><circle cx="35" cy="47" r="2.2" fill="#111" /><circle cx="35.7" cy="46.3" r="0.7" fill="#fff" /></g>
      <ellipse cx="30" cy="53" rx="2.4" ry="1.6" fill="#111" />
      <rect className="mouth" x="28" y="56" width="4" height="1.4" rx=".7" fill="#8c4a3a" />
    </>
  );
}

export function Avatar({ member, size = 72 }: { member: Member; size?: number }) {
  const human = member.role !== "ロボット" && member.role !== "犬" && member.role !== "猫";
  const scale = human ? scaleFor(member) : member.role === "ロボット" ? 0.9 : 0.75;
  return (
    <svg className="art" viewBox="0 0 72 88" width={size} height={(size * 88) / 72} aria-hidden="true">
      <ellipse cx="36" cy="86" rx={22 * scale} ry="3" fill="rgba(0,0,0,.25)" />
      <g transform={`translate(${36 - 36 * scale} ${88 - 88 * scale}) scale(${scale})`}>
        {member.role === "ロボット" ? <Robot /> : human ? <Person member={member} /> : <Pet member={member} />}
      </g>
    </svg>
  );
}
