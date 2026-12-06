// v17: the landing page (the site's front door). Calm and editorial: a painted hero, the live city to drag around,
// who builds here, what you get, and a painted footer with the mascot. Links go to the city (/city), sign-in and
// project pages; the only motion is the city itself.
import Link from "next/link";
import type { PublicRoom } from "@/lib/types";
import LandingDemo from "./LandingDemo";
import Reveal from "./Reveal";
import s from "./landing.module.css";

export type LandingBuilder = { name: string; avatar: string; projects: string[] };
type Props = {
  rooms: PublicRoom[];
  open: [number, number][];
  builders: LandingBuilder[];
  counts: { projects: number; builders: number };
  signedIn: boolean;
  font: string;
};

const I = {
  building: <path d="M4 21V5l8-3 8 3v16M9 21v-4h6v4M8 8h1M8 12h1M15 8h1M15 12h1M3 21h18" />,
  people: <path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.5a6.5 6.5 0 0 1 3.5 5.5" />,
  star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />,
  chat: <path d="M4 5h16v11H9l-5 4zM8 9.5h8M8 12.5h5" />,
  video: <path d="M3 7h12v10H3zM15 10.5l6-3.5v10l-6-3.5" />,
  link: <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  shield: <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6zM8.5 12l2.5 2.5 4.5-4.5" />,
  bell: <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5h4" />,
  globe: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z" />,
  heart: <path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" />,
  arrow: <path d="M9 6l6 6-6 6" />,
};
/** v17.1: scroll-in animation hooks (see Reveal.tsx): data-reveal, with a stagger delay in ms */
const rv = (d = 0) => ({ "data-reveal": "", style: { ["--d" as string]: `${d}ms` } as React.CSSProperties });

function Ic({ n }: { n: keyof typeof I }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>{I[n]}</svg>;
}

function Explore({ href = "/city", children = "Explore" }: { href?: string; children?: React.ReactNode }) {
  return <Link className={s.explore} href={href}>{children}<Ic n="arrow" /></Link>;
}

/** One product section, like the inspiration: eyebrow, title, line, an Explore pill, then a mock and a list. */
function Feature({ id, tag, title, sub, mock, items, flip }: {
  id?: string; tag: string; title: React.ReactNode; sub: string; mock: React.ReactNode; flip?: boolean;
  items: { icon: keyof typeof I; title: string; text?: string }[];
}) {
  const [first, ...rest] = items;
  return (
    <section id={id} className={s.section}>
      <div className={s.featHead} {...rv()}>
        <div>
          <span className={s.eyebrow}>{tag}</span>
          <h2 className={s.h2}>{title}</h2>
          <p className={s.sub}>{sub}</p>
        </div>
        <Explore />
      </div>
      <div className={`${s.featBody} ${flip ? s.flip : ""}`}>
        <div className={s.mockCard} {...rv(80)}>{mock}</div>
        <div className={s.featList}>
          <div className={s.featLead} {...rv(160)}>
            <div className={s.featItem}><Ic n={first.icon} /><b>{first.title}</b></div>
            {first.text && <p>{first.text}</p>}
          </div>
          {rest.map((it, i) => (
            <div key={it.title} className={s.featItem} {...rv(220 + i * 70)}><Ic n={it.icon} /><span>{it.title}</span></div>
          ))}
        </div>
      </div>
    </section>
  );
}

/** A wide wall card: the project's real landing page behind its tagline, and its founder's face. */
function Story({ r, who, shot, d }: { r: PublicRoom; who: LandingBuilder; shot: string; d: number }) {
  return (
    <Link href={`/p/${r.slug}`} className={`${s.wStory} ${s.wide}`} {...rv(d)}>
      <span className={s.wShotImg} style={{ backgroundImage: `url(${shot})` }} />
      <div className={s.wTop}><span>{r.profile.category}</span>{r.profile.logo && <img src={r.profile.logo} alt="" />}</div>
      <div className={s.wFoot}>
        <img className={s.wFace} src={who.avatar} alt="" />
        <div>
          <p>{r.profile.tagline}</p>
          <small><b>{who.name}</b> · {r.profile.name}</small>
        </div>
      </div>
    </Link>
  );
}

export default function Landing({ rooms, open, builders, counts, signedIn, font }: Props) {
  const by = (slug: string) => rooms.find((r) => r.slug === slug);
  const marks = rooms.filter((r) => r.profile.logo);
  const fresh = [...rooms].sort((a, b) => Date.parse(b.approvedAt ?? "0") - Date.parse(a.approvedAt ?? "0")).slice(0, 3);
  const person = (name: string) => builders.find((b) => b.name === name);
  const shot = (slug: string) => by(slug)?.profile.shot ?? by(slug)?.profile.billboard ?? "";
  const sajal = person("Sajal Rajhans"), przemek = person("Przemek"), tommy = person("Tommy Yip"), hunter = person("Hunter Yip");
  const vital = by("vital"), dvc = by("dollarvibeclub"), bd = by("breezedeploy"), b2g = by("b2g-pomodoro");

  return (
    <div className={`${s.page} ${font}`} data-landing="">
      <Reveal />
      {/* ---------- hero ---------- */}
      <header className={s.top}>
        <Link href="/" className={s.brand}><img src="/ui/app-1.webp" alt="" />Vibe Tribe</Link>
        <nav className={s.nav}>
          <a href="#city">City</a>
          <a href="#builders">Builders</a>
          <a href="#community">Community</a>
          <a href="#fresh">New</a>
        </nav>
        <div className={s.topRight}>
          {!signedIn && <Link className={s.signin} href="/login">Sign in</Link>}
          <Link className={s.btn} href="/city">Enter the city</Link>
        </div>
      </header>

      <section className={s.hero}>
        <picture className={s.heroArt}>
          <source media="(max-width: 700px)" srcSet="/landing/hero-sm.webp" />
          <img src="/landing/hero.webp" alt="" fetchPriority="high" />
        </picture>
        <div className={s.heroText}>
          <h1 className={s.h1}>A living city<br />for builders</h1>
          <p className={s.lead}>Give your project a building on the map, meet the people behind every other one, and grow a community around your work.</p>
          <Link className={`${s.btn} ${s.btnLg}`} href={signedIn ? "/city" : "/login?mode=signup"}>{signedIn ? "Enter the city" : "Join Vibe Tribe"}</Link>
          <small className={s.heroNote}>Free to join · Real companies only</small>
        </div>
      </section>

      {/* ---------- the live city ---------- */}
      <section id="city" className={s.demoWrap}>
        <LandingDemo rooms={rooms} open={open} />
        <p className={s.demoNote}>This is the live city. Drag to look around.</p>
      </section>

      {/* ---------- logos ---------- */}
      <section className={s.logos}>
        <p {...rv()}>Home to projects like</p>
        <div className={s.logoRow}>
          {marks.map((r, i) => (
            <span key={r.slug} className={s.logo} {...rv(i * 45)}><img src={r.profile.logo} alt="" />{r.profile.name}</span>
          ))}
        </div>
      </section>

      {/* ---------- numbers + three ideas ---------- */}
      <section className={s.section}>
        <div className={s.stats}>
          <div {...rv()}><b data-count={counts.projects}>{counts.projects}</b><span>Projects in the city</span></div>
          <div {...rv(90)}><b data-count={counts.builders}>{counts.builders}</b><span>Builders</span></div>
          <div {...rv(180)}><b>$0</b><span>To join</span></div>
        </div>
        <h2 className={s.h2} {...rv()}>Designed for builders. Built for community.</h2>
        <div className={s.three}>
          <div {...rv(0)}><Ic n="building" /><b>A building for your project</b><p>Every listed project gets its own building in the city, a project page and a place on the map.</p></div>
          <div {...rv(90)}><Ic n="people" /><b>A community around it</b><p>People join your project&apos;s community, chat with your team and come to your live meetings.</p></div>
          <div {...rv(180)}><Ic n="star" /><b>Reputation you earn</b><p>Upvotes, hearts and an active community raise your reputation, from New builder to Level 2.</p></div>
        </div>
      </section>

      {/* ---------- builders ---------- */}
      <section id="builders" className={`${s.section} ${s.center}`}>
        <h2 className={s.h2} {...rv()}>Built by real builders</h2>
        <p className={s.sub} {...rv(80)}>Every building is a real company, run by people you can meet in the city.</p>
        <div className={s.wall}>
          {bd && <Link href={`/p/${bd.slug}`} className={s.wLogo} {...rv(0)}><img src={bd.profile.logo} alt="" /><b>{bd.profile.name}</b></Link>}
          {przemek && <div className={s.wPhoto} {...rv(70)}><img src={przemek.avatar} alt="" /><span>{przemek.name}<small>{przemek.projects.join(" · ")}</small></span></div>}
          {vital && hunter && <Story r={vital} who={hunter} shot={shot("vital")} d={140} />}
          {dvc && tommy && <Story r={dvc} who={tommy} shot={shot("dollarvibeclub")} d={70} />}
          {b2g && <Link href={`/p/${b2g.slug}`} className={s.wLogo} {...rv(140)}><img src={b2g.profile.logo} alt="" /><b>{b2g.profile.name}</b></Link>}
          {sajal && <div className={s.wPhoto} {...rv(210)}><img src={sajal.avatar} alt="" /><span>{sajal.name}<small>{sajal.projects.join(" · ")}</small></span></div>}
        </div>
      </section>

      {/* ---------- the hub diagram ---------- */}
      <section className={s.section}>
        <div className={s.featHead} {...rv()}>
          <div>
            <h2 className={s.h2}>The city behind<br />every project</h2>
            <p className={s.sub}>Projects, builders, chat and meetings all meet in the Tribe Center, the tower in the middle of the city.</p>
          </div>
          <Explore />
        </div>
        <div className={s.diagram} aria-hidden {...rv(100)}>
          <span className={`${s.node} ${s.nTop}`}>Projects</span>
          <span className={`${s.node} ${s.nLeft}`}>Builders</span>
          <span className={`${s.node} ${s.nRight}`}>Chat</span>
          <span className={`${s.node} ${s.nBottom}`}>Meetings</span>
          <i className={s.lineH} /><i className={s.lineV} />
          <div className={s.core}><img src="/ui/app-1.webp" alt="" />Tribe Center</div>
        </div>
      </section>

      {/* ---------- product sections ---------- */}
      <Feature
        tag="Projects"
        title={<>Put your project<br />on the map</>}
        sub="A building in the city, a page that tells your story, and a community that grows around it."
        mock={bd && (
          <div className={s.mProject}>
            <div className={s.mShot} style={{ backgroundImage: `url(${shot("breezedeploy")})` }}>{bd.profile.logo && <img src={bd.profile.logo} alt="" />}</div>
            <b>{bd.profile.name}</b>
            <p>{bd.profile.tagline}</p>
            <div className={s.mRow}><span className={s.chip}>{bd.profile.category}</span><span className={s.mJoin}>Join</span></div>
          </div>
        )}
        items={[
          { icon: "building", title: "A building of your own", text: "Your project gets a building on a real plot, with your brand on it, that everyone in the city can visit." },
          { icon: "link", title: "A project page with your links" },
          { icon: "check", title: "Reviewed as a real company" },
          { icon: "bell", title: "News and meetings in one place" },
        ]}
      />

      <Feature
        id="community"
        flip
        tag="Community"
        title={<>Grow a community<br />around your work</>}
        sub="People join your project, talk with your team and each other, and come back when you ship."
        mock={(
          <div className={s.mChat}>
            {[["av-1", "Just shipped the new onboarding, would love feedback."], ["av-9", "Looks great. The pricing page is much clearer now."], ["av-14", "Joining the meeting on Friday!"]].map(([a, t], i) => (
              <div key={i} className={`${s.msg} ${i === 1 ? s.msgMe : ""}`}><img src={`/ui/${a}.webp`} alt="" /><p>{t}</p></div>
            ))}
          </div>
        )}
        items={[
          { icon: "chat", title: "A chat for every project", text: "Each project has its own community chat; the whole city shares a global one." },
          { icon: "people", title: "Friends and direct messages" },
          { icon: "heart", title: "Hearts and comments" },
          { icon: "shield", title: "Moderation tools for owners" },
        ]}
      />

      <Feature
        tag="Reputation"
        title={<>Earn your place<br />in the city</>}
        sub="Reputation comes from real people: upvotes, hearts, friends and an active community. Levels are earned, never bought."
        mock={(
          <div className={s.mLevels}>
            {[["New builder", "Everyone starts here", false], ["Level 1", "150 reputation, earned from people", true], ["Level 2", "300 reputation and an active community", false]].map(([n, t, on]) => (
              <div key={n as string} className={`${s.level} ${on ? s.levelOn : ""}`}><Ic n="star" /><div><b>{n}</b><small>{t}</small></div></div>
            ))}
            <div className={s.meter}><i style={{ width: "62%" }} /></div>
            <small className={s.meterNote}>93 / 150 toward Level 1</small>
          </div>
        )}
        items={[
          { icon: "star", title: "Upvotes and hearts", text: "Every vote and heart comes from a person with a verified account." },
          { icon: "people", title: "Members active this week" },
          { icon: "check", title: "Levels you earn, never buy" },
        ]}
      />

      <Feature
        flip
        tag="Meetings"
        title={<>Meet the people<br />behind it</>}
        sub="Owners host live meetings in the browser. Anyone in the community can save a seat and drop in."
        mock={(
          <div className={s.mMeet}>
            {["av-3", "av-7", "av-12", "av-5", "av-16", "av-10"].map((a) => <div key={a}><img src={`/ui/${a}.webp`} alt="" /></div>)}
          </div>
        )}
        items={[
          { icon: "video", title: "Live meetings in the browser", text: "Voice, camera and screen sharing, with no app to install." },
          { icon: "bell", title: "Reminders before it starts" },
          { icon: "globe", title: "Open to the whole community" },
        ]}
      />

      {/* ---------- trust ---------- */}
      <section className={`${s.section} ${s.trust}`} {...rv()}>
        <div>
          <h2 className={s.h2}>Real people, real companies</h2>
          <p className={s.sub}>Every account confirms a real email address, every listing is reviewed before it gets a building, and owners can moderate their own community.</p>
          <Explore href={signedIn ? "/city" : "/login?mode=signup"}>{signedIn ? "Explore" : "Join free"}</Explore>
        </div>
        <div className={s.trustArt}>
          <img src="/ui/gate-account.webp" alt="" />
          <span className={s.badge}><Ic n="check" />Email verified</span>
          <span className={`${s.badge} ${s.badge2}`}><Ic n="shield" />Listings reviewed</span>
        </div>
      </section>

      {/* ---------- new in the city ---------- */}
      <section id="fresh" className={s.section}>
        <div className={s.featHead} {...rv()}>
          <h2 className={s.h2}>New in the city</h2>
          <Explore>See all</Explore>
        </div>
        <div className={s.news}>
          {fresh.map((r, i) => (
            <Link key={r.slug} href={`/p/${r.slug}`} className={s.newsCard} {...rv(i * 90)}>
              <div className={s.newsImg} style={{ backgroundImage: `url(${shot(r.slug)})` }} />
              <b>{r.profile.name} joined the city</b>
              <span>{r.profile.category} · {r.profile.tagline}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* ---------- footer ---------- */}
      <footer className={s.foot}>
        <div className={s.footArt} role="img" aria-label="The Vibe Tribe mascot working under a tree in a meadow" />
        <div className={s.footCols} {...rv()}>
          <div className={s.footBrand}>
            <Link href="/" className={s.brand}><img src="/ui/app-1.webp" alt="" />Vibe Tribe</Link>
            <p>A living city of real companies.</p>
          </div>
          <div><b>City</b><Link href="/city">Enter the city</Link><Link href="/city">Browse projects</Link><Link href={signedIn ? "/join" : "/login?mode=signup"}>List your project</Link></div>
          <div><b>Community</b><Link href="/city">Builders</Link><Link href="/city">Chat</Link><Link href="/city">Meetings</Link></div>
          <div><b>Account</b><Link href="/login?mode=signup">Join free</Link><Link href="/login">Sign in</Link></div>
          <div><b>About</b><span>Built at the DVC hackathon</span><span>In beta</span></div>
        </div>
        <small className={s.copy}>© 2026 Vibe Tribe</small>
      </footer>
    </div>
  );
}
