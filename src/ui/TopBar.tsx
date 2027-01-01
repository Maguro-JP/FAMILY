import { Wallet } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { homeLabel } from "../sim/economy";
import { isPet } from "../sim/family";
import { seasonOf, yearOf } from "../sim/lifecycle";
import type { World } from "../sim/types";
import { formatTime } from "../sim/world";
import { WeatherIcon } from "./icons";
import { dayPhase } from "./layout";

/** Whose house this is, what time it is there, and what they have; the controls stand at the right. */
export function TopBar({ world, children }: { world: World; children?: ReactNode }) {
  const generation = Math.max(1, ...world.members.filter((m) => !isPet(m) && m.role !== "ロボット").map((m) => m.generation));
  const { minutes, weather, money } = world;
  return (
    <header className="top">
      <div className="house-name">
        <span className="crest" aria-hidden>
          {[...world.familyName][0]}
        </span>
        <div>
          <h1>
            {world.familyName}家 <small>{generation}代目</small>
          </h1>
          <p>{homeLabel(world.home)}</p>
        </div>
      </div>
      <div className="clock">
        <span className={`sky sky-${dayPhase(minutes)} ${["晴れ", "猛暑"].includes(weather) ? "" : "dull"}`}>
          <WeatherIcon weather={weather} night={dayPhase(minutes) === "night"} size={22} />
        </span>
        <b>{formatTime(minutes)}</b>
        <span className="date">
          {yearOf(minutes)}年目 {seasonOf(minutes)}
          <small>{weather}</small>
        </span>
      </div>
      <div className={`purse ${money.savings < 0 ? "minus" : ""}`}>
        <Wallet size={18} aria-hidden />
        <span>
          <small>貯金</small>
          <b>{money.savings.toLocaleString()}万円</b>
        </span>
      </div>
      {children && <div className="controls">{children}</div>}
      <div className="day" aria-hidden>
        <span style={{ left: `${((minutes % 1440) / 1440) * 100}%` }} />
      </div>
    </header>
  );
}

export interface MenuItem {
  icon: ReactNode;
  label: string;
  note: string;
  danger?: boolean;
  onPick: () => void;
}

/** The things done now and then. Closes on a choice, on Escape and on a press elsewhere. */
export function Menu({ label, items, foot }: { label: ReactNode; items: MenuItem[]; foot?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const elsewhere = (e: PointerEvent) => !box.current!.contains(e.target as Node) && setOpen(false);
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      opener.current!.focus();
    };
    window.addEventListener("pointerdown", elsewhere);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("pointerdown", elsewhere);
      window.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div className="menu" ref={box}>
      <button ref={opener} aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        {label}
      </button>
      {open && (
        <div className="menu-list" id={id}>
          {items.map((item) => (
            <button
              key={item.label}
              className={item.danger ? "danger" : ""}
              onClick={() => {
                setOpen(false);
                item.onPick();
              }}
            >
              {item.icon}
              <span>
                {item.label}
                <small>{item.note}</small>
              </span>
            </button>
          ))}
          {foot && <div className="menu-foot">{foot}</div>}
        </div>
      )}
    </div>
  );
}

export interface Question {
  title: string;
  text: string;
  /** What the button does, in its own words. */
  yes: string;
  onYes: () => void;
}

/** Asks before something large. The browser's dialog keeps the focus inside and closes on Escape. */
export function Ask({ question, onClose }: { question: Question; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current!.showModal();
  }, []);
  return (
    <dialog ref={dialog} className="ask" onClose={onClose} onClick={(e) => e.target === dialog.current && onClose()}>
      <div>
        <h2>{question.title}</h2>
        <p>{question.text}</p>
        <div className="ask-buttons">
          <button onClick={onClose}>やめる</button>
          <button
            className="primary"
            onClick={() => {
              onClose();
              question.onYes();
            }}
          >
            {question.yes}
          </button>
        </div>
      </div>
    </dialog>
  );
}
