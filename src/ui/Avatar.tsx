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

function Person({ member }: { member: Member }) {
  const { skin, outfit, accent } = member.look;
  const elder = member.age >= 65;
  return (
    <>
      <path d="M18 88 v-30 a18 14 0 0 1 36 0 v30 z" fill={outfit} />
      {member.age >= 3 && <path d="M30 46 l6 6 l6 -6" fill="none" stroke={accent} strokeWidth="2.4" />}
      <rect x="31" y="40" width="10" height="8" fill={skin} />
      <circle cx="36" cy="26" r="17" fill={skin} />
      <circle cx="26" cy="31" r="2.6" fill="#f28b82" opacity="0.35" />
      <circle cx="46" cy="31" r="2.6" fill="#f28b82" opacity="0.35" />
      <Hair member={member} color={hairColor(member)} />
      <circle className="eye" cx="30" cy="27" r="2" fill="#1b1b1b" />
      <circle className="eye" cx="42" cy="27" r="2" fill="#1b1b1b" />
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
      <rect x="20" y="50" width="32" height="36" rx="6" fill="#9aa3ad" stroke="#111" strokeWidth="2" />
      <circle cx="36" cy="66" r="5" fill="#f08a24" />
      <rect x="18" y="12" width="36" height="30" rx="8" fill="#c7ced6" stroke="#111" strokeWidth="2" />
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
      <ellipse cx="36" cy="72" rx="20" ry="13" fill={fur} />
      <path d={cat ? "M52 66 q14 -6 10 -22" : "M54 66 q8 -2 8 -10"} fill="none" stroke={fur} strokeWidth="4" strokeLinecap="round" />
      <circle cx="30" cy="48" r="14" fill={fur} />
      {cat ? (
        <path d="M18 42 l2 -14 l9 8 z M42 42 l-2 -14 l-9 8 z" fill={fur} />
      ) : (
        <path d="M16 44 q-4 12 4 14 l4 -14 z M44 44 q4 12 -4 14 l-4 -14 z" fill={mix(fur, "#000000")} />
      )}
      <circle className="eye" cx="25" cy="47" r="2" fill="#111" />
      <circle className="eye" cx="35" cy="47" r="2" fill="#111" />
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
