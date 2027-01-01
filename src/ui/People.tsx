import { ChevronLeft, Flower2, Heart, Thermometer } from "lucide-react";
import type { ReactNode } from "react";
import { moodLabel } from "../sim/mind";
import { ROOM_LABEL, type Feelings, type Member, type World } from "../sim/types";
import { actionLabel } from "../sim/world";
import { ActionIcon } from "./icons";
import { Portrait } from "./pixel/Portrait";

const MOOD_TONE: Record<string, string> = { とても嬉しい: "glad", ごきげん: "glad", 悲しい: "sad", しんみり: "sad", 不安: "worried", そわそわ: "worried" };

function Mood({ feelings }: { feelings: Feelings }) {
  const label = moodLabel(feelings);
  return <span className={`mood ${MOOD_TONE[label] ?? ""}`}>{label}</span>;
}

/** Everyone at home, with what they are doing. Pressing a row opens that person. */
export function FamilyList({ world, onSelect }: { world: World; onSelect: (id: string) => void }) {
  return (
    <ul className="family">
      {world.members.map((m) => (
        <li key={m.id}>
          <button onClick={() => onSelect(m.id)}>
            <Portrait member={m} crop="head" size={46} />
            <span className="family-main">
              <span className="family-name">
                {m.name}
                <small>
                  {m.role}・{m.age}歳
                </small>
              </span>
              <span className="doing">
                <ActionIcon action={m.action} size={14} />
                {actionLabel(m.action, world.minutes)}
              </span>
            </span>
            <Mood feelings={m.feelings} />
          </button>
        </li>
      ))}
    </ul>
  );
}

export function Ancestors({ world }: { world: World }) {
  if (world.ancestors.length === 0) return <p className="empty">まだいません。家族が天寿を全うすると、ここに名前が残ります。</p>;
  return (
    <ul className="records">
      {[...world.ancestors].reverse().map((a) => (
        <li key={a.id}>
          <span className="records-mark"><Flower2 size={16} aria-hidden /></span>
          <span>
            <b>{a.name}</b>（{a.role}）
            <small>
              {a.bornYear}年〜{a.diedYear}年・享年{a.ageAtDeath}
            </small>
          </span>
        </li>
      ))}
    </ul>
  );
}

const NEED_LABEL = { hunger: "満腹", energy: "体力", fun: "楽しさ", social: "つながり" } as const;
const FEELING_LABEL = { joy: "喜び", sorrow: "悲しみ", worry: "不安" } as const;
const TRAIT_LABEL = { sociable: "社交的", tidy: "几帳面", curious: "好奇心" } as const;

export function MemberCard({ member, world, onSelect, onClose }: { member: Member; world: World; onSelect: (id: string) => void; onClose: () => void }) {
  const gone = (id: string) => world.ancestors.find((a) => a.id === id)?.name ?? "家を出た人";
  const relatives = [
    ...member.parentIds.map((id) => ({ id, as: "親" })),
    ...(member.spouseId ? [{ id: member.spouseId, as: "配偶者" }] : []),
    ...world.members.filter((m) => m.parentIds.includes(member.id)).map((m) => ({ id: m.id, as: "子" })),
  ];
  const { persona } = member;
  return (
    <section className="panel member" aria-label={`${member.name}のこと`}>
      <button className="back" onClick={onClose}>
        <ChevronLeft size={18} aria-hidden />
        家族の一覧へ
      </button>
      <div className="member-head">
        <Portrait member={member} crop="body" size={148} />
        <div>
          <h2>{member.name}</h2>
          <p className="member-role">
            {member.role}・{member.age}歳
          </p>
          <p className="doing">
            <ActionIcon action={member.action} size={15} />
            {actionLabel(member.action, world.minutes)}（{ROOM_LABEL[member.room]}）
          </p>
          <p className="member-tags">
            <Mood feelings={member.feelings} />
            {member.sickDays > 0 && (
              <span className="mood worried">
                <Thermometer size={13} aria-hidden /> 風邪ぎみ
              </span>
            )}
          </p>
          <p className="member-hobby">
            趣味は{member.hobby}（腕前 {Math.floor(member.skill / 10)}段）
          </p>
        </div>
      </div>

      <div className="meters">
        <Part title="気持ち">
          {(Object.keys(FEELING_LABEL) as (keyof typeof FEELING_LABEL)[]).map((k) => (
            <Meter key={k} label={FEELING_LABEL[k]} value={member.feelings[k]} tone={`feel-${k}`} />
          ))}
        </Part>
        <Part title="体の調子">
          {(Object.keys(NEED_LABEL) as (keyof typeof NEED_LABEL)[]).map((k) => (
            <Meter key={k} label={NEED_LABEL[k]} value={member.needs[k]} tone={member.needs[k] < 25 ? "low" : ""} />
          ))}
        </Part>
      </div>

      {relatives.length > 0 && (
        <Part title="家族のつながり">
          <div className="relatives">
            {relatives.map(({ id, as }) => {
              const here = world.members.find((m) => m.id === id);
              return here ? (
                <button key={id} onClick={() => onSelect(id)}>
                  <Portrait member={here} crop="head" size={28} />
                  <small>{as}</small>
                  {here.name}
                </button>
              ) : (
                <span key={id}>
                  <small>{as}</small>
                  {gone(id)}
                </span>
              );
            })}
          </div>
        </Part>
      )}

      {persona.tone !== "鳴き声" && (
        <Part title="人柄">
          <dl className="persona">
            <dt>話し方</dt>
            <dd>
              一人称は「{persona.firstPerson}」、{persona.tone}
            </dd>
            <dt>大切なこと</dt>
            <dd>{persona.values.join("、")}</dd>
            {persona.dream && (
              <>
                <dt>夢</dt>
                <dd>{persona.dream}</dd>
              </>
            )}
            {member.intent && (
              <>
                <dt>今日の望み</dt>
                <dd>{member.intent.label}</dd>
              </>
            )}
          </dl>
          <div className="traits">
            {(Object.keys(TRAIT_LABEL) as (keyof typeof TRAIT_LABEL)[]).map((k) => (
              <span key={k}>
                {TRAIT_LABEL[k]} <b>{Math.round(member.personality[k] * 10)}</b>/10
              </span>
            ))}
          </div>
        </Part>
      )}

      {member.thoughts.length > 0 && (
        <Part title="考えていること">
          <ul className="mind">
            {[...member.thoughts].reverse().slice(0, 4).map((t, i) => (
              <li key={i}>「{t.text}」</li>
            ))}
          </ul>
        </Part>
      )}
      {persona.tone !== "鳴き声" && persona.memories.length > 0 && (
        <Part title="思い出">
          <ul className="mind">
            {[...persona.memories].reverse().slice(0, 4).map((x, i) => (
              <li key={i}>
                <Heart size={13} aria-hidden /> {x.text}
              </li>
            ))}
          </ul>
        </Part>
      )}
      {member.knowledge.length > 0 && (
        <Part title={`知っていること（${member.knowledge.length}）`}>
          <ul className="mind">
            {[...member.knowledge].reverse().slice(0, 6).map((k, i) => (
              <li key={i}>
                <span className="tag">{k.from ? `${k.from}から` : k.source}</span> {k.text}
              </li>
            ))}
          </ul>
        </Part>
      )}
    </section>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="part">
      <h3>{title}</h3>
      {children}
    </div>
  );
}

function Meter({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="meter">
      <span>{label}</span>
      <div className="track">
        <div className={`fill ${tone}`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}
