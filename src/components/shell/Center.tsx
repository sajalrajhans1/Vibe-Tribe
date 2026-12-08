"use client";
// v16: the Vibe Center: tapping the tower opens a grid of every destination, like a macOS Launchpad.
import { Window, u } from "./kit";
import { useShell } from "./Shell";
import { startTour } from "./Tour";

export default function Center({ open, onClose, onChat, primary }: {
  open: boolean; onClose: () => void; onChat: (tab: "global" | "joined") => void; primary: { label: string; go: () => void };
}) {
  const { me, open: go, needAccount } = useShell();
  const owned = me?.owned ?? [];
  const apps: { img: number; label: string; sub?: string; act: () => void }[] = [
    { img: 2, label: "Browse Projects", act: () => go({ kind: "browse" }) },
    owned.length
      ? { img: 3, label: owned.length > 1 ? "Your Projects" : "Your Project", act: () => go({ kind: "studio", slug: owned.length === 1 ? owned[0].slug : undefined }) }
      : { img: 11, label: me ? "Add Project" : "Join Vibe Tribe", act: primary.go },
    { img: 4, label: "Community Hub", act: () => go({ kind: "hub" }) },
    { img: 5, label: "Global Chat", act: () => onChat("global") },
    { img: 6, label: "Joined Projects", act: () => onChat("joined") },
    { img: 9, label: "Friends", act: () => !needAccount("friends") && go({ kind: "hub", tab: "friends" }) },
    { img: 10, label: "Your Profile", act: () => !needAccount("friends") && go({ kind: "hub", tab: "profile" }) },
    { img: 13, label: "Reputation", act: () => !needAccount("friends") && go({ kind: "hub", tab: "rep" }) },
    { img: 16, label: "Top Builders", act: () => go({ kind: "hub", tab: "builders" }) },
    { img: 15, label: "Take the Tour", act: () => { onClose(); setTimeout(startTour, 350); } },
  ];
  return (
    <Window open={open} onClose={onClose} label="Vibe Center">
      <div className={u.mainHead}>
        <div style={{ flex: 1 }}>
          <h2>Vibe Center</h2>
          <p>{me ? `Welcome back, ${me.name.split(" ")[0]}.` : "Everything in Vibe Tribe, in one place."}</p>
        </div>
      </div>
      <div className={u.scroll}>
        <div className={u.apps}>
          {apps.map((a, i) => (
            <button key={a.label} className={u.app} style={{ ["--i" as string]: i }} onClick={a.act}>
              <img src={`/ui/app-${a.img}.webp`} alt="" />
              <b>{a.label}</b>
            </button>
          ))}
        </div>
      </div>
    </Window>
  );
}
